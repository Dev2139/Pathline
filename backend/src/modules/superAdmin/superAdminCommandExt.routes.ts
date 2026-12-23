import { Router, type Router as RouterType } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { canTransitionBookingState, type BookingState } from '@pathline/shared-types';
import { recordAuditLog, requirePermission } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { getDatabaseDiagnostics } from '../../config/database.js';
import { sendSuccess } from '../../utils/response.js';
import {
  buildSuperAdminCommandOverview,
  computeSafeDeltaPct,
  PRODUCTION_BOOKING_FILTER,
  resolveCommandDateRange,
} from '../../services/superAdminMetricsService.js';
import { CityModel, StateModel } from '../../models/Location.js';
import { BookingModel, MedicalReportModel, SampleModel } from '../../models/Operations.js';
import { SettlementModel, SupportTicketModel, TransactionModel } from '../../models/Finance.js';
import { EscalationModel, CustomerReviewModel } from '../../models/ControlTower.js';
import { AuditLogModel } from '../../models/Governance.js';
import { CollectionAgentModel, LaboratoryModel } from '../../models/Partner.js';
import { UserModel } from '../../models/User.js';
import { SessionModel } from '../../models/Identity.js';
import { CustomerAccountModel } from '../../models/CustomerBooking.js';
import { dispatchNotification } from '../../services/notificationService.js';
import { emitSyncEvent } from '../../sockets/realtime.js';

export const superAdminCommandExtRouter: RouterType = Router();

superAdminCommandExtRouter.get(
  '/command-center/overview',
  requirePermission('analytics.read'),
  async (req, res, next) => {
    try {
      const overview = await buildSuperAdminCommandOverview({
        preset: req.query.preset ? String(req.query.preset) : '30d',
        from: req.query.from ? String(req.query.from) : undefined,
        to: req.query.to ? String(req.query.to) : undefined,
        state: req.query.state ? String(req.query.state) : undefined,
        city: req.query.city ? String(req.query.city) : undefined,
        laboratory: req.query.laboratory ? String(req.query.laboratory) : undefined,
        agent: req.query.agent ? String(req.query.agent) : undefined,
        bookingStatus: req.query.bookingStatus ? String(req.query.bookingStatus) : undefined,
        paymentStatus: req.query.paymentStatus ? String(req.query.paymentStatus) : undefined,
        category: req.query.category ? String(req.query.category) : undefined,
        includeTest: req.query.includeTest === 'true',
        granularity:
          req.query.granularity === 'weekly' || req.query.granularity === 'monthly'
            ? req.query.granularity
            : 'daily',
      });
      sendSuccess(req, res, overview);
    } catch (err) {
      next(err);
    }
  },
);

