import {prepareFranchiseCoverage} from './helpers/franchiseCoverage.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { TestModel } from '../src/models/Catalogue.js';
import { configureTestMfa, currentTestMfaCode } from './helpers/mfa.js';

describe('Cross-portal MongoDB sync (Admin <-> Customer)', () => {
  const app = createApp();
  let superAdminToken = '';
  let fixtureCode = '';
  let restoreMfa = async () => {};

  beforeAll(async () => {
    await mongoose.connect(env.MONGO_URI);
    await prepareFranchiseCoverage();
    restoreMfa = await configureTestMfa(['superadmin@pathlinehealth.in']);
    const loginRes = await request(app).post('/api/v1/auth/admin/login').send({
      email: 'superadmin@pathlinehealth.in',
      password: 'SuperAdmin#2026',
    });
    const mfaRes = await request(app).post('/api/v1/auth/admin/verify-mfa').send({
      mfaToken: loginRes.body.data.mfaToken,
      code: currentTestMfaCode(),
    });
    superAdminToken = mfaRes.body.data.accessToken as string;
  });

  afterAll(async () => {
    if (fixtureCode) await TestModel.deleteOne({code:fixtureCode,name:'Sync Test '+fixtureCode});
    await restoreMfa();
    await mongoose.disconnect();
  });

  it('Admin creates a test in MongoDB and Customer /catalog/tests immediately returns it', async () => {
    const code = `SYNC-${Date.now().toString().slice(-4)}`;
    const createRes = await request(app)
      .post('/api/v1/admin/catalogue/tests')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        code,
        name: `Sync Test ${code}`,
        diagnosticBrand: 'Catalogue Integration',
        categorySlug: 'thyroid-disorders',
        reportTurnaroundHours: 6,
        sampleType: 'Serum (2 ml)',
        parameterCount: 3,
        mrpPaise: 50000,
        pricePaise: 39900,
      });
    expect(createRes.status).toBe(201);
    fixtureCode = code;

    const customerRes = await request(app).get('/api/v1/catalog/tests');
    expect(customerRes.status).toBe(200);
    expect((customerRes.body.data as Array<{ code: string }>).some((t) => t.code === code)).toBe(
      true,
    );
  });

  it('Rejects the unverified legacy customer booking endpoint', async () => {
    const bkRes = await request(app)
      .post('/api/v1/customer/bookings')
      .send({
        customerName: 'Sync Customer',
        patientName: 'Sync Patient',
        state: 'Gujarat',
        city: 'Ahmedabad',
        pincode: '380015',
        addressSummary: 'Satellite, Ahmedabad',
        laboratoryName: 'Kaveri Pathology Lab (Demo)',
        testsSummary: ['Complete Blood Count (CBC)'],
        appointmentDate: '2026-12-11',
        appointmentSlot: '7:30 AM – 8:30 AM',
        totalPaise: 29900,
      });
    expect(bkRes.status).toBe(410);
    expect(bkRes.body.error.code).toBe('LEGACY_BOOKING_FLOW_DISABLED');
  });
});
