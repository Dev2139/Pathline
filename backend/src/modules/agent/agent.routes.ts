import {requireCurrentTerms} from '../cms/publication.js';
import {transition} from '../../services/bookingLifecycle.js';
import { dropBinding, usesTestReceiver } from '../../services/sms/dropContext.js';
import {ServiceAreaModel} from '../../models/Location.js';
import { HealthPackageModel } from '../../models/Catalogue.js';
import { Router, type Router as RouterType } from 'express';
import argon2 from 'argon2';
import { authenticateAgentMiddleware } from './agentAuthContext.js';
import mongoose from 'mongoose';
import { z } from 'zod';
import { canTransitionBookingState, type BookingState } from '@pathline/shared-types';
import { env } from '../../config/env.js';
import { UserModel } from '../../models/User.js';
import { CollectionAgentModel } from '../../models/Partner.js';
import { CollectionPartnerApplicationModel } from '../../models/CollectionOnboarding.js';
import { BookingModel, SampleModel } from '../../models/Operations.js';
import { CustomerAccountModel } from '../../models/CustomerBooking.js';
import { PhleboAreaRequestModel } from '../../models/ControlTower.js';
import { SupportTicketModel } from '../../models/Finance.js';
import { EarningTransactionModel } from '../../models/Earnings.js';
import {collectorFilter,testCollector} from '../../utils/controlledTesting.js';
import { NotificationModel } from '../../models/Identity.js';
import { OTPService } from '../../services/sms/OTPService.js';
import { WorkflowOtpChallengeModel } from '../../models/SmsNotification.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';
import { emitSyncEvent } from '../../sockets/realtime.js';
import { recordAuditLog } from '../../middleware/auth.js';
import { createAuthenticatedSession, normalizePhoneInput } from '../../services/identityService.js';
import { dispatchNotification } from '../../services/notificationService.js';
import { NotificationEventHandler } from '../../services/sms/NotificationEventHandler.js';
import {
  getAgentWalletSummary,
  getDailyEarningsSummary,
  getWeeklyEarningsSummary,
  getMonthlyEarningsSummary,
  getPayoutHistory,
  generateEarningsCsv,
  getEarningsOverview,
  syncMissingAgentEarnings,
} from '../../services/earningsService.js';
import { isOfferValid } from '../../services/dispatchService.js';
import {
  computeAgentMilestoneTiers,
  getAgentPortalRuntimeConfig,
} from '../../services/agentConfigService.js';
import { getDrivingRoute } from '../../services/routingService.js';
import { collectionPinVerifier } from '../../utils/collectionPin.js';
import {
  ACTIVE_QUEUE_STATUSES,
  COMPLETED_COLLECTION_STATUSES,
  DELIVERED_TO_LAB_STATUSES,
  evaluateAgentEligibility,
  normalizePinList,
  pendingOfferScope,
  type AgentTokenPayload,
} from './agentAuthContext.js';
import { agentClinicalRouter } from './agentClinical.routes.js';
import { agentRegisterOrderRouter } from './agentRegisterOrder.routes.js';
import { agentErpMetaRouter } from './agentErpMeta.routes.js';
import { VerificationProofModel } from '../../models/VerificationProof.js';

export const agentRouter: RouterType = Router();

agentRouter.post('/auth/login', async (req, res, next) => {
  try {
    const { email, password } = z
      .object({ email: z.string().min(3), password: z.string().min(6) })
      .parse(req.body);

    const normalizedPhone = normalizePhoneInput(email);
    const user = await UserModel.findOne({
      ...(email.includes('@') ? { email: email.toLowerCase() } : normalizedPhone ? { phone: normalizedPhone } : { email: email.toLowerCase() }),
      $or: [{ portalScope: 'agent' }, { portalScopes: 'agent' }],
    });
    if (!user || !user.passwordHash) {
      throw new AppError('Invalid collection partner credentials', 401, 'INVALID_CREDENTIALS');
    }
    const ok = await argon2.verify(user.passwordHash, password);
    if (!ok) {
      throw new AppError('Invalid collection partner credentials', 401, 'INVALID_CREDENTIALS');
    }

    if (user.status !== 'ACTIVE') {
      const app = await CollectionPartnerApplicationModel.findOne({ linkedUserId: user._id })
        .select('applicationReference status correctionReason rejectionReason')
        .lean();

      if (app) {
        const statusMsgMap: Record<string, string> = {
          PENDING_VERIFICATION: `Application ${app.applicationReference} is Pending Verification. Technician Portal access is enabled after admin approval.`,
          UNDER_REVIEW: `Application ${app.applicationReference} is currently Under Review by Admin Operations.`,
          CORRECTION_REQUIRED: `Application ${app.applicationReference} requires updates: ${app.correctionReason ?? 'Please contact onboarding support.'}`,
          REJECTED: `Application ${app.applicationReference} was not approved.${app.rejectionReason ? ` Reason: ${app.rejectionReason}` : ''}`,
        };
        throw new AppError(
          statusMsgMap[app.status] ?? 'Your onboarding application is awaiting verification.',
          403,
          `APPLICATION_${app.status}`,
        );
      }

      throw new AppError(
        'Your collection partner account is pending administrative approval.',
        403,
        'ACCOUNT_PENDING_APPROVAL',
      );
    }

    const sessionResult = await createAuthenticatedSession({
      req,
      res,
      user,
      activePortalScope: 'agent',
      rememberMe: true,
    });
    const agentDoc = await CollectionAgentModel.findOne({
      _id: sessionResult.user.collectionAgentId, approvalStatus: 'APPROVED',
    }).lean();

    if (!agentDoc) throw new AppError('Agent assignment required.', 403, 'AGENT_NOT_ASSIGNED');
    sendSuccess(req, res, {
      accessToken: sessionResult.accessToken,
      agent: {
        id: String(agentDoc._id),
        fullName: user.fullName,
        email: user.email,
        city: agentDoc.city,
        zone: agentDoc.zone,
        agentType: agentDoc.agentType,
        qualification: agentDoc.qualification,
        availability: agentDoc.availability,
      },
      user: sessionResult.user,
    });
  } catch (err) {
    next(err);
  }
});

agentRouter.use(authenticateAgentMiddleware);

agentRouter.get('/profile', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const [user, agent, onboardingApp] = await Promise.all([
      UserModel.findById(principal.userId).select('-passwordHash -mfaSecret').lean(),
      CollectionAgentModel.findById(principal.agentId).lean(),
      CollectionPartnerApplicationModel.findOne({ linkedAgentId: principal.agentId })
        .select('applicationReference status documents kycStatus reviewNotes createdAt')
        .lean(),
    ]);
    sendSuccess(req, res, { user, agent, onboardingApp });
  } catch (err) {
    next(err);
  }
});

