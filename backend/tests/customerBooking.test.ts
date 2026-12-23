import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { CustomerAccountModel, CustomerOrderModel } from '../src/models/CustomerBooking.js';
import { StateModel } from '../src/models/Location.js';
import { LaboratoryModel } from '../src/models/Partner.js';
import { findEligibleFranchiseLabs, isStateOperational } from '../src/utils/franchiseCatalogue.js';

describe('Customer booking access controls', () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('does not create bookings through the unauthenticated legacy endpoint', async () => {
    const response = await request(app)
      .post('/api/v1/customer/bookings')
      .send({
        customerName: 'Untrusted Customer',
        patientName: 'Untrusted Patient',
        state: 'Gujarat',
        city: 'Ahmedabad',
        pincode: '380015',
        addressSummary: 'Untrusted address',
        laboratoryName: 'Unverified laboratory',
        testsSummary: ['Unverified test'],
        appointmentDate: '2027-01-01',
        appointmentSlot: '07:00-08:00',
        totalPaise: 100,
      });

    expect(response.status).toBe(410);
    expect(response.body.error.code).toBe('LEGACY_BOOKING_FLOW_DISABLED');
  });

  it.each([
    '/api/v1/customer/bookings',
    '/api/v1/customer/bookings/PL-2027-1000',
    '/api/v1/customer/reports',
    '/api/v1/customer/reports/RPT-2027-1000',
    '/api/v1/customer/patients',
    '/api/v1/customer/addresses',
  ])('requires a customer session for %s', async (path) => {
    const response = await request(app).get(path);
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('makes every area operational and falls back to active franchise labs for unmapped areas when TEST_UNIVERSAL_AREA_AVAILABILITY is enabled', async () => {
    expect(env.TEST_UNIVERSAL_AREA_AVAILABILITY).toBe(true);
    expect(await isStateOperational('Uttarakhand')).toBe(true);

    vi.spyOn(StateModel, 'find').mockReturnValue({
      select: () => ({ lean: () => Promise.resolve([]) }),
    } as never);
    const demoLab = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Universal Testing Lab',
      city: 'Haldwani',
      state: 'Uttarakhand',
      businessModel: 'FRANCHISE',
      isActive: true,
      verificationStatus: 'APPROVED',
    };
    vi.spyOn(LaboratoryModel, 'find').mockReturnValue({
      sort: () => ({ limit: () => ({ lean: () => Promise.resolve([demoLab]) }) }),
    } as never);

    const labs = await findEligibleFranchiseLabs({ city: 'Betalghat', pincode: '263134' });
    expect(labs).toHaveLength(1);
    expect(labs[0]?.name).toBe('Universal Testing Lab');
  });

  it('supports demo online payment testing flag cleanly in checkout without gateway rejection', async () => {
    expect(env.DEMO_ONLINE_PAYMENT_ENABLED).toBe(true);
    const customerId = new mongoose.Types.ObjectId();
    vi.spyOn(CustomerAccountModel, 'findById').mockResolvedValue({
      _id: customerId,
      phone: '9876543210',
      status: 'ACTIVE',
      isDemoAccount: false,
    } as never);
    vi.spyOn(CustomerOrderModel, 'findOne').mockReturnValue({
      lean: () =>
        Promise.resolve({
          _id: new mongoose.Types.ObjectId(),
          orderNumber: 'ORD-DEMO-1',
          paymentMethod: 'ONLINE',
          paymentStatus: 'PAID',
          bookingIds: [],
        }),
    } as never);
    vi.spyOn(mongoose.Model, 'find').mockReturnValue({
      lean: () => Promise.resolve([]),
    } as never);

    const token = jwt.sign(
      { sub: String(customerId), customerAccountId: String(customerId), portalScope: 'customer', role: 'PATIENT' },
      env.JWT_ACCESS_SECRET,
      { audience: 'customer', expiresIn: '5m' },
    );
    const res = await request(app)
      .post('/api/v1/customer/orders/checkout')
      .set('Authorization', `Bearer ${token}`)
      .send({
        idempotencyKey: 'demo-online-idem-1',
        addressId: String(new mongoose.Types.ObjectId()),
        slotId: String(new mongoose.Types.ObjectId()),
        paymentMethod: 'ONLINE',
        consentAccepted: true,
        items: [
          {
            itemType: 'PACKAGE',
            itemId: String(new mongoose.Types.ObjectId()),
            memberCount: 1,
            assignedPatientIds: [String(new mongoose.Types.ObjectId())],
          },
        ],
      });

    expect(res.status).toBe(200);
    expect(res.body.data.order.paymentMethod).toBe('ONLINE');
    expect(res.body.data.order.paymentStatus).toBe('PAID');
  });
});
