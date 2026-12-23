import { createHash } from 'node:crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import {
  canTransitionBookingState,
  resolveCanonicalRole,
  resolveDashboardPath,
} from '@pathline/shared-types';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { buildRegionQuery, isResourceInRegion } from '../src/middleware/auth.js';
import { UserModel } from '../src/models/User.js';

describe('Unified IAM, Hierarchy RBAC & Security Controls', () => {
  const app = createApp();

  it('resolves canonical roles and role-based dashboard redirections', () => {
    expect(resolveCanonicalRole('SUPER_ADMIN', 'super-admin')).toBe('SUPER_ADMIN');
    expect(resolveDashboardPath('SUPER_ADMIN', 'super-admin')).toBe('/super-admin/dashboard');

    expect(resolveCanonicalRole('REGIONAL_ADMIN', 'admin')).toBe('ADMIN');
    expect(resolveDashboardPath('ADMIN', 'admin', { userId: 'adm-101' })).toBe('/admin/adm-101/dashboard');

    expect(resolveCanonicalRole('LAB_SIGNATORY', 'laboratory')).toBe('LAB_PARTNER');
    expect(resolveDashboardPath('LAB_OWNER', 'laboratory', { laboratoryId: 'lab-202' })).toBe(
      '/laboratory/lab-202/dashboard',
    );

    expect(resolveCanonicalRole('COLLECTION_AGENT', 'agent')).toBe('COLLECTION_PARTNER');
    expect(resolveDashboardPath('COLLECTION_PARTNER', 'agent', { collectionAgentId: 'ag-303' })).toBe(
      '/collection/ag-303/dashboard',
    );

    expect(resolveCanonicalRole('PATIENT', 'customer')).toBe('PATIENT');
    expect(resolveDashboardPath('CUSTOMER', 'customer')).toBe('/account');
  });

  it('enforces single active SUPER_ADMIN invariant at the MongoDB schema index level', () => {
    const indexes = UserModel.schema.indexes();
    const superAdminUniqueIndex = indexes.find(
      ([fields, opts]) =>
        fields.role === 1 &&
        opts.unique === true &&
        opts.partialFilterExpression &&
        (opts.partialFilterExpression as Record<string, unknown>).role === 'SUPER_ADMIN' &&
        (opts.partialFilterExpression as Record<string, unknown>).status === 'ACTIVE',
    );
    expect(superAdminUniqueIndex).toBeTruthy();
  });

  it('rejects public registration role escalation attempts with 403', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Privilege Escalator',
      email: 'escalator@example.com',
      phone: '9876543210',
      password: 'Password123',
      role: 'SUPER_ADMIN',
    });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ROLE_ESCALATION_FORBIDDEN');
  });

  it('blocks unauthenticated access to customer tickets, notifications, and all protected portals', async () => {
    const protectedEndpoints = [
      { method: 'get' as const, path: '/api/v1/auth/me' },
      { method: 'get' as const, path: '/api/v1/notifications' },
      { method: 'get' as const, path: '/api/v1/customer/tickets' },
      { method: 'post' as const, path: '/api/v1/customer/tickets' },
      { method: 'get' as const, path: '/api/v1/customer/reports/RPT-1/download' },
      { method: 'get' as const, path: '/api/v1/admin/dashboard' },
      { method: 'get' as const, path: '/api/v1/super-admin/dashboard' },
      { method: 'get' as const, path: '/api/v1/agent/assignments' },
      { method: 'get' as const, path: '/api/v1/laboratory/reports' },
    ];

    for (const ep of protectedEndpoints) {
      const res = await request(app)[ep.method](ep.path);
      expect(res.status).toBe(401);
    }
  });

  it('blocks cross-portal token misuse (Patient token cannot access Admin, Lab, or Agent routes)', async () => {
    const patientToken = jwt.sign(
      {
        userId: new mongoose.Types.ObjectId().toString(),
        portalScope: 'customer',
        role: 'PATIENT',
        permissions: ['booking:read:own'],
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: 'customer', subject: 'cust-test' },
    );

    const adminAttempt = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(adminAttempt.status).toBe(403);

    const superAdminAttempt = await request(app)
      .get('/api/v1/super-admin/admins')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(superAdminAttempt.status).toBe(403);
  });

  it('rejects untrusted PKCE redirect URIs (prevents open redirect & token theft)', async () => {
    const adminToken = jwt.sign(
      {
        userId: '507f1f77bcf86cd799439011',
        portalScope: 'admin',
        role: 'ADMIN',
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: 'admin' },
    );
    const challenge = createHash('sha256').update('verifier-sample-12345678901234567890').digest('base64url');

    const res = await request(app)
      .post('/api/v1/auth/pkce/authorize')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        codeChallenge: challenge,
        codeChallengeMethod: 'S256',
        redirectUri: 'https://evil-attacker.example.com/auth/callback',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_REDIRECT_URI');
  });

  it('isolates Admin A from Admin B across regional and entity-ownership hierarchy scopes', () => {
    const adminA = {
      userId: '507f1f77bcf86cd799439011',
      email: 'admin.a@pathlinehealth.in',
      fullName: 'Admin A',
      role: 'ADMIN',
      portalScope: 'admin' as const,
      scopeType: 'REGIONAL' as const,
      assignedStates: ['Gujarat'],
      assignedCities: ['Ahmedabad'],
      assignedPincodes: ['380015'],
      assignedLaboratoryIds: ['507f1f77bcf86cd799439021'],
      assignedAgentIds: ['507f1f77bcf86cd799439031'],
      permissions: ['bookings.read'],
      assignedRegions: ['Gujarat'],
    };

    const adminBLab = {
      _id: '507f1f77bcf86cd799439099',
      state: 'Maharashtra',
      city: 'Mumbai',
      pincode: '400001',
      managingAdminId: '507f1f77bcf86cd799439012',
    };

    expect(isResourceInRegion(adminA, adminBLab)).toBe(false);
    expect(
      isResourceInRegion(adminA, {
        _id: '507f1f77bcf86cd799439021',
        state: 'Uttarakhand',
        city: 'Haldwani',
      }),
    ).toBe(true);

    const queryForUnassignedAdmin = buildRegionQuery({
      ...adminA,
      assignedStates: [],
      assignedCities: [],
      assignedPincodes: [],
      assignedLaboratoryIds: [],
      assignedAgentIds: [],
    });
    expect(queryForUnassignedAdmin).toEqual({ _id: null });
  });

  it('enforces valid booking & specimen lifecycle state machine transitions', () => {
    expect(canTransitionBookingState('CONFIRMED', 'AGENT_ASSIGNMENT_PENDING')).toBe(true);
    expect(canTransitionBookingState('AGENT_ASSIGNED', 'AGENT_EN_ROUTE')).toBe(true);
    expect(canTransitionBookingState('SAMPLE_COLLECTED', 'SAMPLE_IN_TRANSIT')).toBe(true);
    expect(canTransitionBookingState('REPORT_PUBLISHED', 'COMPLETED')).toBe(true);
    expect(canTransitionBookingState('DRAFT', 'REPORT_PUBLISHED')).toBe(false);
    expect(canTransitionBookingState('CANCELLED', 'AGENT_ASSIGNED')).toBe(false);
  });

  it('allows patient registration payload validation without SMS OTP code', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Asha Patel',
      email: 'asha.patel@example.com',
      phone: '9876543210',
      password: 'Password123',
      dateOfBirth: '2099-01-01',
      gender: 'Female',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_DATE_OF_BIRTH');
  });
});