superAdminCommandExtRouter.get(
  '/live-feed',
  requirePermission('bookings.read'),
  async (req, res, next) => {
    try {
      const [
        activeBookings,
        onlineAgents,
        samplesInTransit,
        samplesProcessing,
        delayedReports,
        criticalEscalations,
        openTickets,
        failedPayments,
        recentAudit,
      ] = await Promise.all([
        BookingModel.find({
          ...PRODUCTION_BOOKING_FILTER,
          status: {
            $in: [
              'CONFIRMED',
              'AGENT_ASSIGNMENT_PENDING',
              'AGENT_ASSIGNED',
              'AGENT_EN_ROUTE',
              'AGENT_ARRIVED',
              'SAMPLE_COLLECTED',
              'SAMPLE_IN_TRANSIT',
              'PROCESSING',
            ],
          },
        })
          .select('bookingNumber status city state laboratoryName updatedAt')
          .sort({ updatedAt: -1 })
          .limit(20)
          .maxTimeMS(5000)
          .lean(),
        CollectionAgentModel.find({ approvalStatus: 'APPROVED', availability: { $in: ['ONLINE', 'BUSY'] } })
          .select('fullName city state zone availability activeAssignments')
          .limit(25)
          .maxTimeMS(5000)
          .lean(),
        SampleModel.find({ status: 'IN_TRANSIT' })
          .select('sampleCode bookingNumber status updatedAt')
          .sort({ updatedAt: -1 })
          .limit(15)
          .maxTimeMS(5000)
          .lean(),
        SampleModel.find({ status: { $in: ['RECEIVED', 'ACCEPTED'] } })
          .select('sampleCode bookingNumber status updatedAt')
          .sort({ updatedAt: -1 })
          .limit(15)
          .maxTimeMS(5000)
          .lean(),
        MedicalReportModel.find({ status: { $in: ['DELAYED', 'AWAITING_CLINICAL_REVIEW'] } })
          .select('reportNumber bookingNumber status updatedAt')
          .sort({ updatedAt: -1 })
          .limit(15)
          .maxTimeMS(5000)
          .lean(),
        EscalationModel.find({ status: { $ne: 'RESOLVED' } })
          .select('escalationCode description city state raisedBy priority bookingNumber createdAt')
          .sort({ createdAt: -1 })
          .limit(20)
          .maxTimeMS(5000)
          .lean(),
        SupportTicketModel.find({ status: { $ne: 'RESOLVED' } })
          .select('ticketNumber status priority createdAt')
          .sort({ createdAt: -1 })
          .limit(15)
          .maxTimeMS(5000)
          .lean(),
        TransactionModel.find({ status: { $in: ['FAILED', 'PENDING'] } })
          .select('transactionRef bookingNumber amountPaise status createdAt')
          .sort({ createdAt: -1 })
          .limit(15)
          .maxTimeMS(5000)
          .lean(),
        AuditLogModel.find()
          .select('action summary portal actorEmail result createdAt')
          .sort({ createdAt: -1 })
          .limit(20)
          .maxTimeMS(5000)
          .lean(),
      ]);

      const feed: Array<{
        id: string;
        type: string;
        description: string;
        timestamp: string;
        location: string;
        entity: string;
        severity: 'CRITICAL' | 'HIGH' | 'INFO';
        bookingNumber?: string;
      }> = [];

      for (const esc of criticalEscalations.slice(0, 10)) {
        feed.push({
          id: `esc-${String(esc._id)}`,
          type: 'SLA_ESCALATION',
          description: `${esc.escalationCode}: ${esc.description}`,
          timestamp: String((esc as unknown as { createdAt?: Date }).createdAt ?? new Date().toISOString()),
          location: `${esc.city}, ${esc.state}`,
          entity: esc.raisedBy,
          severity: esc.priority === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
          bookingNumber: esc.bookingNumber,
        });
      }
      for (const b of activeBookings.slice(0, 10)) {
        feed.push({
          id: `bk-${String(b._id)}`,
          type: 'BOOKING_ACTIVITY',
          description: `${b.bookingNumber} status is ${b.status.replace(/_/g, ' ')}`,
          timestamp: String((b as unknown as { updatedAt?: Date }).updatedAt ?? new Date().toISOString()),
          location: `${b.city}, ${b.state}`,
          entity: b.laboratoryName,
          severity: 'INFO',
          bookingNumber: b.bookingNumber,
        });
      }
      for (const ev of recentAudit.slice(0, 10)) {
        feed.push({
          id: `aud-${String(ev._id)}`,
          type: 'GOVERNANCE_AUDIT',
          description: `${ev.action}: ${ev.summary}`,
          timestamp: String((ev as unknown as { createdAt?: Date }).createdAt ?? new Date().toISOString()),
          location: ev.portal,
          entity: ev.actorEmail,
          severity: ev.result === 'DENIED' ? 'CRITICAL' : 'INFO',
        });
      }

      feed.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      sendSuccess(req, res, {
        syncedAt: new Date().toISOString(),
        summary: {
          activeBookingsCount: activeBookings.length,
          onlineAgentsCount: onlineAgents.length,
          samplesInTransitCount: samplesInTransit.length,
          samplesProcessingCount: samplesProcessing.length,
          delayedReportsCount: delayedReports.length,
          openEscalationsCount: criticalEscalations.length,
          openTicketsCount: openTickets.length,
          paymentExceptionsCount: failedPayments.length,
        },
        activeBookings,
        onlineAgents,
        criticalEscalations,
        failedPayments,
        feed: feed.slice(0, 25),
      });
    } catch (err) {
      next(err);
    }
  },
);

