import { Router, type Router as RouterType } from 'express';
import { z } from 'zod';
import { requirePermission, recordAuditLog } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';
import { buildCsvDocument } from '../../utils/csvExport.js';
import { CityModel, ServiceAreaModel, StateModel } from '../../models/Location.js';
import { UserModel } from '../../models/User.js';
import { CollectionAgentModel, LaboratoryModel } from '../../models/Partner.js';
import { BookingModel, MedicalReportModel, SampleModel } from '../../models/Operations.js';
import { EscalationModel } from '../../models/ControlTower.js';
import { SettlementModel, SupportTicketModel, TransactionModel } from '../../models/Finance.js';
import { AuditLogModel } from '../../models/Governance.js';
import { EarningTransactionModel } from '../../models/Earnings.js';
import { runSlaEscalationSweep } from '../../services/slaService.js';
import { dispatchNotification } from '../../services/notificationService.js';
import {
  PRODUCTION_BOOKING_FILTER,
  bookingLedgerStages,
  resolveIndianStateCode,
} from '../../services/superAdminMetricsService.js';

export const superAdminGovernanceExtRouter: RouterType = Router();

function resolveDateRange(preset?: string, fromStr?: string, toStr?: string) {
  const now = new Date();
  let start: Date | undefined;
  let end: Date | undefined = now;

  switch (preset) {
    case 'today':
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      break;
    case 'yesterday': {
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, -1);
      break;
    }
    case '7d':
      start = new Date(now.getTime() - 7 * 86_400_000);
      break;
    case '30d':
      start = new Date(now.getTime() - 30 * 86_400_000);
      break;
    case 'this_month':
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case 'prev_month':
      start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      break;
    case 'fy': {
      const fyStartYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
      start = new Date(fyStartYear, 3, 1);
      break;
    }
    case 'custom':
      if (fromStr) start = new Date(fromStr);
      if (toStr) end = new Date(`${toStr}T23:59:59.999Z`);
      break;
    default:
      start = undefined;
      end = undefined;
  }

  return { start, end };
}

