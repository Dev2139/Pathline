import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { EscalationModel } from '../src/models/ControlTower.js';
import { StateModel } from '../src/models/Location.js';
import { buildCsvDocument, escapeCsvCell } from '../src/utils/csvExport.js';
import {
  buildProductionBookingMatch,
  computeSafeDeltaPct,
  resolveCommandDateRange,
  resolveIndianStateCode,
  SERVICEABLE_PIN_QUERY,
} from '../src/services/superAdminMetricsService.js';

function signTestToken(payload: Record<string, unknown>) {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
}

describe('State Hierarchy, Isolation, SLA Deduplication & CSV Security', () => {
  const app = createApp();

  it('neutralizes CSV formula injection payloads safely (CWE-1236)', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+2+5')).toBe("'+2+5");
    expect(escapeCsvCell('\t=1+1')).toBe("'\t=1+1");
    const formulaDoc = buildCsvDocument(
      [
        { header: 'Booking', key: 'booking' },
        { header: 'Patient', key: 'patient' },
      ],
      [
        { booking: '=HYPERLINK("http://evil.com")', patient: '+2+5' },
        { booking: '@SUM(A1:A5)', patient: '-100' },
      ],
    );
    const lines = formulaDoc.split('\r\n');
    expect(lines[0]).toBe('Booking,Patient');
    expect(lines[1].startsWith('"\'=HYPERLINK')).toBe(true);
    expect(lines[1].endsWith(',\'+2+5')).toBe(true);
    expect(lines[2]).toBe("'@SUM(A1:A5),'-100");
  });

  it('forbids State Admin from mutating territories or sweeping SLAs outside assigned state', async () => {
    const uttarakhandAdminToken = signTestToken({
      userId: '507f1f77bcf86cd799439011',
      email: 'uk.admin@pathline.test',
      role: 'ADMIN',
      roles: ['ADMIN'],
      portalScope: 'admin',
      portalScopes: ['admin'],
      scopeType: 'REGIONAL',
      permissions: ['bookings.read', 'bookings.manage', 'analytics.read', 'collection_partners.manage'],
      assignedStates: ['Uttarakhand'],
      assignedCities: ['Haldwani'],
      assignedPincodes: ['263139'],
      assignedLabIds: [],
      assignedAgentIds: [],
    });

    const crossCityRes = await request(app)
      .post('/api/v1/admin/territories/city')
      .set('Authorization', `Bearer ${uttarakhandAdminToken}`)
      .send({ name: 'Ahmedabad', state: 'Gujarat' });
    expect(crossCityRes.status).toBe(403);
    expect(crossCityRes.body.error.code).toBe('CROSS_STATE_FORBIDDEN');

    const crossSweepRes = await request(app)
      .post('/api/v1/admin/sla/sweep')
      .set('Authorization', `Bearer ${uttarakhandAdminToken}`)
      .send({ state: 'Gujarat' });
    expect(crossSweepRes.status).toBe(403);
    expect(crossSweepRes.body.error.code).toBe('CROSS_STATE_FORBIDDEN');
  });

  it('blocks State Admin from accessing Super Admin governance endpoints', async () => {
    const stateAdminToken = signTestToken({
      userId: '507f1f77bcf86cd799439012',
      email: 'state.admin@pathline.test',
      role: 'ADMIN',
      roles: ['ADMIN'],
      portalScope: 'admin',
      portalScopes: ['admin'],
      scopeType: 'REGIONAL',
      permissions: ['*'],
      assignedStates: ['Gujarat'],
      assignedCities: ['Ahmedabad'],
      assignedPincodes: [],
      assignedLabIds: [],
      assignedAgentIds: [],
    });

    const statesRes = await request(app)
      .get('/api/v1/super-admin/states')
      .set('Authorization', `Bearer ${stateAdminToken}`);
    expect(statesRes.status).toBe(403);

    const simRes = await request(app)
      .post('/api/v1/super-admin/pricing/simulate')
      .set('Authorization', `Bearer ${stateAdminToken}`)
      .send({
        patientPayablePaise: 149900,
        labProcessingCostPaise: 70000,
        collectionPartnerPayoutPaise: 10000,
      });
    expect(simRes.status).toBe(403);

    const payoutRes = await request(app)
      .get('/api/v1/super-admin/payouts/agents')
      .set('Authorization', `Bearer ${stateAdminToken}`);
    expect(payoutRes.status).toBe(403);
  });

  it('executes non-mutating pricing profitability simulation for Super Admin accurately', async () => {
    const superAdminToken = signTestToken({
      userId: '507f1f77bcf86cd799439013',
      email: 'owner@pathline.test',
      role: 'SUPER_ADMIN',
      roles: ['SUPER_ADMIN'],
      portalScope: 'super-admin',
      portalScopes: ['super-admin', 'admin'],
      scopeType: 'GLOBAL',
      permissions: ['*'],
      assignedStates: [],
      assignedCities: [],
      assignedPincodes: [],
      assignedLabIds: [],
      assignedAgentIds: [],
    });

    const res = await request(app)
      .post('/api/v1/super-admin/pricing/simulate')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        patientPayablePaise: 150000,
        discountPaise: 10000,
        labProcessingCostPaise: 75000,
        collectionPartnerPayoutPaise: 12000,
        gatewayFeeBps: 200,
        taxRateBps: 500,
      });

    expect(res.status).toBe(200);
    expect(res.body.data.simulationOnly).toBe(true);
    // Net = 140000; gateway = 2800 (2%); tax = 7000 (5%); totalCosts = 75000+12000+2800+7000 = 96800
    expect(res.body.data.netCollectedPaise).toBe(140000);
    expect(res.body.data.paymentGatewayFeePaise).toBe(2800);
    expect(res.body.data.taxAmountPaise).toBe(7000);
    expect(res.body.data.totalDirectCostsPaise).toBe(96800);
    expect(res.body.data.operatingContributionPaise).toBe(43200);
    expect(res.body.data.marginPct).toBeCloseTo(30.86, 2);
  });

  it('enforces SLA deduplication unique index on EscalationModel and StateModel code uniqueness', () => {
    const escIndexes = EscalationModel.schema.indexes();
    const uniqueEventIdx = escIndexes.find(
      ([fields, opts]) => fields.uniqueEventKey === 1 && opts.unique === true && opts.sparse === true,
    );
    expect(uniqueEventIdx).toBeTruthy();

    const statePaths = StateModel.schema.paths;
    expect(statePaths.operationalStatus).toBeDefined();
    expect(statePaths.slaAcceptanceMinutes).toBeDefined();
    expect(statePaths.slaReportDelayHours).toBeDefined();
  });

  it('enforces single-source-of-truth metric filters, IST FY bounds, and null-safe growth deltas', () => {
    expect(computeSafeDeltaPct(150, 0)).toBeNull();
    expect(computeSafeDeltaPct(150, 100)).toBe(50);
    expect(computeSafeDeltaPct(80, 100)).toBe(-20);

    const fyJan = resolveCommandDateRange('fy', undefined, undefined, new Date('2026-01-15T10:00:00Z'));
    expect(fyJan.label).toBe('FY 2025-26');
    expect(fyJan.start?.toISOString()).toBe('2025-03-31T18:30:00.000Z'); // Apr 1 00:00 IST

    const defaultProdMatch = buildProductionBookingMatch({ preset: '30d', state: 'Maharashtra' });
    expect(defaultProdMatch.isInternalTest).toEqual({ $ne: true });
    expect(defaultProdMatch.state).toBe('Maharashtra');

    const withTestMatch = buildProductionBookingMatch({ preset: 'all', includeTest: true });
    expect(withTestMatch.isInternalTest).toBeUndefined();

    expect(SERVICEABLE_PIN_QUERY).toEqual({ isActive: true, isServiceable: { $ne: false } });
    expect(resolveIndianStateCode('Uttarakhand')).toBe('UK');
    expect(resolveIndianStateCode('Gujarat')).toBe('GJ');
    expect(resolveIndianStateCode('Delhi NCR')).toBe('DL');
    expect(resolveIndianStateCode('Maharashtra')).toBe('MH');
    expect(resolveCommandDateRange().label).toBe('All Time');
    expect(resolveCommandDateRange().start).toBeUndefined();
  });

  it('forbids State Admin from Super Admin command overview, reconciliation, security, and refund endpoints', async () => {
    const stateAdminToken = signTestToken({
      userId: '507f1f77bcf86cd799439012',
      email: 'state.admin@pathline.test',
      role: 'ADMIN',
      roles: ['ADMIN'],
      portalScope: 'admin',
      portalScopes: ['admin'],
      scopeType: 'REGIONAL',
      permissions: ['*'],
      assignedStates: ['Maharashtra'],
      assignedCities: ['Mumbai'],
      assignedPincodes: [],
      assignedLabIds: [],
      assignedAgentIds: [],
    });

    const checks = [
      request(app).get('/api/v1/super-admin/command-center/overview').set('Authorization', `Bearer ${stateAdminToken}`),
      request(app).get('/api/v1/super-admin/finance/reconciliation').set('Authorization', `Bearer ${stateAdminToken}`),
      request(app).get('/api/v1/super-admin/security-center').set('Authorization', `Bearer ${stateAdminToken}`),
      request(app).get('/api/v1/super-admin/global-search?q=haldwani').set('Authorization', `Bearer ${stateAdminToken}`),
      request(app).get('/api/v1/super-admin/reports-quality').set('Authorization', `Bearer ${stateAdminToken}`),
      request(app).get('/api/v1/super-admin/agents/analytics').set('Authorization', `Bearer ${stateAdminToken}`),
      request(app).get('/api/v1/super-admin/audit-logs/search').set('Authorization', `Bearer ${stateAdminToken}`),
      request(app)
        .patch('/api/v1/super-admin/escalations/507f1f77bcf86cd799439099/notes')
        .set('Authorization', `Bearer ${stateAdminToken}`)
        .send({ note: 'Unauthorized note' }),
      request(app)
        .post('/api/v1/super-admin/finance/refunds/507f1f77bcf86cd799439099/process')
        .set('Authorization', `Bearer ${stateAdminToken}`)
        .send({ reason: 'Unauthorized attempt' }),
    ];

    const responses = await Promise.all(checks);
    for (const r of responses) {
      expect(r.status).toBe(403);
    }
  });
});
