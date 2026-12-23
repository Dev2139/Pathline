import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { EarningTransactionModel, PayoutModel } from '../src/models/Earnings.js';
import { CollectionAgentModel, LaboratoryModel } from '../src/models/Partner.js';
import { CustomerAccountModel } from '../src/models/CustomerBooking.js';
import { TestModel } from '../src/models/Catalogue.js';
import { CityModel } from '../src/models/Location.js';
import { ContactEnquiryModel } from '../src/models/Website.js';
import { SupportTicketModel } from '../src/models/Finance.js';
import { AuditLogModel } from '../src/models/Governance.js';
import { NotificationModel } from '../src/models/Identity.js';
import { MedicalReportModel, BookingModel } from '../src/models/Operations.js';

function signAdminToken(overrides: Partial<Record<string, unknown>> = {}) {
  return jwt.sign(
    {
      userId: '507f1f77bcf86cd799439021',
      email: 'ops.gujarat@pathline.test',
      fullName: 'Gujarat Ops Admin',
      role: 'REGIONAL_ADMIN',
      portalScope: 'admin',
      scopeType: 'REGIONAL',
      assignedStates: ['Gujarat'],
      assignedCities: ['Ahmedabad'],
      assignedPincodes: ['380015'],
      permissions: [
        'bookings.read',
        'bookings.manage',
        'bookings.assign',
        'customers.read',
        'laboratories.read',
        'laboratories.manage',
        'agents.read',
        'collection_partners.manage',
        'catalogue.read',
        'catalogue.manage',
        'payments.read',
        'analytics.read',
        'reports.metadata.read',
      ],
      ...overrides,
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '15m' },
  );
}

function signSuperAdminToken() {
  return jwt.sign(
    {
      userId: '507f1f77bcf86cd799439022',
      email: 'super@pathline.test',
      fullName: 'Super Admin',
      role: 'SUPER_ADMIN',
      portalScope: 'super-admin',
      scopeType: 'GLOBAL',
      assignedStates: [],
      assignedCities: [],
      assignedPincodes: [],
      permissions: ['*'],
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '15m' },
  );
}

