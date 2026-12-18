import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { smartping } from '../src/services/smartping.js';
import { CustomerAccountModel, OtpChallengeModel } from '../src/models/CustomerBooking.js';
import { env } from '../src/config/env.js';

const app = createApp();
const phone = '9876543210';
const base = '/api/v1/auth';
const send = (number: string, purpose = 'login') =>
  request(app)
    .post(base + '/send-otp')
    .send({ phone: number, purpose });
const verify = (number: string, code: string) =>
  request(app)
    .post(base + '/verify-otp')
    .send({ phone: number, code });

it('does not offer a demo session or accept reserved numbers', async () => {
  await request(app)
    .post(base + '/demo-session')
    .expect(404);
  await send('0000000000').expect(400);
});

it('fails closed without a documented provider', async () => {
  await expect(
    smartping.submit({ phone, purpose: 'login', code: '', signal: AbortSignal.timeout(100) }),
  ).rejects.toMatchObject({ code: 'OTP_PROVIDER_NOT_CONFIGURED' });
});

describe.runIf(process.env.PATHLINE_TEST_MONGO)('isolated OTP verification', () => {
  let delivered = '';
  beforeAll(async () => {
    const uri = process.env.PATHLINE_TEST_MONGO!;
    if (!/^mongodb:\/\/127\.0\.0\.1:\d+\/pathline_test_\d+/.test(uri) || env.NODE_ENV !== 'test')
      throw new Error('Local test database required');
    await mongoose.connect(uri);
    await OtpChallengeModel.init();
    vi.spyOn(smartping, 'submit').mockImplementation(async (message) => {
      delivered = message.code;
      return { accepted: true };
    });
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    await mongoose.disconnect();
  });

  it('registers only after purpose-bound verification and signs in the same customer once', async () => {
    const response = await send('+91 ' + phone, 'register').expect(200);
    expect(response.body.data).toEqual({ expiresInSeconds: 300, resendInSeconds: 60 });
    expect(delivered).toMatch(/^\d{6}$/);
    await verify(phone, delivered).expect(400);
    await request(app)
      .post(base + '/register')
      .send({
        phone,
        email: 'isolated@example.test',
        fullName: 'Isolated Test',
        code: delivered,
        password: 'LocalTestPass99',
        dateOfBirth: '1991-01-01',
      })
      .expect(201);
    await send(phone).expect(429);
    await OtpChallengeModel.updateOne({ phone }, { sentAt: new Date(Date.now() - 61000) });
    await send(phone).expect(200);
    const login = await verify(phone, delivered).expect(200);
    expect(login.headers['set-cookie']).toBeTruthy();
    await verify(phone, delivered).expect(400);
    expect(await CustomerAccountModel.countDocuments({ phone })).toBe(1);
  });

  it('blocks incorrect, exhausted, expired and replaced codes', async () => {
    const number = '9876543211';
    await send(number).expect(200);
    const original = delivered;
    for (let i = 0; i < 5; i++) await verify(number, '000000').expect(400);
    await verify(number, delivered).expect(429);
    await OtpChallengeModel.updateOne({ phone: number }, { sentAt: new Date(Date.now() - 61000) });
    await request(app)
      .post(base + '/resend-otp')
      .send({ phone: number })
      .expect(200);
    if (original !== delivered) await verify(number, original).expect(400);
    await OtpChallengeModel.updateOne({ phone: number }, { validUntil: new Date(0) });
    await verify(number, delivered).expect(400);
  });

  it('rejects provider failure and serializes concurrent requests', async () => {
    const number = '9876543212';
    vi.mocked(smartping.submit).mockResolvedValueOnce({ accepted: false });
    const responses = await Promise.all([send(number), send(number)]);
    expect(responses.map((r) => r.status).sort()).toEqual([429, 502]);
    expect(await OtpChallengeModel.exists({ phone: number, accepted: true })).toBeNull();
  });

  it('throttles one source across distinct numbers and returns JSON', async () => {
    for (let n = 0; n < 11; n++) {
      const res = await send(String(9876543300 + n));
      if (res.status === 429) {
        expect(res.body.success).toBe(false);
        expect(res.headers['content-type']).toContain('application/json');
        return;
      }
    }
    throw new Error('Expected IP throttle');
  });
});
