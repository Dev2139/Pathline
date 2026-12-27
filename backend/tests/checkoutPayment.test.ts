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

const gateway = vi.hoisted(() => ({ orderId: '', amount: 0, payer: undefined as string | undefined }));
vi.mock('../src/services/cashfreeService.js', async (original) => ({
  ...(await original<typeof import('../src/services/cashfreeService.js')>()),
  getCashfreeConfig: () => ({ available: true, configured: true, enabled: true, mode: 'sandbox' }),
  fetchCashfreeOrderStatus: async () => ({
    order_id: gateway.orderId,
    cf_order_id: 'cf-' + gateway.orderId,
    order_status: 'PAID',
    order_amount: gateway.amount / 100,
    order_currency: 'INR',
    customer_details: gateway.payer ? { customer_id: gateway.payer } : undefined,
  }),
}));

import { VerificationProofModel } from '../src/models/VerificationProof.js';

describe.runIf(process.env.PATHLINE_TEST_MONGO)(
  'Paid checkout',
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
      await mongoose.connect(uri, { dbName: 'pathline_test_checkout_' + Date.now() });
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
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    });

    const secondTest = new mongoose.Types.ObjectId();
    const item = (itemId: unknown) => ({
      itemType: 'TEST',
      itemId,
      memberCount: 1,
      assignedPatientIds: [patient],
      collectionMethod: 'HOME',
    });
    async function pay(orderId: string, items: object[], payer?: string) {
      const quote = await post(customer, 'customer/cart/validate-checkout', { items, pincode, city }).expect(200);
      Object.assign(gateway, { orderId, payer, amount: quote.body.data.summary.totalPayablePaise });
      return post(customer, 'customer/orders/checkout', {
        idempotencyKey: 'key-' + orderId + '-' + items.length,
        addressId: address,
        slotId: slot,
        paymentMethod: 'ONLINE',
        cashfreeOrderId: orderId,
        consentAccepted: true,
        items,
      });
    }

    it('creates one booking per item when a multi-item cart is paid once', async () => {
      await CustomerPaymentModel.syncIndexes();
      await TestModel.collection.insertOne({
        _id: secondTest,
        slug: 'isolated-two',
        code: 'ISOLATED-TWO',
        name: 'Second item',
        pricePaise: 20000,
        mrpPaise: 22000,
        collectionChargesPaise: 0,
        isActive: true,
        homeCollectionAvailable: true,
        labVisitAvailable: true,
        laboratoryId: lab,
        laboratoryName: 'Test Lab',
      });
      const response = await pay('ORDER-MULTI', [item(test), item(secondTest)]);
      expect(response.status, JSON.stringify(response.body)).toBe(201);
      expect(response.body.data.bookings).toHaveLength(2);
      const payments = await CustomerPaymentModel.find().sort({ _id: 1 }).lean();
      expect(payments.map((p) => p.gatewayOrderId)).toEqual(['ORDER-MULTI', 'ORDER-MULTI-2']);
    });

    it('refuses to use one payment for a second order', async () => {
      const response = await pay('ORDER-MULTI', [item(test)]);
      expect(response.status, JSON.stringify(response.body)).toBe(409);
      expect(response.body.error.code).toBe('PAYMENT_ALREADY_USED');
    });

    it('refuses a payment created by another customer', async () => {
      const response = await pay('ORDER-OTHER', [item(test)], String(new mongoose.Types.ObjectId()));
      expect(response.status, JSON.stringify(response.body)).toBe(403);
    });

    it('keeps the proof an agent submits instead of the patient OTP', async () => {
      const booking = await BookingModel.findOne().orFail();
      await BookingModel.collection.updateOne(
        { _id: booking._id },
        { $set: { status: 'AGENT_ARRIVED', assignedAgentId: agent } },
      );
      const dataUrl = 'data:image/png;base64,' + 'A'.repeat(80);
      const response = await post(collector, `agent/assignments/${booking._id}/verify-proof`, {
        proofType: 'PHOTO',
        dataUrl,
      });
      expect(response.status, JSON.stringify(response.body)).toBe(200);
      expect(await VerificationProofModel.findOne({ bookingId: booking._id }).lean())
        .toMatchObject({ proofType: 'PHOTO', dataUrl });
    });
  },
);