function maskOfferPatientName(raw?: string): string {
  const parts = (raw ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Verified Patient';
  if (parts.length === 1) return parts[0]!;
  return `${parts[0]!} ${parts[parts.length - 1]![0]!.toUpperCase()}.`;
}

function getBookingExpectedRatePaise(
  leadSource: string | undefined,
  runtimeConfig: Awaited<ReturnType<typeof getAgentPortalRuntimeConfig>>,
): number {
  if (leadSource === 'AGENT_SAMPLE_ONLY') return runtimeConfig.sampleOnlyFeePaise;
  if (leadSource === 'AGENT_LEAD_ONLY') return runtimeConfig.leadCommissionPaise;
  return runtimeConfig.baseFeePaise;
}

agentRouter.get('/dashboard', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    await syncMissingAgentEarnings(principal.agentId).catch(() => undefined);
    const agent = await CollectionAgentModel.findById(principal.agentId).lean();
    const pendingAreaFilter = pendingOfferScope(agent, principal.agentId);
    const [bookings, samples, wallet, earningsOverview, recentTxs, runtimeConfig] = await Promise.all([
      BookingModel.find({
        $or: [
          { assignedAgentId: principal.agentId },
          { createdByAgentId: principal.agentId },
          pendingAreaFilter,
        ],
      })
        .select(
          'bookingNumber assignedAgentId createdByAgentId leadSource status appointmentDate appointmentSlot patientName city pincode addressSummary laboratoryName testsSummary paymentStatus acceptanceDeadline updatedAt createdAt',
        )
        .maxTimeMS(5000)
        .lean(),
      SampleModel.find({ collectedByAgentId: principal.agentId })
        .select('status')
        .maxTimeMS(5000)
        .lean(),
      getAgentWalletSummary(principal.agentId),
      getEarningsOverview(principal.agentId),
      EarningTransactionModel.aggregate<{_id:string;total:number;credited:number}>([
        {$match:{agentId:new mongoose.Types.ObjectId(principal.agentId),status:{$in:['PENDING','APPROVED','PAID']}}},
        {$group:{
          _id:{$dateToString:{date:'$generatedAt',timezone:'Asia/Kolkata',format:'%Y-%m-%d'}},
          total:{$sum:'$totalPaise'},
          credited:{$sum:{$cond:[{$in:['$status',['APPROVED','PAID']]},'$totalPaise',0]}},
        }},
      ]).option({maxTimeMS:5000}),
      getAgentPortalRuntimeConfig(),
    ]);

    const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    const today = istNow.toISOString().slice(0, 10);
    const owned = bookings.filter((booking) =>
      String(booking.assignedAgentId ?? '') === principal.agentId,
    );
    const todayAssigned = owned.filter((booking) => booking.appointmentDate === today);
    const todayCompleted = todayAssigned.filter((booking) =>
      COMPLETED_COLLECTION_STATUSES.has(booking.status),
    );
    const pendingList = todayAssigned.filter(
      (booking) =>
        ACTIVE_QUEUE_STATUSES.has(booking.status) &&
        !COMPLETED_COLLECTION_STATUSES.has(booking.status),
    );
    const lifetimeDelivered = owned.filter((booking) =>
      DELIVERED_TO_LAB_STATUSES.has(booking.status),
    );
    const actionable = bookings
      .filter((booking) => booking.appointmentDate >= today)
      .sort((a, b) => {
        const dateCompare = a.appointmentDate.localeCompare(b.appointmentDate);
        return dateCompare !== 0 ? dateCompare : a.appointmentSlot.localeCompare(b.appointmentSlot);
      });
    const nextAssignment = actionable.find((booking) =>
      ['AGENT_ASSIGNMENT_PENDING', 'AGENT_ASSIGNED', 'AGENT_EN_ROUTE', 'AGENT_ARRIVED', 'PATIENT_VERIFIED'].includes(booking.status),
    );

    const { activeBannerTier } = computeAgentMilestoneTiers({
      agentId: principal.agentId,
      bookings,
      deliveredStatuses: DELIVERED_TO_LAB_STATUSES,
      runtimeConfig,
    });

    const earningsByDay=new Map(recentTxs.map(tx=>[tx._id,tx]));
    const todayCreditedPaise = earningsByDay.get(today)?.credited??0;

    const expectedTodayPaise = pendingList.reduce(
      (s, b) => s + getBookingExpectedRatePaise(b.leadSource, runtimeConfig),
      0,
    );

    // Current week expected includes week earnings + remaining active assignments this week
    const weekDay = istNow.getUTCDay();
    const diffToMon = (weekDay + 6) % 7;
    const weekStartIst = new Date(istNow.getTime() - diffToMon * 86400000).toISOString().slice(0, 10);
    const weekEndIst = new Date(new Date(weekStartIst).getTime() + 6 * 86400000).toISOString().slice(0, 10);
    const weekPendingExpectedPaise = owned
      .filter(
        (b) =>
          b.appointmentDate >= weekStartIst &&
          b.appointmentDate <= weekEndIst &&
          ACTIVE_QUEUE_STATUSES.has(b.status) &&
          !COMPLETED_COLLECTION_STATUSES.has(b.status),
      )
      .reduce((s, b) => s + getBookingExpectedRatePaise(b.leadSource, runtimeConfig), 0);

    const buildSeries = (days: number) => {
      const points: Array<{ date: string; label: string; collections: number; earningsInr: number }> = [];
      for (let offset = days - 1; offset >= 0; offset--) {
        const d = new Date(istNow.getTime() - offset * 86400000);
        const key = d.toISOString().slice(0, 10);
        const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
        const dayCols = owned.filter(
          (b) => b.appointmentDate === key && COMPLETED_COLLECTION_STATUSES.has(b.status),
        ).length;
        const dayPaise = earningsByDay.get(key)?.total??0;
        points.push({
          date: key,
          label,
          collections: dayCols,
          earningsInr: dayPaise / 100,
        });
      }
      return points;
    };

    const buildLifetimeMonthlySeries = () => {
      const monthBuckets = new Map<string, { date: string; label: string; collections: number; earningsInr: number }>();
      for (const b of owned) {
        if (!COMPLETED_COLLECTION_STATUSES.has(b.status) || !b.appointmentDate) continue;
        const ym = b.appointmentDate.slice(0, 7);
        const d = new Date(`${ym}-01T00:00:00Z`);
        const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
        const cur = monthBuckets.get(ym) ?? { date: ym, label, collections: 0, earningsInr: 0 };
        cur.collections += 1;
        monthBuckets.set(ym, cur);
      }
      for (const tx of recentTxs) {
        if(!tx._id)continue;
        const ym = tx._id.slice(0, 7);
        const d = new Date(`${ym}-01T00:00:00Z`);
        const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
        const cur = monthBuckets.get(ym) ?? { date: ym, label, collections: 0, earningsInr: 0 };
        cur.earningsInr += tx.total;
        monthBuckets.set(ym, cur);
      }
      return Array.from(monthBuckets.values(),row=>({...row,earningsInr:row.earningsInr/100})).sort((a, b) => a.date.localeCompare(b.date));
    };

    const dailySeries7d = buildSeries(7);
    const dailySeries30d = buildSeries(30);
    const dailySeriesLifetime = buildLifetimeMonthlySeries();
    const eligibility = evaluateAgentEligibility(agent);
    const dispatchEligible = eligibility.isEligible || Boolean(
      agent?.approvalStatus === 'APPROVED' &&
        testCollector(agent) &&
        agent?.agentType === 'PHLEBOTOMIST' &&
        agent?.availability === 'ONLINE',
    );

    sendSuccess(req, res, {
      profile: {
        id: String(agent?._id ?? principal.agentId),
        employeeCode: agent?.employeeCode ?? `AG-${principal.agentId.slice(-4).toUpperCase()}`,
        name: agent?.fullName ?? principal.fullName,
        city: agent?.city ?? principal.city,
        state: agent?.state ?? 'India',
        zone: agent?.zone ?? '',
        availability: agent?.availability ?? 'OFFLINE',
        dispatchEligible,
        eligibilityReason: dispatchEligible ? null : eligibility.primaryReason,
        eligibilityReasons: dispatchEligible ? [] : eligibility.reasons,
        approvedCoveragePincodes: eligibility.approvedPincodes,
        kycVerified: Boolean(agent?.kycVerified),
        showAwardsSection: agent?.showAwardsSection !== false,
        approvalStatus: agent?.approvalStatus ?? 'PENDING',
        agentType: agent?.agentType ?? 'PHLEBOTOMIST',
        qualification: agent?.qualification ?? '',
        walletBalancePaise: wallet.walletBalancePaise,
      },
      summary: {
        todayTarget: todayAssigned.length,
        todayAssigned: todayAssigned.length,
        todayCompleted: todayCompleted.length,
        pending: pendingList.length,
        todayEarningPaise: earningsByDay.get(today)?.total??0,
        todayCreditedPaise,
        expectedTodayPaise,
        lifetimeDeliveries: lifetimeDelivered.length,
        totalAssignedLifetime: owned.length,
        lastWeekReceivedPaise: wallet.lastWeekReceivedPaise,
        currentWeekExpectedPaise: earningsOverview.week.totalPaise + weekPendingExpectedPaise,
        baseFeePaise: runtimeConfig.baseFeePaise,
        sampleOnlyFeePaise: runtimeConfig.sampleOnlyFeePaise,
        leadCommissionPaise: runtimeConfig.leadCommissionPaise,
        dispatchPoolTimerMinutes: runtimeConfig.dispatchPoolTimerMinutes,
        minWithdrawalPaise: runtimeConfig.minWithdrawalPaise,
        awaitingHandover: samples.filter((sample) =>
          ['COLLECTED', 'IN_TRANSIT'].includes(sample.status),
        ).length,
        delayed: owned.filter((booking) =>
          booking.appointmentDate < today &&
          !['COMPLETED', 'CANCELLED', 'REPORT_PUBLISHED'].includes(booking.status),
        ).length,
      },
      activeMilestone: {
        tierName: `${activeBannerTier.title}: ${activeBannerTier.windowLabel}`,
        current: activeBannerTier.current,
        target: activeBannerTier.target,
        remaining: activeBannerTier.remaining,
        progressPercent: activeBannerTier.progressPercent,
        unlocked: activeBannerTier.unlocked,
        rewardSummary: activeBannerTier.perks[0] ?? '',
        unlockCopy: activeBannerTier.perks.join(' • '),
      },
      charts: {
        dailySeries7d,
        dailySeries30d,
        dailySeriesLifetime,
      },
      support: {
        phone: runtimeConfig.supportPhone,
        whatsapp: runtimeConfig.supportWhatsapp,
        availability: runtimeConfig.supportAvailability,
        primarySopPdfUrl: runtimeConfig.primarySopPdfUrl,
      },
      nextAssignment: nextAssignment
        ? {
            _id: nextAssignment._id,
            bookingNumber: nextAssignment.bookingNumber,
            patientName: nextAssignment.status === 'AGENT_ASSIGNMENT_PENDING'
              ? maskOfferPatientName(nextAssignment.patientName)
              : nextAssignment.patientName,
            addressSummary: nextAssignment.status === 'AGENT_ASSIGNMENT_PENDING'
              ? `${nextAssignment.city} - PIN ${nextAssignment.pincode}`
              : nextAssignment.addressSummary,
            appointmentDate: nextAssignment.appointmentDate,
            appointmentSlot: nextAssignment.appointmentSlot,
            status: nextAssignment.status,
            laboratoryName: nextAssignment.laboratoryName,
            testsSummary: nextAssignment.status === 'AGENT_ASSIGNMENT_PENDING' ? [] : nextAssignment.testsSummary,
            paymentStatus: nextAssignment.paymentStatus,
            acceptanceDeadline: nextAssignment.acceptanceDeadline,
          }
        : null,
      synchronizedAt: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/assignments', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const [agent, runtimeConfig] = await Promise.all([
      CollectionAgentModel.findById(principal.agentId).lean(),
      getAgentPortalRuntimeConfig(),
    ]);
    const pendingAreaFilter = pendingOfferScope(agent, principal.agentId);
    const bookings = await BookingModel.find({
      $or: [
        { assignedAgentId: principal.agentId },
        { createdByAgentId: principal.agentId },
        pendingAreaFilter,
      ],
    })
      .select(
        'isInternalTest dropoffOtpBinding agentAcceptedAt dedicatedAgentUserId bookingNumber status city pincode appointmentDate appointmentSlot laboratoryName laboratoryId packageId packageSnapshot.name testsSummary addressSummary patientName customerPhoneMasked collectionLocation totalPaise paymentStatus paymentCollectionMode paymentCollectionRef leadSource assignedAgentId createdByAgentId pinVerifiedAt pickupOtpVerifiedAt dropoffOtpVerifiedAt dropoffOtpVerifiedByName handover.receiverName handover.receiverStaffId handover.sealIntact handover.coldChainConfirmed handover.specimenCondition handover.notes handover.handedOverAt',
      )
      .sort({ appointmentDate: -1, createdAt: -1 })
      .limit(120)
      .maxTimeMS(5000)
      .lean();

    const samples = await SampleModel.find({
      bookingId: { $in: bookings.map((b) => b._id) },
    })
      .select('bookingId barcode containerType condition status laboratoryId collectedByAgentId collectedAt dropoffOtpVerifiedAt')
      .sort({_id:-1})
      .lean();
    const sampleByBooking = new Map(samples.map((s) => [String(s.bookingId), s]));
    for(const sample of samples) if(['COLLECTED','IN_TRANSIT'].includes(sample.status))
      sampleByBooking.set(String(sample.bookingId),sample);
    const activeIds = bookings.filter(b => (b.dedicatedAgentUserId || b.status !== 'AGENT_ARRIVED') &&
      ['AGENT_ARRIVED', 'SAMPLE_COLLECTED', 'SAMPLE_IN_TRANSIT'].includes(b.status)).map(b => b._id);
    const challenges = activeIds.length ? await WorkflowOtpChallengeModel.find({
      bookingId: { $in: activeIds }, authorizedActorId: principal.agentId,
      status: 'PENDING', expiresAt: { $gt: new Date() },
    }).select('bookingId testReceiver purpose authorizedRecipientName maskedRecipientPhone lastSentAt expiresAt resendCount maxResends failedAttempts maxAttempts')
      .sort({ createdAt: -1 }).lean() : [];

    const missingPkgIds = Array.from(
      new Set(
        bookings
          .filter((b) => !b.packageSnapshot?.name?.trim() && b.packageId)
          .map((b) => String(b.packageId)),
      ),
    );
    const pkgById = new Map<string, string>();
    if (missingPkgIds.length > 0) {
      const objIds = missingPkgIds.filter((id) => mongoose.isValidObjectId(id));
      const pkgs = await HealthPackageModel.find({
        $or: [
          ...(objIds.length ? [{ _id: { $in: objIds } }] : []),
          { slug: { $in: missingPkgIds } },
        ],
      })
        .select('_id slug name')
        .lean();
      for (const p of pkgs) {
        pkgById.set(String(p._id), p.name);
        if (p.slug) pkgById.set(p.slug, p.name);
      }
    }

    // Hide full address & patient contact before assignment acceptance or for lead-only orders assigned elsewhere
    const todayIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const sanitized = bookings
      .filter((b) => {
        if (b.status !== 'AGENT_ASSIGNMENT_PENDING') return true;
        return !b.appointmentDate || b.appointmentDate >= todayIst;
      })
      .map((b) => {
        const isAssignedToMe = String(b.assignedAgentId ?? '') === principal.agentId;
        const isPendingOffer = b.status === 'AGENT_ASSIGNMENT_PENDING';
        const challenge = challenges.find(c => String(c.bookingId) === String(b._id) &&
          c.purpose === (b.status === 'AGENT_ARRIVED' ? 'SAMPLE_PICKUP' : 'SAMPLE_DROPOFF'));
        const hidePii = isPendingOffer || !isAssignedToMe;
        const sample = sampleByBooking.get(String(b._id));
        const awaitingDrop = ['SAMPLE_COLLECTED','SAMPLE_IN_TRANSIT'].includes(b.status);
        const validReceipt = !awaitingDrop || (b.dropoffOtpBinding && b.dropoffOtpBinding === dropBinding(b,sample) &&
          sample?.dropoffOtpVerifiedAt?.getTime() === b.dropoffOtpVerifiedAt?.getTime());
        const expectedEarningPaise = getBookingExpectedRatePaise(b.leadSource, runtimeConfig);
        return {
          _id: b._id,
          bookingNumber: b.bookingNumber,
          status: b.status,
          agentAcceptedAt:b.agentAcceptedAt,
          agentAcceptanceStatus:b.agentAcceptedAt?'ACCEPTED':b.assignedAgentId?'PENDING':undefined,
          city: b.city,
          pincode: b.pincode,
          appointmentDate: b.appointmentDate,
          appointmentSlot: b.appointmentSlot,
          laboratoryName: b.laboratoryName,
          laboratoryId: b.laboratoryId,
          packageName:
            b.packageSnapshot?.name?.trim() ||
            (b.packageId ? pkgById.get(String(b.packageId)) : undefined) ||
            null,
          testsSummary: isPendingOffer ? [] : b.testsSummary,
          addressSummary: hidePii ? `${b.city} • PIN ${b.pincode}` : b.addressSummary,
          patientName: hidePii ? maskOfferPatientName(b.patientName) : b.patientName,
          customerPhoneMasked: hidePii ? undefined : b.customerPhoneMasked,
          collectionLocation: hidePii ? null : b.collectionLocation ?? null,
          payoutPaise: expectedEarningPaise,
          totalPaise: b.totalPaise,
          paymentStatus: b.paymentStatus,
          paymentCollectionMode: b.paymentCollectionMode,
          paymentCollectionRef: b.paymentCollectionRef,
          leadSource: b.leadSource ?? 'CUSTOMER_DIRECT',
          isAssignedToMe,
          requiresCollectionOtp: Boolean(b.dedicatedAgentUserId),
          activeOtp: challenge ? { ...challenge, resendAvailableAt: new Date(challenge.lastSentAt.getTime() + env.OTP_RESEND_COOLDOWN_SECONDS * 1000) } : null,
          isLeadGeneratedByMe: String(b.createdByAgentId ?? '') === principal.agentId,
          pinVerifiedAt: b.pinVerifiedAt ?? null,
          pickupOtpVerifiedAt: b.pickupOtpVerifiedAt ?? null,
          testReceiver: isAssignedToMe && awaitingDrop && usesTestReceiver(b),
          dropoffOtpVerifiedAt: validReceipt ? b.dropoffOtpVerifiedAt ?? null : null,
          dropoffOtpVerifiedByName: b.dropoffOtpVerifiedByName ?? null,
          handover: b.handover ?? null,
          sample: sample
            ? {
                _id: sample._id,
                barcode: sample.barcode,
                containerType: sample.containerType,
                condition: sample.condition,
                status: sample.status,
              }
            : null,
        };
      });

    sendSuccess(req, res, sanitized);
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/offers', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    await syncMissingAgentEarnings(principal.agentId).catch(() => undefined);
    const agent = await CollectionAgentModel.findById(principal.agentId).lean();
    if (!agent || agent.approvalStatus !== 'APPROVED' || agent.availability !== 'ONLINE') {
      sendSuccess(req, res, []);
      return;
    }
    const offers = await BookingModel.find(pendingOfferScope(agent, principal.agentId))
      .select(
        'bookingNumber patientName pincode city appointmentDate appointmentSlot testsSummary laboratoryName paymentStatus totalPaise leadSource collectionLocation acceptanceDeadline',
      )
      .sort({ appointmentDate: 1, appointmentSlot: 1 })
      .limit(20)
      .maxTimeMS(5000)
      .lean();

    const distanceKm = (booking: { collectionLocation?: { coordinates?: [number, number] } }) => {
      if (!agent.dispatchLocation?.coordinates || !booking.collectionLocation?.coordinates) return null;
      const [lng1, lat1] = agent.dispatchLocation.coordinates;
      const [lng2, lat2] = booking.collectionLocation.coordinates;
      const toRad = (value: number) => (value * Math.PI) / 180;
      const earthRadius = 6371;
      const dLat = toRad(lat2 - lat1);
      const dLng = toRad(lng2 - lng1);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
      return Math.round(earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
    };

    sendSuccess(req, res, offers.map((booking) => ({
      _id: booking._id,
      bookingNumber: booking.bookingNumber,
      patientDisplayName: maskOfferPatientName(booking.patientName),
      servicePincode: booking.pincode,
      collectionType: 'Home sample collection',
      locality: `${booking.city} · PIN ${booking.pincode}`,
      appointmentDate: booking.appointmentDate,
      appointmentSlot: booking.appointmentSlot,
      testsSummary: booking.testsSummary?.slice(0, 3) ?? [],
      testCount: booking.testsSummary?.length ?? 1,
      laboratoryName: booking.laboratoryName,
      paymentStatus: booking.paymentStatus,
      totalPaise: booking.totalPaise,
      leadSource: booking.leadSource ?? 'CUSTOMER_DIRECT',
      distanceKm: distanceKm(booking),
      expiresAt: booking.acceptanceDeadline ?? null,
    })));
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/offers/:id/skip', async (req, res, next) => {
  try {
    sendSuccess(req, res, { skipped: true, offerId: req.params.id });
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/active-assignment', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const booking = await BookingModel.findOne({
      assignedAgentId: principal.agentId,
      status: {
        $in: [
          'AGENT_ASSIGNED',
          'AGENT_EN_ROUTE',
          'AGENT_ARRIVED',
          'PATIENT_VERIFIED',
          'SAMPLE_COLLECTED',
          'SAMPLE_IN_TRANSIT',
          'SAMPLE_RECEIVED',
        ],
      },
    }).sort({ updatedAt: -1 }).lean();
    sendSuccess(req, res, booking ?? null);
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/assignments/:id/accept', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;

    const agent = await CollectionAgentModel.findById(principal.agentId)
      .select('pincodes city approvalStatus availability activeAssignments authorizedLaboratoryIds agentType qualification kycVerified controlledTestOnly')
      .lean();
    if (!agent || agent.approvalStatus !== 'APPROVED' || agent.availability !== 'ONLINE') {
      throw new AppError('Switch your availability to ONLINE to accept tasks.', 409, 'AGENT_OFFLINE');
    }

    const {pendingBooking, claimedOffer, duplicate} = await mongoose.connection.transaction(async session => {
      const pendingBooking = await BookingModel.findById(req.params.id).session(session);
      if (!pendingBooking) throw new AppError('Assignment not found', 404, 'NOT_FOUND');
      if (pendingBooking.status === 'AGENT_ASSIGNED' && String(pendingBooking.assignedAgentId) === principal.agentId) {
        const duplicate = !!pendingBooking.agentAcceptedAt;
        if (!duplicate) {
          pendingBooking.agentAcceptedAt = new Date();
          await pendingBooking.save({session});
        }
        return {pendingBooking, claimedOffer:false, duplicate};
      }
      await requireCurrentTerms('AGENT',principal.userId);
      const isClaimableStatus =
        pendingBooking.status === 'AGENT_ASSIGNMENT_PENDING' ||
        pendingBooking.status === 'CONFIRMED';
      if (
        !isClaimableStatus ||
        pendingBooking.collectionMethod === 'LAB_VISIT' ||
        pendingBooking.assignedAgentId ||
        pendingBooking.declinedAgentIds?.some(id => String(id) === principal.agentId)
      ) {
        throw new AppError(
          'This collection request has already been accepted by another collection partner.',
          409,
          'NOT_PENDING',
        );
      }

      if (!agent.kycVerified && !testCollector(agent)) {
        throw new AppError('KYC verification is pending approval.', 403, 'AGENT_INELIGIBLE');
      }
      if (agent.agentType !== 'PHLEBOTOMIST') {
        throw new AppError('Only phlebotomist accounts can accept home collections.', 403, 'AGENT_INELIGIBLE');
      }
      if (pendingBooking.appointmentDate < new Date(Date.now() + 330 * 60000).toISOString().slice(0,10)) {
        throw new AppError('Collection date has passed.',409,'OFFER_EXPIRED');
      }
      // Check offer validity (not expired, not already assigned)
      const offerCheck = await isOfferValid(pendingBooking._id, principal.agentId);
      if (!offerCheck.valid) {
        throw new AppError(offerCheck.reason || 'Offer no longer valid', 409, 'OFFER_INVALID');
      }

      const normalizedAgentPins = normalizePinList(agent.pincodes);
      const normalizedBookingPin = String(pendingBooking.pincode ?? '').replace(/\D/g, '').slice(0, 6);
      const pincodeAllowed =
        normalizedAgentPins.length > 0 && normalizedAgentPins.includes(normalizedBookingPin);
      if (!pincodeAllowed) {
        throw new AppError(
          'This assignment is outside your approved service PIN codes.',
          403,
          'OUTSIDE_SERVICE_AREA',
        );
      }

      const claimedBooking = await BookingModel.findOneAndUpdate(
        {
          _id: pendingBooking._id,
          status: { $in: ['AGENT_ASSIGNMENT_PENDING', 'CONFIRMED'] },
          assignedAgentId: null,
          collectionMethod: { $ne: 'LAB_VISIT' },
          declinedAgentIds: { $ne: principal.agentId },
        },
        {
          $set: {
            assignedAgentId: new mongoose.Types.ObjectId(principal.agentId),
            assignedAgentName: principal.fullName,
            agentAcceptedAt: new Date(),
            acceptanceStatus: 'ACCEPTED',
            status: 'AGENT_ASSIGNED',
          },
          $push: {
            statusHistory: {
              from: 'AGENT_ASSIGNMENT_PENDING',
              to: 'AGENT_ASSIGNED',
              actorId: principal.userId,
              actorRole: 'COLLECTION_AGENT',
              reason: 'Accepted by collection partner',
              timestamp: new Date(),
            },
          },
        },
        { new: true, session },
      );
      if (!claimedBooking) {
        throw new AppError('Assignment was just accepted by another collector.', 409, 'NOT_PENDING');
      }

      const claimed = await CollectionAgentModel.findOneAndUpdate(
        { _id: principal.agentId, availability: 'ONLINE', approvalStatus: 'APPROVED', ...collectorFilter() },
        { $inc: { activeAssignments: 1 } }, { session },
      );
      if (!claimed) throw new AppError('Agent unavailable.', 409, 'AGENT_UNAVAILABLE');

      return {pendingBooking:claimedBooking, claimedOffer:true, duplicate:false};
    });
    const pinVerified = false;
    if (duplicate) return sendSuccess(req,res,{...pendingBooking.toObject(),pinVerified});

      await recordAuditLog(req, {
        action: 'AGENT_ACCEPT_ASSIGNMENT',
        resourceType: 'Booking',
        resourceId: String(pendingBooking._id),
        summary: `${principal.fullName} accepted ${pendingBooking.bookingNumber}`,
      });

      if (claimedOffer || !duplicate) await NotificationEventHandler.onPhleboAssigned({
        bookingId: pendingBooking._id,
        agentId: principal.agentId,
        assignmentRevision: pendingBooking.acceptedAt?.getTime() ?? Date.now(),
      }).catch(() => undefined);

      emitSyncEvent('booking:updated', {
        bookingNumber: pendingBooking.bookingNumber,
        status: pendingBooking.status,
        pinVerified
      });

      sendSuccess(req, res, { ...pendingBooking.toObject(), pinVerified });

  } catch (err) {
    next(err);
  }
});

