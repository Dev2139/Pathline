import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { EarningTransactionModel, PayoutModel, CompensationRuleModel } from '../src/models/Earnings.js';
import {
  completePayout,
  generateEarningsCsv,
  getAgentWalletSummary,
  requestAgentWithdrawal,
} from '../src/services/earningsService.js';
import { pendingOfferScope } from '../src/modules/agent/agentAuthContext.js';
import { computeAgentMilestoneTiers } from '../src/services/agentConfigService.js';

describe('Collection Agent ERP Backend Safeguards & Contracts', () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects unauthenticated or wrong-audience tokens on all new agent ERP endpoints', async () => {
    const customerToken = jwt.sign(
      { userId: '507f1f77bcf86cd799439030', portalScope: 'customer', role: 'PATIENT' },
      env.JWT_ACCESS_SECRET,
      { audience: 'customer', expiresIn: '15m' },
    );

    const endpoints: Array<{ method: 'get' | 'post' | 'patch'; path: string }> = [
      { method: 'get', path: '/api/v1/agent/catalog' },
      { method: 'get', path: '/api/v1/agent/awards' },
      { method: 'get', path: '/api/v1/agent/documents' },
      { method: 'get', path: '/api/v1/agent/faqs' },
      { method: 'get', path: '/api/v1/agent/history' },
      { method: 'get', path: '/api/v1/agent/performance' },
      { method: 'post', path: '/api/v1/agent/heartbeat' },
      { method: 'post', path: '/api/v1/agent/register-order' },
      { method: 'post', path: '/api/v1/agent/earnings/withdraw' },
      { method: 'patch', path: '/api/v1/agent/profile' },
      { method: 'post', path: '/api/v1/agent/assignments/507f1f77bcf86cd799439011/collect-payment' },
      { method: 'post', path: '/api/v1/agent/assignments/507f1f77bcf86cd799439011/handover' },
    ];

    for (const ep of endpoints) {
      const res = await request(app)[ep.method](ep.path).set('Authorization', `Bearer ${customerToken}`);
      expect(res.status).toBe(401);
    }
  });

  it('gates live offer visibility strictly to approved KYC-verified online phlebotomists', () => {
    const offlineScope = pendingOfferScope(
      {
        approvalStatus: 'APPROVED',
        kycVerified: true,
        availability: 'OFFLINE',
        agentType: 'PHLEBOTOMIST',
        qualification: 'DMLT',
        authorizedLaboratoryIds: [],
        pincodes: ['380015'],
        city: 'Ahmedabad',
      },
      'agent-1',
    );
    expect(offlineScope).toEqual({ _id: null });

    const onlineScope = pendingOfferScope(
      {
        approvalStatus: 'APPROVED',
        kycVerified: true,
        availability: 'ONLINE',
        agentType: 'PHLEBOTOMIST',
        qualification: 'DMLT',
        authorizedLaboratoryIds: [],
        pincodes: ['380015'],
        city: 'Ahmedabad',
      },
      'agent-1',
    );
    expect(onlineScope).toMatchObject({
      status: 'AGENT_ASSIGNMENT_PENDING',
      acceptanceStatus: 'ACCEPTED',
      assignedAgentId: null,
      pincode: { $in: ['380015'] },
    });
  });

  it('sanitizes formula-injection characters and quotes in exported earnings CSV', async () => {
    vi.spyOn(EarningTransactionModel, 'find').mockReturnValue({
      sort: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          {
            generatedAt: new Date('2026-12-20T10:00:00Z'),
            bookingNumber: '=CMD|calc',
            status: 'APPROVED',
            baseFeePaise: 15000,
            distanceFeePaise: 2500,
            distanceKm: 2.5,
            incentivesPaise: 0,
            adjustmentsPaise: 0,
            totalPaise: 17500,
            remarks: 'Bonus, verified',
          },
        ]),
      }),
    } as never);

    const csv = await generateEarningsCsv(new mongoose.Types.ObjectId());
    expect(csv).toContain("'=CMD|calc");
    expect(csv).toContain('"Bonus, verified"');
  });

  it('prevents double withdrawal when unclaimed APPROVED balance is zero or concurrently claimed', async () => {
    vi.spyOn(EarningTransactionModel, 'find').mockReturnValue({
      sort: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([]),
      }),
    } as never);

    const resEmpty = await requestAgentWithdrawal({
      agentId: new mongoose.Types.ObjectId(),
      requestedByUserId: new mongoose.Types.ObjectId(),
      method: 'UPI',
      destinationMasked: 'agent@upi',
    });
    expect(resEmpty).toBeNull();

    const txId = new mongoose.Types.ObjectId();
    vi.spyOn(EarningTransactionModel, 'find')
      .mockReturnValueOnce({
        sort: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue([
            { _id: txId, totalPaise: 15000, generatedAt: new Date() },
          ]),
        }),
      } as never)
      .mockReturnValueOnce({
        select: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue([]),
        }),
      } as never);
    const createSpy = vi.spyOn(PayoutModel, 'create');
    vi.spyOn(EarningTransactionModel, 'updateMany').mockResolvedValue({ modifiedCount: 0 } as never);

    const resRace = await requestAgentWithdrawal({
      agentId: new mongoose.Types.ObjectId(),
      requestedByUserId: new mongoose.Types.ObjectId(),
      method: 'UPI',
      destinationMasked: 'agent@upi',
    });
    expect(resRace).toBeNull();
    expect(createSpy).not.toHaveBeenCalled();

    // Verify completePayout transitions linked APPROVED earning transactions to PAID
    const completedPayoutId = new mongoose.Types.ObjectId();
    const atomicPayoutSpy = vi.spyOn(PayoutModel, 'findOneAndUpdate').mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        _id: completedPayoutId,
        earningIds: [txId],
        status: 'COMPLETED',
      }),
    } as never);
    const txUpdateSpy = vi
      .spyOn(EarningTransactionModel, 'updateMany')
      .mockResolvedValue({ modifiedCount: 1 } as never);

    await completePayout(completedPayoutId, 'UTR123456', new mongoose.Types.ObjectId());
    expect(atomicPayoutSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        _id: completedPayoutId,
        status: { $in: ['PENDING', 'PROCESSING'] },
      }),
      expect.anything(),
      expect.anything(),
    );
    expect(txUpdateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        $or: [{ payoutId: completedPayoutId }, { _id: { $in: [txId] } }],
      }),
      expect.objectContaining({
        $set: expect.objectContaining({ status: 'PAID' }),
      }),
    );

    // Verify getAgentWalletSummary pipeline guards missing payoutId with $ifNull
    const aggSpy = vi
      .spyOn(EarningTransactionModel, 'aggregate')
      .mockResolvedValue([{ _id: 'APPROVED', total: 45000 }] as never);
    vi.spyOn(PayoutModel, 'aggregate').mockResolvedValue([] as never);
    vi.spyOn(CompensationRuleModel, 'findOne').mockReturnValue({
      sort: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({ baseFeePaise: 15000, perKmPaise: 1000 }),
      }),
    } as never);

    const wallet = await getAgentWalletSummary(new mongoose.Types.ObjectId());
    expect(wallet.withdrawablePaise).toBe(45000);
    expect(JSON.stringify(aggSpy.mock.calls[0]?.[0])).toContain('$ifNull');
  });

  it('computes 3-tier milestone progress consistently and respects goldCountsSampleOnly policy', () => {
    const agentId = 'agent-100';
    const bookings = [
      { assignedAgentId: agentId, leadSource: 'AGENT_SELF_COLLECT', status: 'SAMPLE_RECEIVED' },
      { assignedAgentId: agentId, leadSource: 'AGENT_SAMPLE_ONLY', status: 'COMPLETED' },
      { assignedAgentId: agentId, leadSource: 'CUSTOMER_DIRECT', status: 'SAMPLE_ACCEPTED' },
      {
        assignedAgentId: 'other-agent',
        createdByAgentId: agentId,
        leadSource: 'AGENT_LEAD_ONLY',
        status: 'SAMPLE_RECEIVED',
      },
      { assignedAgentId: agentId, leadSource: 'AGENT_SELF_COLLECT', status: 'AGENT_ASSIGNED' },
    ];
    const delivered = new Set(['SAMPLE_RECEIVED', 'SAMPLE_ACCEPTED', 'COMPLETED']);
    const baseConfig = {
      dailyCollectionTarget: 10,
      dispatchPoolTimerMinutes: 10,
      minWithdrawalPaise: 20000,
      supportPhone: '+91-8755245919',
      supportWhatsapp: '918755245919',
      supportAvailability: '24/7',
      primarySopPdfUrl: '',
      baseFeePaise: 15000,
      sampleOnlyFeePaise: 15000,
      leadCommissionPaise: 20000,
      perKmPaise: 1000,
      tierPolicies: {
        goldTarget180d: 100,
        goldReward: 'Gold',
        goldCountsSampleOnly: false,
        silverTarget90d: 125,
        silverReward: 'Silver',
        leadTarget: 10,
        leadReward: 'Lead',
      },
    };

    const strictResult = computeAgentMilestoneTiers({
      agentId,
      bookings,
      deliveredStatuses: delivered,
      runtimeConfig: baseConfig,
    });
    expect(strictResult.tiers.find((t) => t.key === 'GOLD_CHAMPION')?.current).toBe(1);
    expect(strictResult.tiers.find((t) => t.key === 'SILVER_SPECIALIST')?.current).toBe(3);
    expect(strictResult.tiers.find((t) => t.key === 'BUSINESS_CATALYST')?.current).toBe(1);
    expect(strictResult.activeBannerTier.current).toBe(1);

    const permissiveResult = computeAgentMilestoneTiers({
      agentId,
      bookings,
      deliveredStatuses: delivered,
      runtimeConfig: {
        ...baseConfig,
        tierPolicies: { ...baseConfig.tierPolicies, goldCountsSampleOnly: true },
      },
    });
    expect(permissiveResult.tiers.find((t) => t.key === 'GOLD_CHAMPION')?.current).toBe(2);
  });
});