superAdminGovernanceExtRouter.get(
  '/analytics',
  requirePermission('analytics.read'),
  async (req, res, next) => {
    try {
      const state = req.query.state ? String(req.query.state) : undefined;
      const city = req.query.city ? String(req.query.city) : undefined;
      const laboratory = req.query.laboratory ? String(req.query.laboratory) : undefined;
      const bookingStatus = req.query.bookingStatus ? String(req.query.bookingStatus) : undefined;
      const paymentStatus = req.query.paymentStatus ? String(req.query.paymentStatus) : undefined;
      const preset = req.query.preset ? String(req.query.preset) : undefined;
      const from = req.query.from ? String(req.query.from) : undefined;
      const to = req.query.to ? String(req.query.to) : undefined;

      const { start, end } = resolveDateRange(preset, from, to);
      const match: Record<string, unknown> = {};
      if (state && state !== 'ALL') match.state = state;
      if (city && city !== 'ALL') match.city = city;
      if (laboratory && laboratory !== 'ALL') match.laboratoryName = laboratory;
      if (bookingStatus && bookingStatus !== 'ALL') match.status = bookingStatus;
      if (paymentStatus && paymentStatus !== 'ALL') match.paymentStatus = paymentStatus;
      if (start || end) {
        match.createdAt = {
          ...(start ? { $gte: start } : {}),
          ...(end ? { $lte: end } : {}),
        };
      }

      const [
        trends,
        stateContribution,
        statusDistribution,
        labPerformance,
        totals,
        publishedReportsCount,
      ] = await Promise.all([
        BookingModel.aggregate([
          { $match: match },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } },
              bookings: { $sum: 1 },
              revenuePaise: { $sum: '$totalPaise' },
              completed: {
                $sum: { $cond: [{ $in: ['$status', ['COMPLETED', 'REPORT_PUBLISHED']] }, 1, 0] },
              },
            },
          },
          { $sort: { _id: 1 } },
          { $limit: 45 },
        ]),
        BookingModel.aggregate([
          { $match: match },
          {
            $group: {
              _id: '$state',
              bookings: { $sum: 1 },
              revenuePaise: { $sum: '$totalPaise' },
              completed: {
                $sum: { $cond: [{ $in: ['$status', ['COMPLETED', 'REPORT_PUBLISHED']] }, 1, 0] },
              },
            },
          },
          { $sort: { revenuePaise: -1 } },
        ]),
        BookingModel.aggregate([
          { $match: match },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        BookingModel.aggregate([
          { $match: match },
          {
            $group: {
              _id: '$laboratoryName',
              bookings: { $sum: 1 },
              revenuePaise: { $sum: '$totalPaise' },
              completed: {
                $sum: { $cond: [{ $in: ['$status', ['COMPLETED', 'REPORT_PUBLISHED']] }, 1, 0] },
              },
            },
          },
          { $sort: { bookings: -1 } },
          { $limit: 12 },
        ]),
        BookingModel.aggregate([
          { $match: match },
          {
            $group: {
              _id: null,
              totalBookings: { $sum: 1 },
              grossRevenuePaise: { $sum: '$totalPaise' },
              completedBookings: {
                $sum: { $cond: [{ $in: ['$status', ['COMPLETED', 'REPORT_PUBLISHED']] }, 1, 0] },
              },
            },
          },
        ]),
        MedicalReportModel.countDocuments({ status: 'PUBLISHED' }),
      ]);

      // Only compute previous period comparison if both start & end exist and previous period has data
      const comparison: { bookingsDeltaPct: number | null; revenueDeltaPct: number | null } = {
        bookingsDeltaPct: null,
        revenueDeltaPct: null,
      };
      if (start && end) {
        const spanMs = Math.max(86_400_000, end.getTime() - start.getTime());
        const prevStart = new Date(start.getTime() - spanMs);
        const prevEnd = new Date(start.getTime() - 1);
        const prevMatch = { ...match, createdAt: { $gte: prevStart, $lte: prevEnd } };
        const prevTotals = await BookingModel.aggregate([
          { $match: prevMatch },
          { $group: { _id: null, bookings: { $sum: 1 }, revenuePaise: { $sum: '$totalPaise' } } },
        ]);
        const prevB = prevTotals[0]?.bookings ?? 0;
        const prevR = prevTotals[0]?.revenuePaise ?? 0;
        const currB = totals[0]?.totalBookings ?? 0;
        const currR = totals[0]?.grossRevenuePaise ?? 0;
        if (prevB > 0) comparison.bookingsDeltaPct = Math.round(((currB - prevB) / prevB) * 100);
        if (prevR > 0) comparison.revenueDeltaPct = Math.round(((currR - prevR) / prevR) * 100);
      }

      const summary = totals[0] ?? {
        totalBookings: 0,
        grossRevenuePaise: 0,
        completedBookings: 0,
      };

      sendSuccess(req, res, {
        summary: {
          ...summary,
          publishedReportsCount,
          completionRatePct:
            summary.totalBookings > 0
              ? Math.round((summary.completedBookings / summary.totalBookings) * 100)
              : 0,
          comparison,
        },
        trends: trends.map((t) => ({ date: t._id, bookings: t.bookings, revenuePaise: t.revenuePaise, completed: t.completed })),
        stateContribution: stateContribution.map((s) => ({
          state: s._id || 'Unassigned',
          bookings: s.bookings,
          revenuePaise: s.revenuePaise,
          completed: s.completed,
        })),
        statusDistribution: statusDistribution.map((s) => ({ status: s._id, count: s.count })),
        labPerformance: labPerformance.map((l) => ({
          laboratoryName: l._id,
          bookings: l.bookings,
          revenuePaise: l.revenuePaise,
          completed: l.completed,
        })),
      });
    } catch (err) {
      next(err);
    }
  },
);