agentRouter.post('/assignments/:id/decline', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const { reason } = z.object({ reason: z.string().trim().min(3).max(500) }).parse(req.body);
    const agent = await CollectionAgentModel.findOne({ _id: principal.agentId, approvalStatus: 'APPROVED', availability: 'ONLINE' }).lean();
    if (!agent) throw new AppError('Agent unavailable.', 403, 'AGENT_UNAVAILABLE');
    const updated = await BookingModel.findOneAndUpdate({
      _id: req.params.id, ...pendingOfferScope(agent, principal.agentId),
    }, { $addToSet: { declinedAgentIds: principal.agentId } }, { new: true });
    if (!updated) {
      throw new AppError('Assignment is no longer available', 409, 'ASSIGNMENT_UNAVAILABLE');
    }
    await recordAuditLog(req, {
      action: 'AGENT_DECLINE_ASSIGNMENT',
      resourceType: 'Booking',
      resourceId: String(updated._id),
      summary: `Declined ${updated.bookingNumber}: ${reason}`,
    });
    emitSyncEvent('booking:updated', { bookingNumber: updated.bookingNumber, status: updated.status });
    sendSuccess(req, res, {declined:true});
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/assignments/:id/verify-pin', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const { pin } = z.object({ pin: z.string().regex(/^\d{4}$/) }).parse(req.body);
    const booking = await BookingModel.findById(req.params.id);
    if (!booking) throw new AppError('Assignment not found', 404, 'NOT_FOUND');
    const isOwner =
      (booking.assignedAgentId && String(booking.assignedAgentId) === principal.agentId);
    if (!isOwner) {
      throw new AppError('This assignment is not assigned to you.', 403, 'NOT_ASSIGNED_TO_AGENT');
    }
    if (booking.dedicatedAgentUserId) {
      throw new AppError('Verify the patient SMS code for this collection.', 409, 'PICKUP_OTP_REQUIRED');
    }
    if (booking.status !== 'AGENT_ARRIVED') {
      throw new AppError('PIN verification is allowed only after arrival.', 409, 'INVALID_STAGE');
    }
    if (!booking.customerId) {
      throw new AppError('Customer verification cannot be completed for this booking.', 422, 'CUSTOMER_NOT_FOUND');
    }
    const customer = await CustomerAccountModel.findById(booking.customerId).select(
      '+collectionPinCiphertext +collectionPinVerifier',
    );
    if (!customer?.collectionPinVerifier) {
      throw new AppError('Customer verification PIN is not configured.', 409, 'PIN_NOT_CONFIGURED');
    }
    if (customer.pinLockedUntil && customer.pinLockedUntil > new Date()) {
      throw new AppError(
        'Customer verification is temporarily locked due to repeated failed attempts. Please try again later or contact support.',
        429,
        'PIN_LOCKED',
      );
    }
    if (collectionPinVerifier(pin) !== customer.collectionPinVerifier) {
      const failedAttempts = (customer.pinFailedAttempts ?? 0) + 1;
      const lockThreshold = 5;
      const lockedUntil =
        failedAttempts >= lockThreshold
          ? new Date(Date.now() + 5 * 60 * 1000)
          : undefined;
      await CustomerAccountModel.findByIdAndUpdate(customer._id, {
        $set: {
          pinFailedAttempts: failedAttempts,
          pinLockedUntil: lockedUntil,
        },
      });
      await recordAuditLog(req, {
        action: 'COLLECTION_PIN_VERIFY_FAILED',
        resourceType: 'Booking',
        resourceId: String(booking._id),
        summary: `Incorrect collection verification PIN entered (attempt ${failedAttempts})`,
        result: 'DENIED',
      });
      throw new AppError('The collection verification PIN is incorrect.', 401, 'INVALID_COLLECTION_PIN');
    }

    // Successful verification resets attempts.
    await CustomerAccountModel.findByIdAndUpdate(customer._id, {
      $set: { pinFailedAttempts: 0, pinLockedUntil: null },
    });

    booking.$where = { status: 'AGENT_ARRIVED', assignedAgentId: booking.assignedAgentId };
    booking.pinVerifiedAt = new Date();
    transition(booking,'PATIENT_VERIFIED',{actorId:principal.userId,actorRole:'COLLECTION_AGENT',
      reason:'Permanent collection verification PIN confirmed'},booking.pinVerifiedAt);
    booking.pinVerifiedByAgentId = booking.assignedAgentId;
    await booking.save();
    await recordAuditLog(req, {
      action: 'COLLECTION_PIN_VERIFY_SUCCESS',
      resourceType: 'Booking',
      resourceId: String(booking._id),
      summary: 'Collection verification PIN confirmed',
    });
    emitSyncEvent('booking:updated', { bookingNumber: booking.bookingNumber, status: booking.status });
    sendSuccess(req, res, { verified: true, status: booking.status });
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/assignments/:id/verify-proof', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const body = z
      .object({
        proofType: z.enum(['PHOTO', 'SIGNATURE']),
        dataUrl: z
          .string()
          .min(64)
          .max(4_000_000)
          .refine((val) => /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(val), {
            message: 'Proof must be a valid PNG, JPEG, or WebP image.',
          }),
        note: z.string().trim().max(300).optional(),
      })
      .parse(req.body);

    const booking = await BookingModel.findById(req.params.id);
    if (!booking) throw new AppError('Assignment not found', 404, 'NOT_FOUND');
    const isOwner =
      booking.assignedAgentId && String(booking.assignedAgentId) === principal.agentId;
    if (!isOwner) {
      throw new AppError('This assignment is not assigned to you.', 403, 'NOT_ASSIGNED_TO_AGENT');
    }
    if (booking.status !== 'AGENT_ARRIVED') {
      throw new AppError(
        'Photo or signature verification is allowed only after arrival.',
        409,
        'INVALID_STAGE',
      );
    }

    const verifiedAt = new Date();
    booking.$where = { status: 'AGENT_ARRIVED', assignedAgentId: booking.assignedAgentId };
    booking.pinVerifiedAt = verifiedAt;
    booking.pinVerifiedByAgentId = booking.assignedAgentId;
    const proofLabel = body.proofType === 'PHOTO' ? 'customer photo' : 'customer signature';
    transition(
      booking,
      'PATIENT_VERIFIED',
      {
        actorId: principal.userId,
        actorRole: 'COLLECTION_AGENT',
        reason: `Verified via ${proofLabel} (SMS OTP fallback)${body.note ? ` — ${body.note}` : ''}`,
      },
      verifiedAt,
    );
    await booking.save();
    await VerificationProofModel.create({
      bookingId: booking._id,
      agentId: booking.assignedAgentId,
      proofType: body.proofType,
      dataUrl: body.dataUrl,
    });

    await recordAuditLog(req, {
      action:
        body.proofType === 'PHOTO'
          ? 'PATIENT_VERIFIED_BY_PHOTO'
          : 'PATIENT_VERIFIED_BY_SIGNATURE',
      resourceType: 'Booking',
      resourceId: String(booking._id),
      summary: `Patient verified via ${proofLabel} fallback (${body.dataUrl.length} bytes)`,
    });
    emitSyncEvent('booking:updated', {
      bookingNumber: booking.bookingNumber,
      status: booking.status,
    });
    sendSuccess(req, res, {
      verified: true,
      proofType: body.proofType,
      status: booking.status,
      verifiedAt: verifiedAt.toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/assignments/:id/status', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const { nextStatus, barcode, notes } = z
      .object({
        nextStatus: z.string().min(2),
        barcode: z.string().optional(),
        notes: z.string().optional(),
      })
      .parse(req.body);

    const booking = await BookingModel.findById(req.params.id);
    if (!booking) throw new AppError('Booking not found', 404, 'NOT_FOUND');

    const isOwner =
      (booking.assignedAgentId && String(booking.assignedAgentId) === principal.agentId);
    if (!isOwner) {
      throw new AppError(
        'You are not authorized to update an assignment belonging to another partner.',
        403,
        'NOT_ASSIGNED_TO_AGENT',
      );
    }

    if (booking.status === nextStatus && ['AGENT_EN_ROUTE','AGENT_ARRIVED','SAMPLE_IN_TRANSIT','SAMPLE_COLLECTED','COLLECTION_FAILED'].includes(nextStatus))
      return sendSuccess(req, res, booking);
    if (!['AGENT_EN_ROUTE','AGENT_ARRIVED','SAMPLE_COLLECTED','SAMPLE_IN_TRANSIT','COLLECTION_FAILED'].includes(nextStatus)
        || (nextStatus === 'SAMPLE_COLLECTED' && booking.dedicatedAgentUserId &&
          (!booking.pickupOtpVerifiedAt || String(booking.pickupOtpVerifiedByAgentId) !== principal.agentId))
        || (nextStatus === 'SAMPLE_COLLECTED' && (!booking.pinVerifiedAt || String(booking.pinVerifiedByAgentId) !== principal.agentId))
        || !canTransitionBookingState(booking.status, nextStatus as BookingState)) {
      throw new AppError(
        `Invalid transition from ${booking.status} to ${nextStatus}`,
        400,
        'INVALID_TRANSITION',
      );
    }

    const prev = booking.status;
    booking.$where = { status: prev, assignedAgentId: booking.assignedAgentId };
    if (nextStatus === 'AGENT_EN_ROUTE') booking.agentAcceptedAt ??= new Date();

    if (nextStatus === 'COLLECTION_FAILED' && notes) {
      booking.collectionFailureReason = notes;
    }
    transition(booking,nextStatus as BookingState,{actorId:principal.userId,
      actorRole:'COLLECTION_AGENT',reason:notes});
    await mongoose.connection.transaction(async (session) => {
      await booking.save({ session });
      if (nextStatus === 'COLLECTION_FAILED') {
        await CollectionAgentModel.findOneAndUpdate(
          { _id: principal.agentId, activeAssignments: { $gt: 0 } },
          { $inc: { activeAssignments: -1 } },
          { session },
        );
      } else if (nextStatus === 'SAMPLE_COLLECTED') {
      const sampleCode = barcode?.trim().toUpperCase();
      if (!sampleCode || await SampleModel.exists({barcode:sampleCode,bookingId:{$ne:booking._id}}).session(session))
        throw new AppError('A unique tube barcode is required.',409,'BARCODE_REQUIRED');
      await SampleModel.findOneAndUpdate(
        { bookingId: booking._id,bookingNumber:booking.bookingNumber,laboratoryId:booking.laboratoryId,status:'LABEL_GENERATED' },
        {
          sampleCode,
          bookingId: booking._id,
          bookingNumber: booking.bookingNumber,
          laboratoryId: booking.laboratoryId, collectedByAgentId: principal.agentId,
          collectedAt: new Date(), barcode: sampleCode,
          sampleType: 'Specimen',
          laboratoryName: booking.laboratoryName,
          currentCustodyHolder: principal.fullName,
          status: 'COLLECTED',
          $push: {
            custodyEvents: {
              eventType: 'COLLECTED',
              actorName: principal.fullName,
              actorRole: 'COLLECTION_AGENT',
              notes: notes ?? 'Patient identity verified and sample sealed',
              timestamp: new Date(),
            },
          },
        },
        { upsert: true, session },
      );
    } else if (nextStatus === 'SAMPLE_IN_TRANSIT') {
      const transit = await SampleModel.updateMany(
        { bookingId: booking._id, bookingNumber: booking.bookingNumber, laboratoryId:booking.laboratoryId,
          status: 'COLLECTED', collectedByAgentId: principal.agentId },
        {
          status: 'IN_TRANSIT',
          currentCustodyHolder: principal.fullName,
          $push: {
            custodyEvents: {
              eventType: nextStatus,
              actorName: principal.fullName,
              actorRole: 'COLLECTION_AGENT',
              notes,
              timestamp: new Date(),
            },
          },
        }, {session},
      );
      if (!transit.modifiedCount) throw new AppError('Collected specimen required.',409,'SAMPLE_MISSING');
    }
    });

    if (nextStatus === 'AGENT_ARRIVED' && booking.dedicatedAgentUserId) {
      // Only the committed arrival transition sends SMS. A failed send can be retried from the assignment.
      const sent = await OTPService.sendOrResendChallenge({
        purpose: 'SAMPLE_PICKUP', bookingId: String(booking._id),
        actorId: principal.agentId, actorRole: 'COLLECTION_AGENT',
      }).then(() => true, () => false);
      emitSyncEvent('booking:updated', { bookingNumber: booking.bookingNumber, status: booking.status });
      return sendSuccess(req, res, { ...booking.toObject(), pickupOtpSent: sent });
    }
    if (['AGENT_EN_ROUTE', 'SAMPLE_COLLECTED', 'COLLECTION_FAILED'].includes(nextStatus)) {
      if (booking.customerId) {
        const custUser = await UserModel.findOne({ customerAccountId: booking.customerId })
          .select('_id')
          .lean();
        await dispatchNotification({
          recipientUserId: custUser?._id,
          recipientPortalScope: 'customer',
          type: `COLLECTION_${nextStatus}`,
          title: `Booking #${booking.bookingNumber} Update`,
          message: `Collection status updated to ${nextStatus.replace(/_/g, ' ')}.`,
          entityType: 'Booking',
          entityId: String(booking._id),
          channels: ['IN_APP', 'SMS'],
        });
      }
      if (nextStatus === 'COLLECTION_FAILED') {
        await dispatchNotification({
          recipientPortalScope: 'admin',
          recipientUserId: booking.dedicatedAgentUserId ? booking.managingAdminId : undefined,
          type: 'COLLECTION_FAILED',
          title: `Collection Failed (#${booking.bookingNumber})`,
          message: `${principal.fullName}: ${notes || 'Specimen collection could not be completed'}.`,
          entityType: 'Booking',
          entityId: String(booking._id),
        }).catch(() => undefined);
      }
    }

    emitSyncEvent('booking:updated', { bookingNumber: booking.bookingNumber, status: booking.status });
    sendSuccess(req, res, booking);
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/support/tickets', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const tickets = await SupportTicketModel.find({
      $or: [{ requesterUserId: principal.userId }, { requesterRole: 'COLLECTION_AGENT', subject: { $regex: principal.fullName, $options: 'i' } }],
    })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();
    sendSuccess(req, res, tickets);
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/support/tickets', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const body = z.object({
      category: z.string().min(2).max(80),
      subject: z.string().trim().min(3).max(160),
      description: z.string().trim().min(10).max(2000),
      bookingReference: z.string().trim().optional(),
      priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
    }).parse(req.body);

    const normalizedBookingRef = body.bookingReference?.trim() || undefined;
    if (normalizedBookingRef) {
      const relatedBooking = await BookingModel.findOne({
        bookingNumber: normalizedBookingRef,
      })
        .select('assignedAgentId createdByAgentId')
        .lean();
      if (!relatedBooking) {
        throw new AppError(
          `Booking reference ${normalizedBookingRef} was not found.`,
          404,
          'BOOKING_NOT_FOUND',
        );
      }
      const hasAccess =
        String(relatedBooking.assignedAgentId ?? '') === principal.agentId ||
        String(relatedBooking.createdByAgentId ?? '') === principal.agentId;
      if (!hasAccess) {
        throw new AppError(
          'You can only reference bookings assigned to or generated by your account.',
          403,
          'FORBIDDEN',
        );
      }
    }

    const recentDup = await SupportTicketModel.findOne({
      requesterUserId: principal.userId,
      subject: body.subject,
      createdAt: { $gte: new Date(Date.now() - 60_000) },
    })
      .select('ticketNumber')
      .lean();
    if (recentDup) {
      throw new AppError(
        `A similar support ticket (${recentDup.ticketNumber}) was just submitted.`,
        409,
        'DUPLICATE_TICKET',
      );
    }

    const created = await SupportTicketModel.create({
      ticketNumber: `CAT-${Date.now().toString().slice(-8)}`,
      customerName: principal.fullName,
      bookingNumber: normalizedBookingRef,
      requesterUserId: principal.userId,
      requesterRole: 'COLLECTION_AGENT',
      requesterName: principal.fullName,
      category: body.category,
      subject: body.subject,
      description: body.description,
      priority: body.priority,
      status: 'OPEN',
    });

    await dispatchNotification({
      recipientPortalScope: 'admin',
      type: 'AGENT_SUPPORT_TICKET',
      title: `Agent Support Ticket ${created.ticketNumber}`,
      message: `${principal.fullName} (${body.category}): ${body.subject}`,
      entityType: 'SupportTicket',
      entityId: String(created._id),
    }).catch(() => undefined);

    await recordAuditLog(req, {
      action: 'AGENT_SUPPORT_TICKET_CREATED',
      resourceType: 'SupportTicket',
      resourceId: String(created._id),
      summary: `${principal.fullName} raised ticket ${created.ticketNumber} (${body.category})`,
    });

    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/area-requests', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const body = z
      .object({
        state: z.string().default('Gujarat'),
        city: z.string().default(principal.city),
        currentArea: z.string().min(2),
        requestedArea: z.string().min(2),
        requestedPincodes: z.array(z.string().regex(/^[1-9]\d{5}$/)).min(1).max(20),
        reason: z.string().min(3),
      })
      .parse(req.body);

    const agent=await CollectionAgentModel.findById(principal.agentId);
    if(!agent)throw new AppError('Unknown technician',404,'NOT_FOUND');
    const pins=await ServiceAreaModel.distinct('pincode',{state:agent.state,isActive:true,pincode:{$in:body.requestedPincodes}});
    if(pins.length!==body.requestedPincodes.length||pins.some(pin=>agent.pincodes.includes(pin)))throw new AppError('Invalid or duplicate coverage',400,'INVALID_PIN');
    if(await PhleboAreaRequestModel.exists({agentId:principal.agentId,status:'PENDING',requestedPincodes:{$in:pins}}))throw new AppError('Already requested',409,'DUPLICATE');
    const created = await PhleboAreaRequestModel.create({
      ...body,agentId:principal.agentId,state:agent.state,city:agent.city,
      requestCode: `PAR-${Date.now().toString().slice(-6)}`,
      phlebotomistName: principal.fullName,
      status: 'PENDING',
    });
    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});

