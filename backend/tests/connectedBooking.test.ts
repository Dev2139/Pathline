import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { randomInt } from 'node:crypto';
import request from 'supertest';
import { beforeAll, afterAll, describe, it, expect, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { UserModel } from '../src/models/User.js';
import { BookingModel, SampleModel, MedicalReportModel } from '../src/models/Operations.js';
import {
  CustomerAccountModel,
  CustomerAddressModel,
  CustomerPatientModel,
  CollectionSlotModel,
  CustomerPaymentModel,
} from '../src/models/CustomerBooking.js';
import { StateModel, CityModel, ServiceAreaModel } from '../src/models/Location.js';
import { LaboratoryModel, CollectionAgentModel } from '../src/models/Partner.js';
import { CompensationRuleModel, EarningTransactionModel } from '../src/models/Earnings.js';
import { HealthPackageModel, TestModel } from '../src/models/Catalogue.js';

import { logger } from '../src/config/logger.js';
import { smartping } from '../src/services/smartping.js';

describe.runIf(process.env.PATHLINE_TEST_MONGO)(
  'Connected customer and operational workflows',
  () => {
    const app = createApp();
    const api = request(app);

    const phone = '9198765432';
    const city = 'Dehradun',
      state = 'Uttarakhand',
      pincode = '248001';
    const lab = new mongoose.Types.ObjectId();
    const otherLab = new mongoose.Types.ObjectId();
    const agent = new mongoose.Types.ObjectId();
    const test = new mongoose.Types.ObjectId();
    const address = new mongoose.Types.ObjectId();
    const patient = new mongoose.Types.ObjectId();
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
      return jwt.sign(
        { ...user, userId: String(insertedId), email: 'staff@example.test' },
        env.JWT_ACCESS_SECRET,
        { audience: portalScope, expiresIn: '10m' },
      );
    };

    beforeAll(async () => {
      const uri = process.env.PATHLINE_TEST_MONGO!;
      if (!/^mongodb:\/\/127\.0\.0\.1:\d+\/pathline_test_\d+/.test(uri) || env.NODE_ENV !== 'test')
        throw new Error('Local database required');
      await mongoose.connect(uri);
      logger.level = 'error';
      let code = '';
      vi.spyOn(smartping, 'submit').mockImplementation(async (msg) => {
        code = msg.code;
        return { accepted: true };
      });
      await post('', 'auth/send-otp', { phone }).expect(200);
      const login = await post('', 'auth/verify-otp', { phone, code }).expect(200);
      customer = login.body.data.accessToken;
      await get(customer, 'auth/me').expect(200);
      const account = await CustomerAccountModel.findOneAndUpdate(
        { phone },
        { $set: { fullName: 'Test Patient' } },
      ).orFail();
      const customerId = account._id;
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
      await ServiceAreaModel.create({ cityId: c._id, state, cityName: city, pincode, homeCollectionAvailable: true });
      await CustomerAddressModel.collection.insertOne({
        _id: address,
        customerId,
        ...region,
        isActive: true,
        street: 'Test street',
      });
      await CustomerPatientModel.collection.insertOne({
        _id: patient,
        customerId,
        fullName: 'Test Patient',
        relationship: 'Self',
        dateOfBirth: new Date('1990-01-01'),
        gender: 'Other',
        isActive: true,
      });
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
        capacity: 10,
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
      laboratory = await staff('laboratory', 'LAB_OWNER', { laboratoryId: lab });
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
      vi.restoreAllMocks();
      await mongoose.disconnect();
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
    it.each(['HOME', 'LAB_VISIT'])(
      'checks out %s and delivers an authorized file only to its owner',
      async (method) => {
        const key = 'isolated-' + method;
        const order = await checkout(method, key).expect(201);
        const booking = order.body.data.bookings[0];
        const id = booking._id;
        expect(booking.status).toBe('CONFIRMED');
        expect(booking.totalPaise).toBe(method === 'HOME' ? 11000 : 10000);
        expect((await CustomerPaymentModel.findOne({ bookingId: id }).orFail()).amountPaise).toBe(
          booking.totalPaise,
        );
        await checkout(method, key).expect(200);
        await get(outsider, 'customer/bookings/' + id).expect(404);
        for (const token of [admin, global]) await get(token, 'admin/bookings/' + id).expect(200);
        const decision = 'laboratory/bookings/' + id + '/decision';
        await post(wrongLab, decision, { decision: 'ACCEPT' }).expect(404);
        await post(laboratory, decision, { decision: 'ACCEPT' }).expect(200);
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
          await post(collector, assignment + '/accept').expect(200);
          for (const nextStatus of ['AGENT_EN_ROUTE', 'AGENT_ARRIVED'])
            await post(collector, assignment + '/status', { nextStatus }).expect(200);
          await post(collector, assignment + '/status', { nextStatus: 'PATIENT_VERIFIED' }).expect(
            400,
          );
          const reveal = await post(customer, 'customer/collection-pin/reveal').expect(200);
          await post(collector, assignment + '/verify-pin', { pin: reveal.body.data.pin }).expect(
            200,
          );
          await post(collector, assignment + '/collect', {
            containerType: 'Test tube',
            fastingConfirmed: true,
            quantityMl: 2,
          }).expect(200);
          const transit = await post(collector, assignment + '/status', { nextStatus: 'SAMPLE_IN_TRANSIT' });
          expect(transit.status, transit.body.error?.message).toBe(200);
        }
        const sample = await SampleModel.findOne({ bookingId: id }).orFail();
        const custody = 'laboratory/samples/' + sample._id + '/custody';
        await post(laboratory, custody, { action: 'ACCEPT' }).expect(409);
        for (const action of ['RECEIVE', 'ACCEPT'])
          await post(laboratory, custody, { action }).expect(200);
        if (method === 'HOME')
          expect(
            (await EarningTransactionModel.findOne({ bookingId: id }).orFail()).totalPaise,
          ).toBe(4000);
        const report = await MedicalReportModel.findOne({
          bookingNumber: booking.bookingNumber,
        }).orFail();
        const path = 'laboratory/reports/' + report._id;
        const download = 'customer/reports/' + report._id;
        await get(customer, download).expect(404);
        await post(laboratory, path + '/publish').expect(409);
        const file = Buffer.from('%PDF-1.4\n% isolated non-clinical download test\n%%EOF');
        await post(laboratory, path + '/upload', {
          fileName: 'transport.pdf',
          contentBase64: file.toString('base64'),
        }).expect(200);
        await post(laboratory, path + '/review', { decision: 'APPROVE' }).expect(200);
        await post(laboratory, path + '/review', { decision: 'PUBLISH' }).expect(200);
        await get(outsider, download + '/download').expect(404);
        const pdf = await get(customer, download + '/download').expect(200);
        expect(pdf.body).toEqual(file);
        expect((await get(customer, 'customer/bookings/' + id)).body.data.status).toBe('COMPLETED');
      },
    );
    it('uses published package pricing and rejects fixtures and unauthorized patients', async () => {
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
      await HealthPackageModel.collection.updateOne({ _id: pkg }, { $set: { isFixture: true } });
      await checkout('HOME', 'fixture-check', { items: [item] }).expect(400);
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
      await checkout('HOME', key, { paymentMethod: 'ONLINE' }).expect(503);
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
      await update(data).expect(200);
      await update(data).expect(409);
    });
  },
);