superAdminGovernanceExtRouter.get('/states', requirePermission('analytics.read'), async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim().toLowerCase();
    const [stateDocs, cityDocs, areaDocs, labs, agents, admins, bookingAgg, openEscalations] =
      await Promise.all([
        StateModel.find().lean(),
        CityModel.find().lean(),
        ServiceAreaModel.find().lean(),
        LaboratoryModel.find().lean(),
        CollectionAgentModel.find().lean(),
        UserModel.find({ portalScope: 'admin', status: 'ACTIVE' })
          .select('fullName email assignedStates')
          .lean(),
        BookingModel.aggregate([
          { $match: PRODUCTION_BOOKING_FILTER },
          ...bookingLedgerStages(),
          {
            $group: {
              _id: '$state',
              contribution:{$sum:{$subtract:['$recordedCommission','$recordedEarnings']}},
              totalBookings: { $sum: 1 },
              completedBookings: {
                $sum: { $cond: [{ $in: ['$status', ['COMPLETED', 'REPORT_PUBLISHED']] }, 1, 0] },
              },
              revenuePaise: { $sum: '$totalPaise' },
            },
          },
        ]),
        EscalationModel.aggregate([
          { $match: { status: { $ne: 'RESOLVED' } } },
          { $group: { _id: '$state', openCount: { $sum: 1 } } },
        ]),
      ]);

    const stateMap = new Map<string, { name: string; code: string; operationalStatus: string; slaAcceptanceMinutes: number }>();
    for (const s of stateDocs) {
      stateMap.set(s.name, {
        name: s.name,
        code: s.code,
        operationalStatus: s.operationalStatus,
        slaAcceptanceMinutes: s.slaAcceptanceMinutes,
      });
    }
    for (const c of cityDocs) {
      if (c.state && !stateMap.has(c.state)) {
        stateMap.set(c.state, {
          name: c.state,
          code: resolveIndianStateCode(c.state),
          operationalStatus: 'ACTIVE',
          slaAcceptanceMinutes: 10,
        });
      }
    }
    for (const l of labs) {
      if (l.state && !stateMap.has(l.state)) {
        stateMap.set(l.state, {
          name: l.state,
          code: resolveIndianStateCode(l.state),
          operationalStatus: 'ACTIVE',
          slaAcceptanceMinutes: 10,
        });
      }
    }

    const rows = Array.from(stateMap.values())
      .map((st) => {
        const bk = bookingAgg.find((b) => b._id === st.name);
        const esc = openEscalations.find((e) => e._id === st.name);
        const stateAdmins = admins.filter((a) => (a.assignedStates ?? []).includes(st.name));
        const activeCities = cityDocs.filter((c) => c.state === st.name && c.isActive).length;
        const pincodesCount = areaDocs.filter(
          (a) => a.state === st.name && a.isActive && a.isServiceable !== false,
        ).length;
        const activeLabs = labs.filter(
          (l) => l.state === st.name && l.verificationStatus === 'APPROVED' && l.isActive,
        ).length;
        const activeAgents = agents.filter(
          (a) => a.state === st.name && a.approvalStatus === 'APPROVED',
        ).length;
        const totalBookings = bk?.totalBookings ?? 0;
        const openEsc = esc?.openCount ?? 0;
        const slaCompliancePct =
          totalBookings > 0
            ? Math.max(0, Math.round(((totalBookings - openEsc) / totalBookings) * 100))
            : 100;

        return {
          ...st,
          assignedStateAdmins: stateAdmins.map((a) => ({ id: String(a._id), fullName: a.fullName, email: a.email })),
          activeCities,
          serviceablePincodes: pincodesCount,
          activeLabs,
          activeAgents,
          totalBookings,
          completedBookings: bk?.completedBookings ?? 0,
          revenuePaise: bk?.revenuePaise ?? 0,
          operatingContributionPaise: bk?.contribution ?? 0,
          slaCompliancePct,
          openEscalations: openEsc,
        };
      })
      .filter((row) => !q || row.name.toLowerCase().includes(q) || row.code.toLowerCase().includes(q))
      .sort((a, b) => b.totalBookings - a.totalBookings || a.name.localeCompare(b.name));

    sendSuccess(req, res, rows);
  } catch (err) {
    next(err);
  }
});

