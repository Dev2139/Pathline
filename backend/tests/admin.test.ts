import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { configureTestMfa, currentTestMfaCode } from './helpers/mfa.js';

describe('Admin & Super Admin API, RBAC, and MongoDB integration', () => {
  const app = createApp();
  let adminToken = '';
  let superAdminToken = '';
  let restoreMfa = async () => {};

  beforeAll(async () => {
    await mongoose.connect(env.MONGO_URI);
    restoreMfa = await configureTestMfa([
      'ops.admin@pathlinehealth.in',
      'superadmin@pathlinehealth.in',
    ]);
  });

  afterAll(async () => {
    await restoreMfa();
    await mongoose.disconnect();
  });

  it('rejects unauthenticated access to /api/v1/admin/dashboard with 401', async () => {
    const res = await request(app).get('/api/v1/admin/dashboard');
    expect(res.status).toBe(401);
  });

  it('authenticates Operations Admin with MFA and issues admin-scoped token', async () => {
    const loginRes = await request(app).post('/api/v1/auth/admin/login').send({
      email: 'ops.admin@pathlinehealth.in',
      password: 'OpsAdmin#2026',
      portal: 'admin',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.mfaRequired).toBe(true);

    const mfaRes = await request(app).post('/api/v1/auth/admin/verify-mfa').send({
      mfaToken: loginRes.body.data.mfaToken,
      code: currentTestMfaCode(),
      portal: 'admin',
    });
    expect(mfaRes.status).toBe(200);
    adminToken = mfaRes.body.data.accessToken;
    expect(adminToken).toBeTruthy();
  });

  it('blocks Admin token from accessing Super Admin endpoints (403 FORBIDDEN_PORTAL)', async () => {
    const res = await request(app)
      .get('/api/v1/super-admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(403);
  });

  it('returns report metadata without exposing private storageKey to Admin', async () => {
    const res = await request(app)
      .get('/api/v1/admin/reports')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    if (res.body.data.length > 0) {
      expect(res.body.data[0].storageKey).toBeUndefined();
    }
  });

  it('authenticates Super Admin with MFA and reads immutable audit logs', async () => {
    const loginRes = await request(app).post('/api/v1/auth/admin/login').send({
      email: 'superadmin@pathlinehealth.in',
      password: 'SuperAdmin#2026',
      portal: 'super-admin',
    });
    expect(loginRes.status).toBe(200);
    const mfaRes = await request(app).post('/api/v1/auth/admin/verify-mfa').send({
      mfaToken: loginRes.body.data.mfaToken,
      code: currentTestMfaCode(),
      portal: 'super-admin',
    });
    expect(mfaRes.status).toBe(200);
    superAdminToken = mfaRes.body.data.accessToken;

    const auditRes = await request(app)
      .get('/api/v1/super-admin/audit-logs')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(auditRes.status).toBe(200);
    expect(Array.isArray(auditRes.body.data)).toBe(true);
    expect(auditRes.body.data.length).toBeGreaterThan(0);
  });
});