superAdminCommandExtRouter.get(
  '/finance/reconciliation',
  requirePermission('settlements.manage'),
  async (req, res, next) => {
    try {
      const [bookings, transactions, settlements] = await Promise.all([
        BookingModel.find(PRODUCTION_BOOKING_FILTER)
          .select('bookingNumber totalPaise paymentStatus status laboratoryName state city createdAt')
          .sort({ createdAt: -1 })
          .limit(500)
          .lean(),
        TransactionModel.find().sort({ createdAt: -1 }).limit(500).lean(),
        SettlementModel.find().sort({ createdAt: -1 }).limit(200).lean(),
      ]);

      const txByBooking = new Map<string, typeof transactions>();
      for (const tx of transactions) {
        const arr = txByBooking.get(tx.bookingNumber) ?? [];
        arr.push(tx);
        txByBooking.set(tx.bookingNumber, arr);
      }

      const mismatches: Array<{
        kind: 'MISSING_TRANSACTION' | 'AMOUNT_MISMATCH' | 'DUPLICATE_SUCCESS_TX' | 'UNRECONCILED_TX';
        bookingNumber: string;
        bookingAmountPaise: number;
        txAmountPaise: number;
        detail: string;
      }> = [];

      for (const b of bookings) {
        const list = txByBooking.get(b.bookingNumber) ?? [];
        const successTxs = list.filter((t) => t.status === 'SUCCESS');
        if (b.paymentStatus === 'PAID' && list.length === 0) {
          mismatches.push({
            kind: 'MISSING_TRANSACTION',
            bookingNumber: b.bookingNumber,
            bookingAmountPaise: b.totalPaise,
            txAmountPaise: 0,
            detail: 'Booking marked PAID with no matching transaction record.',
          });
        } else if (successTxs.length > 1) {
          mismatches.push({
            kind: 'DUPLICATE_SUCCESS_TX',
            bookingNumber: b.bookingNumber,
            bookingAmountPaise: b.totalPaise,
            txAmountPaise: successTxs.reduce((s, t) => s + t.amountPaise, 0),
            detail: `${successTxs.length} SUCCESS transactions exist for one booking.`,
          });
        } else if (successTxs.length === 1) {
          const singleTx = successTxs[0]!;
          if (singleTx.amountPaise !== b.totalPaise) {
            mismatches.push({
              kind: 'AMOUNT_MISMATCH',
              bookingNumber: b.bookingNumber,
              bookingAmountPaise: b.totalPaise,
              txAmountPaise: singleTx.amountPaise,
              detail: `Booking total (${b.totalPaise}) != gateway amount (${singleTx.amountPaise}).`,
            });
          }
        }
      }

      for (const tx of transactions) {
        if (!tx.reconciled) {
          mismatches.push({
            kind: 'UNRECONCILED_TX',
            bookingNumber: tx.bookingNumber,
            bookingAmountPaise: tx.amountPaise,
            txAmountPaise: tx.amountPaise,
            detail: `Transaction ${tx.transactionRef} flagged unreconciled.`,
          });
        }
      }

      const totalPaidTxPaise = transactions
        .filter((t) => t.status === 'SUCCESS')
        .reduce((s, t) => s + t.amountPaise, 0);
      const totalCommissionPaise = transactions
        .filter((t) => t.status === 'SUCCESS')
        .reduce((s, t) => s + t.commissionPaise, 0);
      const totalRefundedPaise = transactions
        .filter((t) => t.status === 'REFUNDED')
        .reduce((s, t) => s + t.amountPaise, 0);
      const settledPaidPaise = settlements
        .filter((s) => s.status === 'PAID')
        .reduce((s, st) => s + st.netPayablePaise, 0);
      const settledPendingPaise = settlements
        .filter((s) => s.status !== 'PAID')
        .reduce((s, st) => s + st.netPayablePaise, 0);

      sendSuccess(req, res, {
        summary: {
          checkedBookings: bookings.length,
          checkedTransactions: transactions.length,
          mismatchCount: mismatches.length,
          totalPaidTxPaise,
          totalCommissionPaise,
          totalRefundedPaise,
          settledPaidPaise,
          settledPendingPaise,
        },
        mismatches: mismatches.slice(0, 50),
        transactions: transactions.slice(0, 80),
        settlements: settlements.slice(0, 50),
      });
    } catch (err) {
      next(err);
    }
  },
);

superAdminCommandExtRouter.post(
  '/finance/refunds/:txId/process',
  requirePermission('settlements.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          reason: z.string().trim().min(4).max(400),
          partialAmountPaise: z.coerce.number().int().positive().optional(),
        })
        .parse(req.body);

      const tx = await TransactionModel.findById(req.params.txId);
      if (!tx) throw new AppError('Transaction not found', 404, 'NOT_FOUND');
      if (tx.status === 'REFUNDED') {
        throw new AppError('Transaction is already refunded (idempotent guard).', 409, 'ALREADY_REFUNDED');
      }

      const refundPaise = body.partialAmountPaise
        ? Math.min(tx.amountPaise, body.partialAmountPaise)
        : tx.amountPaise;

      tx.status = 'REFUNDED';
      tx.reconciled = true;
      await tx.save();

      await BookingModel.findOneAndUpdate(
        { bookingNumber: tx.bookingNumber },
        { $set: { paymentStatus: 'REFUNDED' } },
      );

      await recordAuditLog(req, {
        action: 'PROCESS_REFUND',
        resourceType: 'Transaction',
        resourceId: String(tx._id),
        summary: `Refunded ₹${(refundPaise / 100).toFixed(2)} for ${tx.transactionRef} (${tx.bookingNumber}): ${body.reason}`,
      });

      sendSuccess(req, res, { transaction: tx, refundedPaise: refundPaise });
    } catch (err) {
      next(err);
    }
  },
);

