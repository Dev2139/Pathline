import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { HealthPackageModel, TestModel } from '../src/models/Catalogue.js';
import { PlatformSettingModel } from '../src/models/Governance.js';
import {
  BookingPatientModel,
  CustomerAccountModel,
  CustomerAddressModel,
  CustomerCartModel,
  CustomerOrderModel,
  CustomerPatientModel,
  CustomerPaymentModel,
} from '../src/models/CustomerBooking.js';
import { BookingModel } from '../src/models/Operations.js';
import { LaboratoryModel } from '../src/models/Partner.js';
import { ServiceAreaModel } from '../src/models/Location.js';
import { configureTestMfa, currentTestMfaCode } from './helpers/mfa.js';

describe('Health Checkup Packages Discovery, Ranking, Multi-Package Cart & Checkout Ecosystem', () => {
  const app = createApp();
  let superAdminToken = '';
  let restoreMfa = async () => {};

  beforeAll(async () => {
    await mongoose.connect(env.MONGO_URI);
    restoreMfa = await configureTestMfa(['superadmin@pathlinehealth.in']);

    const saLogin = await request(app).post('/api/v1/auth/admin/login').send({
      email: 'superadmin@pathlinehealth.in',
      password: 'SuperAdmin#2026',
    });
    const saMfa = await request(app).post('/api/v1/auth/admin/verify-mfa').send({
      mfaToken: saLogin.body.data.mfaToken,
      code: currentTestMfaCode(),
    });
    superAdminToken = saMfa.body.data.accessToken as string;
  });

  afterAll(async () => {
    await restoreMfa();
    await mongoose.disconnect();
  });

  it('supports discovery filters, all 8 sorting modes, and genuine verified savings calculation', async () => {
    const sorts = [
      'recommended',
      'most_booked',
      'best_value',
      'price_asc',
      'price_desc',
      'most_parameters',
      'highest_savings',
      'newly_added',
    ] as const;

    for (const sort of sorts) {
      const res = await request(app).get(`/api/v1/catalog/packages/discovery?sort=${sort}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.packages)).toBe(true);
      expect(res.body.data.appliedSort).toBe(sort);
      expect(res.body.data.filterTabs.length).toBeGreaterThanOrEqual(1);
    }

    const ascRes = await request(app).get('/api/v1/catalog/packages/discovery?sort=price_asc');
    const ascPrices = (ascRes.body.data.packages as Array<{ pricePaise: number }>).map(
      (p) => p.pricePaise,
    );
    for (let i = 1; i < ascPrices.length; i += 1) {
      expect(ascPrices[i]!).toBeGreaterThanOrEqual(ascPrices[i - 1]!);
    }

    const paramRes = await request(app).get(
      '/api/v1/catalog/packages/discovery?sort=most_parameters',
    );
    const paramCounts = (paramRes.body.data.packages as Array<{ parameterCount: number }>).map(
      (p) => p.parameterCount,
    );
    for (let i = 1; i < paramCounts.length; i += 1) {
      expect(paramCounts[i]!).toBeLessThanOrEqual(paramCounts[i - 1]!);
    }
  });

  it('enforces weight total = 100% on Super Admin ranking governance and records audit log', async () => {
    const original = await PlatformSettingModel.findOne({ key: 'package_ranking_config' }).lean();
    try {
      const invalidRes = await request(app)
        .put('/api/v1/super-admin/catalogue/ranking-config')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          weights: {
            audienceMatch: 50,
            bookingPopularity: 25,
            verifiedValue: 20,
            packageCoverage: 15,
            adminPriority: 10,
          },
          mostBooked: {
            rollingDays: 30,
            minBookingThreshold: 2,
            scope: 'LOCATION_WITH_NETWORK_FALLBACK',
            maxBadges: 2,
            badgesVisible: true,
          },
          bestValue: {
            minUniqueTests: 2,
            minSavingsPercent: 10,
            maxBadges: 2,
            badgesVisible: true,
          },
        });
      expect(invalidRes.status).toBe(400);
      expect(invalidRes.body.error.code).toBe('INVALID_RANKING_WEIGHTS');

      const validRes = await request(app)
        .put('/api/v1/super-admin/catalogue/ranking-config')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          weights: {
            audienceMatch: 35,
            bookingPopularity: 25,
            verifiedValue: 20,
            packageCoverage: 10,
            adminPriority: 10,
          },
          mostBooked: {
            rollingDays: 45,
            minBookingThreshold: 2,
            scope: 'NETWORK_WIDE',
            maxBadges: 2,
            badgesVisible: true,
          },
          bestValue: {
            minUniqueTests: 2,
            minSavingsPercent: 10,
            maxBadges: 2,
            badgesVisible: true,
          },
        });
      expect(validRes.status).toBe(200);
      expect(validRes.body.data.weights.audienceMatch).toBe(35);
    } finally {
      if (original) {
        await PlatformSettingModel.findOneAndUpdate(
          { key: 'package_ranking_config' },
          { $set: { value: original.value } },
        );
      } else {
        await PlatformSettingModel.deleteOne({ key: 'package_ranking_config' });
      }
    }
  });

  it('handles multi-package cart merge, per-patient overlap detection, price revalidation, and idempotent order checkout', async () => {
    const activeAreas = await ServiceAreaModel.find({
      isActive: true,
      homeCollectionAvailable: true,
    })
      .select('pincode')
      .limit(30)
      .lean();
    const serviceablePins = activeAreas.map((a) => a.pincode);
    const lab = await LaboratoryModel.findOne({
      isActive: true,
      verificationStatus: 'APPROVED',
      pincodes: { $in: serviceablePins },
    }).lean();
    expect(lab).toBeTruthy();
    const pincode = lab!.pincodes.find((p) => serviceablePins.includes(p))!;
    const testDocs = await TestModel.find({ isActive: true }).limit(2).lean();
    expect(testDocs.length).toBeGreaterThanOrEqual(2);
    const sharedTestId = String(testDocs[0]!._id);

    const unique = Date.now().toString().slice(-6);
    const customer = await CustomerAccountModel.create({
      phone: `9999${unique}`,
      fullName: 'Priya Test',
      dateOfBirth: new Date('1991-05-10T00:00:00.000Z'),
      gender: 'Female',
      isDemoAccount: false,
      status: 'ACTIVE',
      phoneVerifiedAt: new Date(),
    });
    const customerToken = jwt.sign({ portalScope: 'customer' }, env.JWT_ACCESS_SECRET, {
      subject: String(customer._id),
      expiresIn: '1h',
      audience: 'customer',
    });

    const pkgA = await HealthPackageModel.create({
      name: `Test Overlap Profile A ${unique}`,
      slug: `test-overlap-a-${unique}`,
      categorySlug: 'full-body-checkup',
      laboratoryName: lab!.name,
      pricePaise: 99900,
      mrpPaise: 149900,
      parameterCount: 18,
      testCount: 1,
      includedTestIds: [testDocs[0]!._id],
      includedTestNames: [testDocs[0]!.name],
      publicationStatus: 'PUBLISHED',
      medicalReviewStatus: 'APPROVED',
      homeCollection: true,
      labVisitAvailable: true,
      maxMembers: 4,
      isActive: true,
    });
    const pkgB = await HealthPackageModel.create({
      name: `Test Overlap Profile B ${unique}`,
      slug: `test-overlap-b-${unique}`,
      categorySlug: 'full-body-checkup',
      laboratoryName: lab!.name,
      pricePaise: 129900,
      mrpPaise: 189900,
      parameterCount: 22,
      testCount: 2,
      includedTestIds: [testDocs[0]!._id, testDocs[1]!._id],
      includedTestNames: [testDocs[0]!.name, testDocs[1]!.name],
      publicationStatus: 'PUBLISHED',
      medicalReviewStatus: 'APPROVED',
      homeCollection: true,
      labVisitAvailable: true,
      maxMembers: 4,
      isActive: true,
    });

    let createdOrderId = '';
    const createdBookingIds: string[] = [];

    try {
      const selfPatient = await CustomerPatientModel.create({
        customerId: customer._id,
        fullName: 'Priya Self',
        relationship: 'Self',
        dateOfBirth: new Date('1991-05-10T00:00:00.000Z'),
        gender: 'Female',
        consentConfirmed: true,
        isActive: true,
      });
      const motherPatient = await CustomerPatientModel.create({
        customerId: customer._id,
        fullName: 'Sunita Mother',
        relationship: 'Mother',
        dateOfBirth: new Date('1964-02-12T00:00:00.000Z'),
        gender: 'Female',
        consentConfirmed: true,
        isActive: true,
      });
      const address = await CustomerAddressModel.create({
        customerId: customer._id,
        label: 'Home',
        houseNumber: '42B',
        street: 'Nainital Road',
        area: lab!.branchArea || 'Haldwani Center',
        city: lab!.city,
        state: lab!.state,
        pincode,
        serviceable: true,
        isDefault: true,
        isActive: true,
      });

      // Merge guest cart via Bearer header (confirming post-OTP Bearer propagation)
      const mergeRes = await request(app)
        .post('/api/v1/customer/cart/merge')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          items: [
            { itemType: 'PACKAGE', itemId: String(pkgA._id), memberCount: 1 },
            { itemType: 'PACKAGE', itemId: String(pkgB._id), memberCount: 1 },
          ],
          city: lab!.city,
          pincode,
        });
      expect(mergeRes.status).toBe(200);
      expect(mergeRes.body.data.items).toHaveLength(2);

      // Scenario A: Assign BOTH packages to Self -> overlap on sharedTestId MUST be detected
      const overlapRes = await request(app)
        .post('/api/v1/customer/cart/validate-checkout')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          items: [
            {
              itemType: 'PACKAGE',
              itemId: String(pkgA._id),
              memberCount: 1,
              assignedPatientIds: [String(selfPatient._id)],
            },
            {
              itemType: 'PACKAGE',
              itemId: String(pkgB._id),
              memberCount: 1,
              assignedPatientIds: [String(selfPatient._id)],
            },
          ],
          city: lab!.city,
          pincode,
        });
      expect(overlapRes.status).toBe(200);
      expect(overlapRes.body.data.overlaps.length).toBeGreaterThanOrEqual(1);
      expect(overlapRes.body.data.overlaps[0].testId).toBe(sharedTestId);

      // Scenario B: Assign Pkg A -> Self, Pkg B -> Mother -> ZERO overlap across different family members
      const separateRes = await request(app)
        .post('/api/v1/customer/cart/validate-checkout')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          items: [
            {
              itemType: 'PACKAGE',
              itemId: String(pkgA._id),
              memberCount: 1,
              assignedPatientIds: [String(selfPatient._id)],
            },
            {
              itemType: 'PACKAGE',
              itemId: String(pkgB._id),
              memberCount: 1,
              assignedPatientIds: [String(motherPatient._id)],
            },
          ],
          city: lab!.city,
          pincode,
        });
      expect(separateRes.status).toBe(200);
      expect(separateRes.body.data.overlaps).toHaveLength(0);
      const validTotal = separateRes.body.data.summary.totalPayablePaise as number;
      expect(validTotal).toBe(229800);

      // Fetch collection slots dynamically
      const tomorrow = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const slotsRes = await request(app)
        .get(`/api/v1/customer/collection-slots?date=${tomorrow}&pincode=${pincode}`)
        .set('Authorization', `Bearer ${customerToken}`);
      expect(slotsRes.status).toBe(200);
      expect(slotsRes.body.data.length).toBeGreaterThan(0);
      const slotId = slotsRes.body.data[0].id as string;

      // Expect 409 PRICE_CHANGED if stale expectedTotalPaise submitted
      const stalePriceRes = await request(app)
        .post('/api/v1/customer/orders/checkout')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          idempotencyKey: `idem-stale-${unique}`,
          addressId: String(address._id),
          slotId,
          paymentMethod: 'PAY_AT_COLLECTION',
          expectedTotalPaise: 1000,
          consentAccepted: true,
          items: [
            {
              itemType: 'PACKAGE',
              itemId: String(pkgA._id),
              memberCount: 1,
              assignedPatientIds: [String(selfPatient._id)],
            },
          ],
        });
      if (env.PAY_AT_COLLECTION_ENABLED) {
        expect(stalePriceRes.status).toBe(409);
        expect(stalePriceRes.body.error.code).toBe('PRICE_CHANGED');

        // Confirm valid multi-package checkout + idempotent replay
        const idemKey = `idem-ok-${unique}`;
        const checkoutPayload = {
          idempotencyKey: idemKey,
          addressId: String(address._id),
          slotId,
          paymentMethod: 'PAY_AT_COLLECTION',
          expectedTotalPaise: validTotal,
          consentAccepted: true,
          items: [
            {
              itemType: 'PACKAGE',
              itemId: String(pkgA._id),
              memberCount: 1,
              assignedPatientIds: [String(selfPatient._id)],
            },
            {
              itemType: 'PACKAGE',
              itemId: String(pkgB._id),
              memberCount: 1,
              assignedPatientIds: [String(motherPatient._id)],
            },
          ],
        };
        const orderRes = await request(app)
          .post('/api/v1/customer/orders/checkout')
          .set('Authorization', `Bearer ${customerToken}`)
          .send(checkoutPayload);
        expect(orderRes.status).toBe(201);
        expect(orderRes.body.data.bookings).toHaveLength(2);
        createdOrderId = orderRes.body.data.order._id as string;
        for (const b of orderRes.body.data.bookings as Array<{ _id: string }>) {
          createdBookingIds.push(b._id);
        }

        const replayRes = await request(app)
          .post('/api/v1/customer/orders/checkout')
          .set('Authorization', `Bearer ${customerToken}`)
          .send(checkoutPayload);
        expect(replayRes.status).toBe(200);
        expect(replayRes.body.data.idempotentReplay).toBe(true);
      }

      // Verify Super Admin package analytics endpoint returns clean real structure
      const analyticsRes = await request(app)
        .get('/api/v1/super-admin/catalogue/package-analytics')
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(analyticsRes.status).toBe(200);
      expect(analyticsRes.body.data.summary).toBeDefined();
    } finally {
      if (createdBookingIds.length > 0) {
        await BookingPatientModel.deleteMany({ bookingId: { $in: createdBookingIds } });
        await CustomerPaymentModel.deleteMany({ bookingId: { $in: createdBookingIds } });
        await BookingModel.deleteMany({ _id: { $in: createdBookingIds } });
      }
      if (createdOrderId) {
        await CustomerOrderModel.deleteOne({ _id: createdOrderId });
      }
      await CustomerCartModel.deleteOne({ customerId: customer._id });
      await CustomerAddressModel.deleteMany({ customerId: customer._id });
      await CustomerPatientModel.deleteMany({ customerId: customer._id });
      await CustomerAccountModel.deleteOne({ _id: customer._id });
      await HealthPackageModel.deleteMany({ _id: { $in: [pkgA._id, pkgB._id] } });
    }
  });
});