agentRouter.patch('/availability', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const { availability } = z
      .object({ availability: z.enum(['ONLINE', 'OFFLINE', 'BUSY']) })
      .parse(req.body);

    if (availability === 'OFFLINE') {
      const activeAssignment = await BookingModel.findOne({
        assignedAgentId: principal.agentId,
        status: {
          $in: [
            'AGENT_ASSIGNED',
            'AGENT_EN_ROUTE',
            'AGENT_ARRIVED',
            'PATIENT_VERIFIED',
            'SAMPLE_COLLECTED',
            'SAMPLE_IN_TRANSIT',
          ],
        },
      })
        .select('bookingNumber status')
        .lean();
      if (activeAssignment) {
        throw new AppError(
          `Cannot go offline while assignment ${activeAssignment.bookingNumber} is active. Complete, cancel, or contact support.`,
          409,
          'ACTIVE_ASSIGNMENT_BLOCKS_OFFLINE',
        );
      }
    }

    const update: Record<string, unknown> = { availability };
    if (availability === 'ONLINE') {
      update.currentDutyStartedAt = new Date();
    } else if (availability === 'OFFLINE') {
      update.currentDutyStartedAt = null;
    }
    update.lastSeenAt = new Date();

    const updated = await CollectionAgentModel.findByIdAndUpdate(
      principal.agentId,
      { $set: update },
      { new: true },
    ).lean();

    sendSuccess(req, res, {
      availability: updated?.availability ?? availability,
      currentDutyStartedAt: updated?.currentDutyStartedAt ?? null,
    });
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/samples', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const bookings = await BookingModel.find({
      assignedAgentId: principal.agentId,
    })
      .select('bookingNumber laboratoryName city pincode appointmentDate status')
      .lean();

    const bookingNumbers = bookings.map((b) => b.bookingNumber);
    const samples = await SampleModel.find({ bookingNumber: { $in: bookingNumbers } })
      .sort({ updatedAt: -1 })
      .lean();

    const bookingMap = new Map(bookings.map((b) => [b.bookingNumber, b]));
    const enriched = samples.map((s) => ({
      ...s,
      laboratoryName: bookingMap.get(s.bookingNumber)?.laboratoryName ?? 'Partner Laboratory',
      bookingStatus: bookingMap.get(s.bookingNumber)?.status ?? 'SAMPLE_COLLECTED',
    }));

    sendSuccess(req, res, enriched);
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/heartbeat', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const body = z
      .object({
        lat: z.number().min(-90).max(90).optional(),
        lng: z.number().min(-180).max(180).optional(),
        accuracyMeters: z.number().min(0).optional(),
      })
      .parse(req.body);
    const now = new Date();
    const $set: Record<string, unknown> = {
      lastSeenAt: now,
    };
    if (typeof body.lat === 'number' && typeof body.lng === 'number') {
      // Heartbeats can repeat cached coordinates. Only /location records a fresh booking fix.
      $set.dispatchLocation = {
        type: 'Point',
        coordinates: [body.lng, body.lat],
        updatedAt: now,
      };
    }
    await CollectionAgentModel.findByIdAndUpdate(principal.agentId, { $set });
    sendSuccess(req, res, { heartbeatAt: now.toISOString() });
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/performance', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const [owned, samples] = await Promise.all([
      BookingModel.find({ assignedAgentId: principal.agentId }).lean(),
      SampleModel.find({ collectedByAgentId: principal.agentId }).lean(),
    ]);
    const accepted = owned.filter(
      (booking) =>
        !['AGENT_ASSIGNMENT_PENDING', 'ASSIGNMENT_FAILED', 'CANCELLED'].includes(booking.status),
    );
    const completed = owned.filter((booking) =>
      COMPLETED_COLLECTION_STATUSES.has(booking.status),
    );
    const rejected = samples.filter((sample) => sample.status === 'REJECTED').length;
    sendSuccess(req, res, {
      timezone: 'Asia/Kolkata',
      metrics: {
        totalAssignments: owned.length,
        acceptedAssignments: accepted.length,
        completedCollections: completed.length,
        completionRate:
          accepted.length > 0 ? Math.round((completed.length / accepted.length) * 100) : null,
        acceptanceRate:
          owned.length > 0 ? Math.round((accepted.length / owned.length) * 100) : null,
        sampleRejectionRate:
          samples.length > 0 ? Math.round((rejected / samples.length) * 100) : null,
        recollectionCount: owned.filter((booking) => booking.status === 'RECOLLECTION_REQUIRED')
          .length,
      },
    });
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/history', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const from = typeof req.query.from === 'string' ? req.query.from : '';
    const to = typeof req.query.to === 'string' ? req.query.to : '';
    const filter: Record<string, unknown> = {
      assignedAgentId: principal.agentId,
      status: {
        $in: [
          'SAMPLE_COLLECTED',
          'SAMPLE_IN_TRANSIT',
          'SAMPLE_RECEIVED',
          'SAMPLE_ACCEPTED',
          'PROCESSING',
          'REPORT_PUBLISHED',
          'COMPLETED',
          'CANCELLED',
          'COLLECTION_FAILED',
          'ASSIGNMENT_FAILED',
          'RECOLLECTION_REQUIRED',
        ],
      },
    };
    if (status) filter.status = status;
    if (q) {
      filter.$and = [
        {
          $or: [
            { bookingNumber: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
            { patientName: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
          ],
        },
      ];
    }
    if (from || to) {
      filter.appointmentDate = {};
      if (from) (filter.appointmentDate as Record<string, string>).$gte = from;
      if (to) (filter.appointmentDate as Record<string, string>).$lte = to;
    }
    const [items, total] = await Promise.all([
      BookingModel.find(filter)
        .sort({ appointmentDate: -1, updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      BookingModel.countDocuments(filter),
    ]);
    sendSuccess(req, res, { items, page, limit, total, pages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/earnings', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    await syncMissingAgentEarnings(principal.agentId).catch(() => undefined);
    const todayIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const [overview, wallet, transactions, payouts, runtimeConfig, todayBookings] = await Promise.all([
      getEarningsOverview(principal.agentId),
      getAgentWalletSummary(principal.agentId),
      EarningTransactionModel.find({ agentId: principal.agentId })
        .sort({ generatedAt: -1 })
        .limit(60)
        .lean(),
      getPayoutHistory(principal.agentId, { limit: 25, offset: 0 }),
      getAgentPortalRuntimeConfig(),
      BookingModel.find({
        assignedAgentId: principal.agentId,
        appointmentDate: todayIst,
      })
        .select('status leadSource')
        .lean(),
    ]);

    const todayPendingBookings = todayBookings.filter(
      (b) => ACTIVE_QUEUE_STATUSES.has(b.status) && !COMPLETED_COLLECTION_STATUSES.has(b.status),
    );
    const todayCancelledCount = todayBookings.filter((b) =>
      ['CANCELLED', 'COLLECTION_FAILED'].includes(b.status),
    ).length;
    const expectedTodayPendingPaise = todayPendingBookings.reduce(
      (sum, b) => sum + getBookingExpectedRatePaise(b.leadSource, runtimeConfig),
      0,
    );

    sendSuccess(req, res, {
      integrationStatus: 'ACTIVE',
      summary: {
        todayPaise: overview.today.totalPaise,
        weekPaise: overview.week.totalPaise,
        monthPaise: overview.month.totalPaise,
        pendingPaise: wallet.pendingApprovalPaise,
        pendingQcPaise: wallet.pendingQcPaise,
        reservedWithdrawalPaise: wallet.reservedWithdrawalPaise,
        paidPaise: wallet.paidPaise,
        walletBalancePaise: wallet.walletBalancePaise,
        withdrawablePaise: wallet.withdrawablePaise,
        lastWeekReceivedPaise: wallet.lastWeekReceivedPaise,
        currentWeekExpectedPaise: overview.week.totalPaise + expectedTodayPendingPaise,
        expectedTodayTotalPaise: overview.today.totalPaise + expectedTodayPendingPaise,
        todayPendingCount: todayPendingBookings.length,
        todayCancelledCount,
        baseFeePaise: runtimeConfig.baseFeePaise,
        sampleOnlyFeePaise: runtimeConfig.sampleOnlyFeePaise,
        leadCommissionPaise: runtimeConfig.leadCommissionPaise,
        perKmPaise: runtimeConfig.perKmPaise,
        minWithdrawalPaise: runtimeConfig.minWithdrawalPaise,
      },
      today: { totalPaise: overview.today.totalPaise, completedCount: overview.today.completedCount },
      week: { totalPaise: overview.week.totalPaise, completedCount: overview.week.completedCount },
      month: { totalPaise: overview.month.totalPaise, completedCount: overview.month.completedCount },
      transactions,
      payouts: payouts.payouts,
    });
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/earnings/daily', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const date = req.query.date ? new Date(req.query.date as string) : new Date();
    const summary = await getDailyEarningsSummary(principal.agentId, date);
    sendSuccess(req, res, summary);
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/earnings/weekly', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const date = req.query.date ? new Date(req.query.date as string) : new Date();
    const summary = await getWeeklyEarningsSummary(principal.agentId, date);
    sendSuccess(req, res, summary);
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/earnings/monthly', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const date = req.query.date ? new Date(req.query.date as string) : new Date();
    const summary = await getMonthlyEarningsSummary(principal.agentId, date);
    sendSuccess(req, res, summary);
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/earnings/payouts', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));
    const offset = Math.max(0, Number(req.query.offset ?? 0));
    const status = req.query.status as string | undefined;
    const history = await getPayoutHistory(principal.agentId, { limit, offset, status });
    sendSuccess(req, res, history);
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/earnings/export', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const startDate = req.query.startDate ? new Date(req.query.startDate as string) : undefined;
    const endDate = req.query.endDate ? new Date(req.query.endDate as string) : undefined;
    const includePending = req.query.includePending !== 'false';
    const csv = await generateEarningsCsv(principal.agentId, { startDate, endDate, includePending });
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="earnings-${new Date().toISOString().split('T')[0]}.csv"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/service-area', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    await syncMissingAgentEarnings(principal.agentId).catch(() => undefined);
    const agent = await CollectionAgentModel.findById(principal.agentId).lean();
    const pincodes = agent?.pincodes ?? [];
    const [requests, areas] = await Promise.all([
      PhleboAreaRequestModel.find({ agentId: principal.agentId })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
      pincodes.length
        ? ServiceAreaModel.find({ pincode: { $in: pincodes } })
            .select('pincode locality areaName cityName state isActive homeCollectionAvailable')
            .lean()
        : Promise.resolve([]),
    ]);

    const areaByPin = new Map(areas.map((a) => [a.pincode, a]));
    const agentApproved =
      agent?.approvalStatus === 'APPROVED' &&
      (Boolean(agent.kycVerified)||testCollector(agent)) &&
      agent?.agentType === 'PHLEBOTOMIST';

    const territories = pincodes.map((pin) => {
      const area = areaByPin.get(pin);
      const areaActive = area ? area.isActive && area.homeCollectionAvailable !== false : true;
      return {
        pincode: pin,
        locality: area?.locality || area?.areaName || agent?.zone || agent?.city || 'Assigned Zone',
        city: area?.cityName || agent?.city || principal.city,
        state: area?.state || agent?.state || 'India',
        approvalStatus: agent?.approvalStatus === 'APPROVED'
          ? areaActive
            ? 'APPROVED'
            : 'INACTIVE'
          : (agent?.approvalStatus ?? 'PENDING'),
        dispatchEligible: Boolean(agentApproved && areaActive && agent?.availability === 'ONLINE'),
      };
    });

    sendSuccess(req, res, {
      country: 'India',
      state: agent?.state ?? 'India',
      city: agent?.city ?? principal.city,
      zone: agent?.zone ?? '',
      pincodes,
      territories,
      approvalStatus: agent?.approvalStatus ?? 'APPROVED',
      dispatchEligible: agentApproved,
      requests,
    });
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/notifications', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const docs = await NotificationModel.find({
      $or: [
        { recipientUserId: new mongoose.Types.ObjectId(principal.userId) },
        { recipientPortalScope: 'agent', recipientUserId: null },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(60)
      .lean();

    const items = docs.map((n) => ({
      id: String(n._id),
      category: n.type,
      title: n.title,
      message: n.message,
      timestamp: n.createdAt,
      isRead: n.isRead,
      tab: (n.entityType === 'Booking' ? 'assignments' : 'updates') as 'assignments' | 'updates',
    }));

    sendSuccess(req, res, items);
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/notifications/:id/read', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const updated = await NotificationModel.findOneAndUpdate(
      {
        _id: req.params.id,
        $or: [
          { recipientUserId: new mongoose.Types.ObjectId(principal.userId) },
          { recipientPortalScope: 'agent', recipientUserId: null },
        ],
      },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true },
    );
    if (!updated) throw new AppError('Notification not found', 404, 'NOT_FOUND');
    sendSuccess(req, res, { isRead: true });
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/notifications/read-all', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    await NotificationModel.updateMany(
      {
        $or: [
          { recipientUserId: new mongoose.Types.ObjectId(principal.userId) },
          { recipientPortalScope: 'agent', recipientUserId: null },
        ],
        isRead: false,
      },
      { $set: { isRead: true, readAt: new Date() } },
    );
    sendSuccess(req, res, { ok: true });
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/routing/route', async (req, res, next) => {
  try {
    const { from, to } = z
      .object({
        from: z.object({ lat: z.number(), lng: z.number() }),
        to: z.object({ lat: z.number(), lng: z.number() }),
      })
      .parse(req.body);
    const route = await getDrivingRoute(from, to);
    sendSuccess(req, res, route);
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/location', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const { lat, lng, accuracyMeters, bookingNumber } = z
      .object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        accuracyMeters: z.number().optional(),
        bookingNumber: z.string().optional(),
      })
      .parse(req.body);

    const updatedAt = new Date().toISOString();
    await CollectionAgentModel.findByIdAndUpdate(principal.agentId, {
      $set: {
        lastLocation: {
          lat,
          lng,
          accuracyMeters: accuracyMeters ?? undefined,
          bookingNumber: bookingNumber ?? undefined,
          updatedAt: new Date(updatedAt),
        },
        dispatchLocation: {
          type: 'Point',
          coordinates: [lng, lat],
          updatedAt: new Date(updatedAt),
        },
      },
    });

    emitSyncEvent(
      'location:updated',
      {
        agentId: principal.agentId,
        agentName: principal.fullName,
        bookingNumber: bookingNumber ?? null,
        lat,
        lng,
        accuracyMeters: accuracyMeters ?? null,
        updatedAt,
      },
      { portalScope: 'admin' },
    );

    sendSuccess(req, res, { lat, lng, updatedAt });
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// CONSOLIDATED PHLEBO BOOTSTRAP (1 single HTTP round-trip for ALL tab data)
// ─────────────────────────────────────────────────────────────────────────────
const agentBootstrapCache = new Map<string, { data: unknown; expiresAt: number }>();

agentRouter.get('/bootstrap', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const cacheKey = `${principal.agentId}:${principal.userId}`;
    const cached = agentBootstrapCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now() && req.query.fresh !== '1') {
      res.setHeader('Cache-Control', 'private, max-age=10, stale-while-revalidate=30');
      sendSuccess(req, res, cached.data);
      return;
    }

    const [user, agent, onboardingApp, samples, notifications, supportTickets] = await Promise.all([
      UserModel.findById(principal.userId).select('-passwordHash -mfaSecret').lean(),
      CollectionAgentModel.findById(principal.agentId).lean(),
      CollectionPartnerApplicationModel.findOne({ linkedAgentId: principal.agentId })
        .select('applicationReference status documents kycStatus reviewNotes createdAt')
        .lean(),
      SampleModel.find({ collectedByAgentId: principal.agentId })
        .sort({ updatedAt: -1 })
        .limit(80)
        .lean(),
      NotificationModel.find({
        recipientPortalScope: 'agent',
        $or: [
          { recipientUserId: null },
          { recipientUserId: principal.userId },
        ],
      })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      SupportTicketModel.find({ requesterUserId: principal.userId })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
    ]);

    const payload = {
      profile: { user, agent, onboardingApp },
      samples,
      notifications,
      supportTickets,
      loadedAt: new Date().toISOString(),
    };

    agentBootstrapCache.set(cacheKey, { data: payload, expiresAt: Date.now() + 10_000 });
    res.setHeader('Cache-Control', 'private, max-age=10, stale-while-revalidate=30');
    sendSuccess(req, res, payload);
  } catch (err) {
    next(err);
  }
});

agentRouter.use(agentClinicalRouter);
agentRouter.use(agentRegisterOrderRouter);
agentRouter.use(agentErpMetaRouter);