superAdminGovernanceExtRouter.post('/states', requirePermission('locations.manage'), async (req, res, next) => {
  try {
    const body = z
      .object({
        name: z.string().trim().min(2).max(80),
        code: z.string().trim().min(2).max(6).toUpperCase(),
        slaAcceptanceMinutes: z.coerce.number().int().min(1).max(120).default(10),
        slaReportDelayHours: z.coerce.number().int().min(1).max(240).default(24),
        notes: z.string().max(400).optional(),
      })
      .parse(req.body);

    const created = await StateModel.findOneAndUpdate(
      { $or: [{ name: body.name }, { code: body.code }] },
      {
        ...body,
        operationalStatus: 'ACTIVE',
        activatedBy: req.principal?.email,
      },
      { upsert: true, new: true },
    );

    await recordAuditLog(req, {
      action: 'ACTIVATE_STATE',
      resourceType: 'State',
      resourceId: String(created._id),
      summary: `Activated state ${created.name} (${created.code})`,
    });

    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});

superAdminGovernanceExtRouter.patch(
  '/states/:code',
  requirePermission('locations.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          name: z.string().optional(),
          operationalStatus: z.enum(['ACTIVE', 'PAUSED']).optional(),
          slaAcceptanceMinutes: z.coerce.number().int().min(1).max(120).optional(),
          slaReportDelayHours: z.coerce.number().int().min(1).max(240).optional(),
          notes: z.string().max(400).optional(),
          reason: z.string().max(400).optional(),
        })
        .parse(req.body);

      const stateCode = String(req.params.code).toUpperCase();
      let updated = await StateModel.findOneAndUpdate({ code: stateCode }, body, { new: true });
      if (!updated && body.name) {
        updated = await StateModel.create({
          name: body.name,
          code: stateCode,
          operationalStatus: body.operationalStatus ?? 'ACTIVE',
          slaAcceptanceMinutes: body.slaAcceptanceMinutes ?? 10,
          slaReportDelayHours: body.slaReportDelayHours ?? 24,
          notes: body.notes ?? body.reason,
        });
      }
      if (!updated) throw new AppError('State configuration not found', 404, 'STATE_NOT_FOUND');

      await recordAuditLog(req, {
        action: 'UPDATE_STATE_CONFIG',
        resourceType: 'State',
        resourceId: String(updated._id),
        summary: `Updated ${updated.name} (${updated.code}) status=${updated.operationalStatus}${body.reason ? `: ${body.reason}` : ''}`,
      });
      sendSuccess(req, res, updated);
    } catch (err) {
      next(err);
    }
  },
);

superAdminGovernanceExtRouter.get(
  '/states/:code/detail',
  requirePermission('analytics.read'),
  async (req, res, next) => {
    try {
      const param = String(req.params.code);
      const stateDoc = await StateModel.findOne({
        $or: [{ code: param.toUpperCase() }, { name: new RegExp(`^${param}$`, 'i') }],
      }).lean();
      const stateName = stateDoc?.name ?? param;

      const [admins, cities, labs, agents, bookings, settlements] = await Promise.all([
        UserModel.find({ portalScope: 'admin', assignedStates: stateName })
          .select('-passwordHash -mfaSecret')
          .lean(),
        CityModel.find({ state: stateName }).lean(),
        LaboratoryModel.find({ state: stateName }).lean(),
        CollectionAgentModel.find({ state: stateName }).lean(),
        BookingModel.find({ state: stateName }).sort({ createdAt: -1 }).limit(30).lean(),
        SettlementModel.find().sort({ createdAt: -1 }).limit(30).lean(),
      ]);

      const labNameSet = new Set(labs.map((l) => l.name));
      const stateSettlements = settlements.filter((s) => labNameSet.has(s.laboratoryName));

      sendSuccess(req, res, {
        state: stateDoc ?? { name: stateName, code: param.toUpperCase(), operationalStatus: 'ACTIVE' },
        admins,
        cities,
        labs,
        agents,
        bookings,
        settlements: stateSettlements,
      });
    } catch (err) {
      next(err);
    }
  },
);

