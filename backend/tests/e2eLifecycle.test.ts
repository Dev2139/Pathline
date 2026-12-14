import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { BookingModel } from '../src/models/Operations.js';

describe('E2E Cross-Portal Booking-to-Report Lifecycle & Partner Applications', () => {
  const app = createApp();
  let agentToken = '';
  let labToken = '';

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
    const fixture = await BookingModel.create({
      bookingNumber,
      customerName: 'E2E Patient',
      customerPhoneMasked: '+91-98****0000',
      patientName: 'E2E Patient',
      state: 'Gujarat',
      city: 'Ahmedabad',
      pincode: '380015',
      addressSummary: 'Satellite Road, Ahmedabad',
      laboratoryName: 'Kaveri Pathology Lab (Demo)',
      testsSummary: ['HbA1c (Glycated Hemoglobin)'],
      appointmentDate: '2026-12-12',
      appointmentSlot: '7:30 AM - 8:30 AM',
      status: 'AGENT_ASSIGNMENT_PENDING',
      paymentStatus: 'PENDING',
      totalPaise: 44900,
      memberCount: 1,
      statusHistory: [],
    });
    const bookingId = String(fixture._id);

    // 2. Agent accepts and executes guided workflow
    const acceptRes = await request(app)
      .post(`/api/v1/agent/assignments/${bookingId}/accept`)
      .set('Authorization', `Bearer ${agentToken}`);
    expect(acceptRes.status).toBe(200);

    for (const nextStatus of [
      'AGENT_EN_ROUTE',
      'AGENT_ARRIVED',
      'PATIENT_VERIFIED',
      'SAMPLE_COLLECTED',
      'SAMPLE_IN_TRANSIT',
      'SAMPLE_RECEIVED',
    ]) {
      const stepRes = await request(app)
        .post(`/api/v1/agent/assignments/${bookingId}/status`)
        .set('Authorization', `Bearer ${agentToken}`)
        .send({ nextStatus, barcode: `SMP-E2E-${bookingNumber}` });
      expect(stepRes.status).toBe(200);
    }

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
    expect(acceptSample.status).toBe(200);

    // 4. Signatory publishes report
    const reportsRes = await request(app)
      .get('/api/v1/laboratory/reports')
      .set('Authorization', `Bearer ${labToken}`);
    const report = (reportsRes.body.data as Array<{ _id: string; bookingNumber: string }>).find(
      (r) => r.bookingNumber === bookingNumber,
    );
    expect(report).toBeTruthy();

    const pubRes = await request(app)
      .post(`/api/v1/laboratory/reports/${report!._id}/publish`)
      .set('Authorization', `Bearer ${labToken}`);
    expect(pubRes.status).toBe(200);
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