superAdminCommandExtRouter.get(
  '/security-center',
  requirePermission('audit.read'),
  async (req, res, next) => {
    try {
      const now = new Date();
      const [adminUsers, activeSessions, lockedUsers, deniedAudits, recentLogins] = await Promise.all([
        UserModel.find({ portalScope: { $in: ['super-admin', 'admin', 'laboratory', 'agent'] } })
          .select('fullName email role portalScope status lastLoginAt mfaEnabled failedLoginAttempts lockedUntil assignedStates createdAt')
          .sort({ lastLoginAt: -1 })
          .limit(60)
          .lean(),
        SessionModel.countDocuments({ revokedAt: null, expiresAt: { $gt: now } }),
        UserModel.find({
          $or: [{ lockedUntil: { $gt: now } }, { failedLoginAttempts: { $gte: 3 } }],
        })
          .select('fullName email role failedLoginAttempts lockedUntil status')
          .lean(),
        AuditLogModel.find({ result: 'DENIED' }).sort({ createdAt: -1 }).limit(25).lean(),
        AuditLogModel.find({ action: { $regex: 'LOGIN|PASSWORD|INVITE|ROLE|SUSPEND', $options: 'i' } })
          .sort({ createdAt: -1 })
          .limit(30)
          .lean(),
      ]);

      sendSuccess(req, res, {
        summary: {
          totalPrivilegedAccounts: adminUsers.length,
          activeSessions,
          lockedOrAtRiskAccounts: lockedUsers.length,
          deniedAccessAttempts: deniedAudits.length,
          mfaEnabledAccounts: adminUsers.filter((u) => u.mfaEnabled).length,
        },
        adminUsers,
        lockedUsers,
        deniedAudits,
        recentLogins,
      });
    } catch (err) {
      next(err);
    }
  },
);

superAdminCommandExtRouter.get(
  '/system-health/detailed',
  requirePermission('settings.manage'),
  async (req, res, next) => {
    try {
      const start = Date.now();
      let dbStatus: 'OPERATIONAL' | 'UNAVAILABLE' = 'UNAVAILABLE';
      let dbLatencyMs: number | null = null;
      if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
        try {
          await mongoose.connection.db.admin().ping();
          dbStatus = 'OPERATIONAL';
          dbLatencyMs = Date.now() - start;
        } catch {
          dbStatus = 'UNAVAILABLE';
        }
      }

      const paymentConfigured = Boolean(process.env.RAZORPAY_KEY_ID || process.env.RAZORPAY_WEBHOOK_SECRET);
      const emailConfigured = Boolean(process.env.SMTP_HOST || process.env.RESEND_API_KEY);
      const storageConfigured = Boolean(process.env.CLOUDINARY_CLOUD_NAME || process.env.S3_BUCKET);
      const mem = process.memoryUsage();
      const dbDiag = getDatabaseDiagnostics();

      sendSuccess(req, res, {
        checkedAt: new Date().toISOString(),
        uptimeSeconds: Math.round(process.uptime()),
        memoryRssMb: Math.round(mem.rss / (1024 * 1024)),
        databaseDiagnostics: dbDiag,
        components: [
          {
            key: 'api',
            label: 'Pathline Core API Server',
            status: 'OPERATIONAL',
            detail: `Uptime ${Math.round(process.uptime())}s`,
          },
          {
            key: 'mongodb',
            label: 'MongoDB Primary Cluster',
            status: dbStatus,
            detail:
              dbLatencyMs !== null
                ? `Ping ${dbLatencyMs}ms • Pool max ${dbDiag.poolConfig.maxPoolSize} • Slow queries ${dbDiag.metrics.slowQueryCount}`
                : 'Connection unavailable',
          },
          {
            key: 'payments',
            label: 'Payment Gateway Integration',
            status: paymentConfigured ? 'OPERATIONAL' : 'MONITORING_NOT_CONFIGURED',
            detail: paymentConfigured ? 'Gateway credentials configured' : 'Using sandbox / gateway keys not set',
          },
          {
            key: 'notifications',
            label: 'Email & Notification Dispatch',
            status: emailConfigured ? 'OPERATIONAL' : 'MONITORING_NOT_CONFIGURED',
            detail: emailConfigured ? 'SMTP/provider active' : 'In-app notifications active; external SMTP unset',
          },
          {
            key: 'storage',
            label: 'Report & Media Object Storage',
            status: storageConfigured ? 'OPERATIONAL' : 'MONITORING_NOT_CONFIGURED',
            detail: storageConfigured ? 'Cloud storage bucket configured' : 'External storage env not configured',
          },
        ],
      });
    } catch (err) {
      next(err);
    }
  },
);