superAdminGovernanceExtRouter.get(
  '/control-tower',
  requirePermission('bookings.read'),
  async (req, res, next) => {
    try {
      const state = req.query.state ? String(req.query.state) : undefined;
      await runSlaEscalationSweep(state).catch(() => null);

      const scope: Record<string, unknown> = state && state !== 'ALL' ? { state } : {};
      const [
        unassignedBookings,
        failedCollections,
        rejectedSamples,
        delayedReports,
        openEscalations,
        resolvedEscalations,
        openTickets,
      ] = await Promise.all([
        BookingModel.find({
          ...scope,
          status: { $in: ['CONFIRMED', 'AGENT_ASSIGNMENT_PENDING'] },
        })
          .sort({ dispatchEligibleAt: 1 })
          .limit(25)
          .lean(),
        BookingModel.find({
          ...scope,
          status: { $in: ['COLLECTION_FAILED', 'ASSIGNMENT_FAILED'] },
        })
          .sort({ updatedAt: -1 })
          .limit(20)
          .lean(),
        SampleModel.find({ status: 'REJECTED' }).sort({ updatedAt: -1 }).limit(20).lean(),
        MedicalReportModel.find({ status: 'DELAYED' }).sort({ createdAt: -1 }).limit(20).lean(),
        EscalationModel.find({ ...scope, status: { $ne: 'RESOLVED' } })
          .sort({ createdAt: -1 })
          .limit(50)
          .lean(),
        EscalationModel.find({ ...scope, status: 'RESOLVED' })
          .sort({ resolvedAt: -1, updatedAt: -1 })
          .limit(25)
          .lean(),
        SupportTicketModel.find({ status: { $ne: 'RESOLVED' }, priority: { $in: ['HIGH', 'URGENT'] } })
          .sort({ createdAt: -1 })
          .limit(20)
          .lean(),
      ]);

      sendSuccess(req, res, {
        unassignedBookings,
        failedCollections,
        rejectedSamples,
        delayedReports,
        openEscalations,
        resolvedEscalations,
        openTickets,
      });
    } catch (err) {
      next(err);
    }
  },
);

superAdminGovernanceExtRouter.post(
  '/sla/sweep',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const result = await runSlaEscalationSweep(
        req.body?.state ? String(req.body.state) : undefined,
      );
      await recordAuditLog(req, {
        action: 'RUN_SLA_ESCALATION_SWEEP',
        resourceType: 'Escalation',
        resourceId: 'global-sweep',
        summary: `SLA sweep checked ${result.checkedBookings} bookings & ${result.checkedReports} reports; raised ${result.createdCount} escalations`,
      });
      sendSuccess(req, res, result);
    } catch (err) {
      next(err);
    }
  },
);

