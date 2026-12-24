import { readFileSync } from 'node:fs';
import argon2 from 'argon2';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { randomInt } from 'node:crypto';
import request from 'supertest';
import { beforeAll, afterAll, describe, it, expect, vi } from 'vitest';
import { reconcileReceipt } from '../src/services/reconcileReceipt.js';
import { createApp } from '../src/app.js';
import { env, readDropSettings } from '../src/config/env.js';
import { UserModel } from '../src/models/User.js';
import { BookingModel, SampleModel, MedicalReportModel } from '../src/models/Operations.js';
import {
  CustomerAccountModel,
  CollectionSlotModel,
  CustomerPaymentModel,
} from '../src/models/CustomerBooking.js';
import { StateModel, CityModel, ServiceAreaModel } from '../src/models/Location.js';
import { LaboratoryModel, CollectionAgentModel } from '../src/models/Partner.js';
import { CompensationRuleModel, EarningTransactionModel } from '../src/models/Earnings.js';
import { HealthPackageModel, TestModel } from '../src/models/Catalogue.js';

import { logger } from '../src/config/logger.js';
import { smartping } from '../src/services/smartping.js';
import { collectionRoute } from '../src/services/dedicatedCollection.js';
import { bhashSmsProvider } from '../src/services/sms/BhashSMSProvider.js';
import { WorkflowOtpChallengeModel } from '../src/models/SmsNotification.js';