superAdminCommandExtRouter.get(
  '/grievances',
  requirePermission('bookings.read'),
  async (req, res, next) => {
    try {
      const status = req.query.status ? String(req.query.status) : undefined;
      const category = req.query.category ? String(req.query.category) : undefined;
      const filter: Record<string, unknown> = {};
      if (status && status !== 'ALL') filter.status = status;
      if (category && category !== 'ALL') filter.category = category;

      const [tickets, reviews] = await Promise.all([
        SupportTicketModel.find(filter).sort({ createdAt: -1 }).limit(100).lean(),
        CustomerReviewModel.find().sort({ createdAt: -1 }).limit(50).lean(),
      ]);

      sendSuccess(req, res, {
        summary: {
          totalTickets: tickets.length,
          openTickets: tickets.filter((t) => t.status === 'OPEN').length,
          inProgressTickets: tickets.filter((t) => t.status === 'IN_PROGRESS').length,
          resolvedTickets: tickets.filter((t) => t.status === 'RESOLVED').length,
          urgentTickets: tickets.filter((t) => t.priority === 'URGENT' && t.status !== 'RESOLVED').length,
          averageRating:
            reviews.length > 0
              ? Number((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(2))
              : null,
        },
        tickets,
        reviews,
      });
    } catch (err) {
      next(err);
    }
  },
);

superAdminCommandExtRouter.patch(
  '/grievances/:id',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED']),
          priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
          note: z.string().max(400).optional(),
        })
        .parse(req.body);

      const updated = await SupportTicketModel.findByIdAndUpdate(
        req.params.id,
        {
          status: body.status,
          ...(body.priority ? { priority: body.priority } : {}),
        },
        { new: true },
      );
      if (!updated) throw new AppError('Support ticket not found', 404, 'NOT_FOUND');

      await recordAuditLog(req, {
        action: 'UPDATE_GRIEVANCE_TICKET',
        resourceType: 'SupportTicket',
        resourceId: String(updated._id),
        summary: `Set ${updated.ticketNumber} status=${body.status}${body.note ? ` (${body.note})` : ''}`,
      });

      sendSuccess(req, res, updated);
    } catch (err) {
      next(err);
    }
  },
);

superAdminCommandExtRouter.get(
  '/business-intelligence',
  requirePermission('analytics.read'),
  async (req, res, next) => {
    try {
      const { start, end } = resolveCommandDateRange(
        req.query.preset ? String(req.query.preset) : 'all',
        req.query.from ? String(req.query.from) : undefined,
        req.query.to ? String(req.query.to) : undefined,
      );
      const match: Record<string, unknown> = { ...PRODUCTION_BOOKING_FILTER };
      if (start || end) {
        match.createdAt = {
          ...(start ? { $gte: start } : {}),
          ...(end ? { $lte: end } : {}),
        };
      }

      const [monthlyGrowth, topTests, labRankings, agentRankings, cancelledByReason, patientCohorts] =
        await Promise.all([
          BookingModel.aggregate([
            { $match: PRODUCTION_BOOKING_FILTER },
            {
              $group: {
                _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: 'Asia/Kolkata' } },
                bookings: { $sum: 1 },
                gbvPaise: { $sum: '$totalPaise' },
              },
            },
            { $sort: { _id: 1 } },
            { $limit: 12 },
          ]),
          BookingModel.aggregate([
            { $match: match },
            { $unwind: '$testsSummary' },
            {
              $group: {
                _id: '$testsSummary',
                bookings: { $sum: 1 },
                revenuePaise: { $sum: '$totalPaise' },
              },
            },
            { $sort: { bookings: -1 } },
            { $limit: 12 },
          ]),
          BookingModel.aggregate([
            { $match: match },
            {
              $group: {
                _id: '$laboratoryName',
                bookings: { $sum: 1 },
                completed: {
                  $sum: { $cond: [{ $in: ['$status', ['COMPLETED', 'REPORT_PUBLISHED']] }, 1, 0] },
                },
                revenuePaise: { $sum: '$totalPaise' },
              },
            },
            { $sort: { revenuePaise: -1 } },
            { $limit: 12 },
          ]),
          BookingModel.aggregate([
            { $match: { ...match, assignedAgentName: { $nin: [null, ''] } } },
            {
              $group: {
                _id: '$assignedAgentName',
                assignments: { $sum: 1 },
                completed: {
                  $sum: {
                    $cond: [
                      { $in: ['$status', ['SAMPLE_RECEIVED', 'SAMPLE_ACCEPTED', 'REPORT_PUBLISHED', 'COMPLETED']] },
                      1,
                      0,
                    ],
                  },
                },
              },
            },
            { $sort: { completed: -1 } },
            { $limit: 12 },
          ]),
          BookingModel.aggregate([
            { $match: { ...match, status: { $in: ['CANCELLED', 'COLLECTION_FAILED', 'ASSIGNMENT_FAILED'] } } },
            { $group: { _id: '$status', count: { $sum: 1 } } },
          ]),
          CustomerAccountModel.aggregate([
            { $match: { status: 'ACTIVE' } },
            {
              $group: {
                _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: 'Asia/Kolkata' } },
                newPatients: { $sum: 1 },
              },
            },
            { $sort: { _id: 1 } },
            { $limit: 12 },
          ]),
        ]);

      const growthWithDeltas = monthlyGrowth.map((m, idx) => ({
        month: m._id,
        bookings: m.bookings,
        gbvPaise: m.gbvPaise,
        momGrowthPct:
          idx > 0 ? computeSafeDeltaPct(m.gbvPaise, monthlyGrowth[idx - 1].gbvPaise) : null,
      }));

      sendSuccess(req, res, {
        monthlyGrowth: growthWithDeltas,
        topTests: topTests.map((t) => ({ name: t._id, bookings: t.bookings, revenuePaise: t.revenuePaise })),
        labRankings: labRankings.map((l) => ({
          laboratoryName: l._id,
          bookings: l.bookings,
          completed: l.completed,
          completionPct: l.bookings > 0 ? Math.round((l.completed / l.bookings) * 100) : 0,
          revenuePaise: l.revenuePaise,
        })),
        agentRankings: agentRankings.map((a) => ({
          agentName: a._id,
          assignments: a.assignments,
          completed: a.completed,
          successRatePct: a.assignments > 0 ? Math.round((a.completed / a.assignments) * 100) : 0,
        })),
        cancellationBreakdown: cancelledByReason.map((c) => ({ reason: c._id, count: c.count })),
        patientCohorts: patientCohorts.map((p) => ({ month: p._id, newPatients: p.newPatients })),
      });
    } catch (err) {
      next(err);
    }
  },
);