superAdminGovernanceExtRouter.patch(
  '/escalations/:id/resolve',
  requirePermission('bookings.manage'),
  async (req, res, next) => {
    try {
      const { resolutionNote, status, assignedOwnerName } = z
        .object({
          resolutionNote: z.string().min(3).max(500),
          status: z.enum(['OPEN', 'ACKNOWLEDGED', 'IN_REVIEW', 'RESOLVED']).default('RESOLVED'),
          assignedOwnerName: z.string().max(120).optional(),
        })
        .parse(req.body);
      const updated = await EscalationModel.findByIdAndUpdate(
        req.params.id,
        {
          status,
          resolutionNote,
          ...(assignedOwnerName ? { assignedOwnerName } : {}),
          ...(status === 'ACKNOWLEDGED' ? { acknowledgedAt: new Date() } : {}),
          ...(status === 'RESOLVED' ? { resolvedAt: new Date() } : {}),
          ...(status === 'OPEN' ? { resolvedAt: undefined } : {}),
          $push: {
            internalNotes: {
              actorEmail: req.principal?.email ?? 'super-admin',
              note: `[${status}] ${resolutionNote}`,
              timestamp: new Date(),
            },
          },
        },
        { new: true },
      );
      if (!updated) throw new AppError('Escalation not found', 404, 'NOT_FOUND');

      await recordAuditLog(req, {
        action: 'RESOLVE_ESCALATION',
        resourceType: 'Escalation',
        resourceId: String(updated._id),
        summary: `Updated ${updated.escalationCode} to ${status}: ${resolutionNote}`,
      });
      sendSuccess(req, res, updated);
    } catch (err) {
      next(err);
    }
  },
);

superAdminGovernanceExtRouter.post(
  '/pricing/simulate',
  requirePermission('settings.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          patientPayablePaise: z.coerce.number().int().min(0),
          discountPaise: z.coerce.number().int().min(0).default(0),
          labProcessingCostPaise: z.coerce.number().int().min(0),
          collectionPartnerPayoutPaise: z.coerce.number().int().min(0),
          gatewayFeeBps: z.coerce.number().int().min(0).max(500).default(200),
          taxRateBps: z.coerce.number().int().min(0).max(3000).default(0),
        })
        .parse(req.body);

      const netCollectedPaise = Math.max(0, body.patientPayablePaise - body.discountPaise);
      const paymentGatewayFeePaise = Math.round((netCollectedPaise * body.gatewayFeeBps) / 10000);
      const taxAmountPaise = Math.round((netCollectedPaise * body.taxRateBps) / 10000);
      const totalDirectCostsPaise =
        body.labProcessingCostPaise +
        body.collectionPartnerPayoutPaise +
        paymentGatewayFeePaise +
        taxAmountPaise;
      const operatingContributionPaise = netCollectedPaise - totalDirectCostsPaise;
      const marginPct =
        netCollectedPaise > 0
          ? Number(((operatingContributionPaise / netCollectedPaise) * 100).toFixed(2))
          : 0;

      sendSuccess(req, res, {
        simulationOnly: true,
        netCollectedPaise,
        paymentGatewayFeePaise,
        taxAmountPaise,
        totalDirectCostsPaise,
        operatingContributionPaise,
        marginPct,
      });
    } catch (err) {
      next(err);
    }
  },
);

superAdminGovernanceExtRouter.get(
  '/payouts/agents',
  requirePermission('settlements.manage'),
  async (req, res, next) => {
    try {
      const state = req.query.state ? String(req.query.state) : undefined;
      const filter: Record<string, unknown> = {
        status: { $in: ['SAMPLE_RECEIVED', 'SAMPLE_ACCEPTED', 'PROCESSING', 'REPORT_PUBLISHED', 'COMPLETED'] },
        assignedAgentId: { $ne: null },
      };
      if (state && state !== 'ALL') filter.state = state;

      const bookings = await BookingModel.find(filter)
        .select('bookingNumber state city assignedAgentId assignedAgentName status updatedAt')
        .sort({ updatedAt: -1 })
        .limit(150)
        .lean();

      const byAgent = new Map<
        string,
        { agentId: string; agentName: string; state: string; city: string; tasks: number; payablePaise: number }
      >();
      const earnings = await EarningTransactionModel.find({
        bookingId:{$in:bookings.map(b=>b._id)},status:{$in:['PENDING','APPROVED']},
      }).select('agentId bookingId totalPaise').lean();
      const due = new Map(earnings.map(e=>[String(e.agentId)+'/'+String(e.bookingId),e.totalPaise]));
      for (const b of bookings) {
        const key = String(b.assignedAgentId);
        const existing = byAgent.get(key) ?? {
          agentId: key,
          agentName: b.assignedAgentName ?? 'Collection Partner',
          state: b.state,
          city: b.city,
          tasks: 0,
          payablePaise: 0,
        };
        existing.tasks += 1;
        existing.payablePaise += due.get(key+'/'+String(b._id)) ?? 0;
        byAgent.set(key, existing);
      }

      sendSuccess(req, res, Array.from(byAgent.values()));
    } catch (err) {
      next(err);
    }
  },
);