describe.runIf(process.env.PATHLINE_TEST_MONGO)(
  'Connected customer and operational workflows',
  () => {
    const app = createApp();
    const api = request(app);

    const phone = '9198765432';
    const messages: Array<{ phone10: string; text: string }> = [];
    const city = 'Dehradun',
      state = 'Uttarakhand',
      pincode = '248001';
    const lab = new mongoose.Types.ObjectId();
    const otherLab = new mongoose.Types.ObjectId();
    const agent = new mongoose.Types.ObjectId();
    const test = new mongoose.Types.ObjectId();
    let address: string, patient: string;
    const slot = new mongoose.Types.ObjectId();
    const region = { city, state, pincode };
    let customer: string,
      laboratory: string,
      wrongLab: string,
      collector: string,
      admin: string,
      global: string,
      outsider: string;
    let cityId: string;
    const post = (token: string, path: string, body: object = {}) =>
      api
        .post('/api/v1/' + path)
        .set('Authorization', 'Bearer ' + token)
        .send(body);
    const get = (token: string, path: string) =>
      api.get('/api/v1/' + path).set('Authorization', 'Bearer ' + token);
    const staff = async (portalScope: string, role: string, extra: object = {}) => {
      const user = { portalScope, role, fullName: 'Test Staff', status: 'ACTIVE', ...extra };
      const { insertedId } = await UserModel.collection.insertOne(user);
      if ('agentId' in extra) {
        await CollectionAgentModel.updateOne(
          { _id: extra.agentId },
          { $set: { userId: insertedId } },
        );
      }
      return jwt.sign(
        { ...user, userId: String(insertedId), email: 'staff@example.test' },
        env.JWT_ACCESS_SECRET,
        { audience: portalScope, expiresIn: '10m' },
      );
    };

    const originalRouting = env.LAB_DROP_OTP_TEST_MODE;
    beforeAll(async () => {
      env.LAB_DROP_OTP_TEST_MODE = false;
      const uri = process.env.PATHLINE_TEST_MONGO!;
      if (!/^mongodb:\/\/127\.0\.0\.1:\d+\/pathline_test_\d+/.test(uri) || env.NODE_ENV !== 'test')
        throw new Error('Local database required');
      await mongoose.connect(uri);
      logger.level = 'error';
      vi.spyOn(bhashSmsProvider, 'sendSms').mockImplementation(async (sms) => {
        if (sms.templateKey === 'SAMPLE_PICK_OTP' || sms.templateKey === 'SAMPLE_DROP_OTP')
          messages.push(sms);
        return { accepted: true, simulated: false, provider: 'BHASH' };
      });
      const loginSms = vi.spyOn(smartping, 'submit');
      const login = await post('', 'auth/register', {
        phone,
        email: 'patient@example.test',
        password: 'TestPatient#42',
        fullName: 'Test Patient',
        dateOfBirth: '1990-01-01',
        gender: 'Other',
      }).expect(201);
      customer = login.body.data.accessToken;
      expect(loginSms).not.toHaveBeenCalled();
      await get(customer, 'auth/me').expect(200);
      const patients = await get(customer, 'customer/patients').expect(200);
      expect(patients.body.data[0].relationship).toBe('Self');
      patient = patients.body.data[0]._id;
      const other = await CustomerAccountModel.create({ phone: '9198765433' });
      outsider = jwt.sign({ portalScope: 'customer' }, env.JWT_ACCESS_SECRET, {
        subject: String(other._id),
        audience: 'customer',
      });
      await StateModel.create({ name: state, code: 'UK', operationalStatus: 'ACTIVE' });
      const c = await CityModel.create({
        name: city,
        slug: 'test-city',
        state,
        landmarkName: 'Test',
        landmarkIconKey: 'test',
      });
      cityId = String(c._id);
      await ServiceAreaModel.create({
        cityId: c._id,
        state,
        cityName: city,
        pincode,
        homeCollectionAvailable: true,
      });
      const created = await post(customer, 'customer/addresses', {
        label: 'Home',
        houseNumber: '12',
        street: 'Test street',
        area: 'Test area',
        pincode,
      }).expect(201);
      address = created.body.data._id;
      for (const id of [lab, otherLab])
        await LaboratoryModel.collection.insertOne({
          _id: id,
          slug: String(id),
          name: 'Test Lab',
          ...region,
          isActive: true,
          verificationStatus: 'APPROVED',
          businessModel: 'FRANCHISE',
          pincodes: id === lab ? [pincode] : [],
        });
      await TestModel.collection.insertOne({
        _id: test,
        slug: 'isolated',
        name: 'Test item',
        pricePaise: 10000,
        mrpPaise: 12000,
        collectionChargesPaise: 1000,
        isActive: true,
        homeCollectionAvailable: true,
        labVisitAvailable: true,
        laboratoryId: lab,
        laboratoryName: 'Test Lab',
      });
      await CompensationRuleModel.collection.insertOne({
        name: 'Isolated',
        isActive: true,
        effectiveFrom: new Date(0),
        baseFeePaise: 4000,
        perKmPaise: 0,
      });
      await CollectionSlotModel.create({
        _id: slot,
        laboratoryId: lab,
        pincode,
        date: '2099-01-01',
        startTime: '10:00',
        endTime: '11:00',
        capacity: 20,
      });
      await CollectionAgentModel.collection.insertOne({
        _id: agent,
        fullName: 'Test Staff',
        ...region,
        pincodes: [pincode],
        kycVerified: true,
        agentType: 'PHLEBOTOMIST',
        qualification: 'Test credential',
        approvalStatus: 'APPROVED',
        availability: 'ONLINE',
        activeAssignments: 0,
      });
      laboratory = await staff('laboratory', 'LAB_OWNER', { laboratoryId: lab, phone: '9000000012' });
      wrongLab = await staff('laboratory', 'LAB_OWNER', { laboratoryId: otherLab });
      collector = await staff('agent', 'COLLECTION_AGENT', {
        agentId: agent,
        collectionAgentId: agent,
        city,
      });
      const permissions = ['bookings.read', 'bookings.manage', 'bookings.assign'];
      admin = await staff('admin', 'ADMIN', { permissions, assignedCities: [city] });
      global = await staff('super-admin', 'SUPER_ADMIN', { permissions, scopeType: 'GLOBAL' });
    });
    afterAll(async () => {
      env.LAB_DROP_OTP_TEST_MODE = originalRouting;
      vi.restoreAllMocks();
      await mongoose.disconnect();
    });

    it('loads the handover workspace with a freshly authenticated collection partner', async () => {
      const identifier = 'collector@example.test';
      const password = 'TestCollector#42';
      await UserModel.updateOne({ collectionAgentId: agent }, {
        $set: { email: identifier, passwordHash: await argon2.hash(password), tokenVersion: 0 },
      });
      const login = await post('', 'auth/login', { identifier, password }).expect(200);
      const token = login.body.data.accessToken;
      expect(login.body.data.user.collectionAgentId).toBe(String(agent));
      const [me, dashboard, assignments, notifications, samples] = await Promise.all(
        ['auth/me', 'agent/dashboard', 'agent/assignments', 'agent/notifications', 'agent/samples']
          .map(path => get(token, path).expect(200)),
      );
      expect(me.body.data.user.collectionAgentId).toBe(String(agent));
      expect(dashboard.body.data.profile.id).toBe(String(agent));
      for (const response of [assignments, notifications, samples]) {
        expect(Array.isArray(response.body.data)).toBe(true);
      }
    });

    const checkout = (method: string, key: string, overrides: object = {}) =>
      post(customer, 'customer/orders/checkout', {
        idempotencyKey: key,
        addressId: address,
        slotId: slot,
        paymentMethod: 'PAY_AT_COLLECTION',
        consentAccepted: true,
        items: [
          {
            itemType: 'TEST',
            itemId: test,
            memberCount: 1,
            assignedPatientIds: [patient],
            collectionMethod: method,
          },
        ],
        ...overrides,
      });
    async function completeBooking(
      booking: { _id: string; bookingNumber: string; status: string; totalPaise: number },
      method: string,
      dispatch = false,
      dedicated = false,
    ) {
      const id = booking._id;
      expect(booking.status).toBe(dedicated ? 'AGENT_ASSIGNED' : 'CONFIRMED');
      expect((await CustomerPaymentModel.findOne({ bookingId: id }).orFail()).amountPaise).toBe(
        booking.totalPaise,
      );

      await get(outsider, 'customer/bookings/' + id).expect(404);
      for (const token of [admin, global]) await get(token, 'admin/bookings/' + id).expect(200);
      const decision = 'laboratory/bookings/' + id + '/decision';
      await post(wrongLab, decision, { decision: 'ACCEPT' }).expect(404);
      if (!dedicated) await post(laboratory, decision, { decision: 'ACCEPT' }).expect(200);
      const assignment = 'agent/assignments/' + id;
      if (method === 'LAB_VISIT') {
        await post(collector, assignment + '/accept').expect(409);
        await post(laboratory, decision, { decision: 'CHECK_IN' }).expect(200);
        await post(laboratory, decision, {
          decision: 'COLLECT',
          sampleType: 'Test specimen',
          barcode: 'isolated-visit',
        }).expect(200);
      } else {
        if (dedicated) await post(collector, assignment + '/accept').expect(200);
        else if (dispatch)
          await post(admin, 'admin/bookings/' + id + '/assign', { agentId: agent }).expect(200);
        else await post(collector, assignment + '/accept').expect(200);
        await post(collector, assignment + '/accept').expect(200);
        const ack=(await get(customer,'customer/bookings/'+id)).body.data;
        expect(ack.agentAcceptanceStatus).toBe('ACCEPTED');
        await post(collector, assignment + '/status', { nextStatus: 'AGENT_EN_ROUTE' }).expect(200);
        await post(collector, assignment + '/status', { nextStatus: 'AGENT_EN_ROUTE' }).expect(200);
        const track = 'customer/bookings/' + id;
        const journey=(await get(customer,track)).body.data;
        expect(journey.status).toBe('AGENT_EN_ROUTE');
        expect(journey.statusHistory.filter((e:{to:string})=>e.to==='AGENT_EN_ROUTE')).toHaveLength(1);
        const point = { lat: 30.32, lng: 78.03 };
        await post(collector, 'agent/location', { ...point, bookingNumber: 'other' }).expect(200);
        expect((await get(customer, track).expect(200)).body.data.agentLocation).toBeUndefined();
        await post(collector, 'agent/location', { ...point, bookingNumber: booking.bookingNumber }).expect(200);
        await post(collector, 'agent/heartbeat', point).expect(200);
        expect((await get(customer, track).expect(200)).body.data.agentLocation).toMatchObject(point);
        await get(outsider, track).expect(404);
        await post(collector, assignment + '/status', { nextStatus: 'AGENT_ARRIVED' }).expect(200);
        expect((await get(customer, track).expect(200)).body.data.agentLocation).toBeUndefined();
        await post(collector, assignment + '/status', { nextStatus: 'PATIENT_VERIFIED' }).expect(
          400,
        );
        if (dedicated) {
          const pickup = 'otp/sample-pickup/';
          expect(messages).toHaveLength(1);
          expect(messages[0].phone10).toBe(phone);
          const first = messages[0].text.match(/\b\d{6}\b/)![0];
          await post(customer, 'customer/collection-pin/reveal').expect(409);
          await post(collector, assignment + '/verify-pin', { pin: '1234' }).expect(409);
          const queue = await get(collector, 'agent/assignments').expect(200);
          expect(queue.body.data.find((b: { _id: string }) => b._id === id).activeOtp.purpose).toBe(
            'SAMPLE_PICKUP',
          );
          await post(collector, pickup + 'resend', { bookingId: id }).expect(429);
          await WorkflowOtpChallengeModel.updateOne(
            { bookingId: id },
            { $set: { lastSentAt: new Date(0) } },
          );
          await post(collector, pickup + 'resend', { bookingId: id }).expect(200);
          const otp = messages[1].text.match(/\b\d{6}\b/)![0];
          if (first !== otp)
            await post(collector, pickup + 'verify', { bookingId: id, otp: first }).expect(400);
          await post(collector, pickup + 'verify', { bookingId: id, otp }).expect(200);
          await post(collector, pickup + 'verify', { bookingId: id, otp }).expect(409);
        } else {
          const reveal = await post(customer, 'customer/collection-pin/reveal').expect(200);
          await post(collector, assignment + '/verify-pin', { pin: reveal.body.data.pin }).expect(
            200,
          );
        }
        await post(collector, assignment + '/collect', {
          containerType: 'Test tube',
          fastingConfirmed: true,
          quantityMl: 2,
        }).expect(200);
        const transit = await post(collector, assignment + '/status', {
          nextStatus: 'SAMPLE_IN_TRANSIT',
        });
        expect(transit.status, transit.body.error?.message).toBe(200);
        const tracked = (await get(customer, track).expect(200)).body.data.samples[0];
        const transitRecord=await BookingModel.findById(id).orFail();
        await BookingModel.updateOne({_id:id},{$set:{status:'AGENT_ASSIGNED'}});
        expect((await get(customer,track)).body.data.status).toBe('SAMPLE_IN_TRANSIT');
        await BookingModel.updateOne({_id:id},{$set:{status:transitRecord.status}});
        expect(tracked.status).toBe('IN_TRANSIT');
        expect(tracked).not.toHaveProperty('custodyEvents');
      }
      const sample = await SampleModel.findOne({ bookingId: id }).orFail();
      const custody = 'laboratory/samples/' + sample._id + '/custody';
      await post(laboratory, custody, { action: 'ACCEPT' }).expect(409);
      if (method === 'HOME') {
        await post(laboratory, custody, {action:'RECEIVE'}).expect(409);
        const drop = 'otp/sample-drop/';
        await post(collector, assignment + '/handover', {
          receiverName: 'Test Receiver', sealIntact: true, coldChainConfirmed: true,
        }).expect(409);
        const sent = await post(collector, drop + 'send', { bookingId: id }).expect(200);
        expect(sent.body.data).not.toHaveProperty('otp');
        expect(messages.at(-1)?.phone10).toBe('9000000012');
        await post(collector, drop + 'resend', { bookingId: id }).expect(429);
        const otp = messages.at(-1)!.text.match(/\b\d{6}\b/)![0];
        await post(collector, drop + 'verify', { bookingId: id, otp }).expect(200);
        await post(collector, drop + 'verify', { bookingId: id, otp }).expect(409);
        expect((await get(customer,'customer/bookings/'+id)).body.data.status).toBe('SAMPLE_IN_TRANSIT');
        await post(collector, assignment + '/handover', {
          receiverName: 'Test Receiver',
          sealIntact: true,
          coldChainConfirmed: true,
        }).expect(200);
        const receipt = (await get(customer, 'customer/bookings/' + id).expect(200)).body.data;
        expect(receipt.status).toBe('SAMPLE_RECEIVED');
        expect(receipt.agentAcceptedAt).toBeTruthy();
        expect(receipt.handover).toBeUndefined();
        expect(receipt.dropoffOtpBinding).toBeUndefined();
        expect(receipt.statusHistory.at(-1).actorId).toBeUndefined();
        expect(receipt.samples[0].status).toBe('RECEIVED');
        expect(receipt.currentStageAt).toBe(receipt.samples[0].receivedAt);
        await post(collector,assignment+'/handover',{receiverName:'Test Receiver',sealIntact:true,coldChainConfirmed:true}).expect(200);
        const prior=await BookingModel.findById(id).orFail();
        await BookingModel.updateOne({_id:id},{$set:{status:'AGENT_ASSIGNED',statusHistory:prior.statusHistory.slice(0,-1)}});
        expect(await reconcileReceipt(id)).toMatchObject({result:'dry-run',to:'SAMPLE_RECEIVED'});
        expect((await BookingModel.findById(id))?.status).toBe('AGENT_ASSIGNED');
        expect(await reconcileReceipt(id,'isolated-test')).toMatchObject({result:'repaired'});
        expect(await reconcileReceipt(id,'isolated-test')).toMatchObject({result:'unchanged'});
      }
      if(method==='LAB_VISIT'){
        const second=await SampleModel.create({bookingId:id,bookingNumber:booking.bookingNumber,
          laboratoryId:lab,laboratoryName:sample.laboratoryName,sampleCode:'second-'+id,sampleType:'Second tube',
          currentCustodyHolder:sample.currentCustodyHolder,status:'COLLECTED',collectedAt:new Date()});
        const other='laboratory/samples/'+second._id+'/custody';
        await post(laboratory,other,{action:'RECEIVE'}).expect(200);
        expect((await get(customer,'customer/bookings/'+id)).body.data.status).toBe('SAMPLE_COLLECTED');
        await post(laboratory,custody,{action:'RECEIVE'}).expect(200);
        await post(laboratory,other,{action:'ACCEPT'}).expect(200);
        expect((await get(customer,'customer/bookings/'+id)).body.data.status).toBe('SAMPLE_RECEIVED');
        expect(await MedicalReportModel.countDocuments({bookingId:id})).toBe(0);
      }
      await post(laboratory,custody,{action:'ACCEPT'}).expect(200);
      const detail = (await get(customer, 'customer/bookings/' + id).expect(200)).body.data;
      expect(detail.status).toBe('PROCESSING');
      const accepted = detail.samples.find((s:{sampleCode:string})=>s.sampleCode===sample.sampleCode);
      expect(accepted).toMatchObject({ sampleCode: sample.sampleCode, status: 'ACCEPTED' });
      if (dispatch) {
        // Reproduce a stale booking summary while retaining the actual accepted specimen.
        const original = await BookingModel.findById(id).orFail();
        const stale = { status: 'AGENT_ASSIGNED', statusHistory: [] };
        await BookingModel.updateOne({ _id: id }, { $set: stale });
        try {
          const tracked = await get(customer, 'customer/bookings/' + booking.bookingNumber).expect(200);
          expect(tracked.body.data.status).toBe('SAMPLE_RECEIVED');
          const list = await get(customer, 'customer/bookings').expect(200);
          expect(list.body.data).toContainEqual(expect.objectContaining({ _id: id, status: 'SAMPLE_RECEIVED' }));
          await get(outsider, 'customer/bookings/' + id).expect(404);
          await BookingModel.updateOne({_id:id},{$unset:{handover:1}});
          expect((await get(customer,'customer/bookings/'+id)).body.data.status).toBe('AGENT_ASSIGNED');
        } finally {
          await BookingModel.updateOne({ _id: id }, { $set: {
            status: original.status, handover: original.handover, statusHistory: original.statusHistory,
          } });
        }
      }
      if (method === 'HOME')
        expect((await EarningTransactionModel.findOne({ bookingId: id }).orFail()).totalPaise).toBe(
          4000,
        );
      const report = await MedicalReportModel.findOne({
        bookingNumber: booking.bookingNumber,
      }).orFail();
      const path = 'laboratory/reports/' + report._id;
      const download = 'customer/reports/' + report._id;
      await get(customer, download).expect(404);
      await post(laboratory, path + '/publish').expect(409);
      for (const action of ['START','COMPLETE'])
        await post(laboratory,'laboratory/processing/'+report._id+'/action',{action}).expect(200);
      expect((await get(customer,'customer/bookings/'+id)).body.data.testingCompletedAt).toBeTruthy();
      const file = readFileSync(new URL('./helpers/report.pdf', import.meta.url));
      await post(laboratory, path + '/upload', {
        fileName: 'transport.pdf',
        contentBase64: file.toString('base64'),
      }).expect(200);
      expect((await get(customer,'customer/bookings/'+id)).body.data.status).toBe('REPORT_UNDER_REVIEW');
      await post(laboratory, path + '/review', { decision: 'APPROVE' }).expect(200);
      expect((await get(customer,'customer/bookings/'+id)).body.data.reportAvailable).toBe(false);
      await get(customer, download + '/download').expect(403);
      await post(laboratory, path + '/review', { decision: 'PUBLISH' }).expect(200);
      const visible = await get(customer, 'customer/reports').expect(200);
      expect(visible.body.data).toContainEqual(
        expect.objectContaining({ _id: String(report._id), status: 'PUBLISHED' }),
      );
      await get(customer, download).expect(200);
      expect((await get(outsider, 'customer/reports').expect(200)).body.data).toEqual([]);
      await get(outsider, download + '/download').expect(404);
      const pdf = await get(customer, download + '/download').expect(200);
      expect(pdf.body).toEqual(file);
      expect((await get(customer, 'customer/bookings/' + id)).body.data.status).toBe('COMPLETED');
    }
    it('binds test desk codes to the specimen for internal and all-lab routing', async () => {
      const settings = { ...env };
      const receiver = '9000000055';
      const stranger = await staff('agent','COLLECTION_AGENT',{agentId:new mongoose.Types.ObjectId(),city});
      try {
        for (const destination of [lab,otherLab]) {
          const internal = destination === lab;
          Object.assign(env, readDropSettings({
            LAB_DROP_OTP_TEST_MODE: 'true',
            LAB_DROP_OTP_TEST_ALL_LABS: String(!internal),
            LAB_DROP_OTP_TEST_UNTIL: new Date(Date.now() + 60000).toISOString(),
            LAB_DROP_OTP_TEST_MOBILE: '+91 ' + receiver,
          }));
          const booking = await BookingModel.create({
            bookingNumber:'DROP-'+String(destination), customerName:'Internal Test',patientName:'Internal Test',customerPhoneMasked:'Masked',
            ...region, addressSummary:'Test area', laboratoryId:destination,laboratoryName:'Test Lab',
            assignedAgentId:agent, appointmentDate:'2099-01-01',appointmentSlot:'10:00-11:00',testsSummary:['Fixture'],
            totalPaise:1000,status:'SAMPLE_IN_TRANSIT',paymentStatus:'PAID',isInternalTest:internal,
          });
          const sample = await SampleModel.create({bookingId:booking._id,bookingNumber:booking.bookingNumber,
            sampleCode:'T-'+String(destination),sampleType:'Tube',laboratoryId:destination,laboratoryName:'Test Lab',
            collectedByAgentId:agent,currentCustodyHolder:'Test Staff',status:'IN_TRANSIT'});
          const payload={bookingId:String(booking._id),sampleId:String(sample._id)};
          const drop='otp/sample-drop/';
          await post(stranger,drop+'send',payload).expect(403);
          const response=await post(collector,drop+'send',payload).expect(200);
          expect(response.body.data.testReceiver).toBe(true);
          expect(messages.at(-1)?.phone10).toBe(receiver);
          expect(messages.at(-1)?.text).toMatch(/^Dear Test Receiver, your Sample receiving OTP is \d{6} Share it with the assigned phlebo only after sample receipt\. Visit www\.pathline\.in$/);
          const otp=messages.at(-1)!.text.match(/\b\d{6}\b/)![0];
          expect(JSON.stringify(response.body)).not.toContain(otp);
          expect(JSON.stringify(response.body)).not.toContain(receiver);
          await post(stranger,drop+'verify',{...payload,otp}).expect(403);
          await post(collector,drop+'verify',{...payload,otp,sampleId:String(new mongoose.Types.ObjectId())}).expect(409);
          await post(collector,drop+'verify',{...payload,otp:otp.split('').map(n=>(Number(n)+1)%10).join('')}).expect(400);
          await WorkflowOtpChallengeModel.updateOne({bookingId:booking._id},{expiresAt:new Date(0),lastSentAt:new Date(0)});
          await post(collector,drop+'verify',{...payload,otp}).expect(409);
          await post(collector,drop+'resend',payload).expect(200);
          const replacement=messages.at(-1)!.text.match(/\b\d{6}\b/)![0];
          env.LAB_DROP_OTP_TEST_MODE=false;
          await post(collector,drop+'verify',{...payload,otp:replacement}).expect(409);
          env.LAB_DROP_OTP_TEST_MODE=true;
          await post(collector,drop+'verify',{...payload,otp:replacement}).expect(200);
          await post(collector,drop+'verify',{...payload,otp:replacement}).expect(409);
          await BookingModel.deleteOne({_id:booking._id});
          await SampleModel.deleteOne({_id:sample._id});
        }
      } finally {
        Object.assign(env,settings);
        messages.length=0;
      }
    });

    it.each(['HOME', 'LAB_VISIT'])(
      'checks out %s and delivers an authorized file only to its owner',
      async (method) => {
        const key = 'isolated-' + method;
        const order = await checkout(method, key).expect(201);
        const booking = order.body.data.bookings[0];
        expect(booking.totalPaise).toBe(method === 'HOME' ? 11000 : 10000);
        await checkout(method, key).expect(200);
        await completeBooking(booking, method, method === 'HOME');
      },
    );
    it('delivers a self-claimed home collection through lab receipt and publication', async () => {
      const order = await checkout('HOME', 'self-claim-home').expect(201);
      await completeBooking(order.body.data.bookings[0], 'HOME');
    });
    it('delivers a published package report and rejects fixtures and unauthorized patients', async () => {
      const pkg = new mongoose.Types.ObjectId();
      const item = {
        itemType: 'PACKAGE',
        itemId: pkg,
        assignedPatientIds: [patient],
        collectionMethod: 'HOME',
      };
      await HealthPackageModel.collection.insertOne({
        _id: pkg,
        name: 'Isolated package',
        slug: 'isolated-package',
        pricePaise: 19000,
        mrpPaise: 20000,
        publicationStatus: 'PUBLISHED',
        isActive: true,
        homeCollection: true,
        labVisitAvailable: true,
        collectionChargesPaise: 1000,
        includedTestIds: [test],
        includedTestNames: ['Test item'],
        locationOfferings: [
          {
            isActive: true,
            city,
            laboratoryId: lab,
            sellingPricePaise: 19000,
            homeCollectionAvailable: true,
            availabilityStatus: 'AVAILABLE',
          },
        ],
      });
      await checkout('HOME', 'patient-check', {
        items: [{ ...item, assignedPatientIds: [new mongoose.Types.ObjectId()] }],
      }).expect(400);
      const order = await checkout('HOME', 'package-check', { items: [item] }).expect(201);
      expect(order.body.data.order.totalPaise).toBe(20000);
      await completeBooking(order.body.data.bookings[0], 'HOME', true);
      await HealthPackageModel.collection.updateOne({ _id: pkg }, { $set: { isFixture: true } });
      await checkout('HOME', 'fixture-check', { items: [item] }).expect(400);
    });

    it('routes new and outstanding home collections exclusively to the designated team', async () => {
      const prior = (await checkout('HOME', 'prior-collection').expect(201)).body.data.bookings[0];
      const sameRegion = await staff('admin', 'ADMIN', {
        permissions: ['bookings.read', 'bookings.assign'],
        assignedCities: [city],
      });
      const original = { ...collectionRoute };
      const userId = (token: string) => (jwt.decode(token) as { userId: string }).userId;
      Object.assign(collectionRoute, {
        customer: String((await BookingModel.findById(prior._id).orFail()).customerId),
        agent: String(agent),
        agentUser: userId(collector),
        admin: userId(admin),
      });
      try {
        const assign = 'admin/bookings/' + prior._id + '/assign';
        messages.length = 0;
        await post(sameRegion, assign, { agentId: agent }).expect(409);
        await post(admin, assign, { agentId: agent }).expect(200);
        await post(admin, assign, { agentId: agent }).expect(409);
        const order = await checkout('HOME', 'exclusive-collection').expect(201);
        expect(messages).toHaveLength(0);
        expect(smartping.submit).not.toHaveBeenCalled();
        const booking = order.body.data.bookings[0];
        await checkout('HOME', 'exclusive-collection').expect(200);
        expect(booking.managingAdminId).toBeUndefined();
        expect(booking.dedicatedAgentUserId).toBeUndefined();
        const routed=await BookingModel.findById(booking._id).orFail();
        expect(String(routed.assignedAgentId)).toBe(String(agent));
        expect(String(routed.managingAdminId)).toBe(userId(admin));
        expect((await get(collector, 'agent/assignments').expect(200)).body.data).toContainEqual(
          expect.objectContaining({ _id: booking._id, isAssignedToMe: true }),
        );
        const otherAgent = new mongoose.Types.ObjectId();
        await CollectionAgentModel.collection.insertOne({
          _id: otherAgent,
          ...region,
          phone: '9888888877',
          approvalStatus: 'APPROVED',
          agentType: 'PHLEBOTOMIST',
          qualification: 'DMLT',
          kycVerified: true,
          pincodes: [pincode],
          availability: 'ONLINE',
        });
        const otherCollector = await staff('agent', 'COLLECTION_AGENT', {
          agentId: otherAgent,
          collectionAgentId: otherAgent,
          city,
        });
        expect(
          (await get(otherCollector, 'agent/assignments').expect(200)).body.data,
        ).not.toContainEqual(expect.objectContaining({ _id: booking._id }));
        await post(otherCollector, 'agent/assignments/' + booking._id + '/accept').expect(409);
        const note = (await get(collector, 'agent/notifications').expect(200)).body.data.find(
          (item: { title: string }) => item.title.includes(booking.bookingNumber),
        );
        expect(note).toBeDefined();
        expect(
          (await get(otherCollector, 'agent/notifications').expect(200)).body.data,
        ).not.toContainEqual(expect.objectContaining({ id: note.id }));
        await post(otherCollector, 'agent/notifications/' + note.id + '/read').expect(404);
        await post(otherCollector, 'agent/notifications/read-all').expect(200);
        expect((await get(collector, 'agent/notifications').expect(200)).body.data).toContainEqual(
          expect.objectContaining({ id: note.id, isRead: false }),
        );
        await post(otherCollector, 'agent/assignments/' + booking._id + '/status', {
          nextStatus: 'AGENT_EN_ROUTE',
        }).expect(403);
        await get(sameRegion, 'admin/bookings/' + booking._id).expect(403);
        expect(
          (await get(sameRegion, 'admin/bookings?q=' + booking.bookingNumber).expect(200)).body
            .data,
        ).toEqual([]);
        await post(admin, assign, {
          agentId: agent,
          allowReassign: true,
          reason: 'Change agent',
        }).expect(409);
        await completeBooking(booking, 'HOME', true, true);
        const notices = (await get(admin, 'notifications').expect(200)).body.data.items;
        for (const type of ['COLLECTION_ASSIGNED', 'SAMPLE_DELIVERED_TO_LAB']) {
          expect(
            notices.filter(
              (n: { entityId: string; type: string }) =>
                n.entityId === booking._id && n.type === type,
            ),
          ).toHaveLength(1);
        }
        expect(
          (await get(sameRegion, 'notifications').expect(200)).body.data.items,
        ).not.toContainEqual(expect.objectContaining({ entityId: booking._id }));
        const visit = await checkout('LAB_VISIT', 'exclusive-visit').expect(201);
        expect(visit.body.data.bookings[0].status).toBe('CONFIRMED');
        collectionRoute.agent = String(new mongoose.Types.ObjectId());
        await checkout('HOME', 'missing-team').expect(409);
      } finally {
        Object.assign(collectionRoute, original);
      }
    });
    it('keeps rejected bookings out of dispatch and allows authorized cancellation', async () => {
      const res = await checkout('HOME', 'reject-case').expect(201);
      const id = res.body.data.bookings[0]._id;
      const decision = 'laboratory/bookings/' + id + '/decision';
      await post(laboratory, decision, { decision: 'REJECT' }).expect(400);
      await post(laboratory, decision, { decision: 'REJECT', reason: 'Slot unavailable' }).expect(
        200,
      );
      await post(collector, 'agent/assignments/' + id + '/accept').expect(409);
      await post(admin, 'admin/bookings/' + id + '/transition', {
        nextStatus: 'CANCELLED',
        reason: 'No eligible lab',
      }).expect(200);
      expect((await get(customer, 'customer/bookings/' + id)).body.data.status).toBe('CANCELLED');
    });

    it('prevents agent self-reassignment and keeps failed collections out of processing', async () => {
      const res = await checkout('HOME', 'declined-case').expect(201);
      const id = res.body.data.bookings[0]._id;
      const decision = 'laboratory/bookings/' + id + '/decision';
      const path = 'agent/assignments/' + id;
      await post(laboratory, decision, { decision: 'ACCEPT' }).expect(200);
      await post(collector, path + '/decline', { reason: 'Unavailable' }).expect(200);
      await post(collector, path + '/accept').expect(409);
      const replacement = new mongoose.Types.ObjectId();
      await CollectionAgentModel.collection.insertOne({
        _id: replacement,
        phone: '9888888888',
        fullName: 'Test Staff',
        ...region,
        pincodes: [pincode],
        kycVerified: true,
        agentType: 'PHLEBOTOMIST',
        qualification: 'Test credential',
        approvalStatus: 'APPROVED',
        availability: 'ONLINE',
        activeAssignments: 0,
      });
      const second = await staff('agent', 'COLLECTION_AGENT', {
        agentId: replacement,
        collectionAgentId: replacement,
        city,
      });
      await post(second, path + '/accept').expect(200);
      await post(collector, path + '/status', { nextStatus: 'AGENT_EN_ROUTE' }).expect(403);
      await post(second, path + '/status', { nextStatus: 'AGENT_EN_ROUTE' }).expect(200);
      await post(second, path + '/status', {
        nextStatus: 'COLLECTION_FAILED',
        notes: 'Patient unavailable',
      }).expect(200);
      expect(await SampleModel.exists({ bookingId: id })).toBeNull();
      expect((await get(customer, 'customer/bookings/' + id)).body.data.status).toBe(
        'COLLECTION_FAILED',
      );
    });

    it('records specimen rejection and recollection without generating a report', async () => {
      const res = await checkout('LAB_VISIT', 'reject-specimen').expect(201);
      const id = res.body.data.bookings[0]._id;
      const path = 'laboratory/bookings/' + id + '/decision';
      for (const decision of ['ACCEPT', 'CHECK_IN', 'COLLECT'])
        await post(laboratory, path, {
          decision,
          barcode: 'reject-1',
          sampleType: 'Test specimen',
        }).expect(200);
      const sample = await SampleModel.findOne({ bookingId: id }).orFail();
      const custody = 'laboratory/samples/' + sample._id + '/custody';
      await post(laboratory, custody, { action: 'RECEIVE' }).expect(200);
      await post(laboratory, custody, { action: 'REJECT', reason: 'Incorrect tube' }).expect(200);
      expect((await get(customer, 'customer/bookings/' + id)).body.data.status).toBe(
        'RECOLLECTION_REQUIRED',
      );
      expect(await MedicalReportModel.exists({ bookingId: id })).toBeNull();
    });

    it('serializes concurrent checkout and hides orders outside assigned regions', async () => {
      const responses = await Promise.all([
        checkout('HOME', 'concurrent'),
        checkout('HOME', 'concurrent'),
      ]);
      expect(responses.map((r) => r.status).sort()).toEqual([200, 201]);
      const id = responses[0].body.data.bookings[0]._id;
      expect(responses[1].body.data.bookings[0]._id).toBe(id);
      const regional = await staff('admin', 'ADMIN', {
        permissions: ['bookings.read', 'bookings.manage'],
        assignedCities: ['Elsewhere'],
      });
      await get(regional, 'admin/bookings/' + id).expect(403);
      expect((await get(regional, 'admin/collection-enquiries')).body.data).toHaveLength(0);
      await post(admin, 'admin/bookings/' + id + '/transition', {
        nextStatus: 'REPORT_PUBLISHED',
      }).expect(400);
    });

    it('rejects unavailable payments and price changes before reserving a slot', async () => {
      const key = 'failed-' + randomInt(100000, 999999);
      const enabled = env.DEMO_ONLINE_PAYMENT_ENABLED;
      try {
        env.DEMO_ONLINE_PAYMENT_ENABLED = false;
        const denied = await checkout('HOME', key, { paymentMethod: 'ONLINE' }).expect(400);
        expect(denied.body.error.code).toBe('PAYMENT_GATEWAY_NOT_CONFIGURED');
      } finally {
        env.DEMO_ONLINE_PAYMENT_ENABLED = enabled;
      }
      await checkout('HOME', key, { expectedTotalPaise: 1 }).expect(409);
    });
    it('links a guest enquiry only once through an authorized regional account', async () => {
      const body = {
        source: 'WEBSITE_HOME_COLLECTION',
        phone,
        cityId,
        firstName: 'Test',
        preferredDate: '2099-01-01',
      };
      for (let i = 0; i < 2; i++) await post('', 'customer/callbacks', body).expect(201);
      const list = await get(admin, 'admin/collection-enquiries').expect(200);
      expect(list.body.data).toHaveLength(1);
      const url = '/api/v1/admin/collection-enquiries/' + list.body.data[0].requestCode;
      const update = (data: object) =>
        api
          .patch(url)
          .set('Authorization', 'Bearer ' + admin)
          .send(data);
      await update({ status: 'CONTACTED' }).expect(200);
      const booking = await BookingModel.findOne({ collectionMethod: 'HOME' }).orFail();
      const data = { status: 'CONVERTED', bookingNumber: booking.bookingNumber };
      // Registration alone does not establish phone ownership for callback matching.
      await update(data).expect(409);
      await CustomerAccountModel.updateOne({ phone }, { $set: { phoneVerifiedAt: new Date() } });
      await update(data).expect(200);
      await update(data).expect(409);
    });
  },
);