superAdminCommandExtRouter.get(
  '/bookings/:id/detail',
  requirePermission('bookings.read'),
  async (req, res, next) => {
    try {
      const booking = await BookingModel.findById(req.params.id).lean();
      if (!booking) throw new AppError('Booking not found', 404, 'NOT_FOUND');

      const [samples, reports, transactions, escalations, audits] = await Promise.all([
        SampleModel.find({ bookingNumber: booking.bookingNumber }).lean(),
        MedicalReportModel.find({ bookingNumber: booking.bookingNumber }).lean(),
        TransactionModel.find({ bookingNumber: booking.bookingNumber }).lean(),
        EscalationModel.find({ bookingNumber: booking.bookingNumber }).sort({ createdAt: -1 }).lean(),
        AuditLogModel.find({ summary: { $regex: booking.bookingNumber, $options: 'i' } })
          .sort({ createdAt: -1 })
          .limit(20)
          .lean(),
      ]);

      sendSuccess(req, res, { booking, samples, reports, transactions, escalations, audits });
    } catch (err) {
      next(err);
    }
  },
);

superAdminCommandExtRouter.patch(
  '/bookings/:id/intervene',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          nextStatus: z.string().min(2),
          reason: z.string().trim().min(4).max(400),
        })
        .parse(req.body);

      const booking = await BookingModel.findById(req.params.id);
      if (!booking) throw new AppError('Booking not found', 404, 'NOT_FOUND');

      if (!canTransitionBookingState(booking.status as BookingState, body.nextStatus as BookingState)) {
        throw new AppError(
          `Workflow transition ${booking.status} -> ${body.nextStatus} is invalid.`,
          400,
          'INVALID_STATE_TRANSITION',
        );
      }

      const prev = booking.status;
      booking.status = body.nextStatus as BookingState;
      booking.statusHistory.push({
        from: prev,
        to: body.nextStatus,
        actorId: req.principal?.userId ?? 'super-admin',
        actorRole: req.principal?.role ?? 'SUPER_ADMIN',
        reason: body.reason,
        timestamp: new Date(),
      });
      await booking.save();

      emitSyncEvent('booking:updated', { bookingNumber: booking.bookingNumber, status: booking.status });
      await dispatchNotification({
        recipientPortalScope: 'admin',
        type: 'BOOKING_INTERVENTION',
        title: `Booking ${booking.bookingNumber} Updated`,
        message: `Super Admin transitioned ${booking.bookingNumber} (${prev} → ${body.nextStatus}): ${body.reason}`,
        entityType: 'Booking',
        entityId: String(booking._id),
      });

      await recordAuditLog(req, {
        action: 'INTERVENE_BOOKING_STATUS',
        resourceType: 'Booking',
        resourceId: String(booking._id),
        summary: `Transitioned ${booking.bookingNumber} ${prev} -> ${body.nextStatus}: ${body.reason}`,
      });

      sendSuccess(req, res, booking);
    } catch (err) {
      next(err);
    }
  },
);

