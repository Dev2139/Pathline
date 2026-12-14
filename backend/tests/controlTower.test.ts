import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { configureTestMfa, currentTestMfaCode } from './helpers/mfa.js';

describe('Control Tower Regional Isolation, SLA Breaches & RBAC', () => {
  const app = createApp();
  let gujaratToken = '';
  let ahmedabadToken = '';
  let superAdminToken = '';
  let mumbaiBookingId = '';
  let ahmedabadBookingId = '';
  let restoreMfa = async () => {};

  async function loginMfa(email: string, password: string): Promise<string> {
    const loginRes = await request(app).post('/api/v1/auth/admin/login').send({ email, password });
    expect(loginRes.status).toBe(200);
    const mfaRes = await request(app).post('/api/v1/auth/admin/verify-mfa').send({
      mfaToken: loginRes.body.data.mfaToken,
      code: currentTestMfaCode(),
    });
    expect(mfaRes.status).toBe(200);
    return mfaRes.body.data.accessToken as string;
  }

  beforeAll(async () => {
    await mongoose.connect(env.MONGO_URI);
    restoreMfa = await configureTestMfa([
      'gujarat.admin@pathlinehealth.in',
      'ahmedabad.admin@pathlinehealth.in',
      'superadmin@pathlinehealth.in',
    ]);
    gujaratToken = await loginMfa('gujarat.admin@pathlinehealth.in', 'OpsAdmin#2026');
    ahmedabadToken = await loginMfa('ahmedabad.admin@pathlinehealth.in', 'OpsAdmin#2026');
    superAdminToken = await loginMfa('superadmin@pathlinehealth.in', 'SuperAdmin#2026');
  });

  afterAll(async () => {
    await restoreMfa();
    await mongoose.disconnect();
  });

  it('Scenario 1: Gujarat Admin sees Gujarat bookings only and never Maharashtra bookings', async () => {
    const res = await request(app)
      .get('/api/v1/admin/bookings')
      .set('Authorization', `Bearer ${gujaratToken}`);
    expect(res.status).toBe(200);
    const states = (res.body.data as Array<{ state: string }>).map((b) => b.state);
    expect(states.length).toBeGreaterThan(0);
    expect(states.every((s) => s === 'Gujarat')).toBe(true);
  });

  it('Scenario 2: Ahmedabad Admin sees Ahmedabad bookings only and never Surat bookings', async () => {
    const res = await request(app)
      .get('/api/v1/admin/bookings')
      .set('Authorization', `Bearer ${ahmedabadToken}`);
    expect(res.status).toBe(200);
    const bookings = res.body.data as Array<{
      _id: string;
      bookingNumber: string;
      city: string;
      status: string;
    }>;
    expect(bookings.length).toBeGreaterThan(0);
    expect(bookings.every((b) => b.city === 'Ahmedabad')).toBe(true);
    ahmedabadBookingId = (bookings.find((b) => b.bookingNumber === 'PL-2026-1043') ?? bookings[0])!
      ._id;
  });

  it('Scenario 3: Super Admin has global oversight across all states', async () => {
    const res = await request(app)
      .get('/api/v1/admin/bookings')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(res.status).toBe(200);
    const bookings = res.body.data as Array<{ _id: string; state: string }>;
    const states = new Set(bookings.map((b) => b.state));
    expect(states.has('Gujarat')).toBe(true);
    expect(states.has('Maharashtra')).toBe(true);
    mumbaiBookingId = bookings.find((b) => b.state === 'Maharashtra')!._id;
  });

  it('Scenario 4: Unauthorized direct booking ID access across regions returns 403 FORBIDDEN_REGION', async () => {
    const res = await request(app)
      .get(`/api/v1/admin/bookings/${mumbaiBookingId}`)
      .set('Authorization', `Bearer ${ahmedabadToken}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN_REGION');
  });

  it('Scenario 5: SLA breach endpoint returns Ahmedabad breached booking and matching phlebotomists', async () => {
    const slaRes = await request(app)
      .get('/api/v1/admin/sla-breaches')
      .set('Authorization', `Bearer ${ahmedabadToken}`);
    expect(slaRes.status).toBe(200);
    const breaches = slaRes.body.data as Array<{
      _id: string;
      city: string;
      elapsedMinutes: number;
    }>;
    expect(breaches.some((b) => b._id === ahmedabadBookingId && b.elapsedMinutes >= 10)).toBe(true);

    const matchRes = await request(app)
      .get(`/api/v1/admin/matching-phlebotomists?bookingId=${ahmedabadBookingId}`)
      .set('Authorization', `Bearer ${ahmedabadToken}`);
    expect(matchRes.status).toBe(200);
    expect(
      (matchRes.body.data as Array<{ agentType: string }>).every(
        (a) => a.agentType === 'PHLEBOTOMIST',
      ),
    ).toBe(true);
  });
});