describe('Admin & Super Admin ERP Backend Safeguards & Contracts', () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('blocks customer and regional admin tokens from Super Admin payout & CMS mutations', async () => {
    const customerToken = jwt.sign(
      { userId: '507f1f77bcf86cd799439030', portalScope: 'customer', role: 'PATIENT' },
      env.JWT_ACCESS_SECRET,
      { audience: 'customer', expiresIn: '15m' },
    );
    const adminToken = signAdminToken();

    const custRes = await request(app)
      .get('/api/v1/admin/patients')
      .set('Authorization', `Bearer ${customerToken}`);
    expect([401, 403]).toContain(custRes.status);

    const saEndpoints = [
      { method: 'post' as const, path: '/api/v1/super-admin/payouts/withdrawals/507f1f77bcf86cd799439011/mark-paid' },
      { method: 'post' as const, path: '/api/v1/super-admin/payouts/disburse-bonus' },
      { method: 'patch' as const, path: '/api/v1/super-admin/compensation-rules/active' },
      { method: 'put' as const, path: '/api/v1/super-admin/cms/sliders' },
    ];

    for (const ep of saEndpoints) {
      const res = await request(app)[ep.method](ep.path).set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(403);
    }
  });

  it('blocks State Admin from updating collection agent PINs outside assigned state', async () => {
    const adminToken = signAdminToken({ assignedStates: ['Gujarat'] });

    vi.spyOn(CollectionAgentModel, 'findById').mockResolvedValueOnce({
      _id: new mongoose.Types.ObjectId('507f1f77bcf86cd799439040'),
      fullName: 'Mumbai Phlebo',
      state: 'Maharashtra',
      city: 'Mumbai',
      pincodes: ['400050'],
    } as never);

    const res = await request(app)
      .patch('/api/v1/admin/agents/507f1f77bcf86cd799439040/pincodes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ pincodes: ['400051'] });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN_REGION');
  });

  it('atomically unlinks claimed EarningTransactions when Super Admin rejects a withdrawal request', async () => {
    const saToken = signSuperAdminToken();
    const payoutId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439051');
    const agentId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439052');

    const payoutFindSpy = vi.spyOn(PayoutModel, 'findOneAndUpdate').mockReturnValueOnce({
      lean: vi.fn().mockResolvedValue({
        _id: payoutId,
        agentId,
        totalPaise: 17500,
        status: 'FAILED',
        periodLabel: 'Invalid IFSC (Rejected)',
      }),
    } as never);

    const txReleaseSpy = vi.spyOn(EarningTransactionModel, 'updateMany').mockResolvedValueOnce({
      acknowledged: true,
      modifiedCount: 1,
      matchedCount: 1,
      upsertedCount: 0,
      upsertedId: null,
    });

    const auditSpy = vi.spyOn(AuditLogModel, 'create').mockResolvedValue({} as never);
    const notifSpy = vi.spyOn(NotificationModel, 'create').mockResolvedValue({ _id: new mongoose.Types.ObjectId() } as never);

    vi.spyOn(CollectionAgentModel, 'findById').mockReturnValueOnce({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({ _id: agentId, fullName: 'Prakash Patel' }),
      }),
    } as never);

    const res = await request(app)
      .post(`/api/v1/super-admin/payouts/withdrawals/${String(payoutId)}/reject`)
      .set('Authorization', `Bearer ${saToken}`)
      .send({ reason: 'Invalid IFSC code submitted' });

    expect(res.status).toBe(200);
    expect(payoutFindSpy).toHaveBeenCalledTimes(1);
    expect(txReleaseSpy).toHaveBeenCalledWith(
      { payoutId, status: 'APPROVED' },
      { $unset: { payoutId: 1 } },
    );
    expect(notifSpy).toHaveBeenCalledTimes(1);
    expect(auditSpy).toHaveBeenCalledTimes(1);
  });

  it('updates Pay At Home authorization on CustomerAccount when toggled by authorized admin', async () => {
    const saToken = signSuperAdminToken();
    const customerId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439061');
    const auditSpy = vi.spyOn(AuditLogModel, 'create').mockResolvedValue({} as never);

    const updateSpy = vi.spyOn(CustomerAccountModel, 'findByIdAndUpdate').mockReturnValueOnce({
      lean: vi.fn().mockResolvedValue({
        _id: customerId,
        fullName: 'Mohit Rathore',
        phone: '9898011223',
        payAtHomeAuthorized: true,
      }),
    } as never);

    const res = await request(app)
      .patch(`/api/v1/admin/patients/${String(customerId)}/pay-at-home`)
      .set('Authorization', `Bearer ${saToken}`)
      .send({ authorized: true,reason:'Account review' });

    expect(res.status).toBe(200);
    expect(res.body.data.payAtHomeAuthorized).toBe(true);
    expect(updateSpy).toHaveBeenCalledWith(
      String(customerId),
      { $set: { payAtHomeAuthorized: true } },
      { new: true },
    );
    expect(auditSpy).toHaveBeenCalledTimes(1);
  });

  it('resends report alert notification for a scoped report without exposing PHI storage keys', async () => {
    const adminToken = signAdminToken({ assignedStates: ['Gujarat'] });
    const reportId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439071');
    vi.spyOn(AuditLogModel, 'create').mockResolvedValue({} as never);
    const notifSpy = vi.spyOn(NotificationModel, 'create').mockResolvedValue({ _id: new mongoose.Types.ObjectId() } as never);

    vi.spyOn(MedicalReportModel, 'findById').mockReturnValueOnce({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({
          _id: reportId,
          reportNumber: 'REP-2026-991',
          bookingNumber: 'PL-2026-2003',
          testName: 'CBC',
          status: 'PUBLISHED',
          laboratoryName: 'Kaveri Pathology Lab (Demo)',
        }),
      }),
    } as never);

    vi.spyOn(BookingModel, 'findOne').mockReturnValueOnce({
      lean: vi.fn().mockResolvedValue({
        bookingNumber: 'PL-2026-2003',
        state: 'Gujarat',
        city: 'Ahmedabad',
        customerId: new mongoose.Types.ObjectId('507f1f77bcf86cd799439061'),
      }),
    } as never);

    const res = await request(app)
      .post(`/api/v1/admin/reports/${String(reportId)}/resend-alert`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ notified: true, reportNumber: 'REP-2026-991' });
    expect(notifSpy).toHaveBeenCalledTimes(1);
  });

  it('rejects malformed ObjectId path parameters with 400 VALIDATION_ERROR', async () => {
    const saToken = signSuperAdminToken();
    const res = await request(app)
      .patch('/api/v1/admin/patients/not-a-valid-objectid/pay-at-home')
      .set('Authorization', `Bearer ${saToken}`)
      .send({ authorized: true });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 409 INVALID_STATE on mark-paid when concurrent rejection altered payout status', async () => {
    const saToken = signSuperAdminToken();
    const payoutId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439081');

    vi.spyOn(PayoutModel, 'findById').mockReturnValueOnce({
      lean: vi.fn().mockResolvedValue({
        _id: payoutId,
        agentId: new mongoose.Types.ObjectId('507f1f77bcf86cd799439052'),
        totalPaise: 25000,
        status: 'PROCESSING',
      }),
    } as never);

    vi.spyOn(PayoutModel, 'findOneAndUpdate').mockReturnValueOnce({
      lean: vi.fn().mockResolvedValue(null),
    } as never);

    const res = await request(app)
      .post(`/api/v1/super-admin/payouts/withdrawals/${String(payoutId)}/mark-paid`)
      .set('Authorization', `Bearer ${saToken}`)
      .send({ utr: 'UTR99887766' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVALID_STATE');
  });

  it('blocks manual booking PAY_AT_COLLECTION when patient is not payAtHomeAuthorized', async () => {
    const adminToken = signAdminToken({ assignedStates: ['Gujarat'] });

    vi.spyOn(TestModel, 'find').mockReturnValueOnce({
      lean: vi.fn().mockResolvedValue([
        {
          _id: new mongoose.Types.ObjectId('507f1f77bcf86cd799439091'),
          name: 'Complete Blood Count',
          pricePaise: 39900,
        },
      ]),
    } as never);

    vi.spyOn(LaboratoryModel, 'findOne').mockReturnValueOnce({
      lean: vi.fn().mockResolvedValue({
        _id: new mongoose.Types.ObjectId('507f1f77bcf86cd799439092'),
        name: 'Kaveri Pathology Lab',
        state: 'Gujarat',
        city: 'Ahmedabad',
      }),
    } as never);

    vi.spyOn(CustomerAccountModel, 'findOne').mockResolvedValueOnce({
      _id: new mongoose.Types.ObjectId('507f1f77bcf86cd799439093'),
      phone: '9898011223',
      payAtHomeAuthorized: false,
    } as never);

    const res = await request(app)
      .post('/api/v1/admin/bookings/manual')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        submissionKey:'b73bf603-60b5-4cae-a4a8-28ea6aecbfc1',
        customerName: 'Mohit Rathore',
        customerPhone: '9898011223',
        customerPhoneMasked: '98XXXX1223',
        patientName: 'Mohit Rathore',
        state: 'Gujarat',
        city: 'Ahmedabad',
        pincode: '380015',
        addressSummary: '14 Satellite Park',
        laboratoryName: 'Kaveri Pathology Lab',
        testIds: ['507f1f77bcf86cd799439091'],
        appointmentDate: '2026-12-22',
        appointmentSlot: '08:00 - 09:00',
        paymentMode: 'PAY_AT_COLLECTION',
      });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PAY_AT_HOME_NOT_AUTHORIZED');
  });

  it('blocks State Admin from updating cross-region contact inquiries', async () => {
    const adminToken = signAdminToken({
      assignedStates: ['Gujarat'],
      assignedCities: ['Ahmedabad'],
    });
    const enquiryId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439095');

    vi.spyOn(CityModel, 'find').mockReturnValueOnce({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([{ name: 'Ahmedabad' }]),
      }),
    } as never);

    vi.spyOn(CollectionAgentModel, 'find').mockReturnValueOnce({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([]),
      }),
    } as never);

    vi.spyOn(ContactEnquiryModel, 'findById').mockResolvedValueOnce({
      _id: enquiryId,
      referenceNumber: 'ENQ-MH-1',
      city: 'Mumbai',
      status: 'NEW',
    } as never);

    const res = await request(app)
      .patch(`/api/v1/admin/contact-inquiries/${String(enquiryId)}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ kind: 'CONTACT', status: 'RESOLVED' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN_REGION');
    expect(SupportTicketModel.modelName).toBe('SupportTicket');
  });
});