superAdminCommandExtRouter.patch(
  '/laboratories/:id/governance',
  requirePermission('laboratories.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          verificationStatus: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED']).optional(),
          isActive: z.boolean().optional(),
          commissionBps: z.coerce.number().int().min(0).max(5000).optional(),
          reason: z.string().trim().min(3).max(400),
        })
        .parse(req.body);

      const lab = await LaboratoryModel.findById(req.params.id);
      if (!lab) throw new AppError('Laboratory not found', 404, 'NOT_FOUND');

      if (body.verificationStatus) lab.verificationStatus = body.verificationStatus;
      if (body.isActive !== undefined) lab.isActive = body.isActive;
      if (body.commissionBps !== undefined) lab.commissionBps = body.commissionBps;
      await lab.save();

      await recordAuditLog(req, {
        action: 'UPDATE_LAB_GOVERNANCE',
        resourceType: 'Laboratory',
        resourceId: String(lab._id),
        summary: `Updated ${lab.name} (status=${lab.verificationStatus}, active=${lab.isActive}, comm=${lab.commissionBps}bps): ${body.reason}`,
      });

      sendSuccess(req, res, lab);
    } catch (err) {
      next(err);
    }
  },
);

superAdminCommandExtRouter.get(
  '/global-search',
  requirePermission('bookings.read'),
  async (req, res, next) => {
    try {
      const q = String(req.query.q ?? '').trim();
      if (q.length < 2) {
        sendSuccess(req, res, {
          bookings: [],
          labs: [],
          states: [],
          cities: [],
          admins: [],
          agents: [],
          tickets: [],
          settlements: [],
        });
        return;
      }

      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const [bookings, labs, states, cities, admins, agents, tickets, settlements] = await Promise.all([
        BookingModel.find({
          $or: [{ bookingNumber: regex }, { patientName: regex }, { city: regex }, { state: regex }],
        })
          .select('bookingNumber customerPhoneMasked state city status laboratoryName')
          .limit(6)
          .lean(),
        LaboratoryModel.find({ $or: [{ name: regex }, { city: regex }, { state: regex }, { laboratoryCode: regex }] })
          .select('name city state verificationStatus')
          .limit(6)
          .lean(),
        StateModel.find({ $or: [{ name: regex }, { code: regex }] }).limit(5).lean(),
        CityModel.find({ $or: [{ name: regex }, { state: regex }] }).limit(5).lean(),
        UserModel.find({
          portalScope: { $in: ['admin', 'super-admin'] },
          $or: [{ fullName: regex }, { email: regex }],
        })
          .select('fullName email role portalScope assignedStates')
          .limit(5)
          .lean(),
        CollectionAgentModel.find({ $or: [{ fullName: regex }, { city: regex }, { state: regex }] })
          .select('fullName city state availability approvalStatus')
          .limit(5)
          .lean(),
        SupportTicketModel.find({ $or: [{ ticketNumber: regex }, { subject: regex }, { category: regex }] })
          .select('ticketNumber category priority status subject')
          .limit(5)
          .lean(),
        SettlementModel.find({ $or: [{ settlementRef: regex }, { laboratoryName: regex }] })
          .select('settlementRef laboratoryName netPayablePaise status')
          .limit(5)
          .lean(),
      ]);

      sendSuccess(req, res, { bookings, labs, states, cities, admins, agents, tickets, settlements });
    } catch (err) {
      next(err);
    }
  },
);

superAdminCommandExtRouter.get(
  '/reports-quality',
  requirePermission('analytics.read'),
  async (req, res, next) => {
    try {
      const [reports, rejectedSamples, labStats, qualityTickets] = await Promise.all([
        MedicalReportModel.find().sort({ updatedAt: -1 }).limit(100).lean(),
        SampleModel.find({ status: 'REJECTED' }).sort({ updatedAt: -1 }).limit(30).lean(),
        LaboratoryModel.find({ verificationStatus: 'APPROVED' })
          .select('name city state reportTurnaroundHours rating')
          .lean(),
        SupportTicketModel.find({
          category: { $regex: 'report|quality|sample|lab', $options: 'i' },
        })
          .sort({ createdAt: -1 })
          .limit(20)
          .lean(),
      ]);

      const pending = reports.filter((r) => ['AWAITING_SAMPLE', 'PROCESSING'].includes(r.status)).length;
      const underReview = reports.filter((r) => r.status === 'AWAITING_CLINICAL_REVIEW').length;
      const published = reports.filter((r) => r.status === 'PUBLISHED').length;
      const overdue = reports.filter((r) => r.status === 'DELAYED').length;

      const avgTatHours =
        labStats.length > 0
          ? Number(
              (labStats.reduce((s, l) => s + (l.reportTurnaroundHours || 24), 0) / labStats.length).toFixed(1),
            )
          : null;

      sendSuccess(req, res, {
        summary: {
          pending,
          underReview,
          published,
          overdue,
          avgTatHours,
          sampleRejections: rejectedSamples.length,
          qualityGrievances: qualityTickets.length,
        },
        reports: reports.slice(0, 40),
        rejectedSamples,
        labQuality: labStats.map((lab) => ({
          _id: String(lab._id),
          name: lab.name,
          city: lab.city,
          state: lab.state,
          tatHours: lab.reportTurnaroundHours,
          rating: lab.rating ?? null,
          publishedCount: reports.filter((r) => r.laboratoryName === lab.name && r.status === 'PUBLISHED').length,
          delayedCount: reports.filter((r) => r.laboratoryName === lab.name && r.status === 'DELAYED').length,
        })),
      });
    } catch (err) {
      next(err);
    }
  },
);

