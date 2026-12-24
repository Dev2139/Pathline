import { bhashSmsProvider } from '../src/services/sms/BhashSMSProvider.js';
import { vi, afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { BookingModel, MedicalReportModel, SampleModel } from '../src/models/Operations.js';
import { CustomerAccountModel } from '../src/models/CustomerBooking.js';
import { CollectionAgentModel, LaboratoryModel } from '../src/models/Partner.js';
import { collectionPinVerifier } from '../src/utils/collectionPin.js';

describe('E2E Cross-Portal Booking-to-Report Lifecycle & Partner Applications', () => {
  const app = createApp();
  let agentToken = '';
  let labToken = '';
  const cleanup: Array<() => Promise<unknown>> = [];

  beforeAll(async () => {
    await mongoose.connect(env.MONGO_URI);

    const agentLogin = await request(app).post('/api/v1/agent/auth/login').send({
      email: 'phlebo.demo@pathlinehealth.in',
      password: 'Agent#2026',
    });
    expect(agentLogin.status).toBe(200);
    agentToken = agentLogin.body.data.accessToken as string;

    const labLogin = await request(app).post('/api/v1/laboratory/auth/login').send({
      email: 'lab.demo@pathlinehealth.in',
      password: 'Lab#2026',
    });
    expect(labLogin.status).toBe(200);
    labToken = labLogin.body.data.accessToken as string;
  });

  afterAll(async () => {
    for (const fn of cleanup) await fn();
    await mongoose.disconnect();
  });

  it('completes booking -> phlebotomist collection -> lab QC -> signatory report publication', async () => {
    const legacyBookingRes = await request(app)
      .post('/api/v1/customer/bookings')
      .send({
        customerName: 'E2E Patient',
        patientName: 'E2E Patient',
        state: 'Gujarat',
        city: 'Ahmedabad',
        pincode: '380015',
        addressSummary: 'Satellite Road, Ahmedabad',
        laboratoryName: 'Kaveri Pathology Lab (Demo)',
        testsSummary: ['HbA1c (Glycated Hemoglobin)'],
        appointmentDate: '2026-12-12',
        appointmentSlot: '7:30 AM – 8:30 AM',
        totalPaise: 44900,
      });
    expect(legacyBookingRes.status).toBe(410);
    expect((await request(app).get('/api/v1/customer/bookings')).status).toBe(401);

    // The remaining assertions cover the existing operations lifecycle, not customer checkout.
    const bookingNumber = `PL-E2E-${Date.now()}`;
    const collectionPin = '4826';
    // Collection dates are validated against IST "today", so book for tomorrow.
    const appointmentDate = new Date(Date.now() + 330 * 60000 + 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const laboratory = await LaboratoryModel.findOne({ name: 'Kaveri Pathology Lab (Demo)' }).select('+dropReceiver').lean();
    expect(laboratory).toBeTruthy();
    if (mongoose.connection.host !== '127.0.0.1' || !/^pathline_test_\d+$/.test(mongoose.connection.name))
      throw new Error('Run the handover fixture in an isolated local test database');
    const branch = { _id: laboratory!._id };
    const receiver = { name: 'E2E Lab Reception', mobile: '+919000000055', staffId: 'TEST', designation: 'Receiver', active: true };
    await LaboratoryModel.updateOne(branch, { $set: { dropReceiver: receiver } });
    cleanup.push(() => LaboratoryModel.updateOne(branch, laboratory!.dropReceiver
      ? { $set: { dropReceiver: laboratory!.dropReceiver } }
      : { $unset: { dropReceiver: 1 } }));
    const customer = await CustomerAccountModel.create({
      phone: `+9190${String(Date.now()).slice(-8)}`,
      fullName: 'E2E Patient',
      collectionPinVerifier: collectionPinVerifier(collectionPin),
    });
    const { agentId } = jwt.decode(agentToken) as { agentId: string };
    const agentBefore = await CollectionAgentModel.findById(agentId)
      .select('availability activeAssignments completedCollections')
      .lean();
    cleanup.push(() =>
      CollectionAgentModel.updateOne(
        { _id: agentId },
        {
          $set: {
            availability: agentBefore?.availability,
            activeAssignments: agentBefore?.activeAssignments ?? 0,
            completedCollections: agentBefore?.completedCollections ?? 0,
          },
        },
      ),
    );
    const agentAvailabilityRes = await request(app)
      .patch('/api/v1/agent/availability')
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ availability: 'ONLINE' });
    expect(agentAvailabilityRes.status, JSON.stringify(agentAvailabilityRes.body)).toBe(200);

    const fixture = await BookingModel.create({
      bookingNumber,
      customerId: customer._id,
      customerName: 'E2E Patient',
      customerPhoneMasked: '+91-98****0000',
      patientName: 'E2E Patient',
      state: 'Gujarat',
      city: 'Ahmedabad',
      pincode: '380015',
      addressSummary: 'Satellite Road, Ahmedabad',
      laboratoryId: laboratory!._id,
      laboratoryName: 'Kaveri Pathology Lab (Demo)',
      testsSummary: ['HbA1c (Glycated Hemoglobin)'],
      appointmentDate,
      appointmentSlot: '7:30 AM - 8:30 AM',
      status: 'AGENT_ASSIGNMENT_PENDING',
      acceptanceStatus: 'ACCEPTED',
      paymentStatus: 'PENDING',
      totalPaise: 44900,
      memberCount: 1,
      statusHistory: [],
    });
    const bookingId = String(fixture._id);
    cleanup.push(async () => {
      await Promise.all([
        BookingModel.deleteOne({ _id: fixture._id }),
        SampleModel.deleteMany({ bookingId: fixture._id }),
        MedicalReportModel.deleteMany({ bookingNumber }),
        CustomerAccountModel.deleteOne({ _id: customer._id }),
      ]);
    });

    // 2. Agent accepts and executes guided workflow (PIN verification gates collection)
    const acceptRes = await request(app)
      .post(`/api/v1/agent/assignments/${bookingId}/accept`)
      .set('Authorization', `Bearer ${agentToken}`);
    expect(acceptRes.status, JSON.stringify(acceptRes.body)).toBe(200);

    const barcode = `SMP-E2E-${bookingNumber}`;
    const advanceAgent = async (nextStatus: string) => {
      const stepRes = await request(app)
        .post(`/api/v1/agent/assignments/${bookingId}/status`)
        .set('Authorization', `Bearer ${agentToken}`)
        .send({ nextStatus, barcode });
      expect(stepRes.status, `${nextStatus}: ${JSON.stringify(stepRes.body)}`).toBe(200);
    };
    await advanceAgent('AGENT_EN_ROUTE');
    await advanceAgent('AGENT_ARRIVED');
    const pinRes = await request(app)
      .post(`/api/v1/agent/assignments/${bookingId}/verify-pin`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ pin: collectionPin });
    expect(pinRes.status, JSON.stringify(pinRes.body)).toBe(200);
    await advanceAgent('SAMPLE_COLLECTED');
    await advanceAgent('SAMPLE_IN_TRANSIT');
    let code = '', destination = '';
    const provider = vi.spyOn(bhashSmsProvider,'sendSms').mockImplementation(async input=>{
      destination = input.phone10;
      code = input.text.match(/\b\d{6}\b/)?.[0] ?? '';
      return {accepted:true,simulated:false,provider:'BHASH'};
    });
    try {
      await request(app).post('/api/v1/otp/sample-drop/send').set('Authorization','Bearer '+agentToken).send({bookingId}).expect(200);
      expect(destination).toBe('9000000055');
      await request(app).post('/api/v1/otp/sample-drop/verify').set('Authorization','Bearer '+agentToken).send({bookingId,otp:code}).expect(200);
    } finally { provider.mockRestore(); }
    const handoverRes = await request(app)
      .post(`/api/v1/agent/assignments/${bookingId}/handover`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ receiverName: 'E2E Lab Reception', sealIntact: true, coldChainConfirmed: true });
    expect(handoverRes.status, JSON.stringify(handoverRes.body)).toBe(200);

    // 3. Laboratory receives & accepts sample
    const samplesRes = await request(app)
      .get('/api/v1/laboratory/samples')
      .set('Authorization', `Bearer ${labToken}`);
    expect(samplesRes.status).toBe(200);
    const sample = (samplesRes.body.data as Array<{ _id: string; bookingNumber: string }>).find(
      (s) => s.bookingNumber === bookingNumber,
    );
    expect(sample).toBeTruthy();

    const acceptSample = await request(app)
      .post(`/api/v1/laboratory/samples/${sample!._id}/action`)
      .set('Authorization', `Bearer ${labToken}`)
      .send({ action: 'ACCEPT' });
    expect(acceptSample.status, JSON.stringify(acceptSample.body)).toBe(200);

    // 4. Signatory publishes report
    const reportsRes = await request(app)
      .get('/api/v1/laboratory/reports')
      .set('Authorization', `Bearer ${labToken}`);
    const report = (reportsRes.body.data as Array<{ _id: string; bookingNumber: string }>).find(
      (r) => r.bookingNumber === bookingNumber,
    );
    expect(report).toBeTruthy();

    const uploadRes = await request(app)
      .post(`/api/v1/laboratory/reports/${report!._id}/upload`)
      .set('Authorization', `Bearer ${labToken}`)
      .send({
        fileName: `${bookingNumber}.txt`,
        mimeType: 'text/plain',
        contentBase64: Buffer.from('HbA1c: 5.4%').toString('base64'),
      });
    expect(uploadRes.status, JSON.stringify(uploadRes.body)).toBe(200);

    const pubRes = await request(app)
      .post(`/api/v1/laboratory/reports/${report!._id}/publish`)
      .set('Authorization', `Bearer ${labToken}`);
    expect(pubRes.status, JSON.stringify(pubRes.body)).toBe(200);
    expect(pubRes.body.data.status).toBe('PUBLISHED');
  });

  it('persists public partner application to MongoDB', async () => {
    const res = await request(app)
      .post('/api/v1/customer/partner-applications')
      .send({
        partnerType: 'COLLECTION_PARTNER',
        applicantName: 'Rajesh Parmar',
        phone: '9876543219',
        email: 'rajesh.parmar@example.com',
        state: 'Gujarat',
        city: 'Ahmedabad',
        pincodes: ['380015', '380054'],
        roleOrBranches: 'Qualified Phlebotomist (DMLT)',
      });
    expect(res.status).toBe(201);
    expect(res.body.data.applicationCode).toMatch(/^APP-/);
  });
});