superAdminGovernanceExtRouter.post(
  '/payouts/agents/approve',
  requirePermission('settlements.manage'),
  async (req, res, next) => {
    try {
      const body = z
        .object({
          agentId: z.string().min(4),
          agentName: z.string().min(2),
          amountPaise: z.coerce.number().int().positive(),
          periodLabel: z.string().min(2),
        })
        .parse(req.body);

      const settlement = await SettlementModel.create({
        settlementRef: `PAY-AG-${Date.now().toString().slice(-6)}`,
        laboratoryName: `Collection Partner: ${body.agentName}`,
        periodLabel: body.periodLabel,
        grossPaise: body.amountPaise,
        commissionPaise: 0,
        netPayablePaise: body.amountPaise,
        status: 'APPROVED',
      });

      await dispatchNotification({
        recipientPortalScope: 'agent',
        type: 'PAYOUT_APPROVED',
        title: `Payout Approved (${settlement.settlementRef})`,
        message: `Collection payout of ₹${(body.amountPaise / 100).toFixed(2)} for ${body.periodLabel} approved.`,
        entityType: 'Settlement',
        entityId: String(settlement._id),
      });

      await recordAuditLog(req, {
        action: 'APPROVE_AGENT_PAYOUT',
        resourceType: 'Settlement',
        resourceId: String(settlement._id),
        summary: `Approved payout ${settlement.settlementRef} for ${body.agentName}`,
      });
      sendSuccess(req, res, settlement, 201);
    } catch (err) {
      next(err);
    }
  },
);

