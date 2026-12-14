import { beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

vi.mock('../src/config/env.js', async () => {
  const actual = await vi.importActual<typeof import('../src/config/env.js')>(
    '../src/config/env.js',
  );
  return {
    ...actual,
    env: { ...actual.env, OTP_DEMO_MODE: true, OTP_DEMO_PHONE: '0000000000' },
  };
});

describe('Reserved demo customer OTP', () => {
  let app: ReturnType<typeof import('../src/app.js').createApp>;

  beforeAll(async () => {
    const { createApp } = await import('../src/app.js');
    app = createApp();
  });

  it('advertises only the fictional demo phone and no OTP secret', async () => {
    const response = await request(app).get('/api/v1/auth/otp-mode');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ demoMode: true, demoPhone: '0000000000' });
    expect(response.body.data).not.toHaveProperty('code');
  });

  it('rejects OTP requests for every other phone without attempting SMS delivery', async () => {
    const response = await request(app)
      .post('/api/v1/auth/send-otp')
      .send({ phone: '9876543210' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('DEMO_PHONE_REQUIRED');
  });

  it('rejects verification for every other phone', async () => {
    const response = await request(app)
      .post('/api/v1/auth/verify-otp')
      .send({ phone: '9876543210', code: '123456' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('DEMO_PHONE_REQUIRED');
  });
});