superAdminCommandExtRouter.get(
  '/agents/analytics',
  requirePermission('agents.read'),
  async (req, res, next) => {
    try {
      const state = req.query.state ? String(req.query.state) : undefined;
      const q = String(req.query.q ?? '').trim().toLowerCase();
      const filter: Record<string, unknown> = state && state !== 'ALL' ? { state } : {};

      const [agents, bookings] = await Promise.all([
        CollectionAgentModel.find(filter)
          .select('fullName agentType state city zone approvalStatus availability activeAssignments completedCollections pincodes')
          .sort({ completedCollections: -1 })
          .lean(),
        BookingModel.find({ ...PRODUCTION_BOOKING_FILTER, assignedAgentId: { $ne: null } })
          .select('assignedAgentId status')
          .lean(),
      ]);

      const bookingMap = new Map<string, { assigned: number; completed: number; failed: number }>();
      for (const b of bookings) {
        const key = String(b.assignedAgentId);
        const cur = bookingMap.get(key) ?? { assigned: 0, completed: 0, failed: 0 };
        cur.assigned += 1;
        if (['SAMPLE_RECEIVED', 'SAMPLE_ACCEPTED', 'REPORT_PUBLISHED', 'COMPLETED'].includes(b.status)) {
          cur.completed += 1;
        } else if (b.status === 'COLLECTION_FAILED') {
          cur.failed += 1;
        }
        bookingMap.set(key, cur);
      }

      const rows = agents
        .map((a) => {
          const stats = bookingMap.get(String(a._id)) ?? { assigned: 0, completed: a.completedCollections ?? 0, failed: 0 };
          const totalHandled = Math.max(stats.assigned, stats.completed + stats.failed);
          const successRatePct =
            totalHandled > 0 ? Number(((stats.completed / totalHandled) * 100).toFixed(1)) : 100;
          return {
            _id: String(a._id),
            fullName: a.fullName,
            agentType: a.agentType,
            state: a.state,
            city: a.city,
            zone: a.zone,
            approvalStatus: a.approvalStatus,
            availability: a.availability,
            activeAssignments: a.activeAssignments ?? 0,
            completedCollections: Math.max(a.completedCollections ?? 0, stats.completed),
            failedCollections: stats.failed,
            successRatePct,
            pincodeCount: (a.pincodes ?? []).length,
          };
        })
        .filter((row) => !q || row.fullName.toLowerCase().includes(q) || row.city.toLowerCase().includes(q) || row.state.toLowerCase().includes(q));

      sendSuccess(req, res, rows);
    } catch (err) {
      next(err);
    }
  },
);

superAdminCommandExtRouter.patch(
  '/escalations/:id/notes',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const { note, assignedOwnerName } = z
        .object({
          note: z.string().trim().min(2).max(400),
          assignedOwnerName: z.string().max(120).optional(),
        })
        .parse(req.body);
      const updated = await EscalationModel.findByIdAndUpdate(
        req.params.id,
        {
          ...(assignedOwnerName ? { assignedOwnerName } : {}),
          $push: {
            internalNotes: {
              actorEmail: req.principal?.email ?? 'super-admin',
              note,
              timestamp: new Date(),
            },
          },
        },
        { new: true },
      );
      if (!updated) throw new AppError('Escalation not found', 404, 'NOT_FOUND');

      await recordAuditLog(req, {
        action: 'ADD_ESCALATION_NOTE',
        resourceType: 'Escalation',
        resourceId: String(updated._id),
        summary: `Updated ${updated.escalationCode}: ${note}`,
      });
      sendSuccess(req, res, updated);
    } catch (err) {
      next(err);
    }
  },
);

superAdminCommandExtRouter.get(
  '/audit-logs/search',
  requirePermission('audit.read'),
  async (req, res, next) => {
    try {
      const q = String(req.query.q ?? '').trim();
      const result = req.query.result ? String(req.query.result) : undefined;
      const role = req.query.role ? String(req.query.role) : undefined;
      const filter: Record<string, unknown> = {};
      if (result && result !== 'ALL') filter.result = result;
      if (role && role !== 'ALL') filter.actorRole = role;
      if (q) {
        const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        filter.$or = [
          { actorEmail: regex },
          { action: regex },
          { summary: regex },
          { resourceType: regex },
          { correlationId: regex },
        ];
      }
      const logs = await AuditLogModel.find(filter).sort({ createdAt: -1 }).limit(200).lean();
      sendSuccess(req, res, logs);
    } catch (err) {
      next(err);
    }
  },
);