superAdminGovernanceExtRouter.get(
  '/bookings/paginated',
  requirePermission('bookings.read'),
  async (req, res, next) => {
    try {
      const page = Math.max(1, Number(req.query.page ?? 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
      const state = req.query.state ? String(req.query.state) : undefined;
      const city = req.query.city ? String(req.query.city) : undefined;
      const status = req.query.status ? String(req.query.status) : undefined;
      const q = req.query.q ? String(req.query.q).trim() : undefined;

      const filter: Record<string, unknown> = {};
      if (state && state !== 'ALL') filter.state = state;
      if (city && city !== 'ALL') filter.city = city;
      if (status && status !== 'ALL') filter.status = status;
      if (q) {
        const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        filter.$or = [{ bookingNumber: regex }, { customerName: regex }, { laboratoryName: regex }];
      }

      const [items, total] = await Promise.all([
        BookingModel.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        BookingModel.countDocuments(filter),
      ]);

      sendSuccess(req, res, {
        items,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

superAdminGovernanceExtRouter.get(
  '/export/:resource',
  requirePermission('analytics.read'),
  async (req, res, next) => {
    try {
      const resource = String(req.params.resource);
      let csv = '';

      if (resource === 'bookings') {
        const state = req.query.state ? String(req.query.state) : undefined;
        const filter = state && state !== 'ALL' ? { state } : {};
        const rows = await BookingModel.find(filter).sort({ createdAt: -1 }).limit(1000).lean();
        csv = buildCsvDocument(
          [
            { header: 'Booking Number', key: 'bookingNumber' },
            { header: 'Patient', key: 'patientName' },
            { header: 'State', key: 'state' },
            { header: 'City', key: 'city' },
            { header: 'PIN Code', key: 'pincode' },
            { header: 'Laboratory', key: 'laboratoryName' },
            { header: 'Agent', key: 'assignedAgentName' },
            { header: 'Status', key: 'status' },
            { header: 'Payment Status', key: 'paymentStatus' },
            { header: 'Total (INR)', key: 'totalInr' },
          ],
          rows.map((r) => ({ ...r, totalInr: (r.totalPaise / 100).toFixed(2) })),
        );
      } else if (resource === 'laboratories') {
        const rows = await LaboratoryModel.find().sort({ state: 1, name: 1 }).lean();
        csv = buildCsvDocument(
          [
            { header: 'Name', key: 'name' },
            { header: 'State', key: 'state' },
            { header: 'City', key: 'city' },
            { header: 'Branch Area', key: 'branchArea' },
            { header: 'Status', key: 'verificationStatus' },
            { header: 'Business Model', key: 'businessModel' },
            { header: 'TAT Hours', key: 'reportTurnaroundHours' },
          ],
          rows as unknown as Record<string, unknown>[],
        );
      } else if (resource === 'settlements') {
        const rows = await SettlementModel.find().sort({ createdAt: -1 }).lean();
        csv = buildCsvDocument(
          [
            { header: 'Reference', key: 'settlementRef' },
            { header: 'Laboratory / Partner', key: 'laboratoryName' },
            { header: 'Period', key: 'periodLabel' },
            { header: 'Gross (INR)', key: 'grossInr' },
            { header: 'Commission (INR)', key: 'commInr' },
            { header: 'Net Payable (INR)', key: 'netInr' },
            { header: 'Status', key: 'status' },
          ],
          rows.map((r) => ({
            ...r,
            grossInr: (r.grossPaise / 100).toFixed(2),
            commInr: (r.commissionPaise / 100).toFixed(2),
            netInr: (r.netPayablePaise / 100).toFixed(2),
          })),
        );
      } else if (resource === 'transactions') {
        const rows = await TransactionModel.find().sort({ createdAt: -1 }).limit(1000).lean();
        csv = buildCsvDocument(
          [
            { header: 'Transaction Ref', key: 'transactionRef' },
            { header: 'Booking', key: 'bookingNumber' },
            { header: 'Gateway', key: 'gateway' },
            { header: 'Method', key: 'method' },
            { header: 'Amount (INR)', key: 'amountInr' },
            { header: 'Commission (INR)', key: 'commInr' },
            { header: 'Status', key: 'status' },
          ],
          rows.map((r) => ({
            ...r,
            amountInr: (r.amountPaise / 100).toFixed(2),
            commInr: (r.commissionPaise / 100).toFixed(2),
          })),
        );
      } else if (resource === 'audit-logs') {
        const rows = await AuditLogModel.find().sort({ createdAt: -1 }).limit(1000).lean();
        csv = buildCsvDocument(
          [
            { header: 'Actor', key: 'actorEmail' },
            { header: 'Role', key: 'actorRole' },
            { header: 'Portal', key: 'portal' },
            { header: 'Action', key: 'action' },
            { header: 'Resource', key: 'resourceType' },
            { header: 'Result', key: 'result' },
            { header: 'Summary', key: 'summary' },
          ],
          rows as unknown as Record<string, unknown>[],
        );
      } else {
        throw new AppError('Unsupported export resource', 400, 'UNSUPPORTED_EXPORT');
      }

      await recordAuditLog(req, {
        action: `EXPORT_CSV:${resource.toUpperCase()}`,
        resourceType: 'Export',
        resourceId: resource,
        summary: `Exported ${resource}.csv`,
      });

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="pathline-${resource}.csv"`);
      res.send(csv);
    } catch (err) {
      next(err);
    }
  },
);
