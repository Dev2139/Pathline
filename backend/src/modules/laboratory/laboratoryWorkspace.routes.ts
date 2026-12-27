import {requireCurrentTerms} from '../cms/publication.js';
import {transition} from '../../services/bookingLifecycle.js';
import { saveReportStage } from './reportLifecycle.js';
import { dispatchBookingToAgents } from '../../services/dispatchService.js';
import { generateEarningForBooking } from '../../services/earningsService.js';
import { Router, type Router as RouterType } from 'express';
import mongoose from 'mongoose';
import argon2 from 'argon2';
import { z } from 'zod';
import {
  BookingModel,
  MedicalReportModel,
  SampleModel,
  type IReportParameterResult,
} from '../../models/Operations.js';
import { LabQcRecordModel, LabQualityIncidentModel, LabSettingsModel } from '../../models/LabOperations.js';
import { TestModel } from '../../models/Catalogue.js';
import { SettlementModel, SupportTicketModel } from '../../models/Finance.js';
import { EscalationModel } from '../../models/ControlTower.js';
import { AuditLogModel } from '../../models/Governance.js';
import { CollectionAgentModel, LaboratoryModel } from '../../models/Partner.js';
import { UserModel } from '../../models/User.js';
import { AppError } from '../../middleware/errorHandler.js';
import { recordAuditLog } from '../../middleware/auth.js';
import { sendSuccess } from '../../utils/response.js';
import { emitSyncEvent } from '../../sockets/realtime.js';
import { dispatchNotification } from '../../services/notificationService.js';
import { NotificationEventHandler } from '../../services/sms/NotificationEventHandler.js';
import {
  buildLabScopeQuery,
  canAccessLabFinance,
  LAB_CLINICAL_ENTRY_ROLES,
  LAB_MANAGEMENT_ROLES,
  LAB_SIGNATORY_ROLES,
  requireLabRoles,
  type LabTokenPayload,
} from './labAuth.js';

export const laboratoryWorkspaceRouter: RouterType = Router();

const IST_OFFSET_MS = 330 * 60 * 1000;

function resolveLabDateRange(preset?: string, fromStr?: string, toStr?: string) {
  const now = new Date();
  const istNow = new Date(now.getTime() + IST_OFFSET_MS);
  const y = istNow.getUTCFullYear();
  const m = istNow.getUTCMonth();
  const d = istNow.getUTCDate();
  let start: Date | undefined;
  let end: Date | undefined = now;
  let label = 'All Time';

  switch (preset) {
    case 'today':
      start = new Date(Date.UTC(y, m, d, 0, 0, 0, 0) - IST_OFFSET_MS);
      label = 'Today';
      break;
    case 'yesterday':
      start = new Date(Date.UTC(y, m, d - 1, 0, 0, 0, 0) - IST_OFFSET_MS);
      end = new Date(Date.UTC(y, m, d - 1, 23, 59, 59, 999) - IST_OFFSET_MS);
      label = 'Yesterday';
      break;
    case '7d':
      start = new Date(now.getTime() - 7 * 86_400_000);
      label = 'Last 7 Days';
      break;
    case '30d':
      start = new Date(now.getTime() - 30 * 86_400_000);
      label = 'Last 30 Days';
      break;
    case 'this_month':
      start = new Date(Date.UTC(y, m, 1, 0, 0, 0, 0) - IST_OFFSET_MS);
      label = 'This Month';
      break;
    case 'custom':
      if (fromStr) start = new Date(`${fromStr}T00:00:00+05:30`);
      if (toStr) end = new Date(`${toStr}T23:59:59.999+05:30`);
      label = 'Custom Range';
      break;
    default:
      start = undefined;
      end = undefined;
      label = 'All Time';
  }
  return { start, end, label };
}

function getPrincipal(req: unknown): LabTokenPayload {
  return (req as { labPrincipal: LabTokenPayload }).labPrincipal;
}

async function resolveLabEntity(principal: LabTokenPayload) {
  if (principal.laboratoryId && mongoose.isValidObjectId(principal.laboratoryId)) {
    const byId = await LaboratoryModel.findById(principal.laboratoryId).lean();
    if (byId) return byId;
  }
  const baseName = principal.laboratoryName.replace(/\s*\(Demo\)\s*/i, '').trim();
  const escaped = baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return LaboratoryModel.findOne({ name: new RegExp(`^${escaped}(\\s*\\(Demo\\))?$`, 'i') }).lean();
}

function deriveDepartment(testOrCategory: string): string {
  const lower = (testOrCategory || '').toLowerCase();
  if (lower.includes('cbc') || lower.includes('hb') || lower.includes('blood') || lower.includes('esr') || lower.includes('platelet')) {
    return 'Haematology';
  }
  if (lower.includes('lipid') || lower.includes('liver') || lower.includes('lft') || lower.includes('kft') || lower.includes('kidney') || lower.includes('sugar') || lower.includes('glucose') || lower.includes('hba1c') || lower.includes('creatinine') || lower.includes('electrolyte') || lower.includes('calcium')) {
    return 'Biochemistry';
  }
  if (lower.includes('thyroid') || lower.includes('tsh') || lower.includes('hormone') || lower.includes('vitamin') || lower.includes('ferritin') || lower.includes('allergy') || lower.includes('ige')) {
    return 'Immunology';
  }
  if (lower.includes('urine') || lower.includes('stool')) {
    return 'Clinical Pathology';
  }
  if (lower.includes('culture') || lower.includes('widal') || lower.includes('typhoid') || lower.includes('dengue') || lower.includes('malaria')) {
    return 'Microbiology & Serology';
  }
  if (lower.includes('pcr') || lower.includes('rt-pcr') || lower.includes('dna') || lower.includes('rna')) {
    return 'Molecular Diagnostics';
  }
  return 'Biochemistry';
}

function istDayBucket(dt: Date, granularity: 'daily' | 'weekly' | 'monthly'): string {
  const ist = new Date(dt.getTime() + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  if (granularity === 'monthly') return `${y}-${m}`;
  if (granularity === 'weekly') {
    const startOfWeek = new Date(ist);
    startOfWeek.setUTCDate(ist.getUTCDate() - ist.getUTCDay());
    return `${String(startOfWeek.getUTCMonth() + 1).padStart(2, '0')}/${String(startOfWeek.getUTCDate()).padStart(2, '0')}`;
  }
  return `${m}/${d}`;
}

// 1. COMPREHENSIVE LABORATORY OVERVIEW DASHBOARD
laboratoryWorkspaceRouter.get('/overview', async (req, res, next) => {
  try {
    const principal = getPrincipal(req);
    const scopeQuery = buildLabScopeQuery(principal);
    const nonBookingScopeQuery = buildLabScopeQuery(principal, { excludeInternalTest: false });
    const preset = typeof req.query.preset === 'string' ? req.query.preset : 'all';
    const granularity =
      req.query.granularity === 'weekly' || req.query.granularity === 'monthly'
        ? req.query.granularity
        : 'daily';
    const range = resolveLabDateRange(
      preset,
      typeof req.query.from === 'string' ? req.query.from : undefined,
      typeof req.query.to === 'string' ? req.query.to : undefined,
    );

    const bookingDateMatch: Record<string, unknown> = { ...scopeQuery };
    if (range.start || range.end) {
      bookingDateMatch.createdAt = {
        ...(range.start ? { $gte: range.start } : {}),
        ...(range.end ? { $lte: range.end } : {}),
      };
    }

    const labEntity = resolveLabEntity(principal);
    const [
      labDoc,
      settingsDoc,
      allBookings,
      filteredBookings,
      allSamples,
      allReports,
      labTests,
      openIncidents,
      escalations,
      settlements,
      auditEvents,
    ] = await Promise.all([
      labEntity,
      LabSettingsModel.findOne({ laboratoryName: principal.laboratoryName }).lean(),
      BookingModel.find(scopeQuery).sort({ createdAt: -1 }).lean(),
      BookingModel.find(bookingDateMatch).sort({ createdAt: -1 }).lean(),
      SampleModel.find(nonBookingScopeQuery).sort({ createdAt: -1 }).lean(),
      MedicalReportModel.find(nonBookingScopeQuery).sort({ createdAt: -1 }).lean(),
      TestModel.find({
        $or: [
          ...(principal.laboratoryId && mongoose.isValidObjectId(principal.laboratoryId)
            ? [{ laboratoryId: new mongoose.Types.ObjectId(principal.laboratoryId) }]
            : []),
          { laboratoryName: principal.laboratoryName },
        ],
        isActive: true,
      })
        .select('name categorySlug sampleType reportTurnaroundHours')
        .lean(),
      LabQualityIncidentModel.find({
        laboratoryName: principal.laboratoryName,
        status: { $ne: 'RESOLVED' },
      })
        .sort({ createdAt: -1 })
        .lean(),
      EscalationModel.find({
        state: (await labEntity)?.state ?? { $exists: true },
        status: { $ne: 'RESOLVED' },
      })
        .sort({ createdAt: -1 })
        .limit(30)
        .lean(),
      canAccessLabFinance(principal.role)
        ? SettlementModel.find(nonBookingScopeQuery).sort({ createdAt: -1 }).lean()
        : Promise.resolve([]),
      AuditLogModel.find({
        $or: [
          { portal: 'laboratory' },
          { summary: { $regex: principal.laboratoryName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
        ],
      })
        .sort({ createdAt: -1 })
        .limit(15)
        .lean(),
    ]);

    const labBookingNums = new Set(allBookings.map((b) => b.bookingNumber));
    const labEscalations = escalations.filter(
      (e) => !e.bookingNumber || labBookingNums.has(e.bookingNumber),
    );

    const todayStart = resolveLabDateRange('today').start!;
    const samplesReceivedToday = allSamples.filter(
      (s) =>
        ['RECEIVED', 'ACCEPTED'].includes(s.status) &&
        new Date(s.receivedAt ?? (s as unknown as { updatedAt: Date }).updatedAt ?? new Date()) >= todayStart,
    ).length;

    const processingSamples = allSamples.filter((s) => ['RECEIVED', 'ACCEPTED'].includes(s.status)).length;
    const reportsAwaitingApproval = allReports.filter((r) =>
      ['AWAITING_CLINICAL_REVIEW', 'PROCESSING', 'CORRECTED'].includes(r.status),
    ).length;
    const pendingResults = allReports.filter((r) =>
      ['AWAITING_SAMPLE', 'PROCESSING'].includes(r.status) && (!r.results || r.results.length === 0 || r.resultsIsDraft),
    ).length;
    const publishedReports = allReports.filter((r) => r.status === 'PUBLISHED').length;
    const rejectedSamplesCount = allSamples.filter((s) => s.status === 'REJECTED').length;

    const tatHoursList = allReports
      .filter((r) => r.publishedAt && (r as unknown as { createdAt?: Date }).createdAt)
      .map((r) => {
        const startMs = new Date((r as unknown as { createdAt: Date }).createdAt).getTime();
        const endMs = new Date(r.publishedAt!).getTime();
        return Math.max(0.1, (endMs - startMs) / 3_600_000);
      });
    const avgTatHours =
      tatHoursList.length > 0
        ? Number((tatHoursList.reduce((a, b) => a + b, 0) / tatHoursList.length).toFixed(1))
        : null;

    const slaTargetHours = labDoc?.reportTurnaroundHours ?? 24;
    const nowMs = Date.now();
    const overdueReportsCount = allReports.filter((r) => {
      if (r.status === 'PUBLISHED' || r.status === 'WITHDRAWN') return false;
      const createdMs = new Date((r as unknown as { createdAt?: Date }).createdAt ?? Date.now()).getTime();
      return (nowMs - createdMs) / 3_600_000 > slaTargetHours;
    }).length;

    const criticalUnackCount = allReports.filter(
      (r) => (r.criticalFlagsCount ?? 0) > 0 && !r.criticalAcknowledged,
    ).length;

    const awaitingAcceptanceBookings = allBookings.filter(
      (b) =>
        (!b.acceptanceStatus || b.acceptanceStatus === 'PENDING') &&
        ['CONFIRMED','AGENT_ASSIGNMENT_PENDING'].includes(b.status),
    );
    const approachingDeadlineCount = awaitingAcceptanceBookings.filter((b) => {
      const deadlineMs = b.acceptanceDeadline
        ? new Date(b.acceptanceDeadline).getTime()
        : new Date((b as unknown as { createdAt?: Date }).createdAt ?? Date.now()).getTime() +
          (settingsDoc?.acceptanceSlaMinutes ?? 15) * 60_000;
      return deadlineMs - nowMs <= 15 * 60_000;
    }).length;

    // 9 workflow stages based on existing backend lifecycles
    const workflowStages = [
      {
        key: 'new',
        label: 'New Booking',
        tone: 'amber',
        count: awaitingAcceptanceBookings.length,
        targetTab: 'bookings',
      },
      {
        key: 'accepted',
        label: 'Booking Accepted',
        tone: 'amber',
        count: allBookings.filter(
          (b) =>
            b.acceptanceStatus === 'ACCEPTED' &&
            ['CONFIRMED', 'AGENT_ASSIGNMENT_PENDING', 'AGENT_ASSIGNED', 'AGENT_EN_ROUTE', 'AGENT_ARRIVED'].includes(b.status),
        ).length,
        targetTab: 'worklist',
      },
      {
        key: 'awaiting_sample',
        label: 'Awaiting Sample',
        tone: 'amber',
        count: allSamples.filter((s) => ['LABEL_GENERATED', 'COLLECTED', 'IN_TRANSIT'].includes(s.status)).length,
        targetTab: 'samples',
      },
      {
        key: 'received',
        label: 'Sample Received',
        tone: 'teal',
        count: allSamples.filter((s) => s.status === 'RECEIVED').length,
        targetTab: 'samples',
      },
      {
        key: 'processing',
        label: 'Processing',
        tone: 'blue',
        count: allReports.filter((r) => r.status === 'PROCESSING').length,
        targetTab: 'processing',
      },
      {
        key: 'result_entry',
        label: 'Result Entry',
        tone: 'blue',
        count: pendingResults,
        targetTab: 'results',
      },
      {
        key: 'clinical_review',
        label: 'Clinical Review',
        tone: 'purple',
        count: allReports.filter((r) => r.status === 'AWAITING_CLINICAL_REVIEW').length,
        targetTab: 'approvals',
      },
      {
        key: 'approved',
        label: 'Report Approved',
        tone: 'green',
        count: allReports.filter((r) => r.status === 'APPROVED').length,
        targetTab: 'approvals',
      },
      {
        key: 'published',
        label: 'Report Published',
        tone: 'green',
        count: publishedReports,
        targetTab: 'published',
      },
    ];

    // Grouped workload series (bookings, samples received, reports published)
    const seriesMap = new Map<
      string,
      { period: string; bookings: number; samplesReceived: number; reportsPublished: number }
    >();
    for (const b of filteredBookings) {
      const dt = new Date((b as unknown as { createdAt?: Date }).createdAt ?? Date.now());
      const p = istDayBucket(dt, granularity);
      const entry = seriesMap.get(p) ?? {
        period: p,
        bookings: 0,
        samplesReceived: 0,
        reportsPublished: 0,
      };
      entry.bookings += 1;
      seriesMap.set(p, entry);
    }
    for (const s of allSamples) {
      if (!['RECEIVED', 'ACCEPTED'].includes(s.status)) continue;
      const dt = new Date(s.receivedAt ?? (s as unknown as { createdAt?: Date }).createdAt ?? Date.now());
      if (range.start && dt < range.start) continue;
      const p = istDayBucket(dt, granularity);
      const entry = seriesMap.get(p) ?? {
        period: p,
        bookings: 0,
        samplesReceived: 0,
        reportsPublished: 0,
      };
      entry.samplesReceived += 1;
      seriesMap.set(p, entry);
    }
    for (const r of allReports) {
      if (r.status !== 'PUBLISHED' || !r.publishedAt) continue;
      const dt = new Date(r.publishedAt);
      if (range.start && dt < range.start) continue;
      const p = istDayBucket(dt, granularity);
      const entry = seriesMap.get(p) ?? {
        period: p,
        bookings: 0,
        samplesReceived: 0,
        reportsPublished: 0,
      };
      entry.reportsPublished += 1;
      seriesMap.set(p, entry);
    }
    const workloadSeries = Array.from(seriesMap.values()).slice(-14);

    // Department distribution derived from actual configured catalogue tests (or active report departments if catalogue subset is small)
    const deptCounts = new Map<string, number>();
    for (const t of labTests) {
      const dept = deriveDepartment(`${t.name} ${t.categorySlug ?? ''} ${t.sampleType ?? ''}`);
      deptCounts.set(dept, (deptCounts.get(dept) ?? 0) + 1);
    }
    const DEPT_COLORS: Record<string, string> = {
      Haematology: '#DC2626',
      Biochemistry: '#2563EB',
      Immunology: '#7C3AED',
      'Clinical Pathology': '#0D9488',
      'Microbiology & Serology': '#D97706',
      'Molecular Diagnostics': '#16A34A',
    };
    const departmentDistribution = Array.from(deptCounts.entries()).map(([name, count]) => ({
      name,
      count,
      color: DEPT_COLORS[name] ?? '#FFCC00',
    }));

    // Performance rates computed from real records
    const decidedBookings = allBookings.filter((b) =>
      ['ACCEPTED', 'REJECTED'].includes(b.acceptanceStatus ?? ''),
    );
    const acceptedBookingsCount = allBookings.filter((b) => b.acceptanceStatus === 'ACCEPTED').length;
    const acceptanceRatePct =
      decidedBookings.length > 0
        ? Math.round((acceptedBookingsCount / decidedBookings.length) * 100)
        : allBookings.length > 0
          ? 100
          : null;

    const totalSamplesCount = allSamples.length;
    const sampleAcceptanceRatePct =
      totalSamplesCount > 0
        ? Math.round(((totalSamplesCount - rejectedSamplesCount) / totalSamplesCount) * 100)
        : null;

    const onTimeReportsCount = tatHoursList.filter((h) => h <= slaTargetHours).length;
    const onTimePublicationPct =
      tatHoursList.length > 0
        ? Math.round((onTimeReportsCount / tatHoursList.length) * 100)
        : null;

    const totalReportsCount = allReports.length;
    const correctedReportsCount = allReports.filter(
      (r) => r.status === 'CORRECTED' || (r.version ?? 1) > 1,
    ).length;
    const correctionRatePct =
      totalReportsCount > 0
        ? Number(((correctedReportsCount / totalReportsCount) * 100).toFixed(1))
        : null;

    const slaCompliancePct =
      totalReportsCount > 0
        ? Math.max(
            0,
            Math.round(((totalReportsCount - overdueReportsCount) / totalReportsCount) * 100),
          )
        : 100;

    // Tickets relevant to laboratory
    const labTickets = await SupportTicketModel.find({
      ...(labBookingNums.size > 0 ? { bookingNumber: { $in: Array.from(labBookingNums) } } : { _id: null }),
      status: { $ne: 'RESOLVED' },
    }).lean();

    // Financial summary for authorized roles only (strictly computed from commission + settlements)
    let financialSummary: {
      authorized: boolean;
      grossEligiblePaise: number;
      deductionsPaise: number;
      netEarningsPaise: number;
      settledPaise: number;
      outstandingPaise: number;
    } = {
      authorized: false,
      grossEligiblePaise: 0,
      deductionsPaise: 0,
      netEarningsPaise: 0,
      settledPaise: 0,
      outstandingPaise: 0,
    };

    if (canAccessLabFinance(principal.role)) {
      const commissionBps = labDoc?.commissionBps ?? 1500;
      const eligibleBookings = allBookings.filter(
        (b) => b.paymentStatus === 'PAID' && !['CANCELLED', 'PAYMENT_FAILED'].includes(b.status),
      );
      const grossEligiblePaise = eligibleBookings.reduce((acc, b) => acc + (b.totalPaise ?? 0), 0);
      const deductionsPaise = Math.round((grossEligiblePaise * commissionBps) / 10000);
      const netEarningsPaise = Math.max(0, grossEligiblePaise - deductionsPaise);
      const settledPaise = settlements
        .filter((s) => ['APPROVED', 'PAID'].includes(s.status))
        .reduce((acc, s) => acc + (s.netPayablePaise ?? 0), 0);
      const outstandingPaise = Math.max(0, netEarningsPaise - settledPaise);

      financialSummary = {
        authorized: true,
        grossEligiblePaise,
        deductionsPaise,
        netEarningsPaise,
        settledPaise,
        outstandingPaise,
      };
    }

    sendSuccess(req, res, {
      meta: {
        laboratoryName: labDoc?.name ?? principal.laboratoryName,
        city: labDoc?.city ?? '',
        state: labDoc?.state ?? '',
        operationalStatus: labDoc?.isActive === false ? 'PAUSED' : 'ACTIVE',
        verificationStatus: labDoc?.verificationStatus ?? 'APPROVED',
        reportTurnaroundHours: slaTargetHours,
        rangeLabel: range.label,
        generatedAt: new Date().toISOString(),
        permissions: principal.permissions ?? [],
        role: principal.role,
      },
      kpis: {
        incomingBookings: filteredBookings.length,
        liveIncomingBookings: awaitingAcceptanceBookings.length,
        samplesInProcessing: processingSamples,
        reportsAwaitingApproval: reportsAwaitingApproval,
        publishedReports,
        samplesReceivedToday,
        pendingResults,
        overdueReportsCount,
        rejectedSamplesCount,
        avgTatHours,
        slaCompliancePct,
        criticalUnackCount,
      },
      workflowStages,
      charts: {
        workloadSeries,
        departmentDistribution,
        totalCatalogueTests: labTests.length,
      },
      performance: {
        slaCompliancePct,
        acceptanceRatePct,
        onTimePublicationPct,
        sampleAcceptanceRatePct,
        avgTatHours,
        correctionRatePct,
      },
      attention: [
        {
          key: 'critical',
          title: 'Critical Results Awaiting Acknowledgement',
          count: criticalUnackCount,
          severity: criticalUnackCount > 0 ? 'critical' : 'ok',
          target: 'quality',
        },
        {
          key: 'overdue',
          title: 'Overdue Diagnostic Reports',
          count: overdueReportsCount,
          severity: overdueReportsCount > 0 ? 'critical' : 'ok',
          target: 'approvals',
        },
        {
          key: 'approvals',
          title: 'Reports Awaiting Signatory Approval',
          count: allReports.filter((r) => r.status === 'AWAITING_CLINICAL_REVIEW').length,
          severity: 'warn',
          target: 'approvals',
        },
        {
          key: 'deadline',
          title: 'Bookings Approaching Acceptance Deadline',
          count: approachingDeadlineCount,
          severity: approachingDeadlineCount > 0 ? 'warn' : 'ok',
          target: 'bookings',
        },
        {
          key: 'rejected',
          title: 'Rejected Samples / Recollection Required',
          count: rejectedSamplesCount,
          severity: rejectedSamplesCount > 0 ? 'warn' : 'ok',
          target: 'samples',
        },
        {
          key: 'incidents',
          title: 'Open Quality Incidents & CAPA',
          count: openIncidents.length,
          severity: openIncidents.length > 0 ? 'warn' : 'ok',
          target: 'quality',
        },
        {
          key: 'grievances',
          title: 'Active Patient Grievances',
          count: labTickets.length,
          severity: labTickets.length > 0 ? 'warn' : 'ok',
          target: 'grievances',
        },
        {
          key: 'escalations',
          title: 'Open SLA Escalations',
          count: labEscalations.length,
          severity: labEscalations.length > 0 ? 'critical' : 'ok',
          target: 'sla',
        },
      ],
      financialSummary,
      recentActivity: auditEvents.slice(0, 10).map((ev) => ({
        _id: ev._id,
        action: ev.action,
        summary: ev.summary,
        actorEmail: ev.actorEmail,
        result: ev.result,
        createdAt: (ev as unknown as { createdAt?: Date }).createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// 2. CENTRALIZED LIVE WORKLIST (Server-side tabs, search, priority, SLA sorting & pagination)
laboratoryWorkspaceRouter.get('/worklist', async (req, res, next) => {
  try {
    const principal = getPrincipal(req);
    const scopeQuery = buildLabScopeQuery(principal);
    const nonBookingScopeQuery = buildLabScopeQuery(principal, { excludeInternalTest: false });
    const tab = typeof req.query.tab === 'string' ? req.query.tab : 'my-tasks';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const deptFilter = typeof req.query.department === 'string' ? req.query.department : 'ALL';
    const priorityFilter = typeof req.query.priority === 'string' ? req.query.priority : 'ALL';
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(50, Math.max(5, Number(req.query.limit ?? 15)));

    const [labDoc, bookings, samples, reports] = await Promise.all([
      resolveLabEntity(principal),
      BookingModel.find(scopeQuery).sort({ createdAt: -1 }).limit(200).lean(),
      SampleModel.find(nonBookingScopeQuery).sort({ createdAt: -1 }).limit(200).lean(),
      MedicalReportModel.find(nonBookingScopeQuery).sort({ createdAt: -1 }).limit(200).lean(),
    ]);

    const slaHours = labDoc?.reportTurnaroundHours ?? 24;
    const bookingByNum = new Map(bookings.map((b) => [b.bookingNumber, b]));
    const sampleByNum = new Map(samples.map((s) => [s.bookingNumber, s]));

    interface WorklistRow {
      id: string;
      kind: 'BOOKING' | 'SAMPLE' | 'REPORT';
      bookingNumber: string;
      sampleCode?: string;
      reportNumber?: string;
      patientName: string;
      testOrPackage: string;
      department: string;
      priority: 'ROUTINE' | 'URGENT' | 'STAT';
      stage: string;
      assignedStaff: string;
      deadlineAt: string;
      remainingMinutes: number;
      isOverdue: boolean;
      hasCritical: boolean;
      targetTab: string;
    }

    const rows: WorklistRow[] = [];
    const seenNums = new Set<string>();
    const nowMs = Date.now();

    for (const r of reports) {
      seenNums.add(r.bookingNumber);
      const bk = bookingByNum.get(r.bookingNumber);
      const smp = sampleByNum.get(r.bookingNumber);
      const createdMs = new Date((r as unknown as { createdAt?: Date }).createdAt ?? Date.now()).getTime();
      const deadlineMs = r.expectedCompletionAt
        ? new Date(r.expectedCompletionAt).getTime()
        : createdMs + slaHours * 3_600_000;
      const remainingMinutes = Math.round((deadlineMs - nowMs) / 60_000);
      const isOverdue = r.status !== 'PUBLISHED' && remainingMinutes < 0;
      const priority = (r.priority as 'ROUTINE' | 'URGENT' | 'STAT') ?? ((r.criticalFlagsCount ?? 0) > 0 ? 'STAT' : 'ROUTINE');
      const stage =
        r.status === 'PUBLISHED'
          ? 'REPORT_PUBLISHED'
          : r.status === 'APPROVED'
            ? 'REPORT_APPROVED'
            : r.status === 'AWAITING_CLINICAL_REVIEW'
              ? 'CLINICAL_REVIEW'
              : !r.results || r.results.length === 0 || r.resultsIsDraft
                ? 'RESULT_ENTRY'
                : 'PROCESSING';

      rows.push({
        id: String(r._id),
        kind: 'REPORT',
        bookingNumber: r.bookingNumber,
        sampleCode: smp?.sampleCode,
        reportNumber: r.reportNumber,
        patientName: bk?.patientName ?? r.patientReference,
        testOrPackage: r.testName,
        department: r.department || deriveDepartment(r.testName),
        priority,
        stage,
        assignedStaff: r.assignedTechnicianName || 'Unassigned',
        deadlineAt: new Date(deadlineMs).toISOString(),
        remainingMinutes,
        isOverdue,
        hasCritical: (r.criticalFlagsCount ?? 0) > 0,
        targetTab:
          r.status === 'PUBLISHED'
            ? 'published'
            : r.status === 'AWAITING_CLINICAL_REVIEW'
              ? 'approvals'
              : 'results',
      });
    }

    for (const b of bookings) {
      if (seenNums.has(b.bookingNumber)) continue;
      const smp = sampleByNum.get(b.bookingNumber);
      const createdMs = new Date((b as unknown as { createdAt?: Date }).createdAt ?? Date.now()).getTime();
      const deadlineMs = b.acceptanceDeadline
        ? new Date(b.acceptanceDeadline).getTime()
        : createdMs + slaHours * 3_600_000;
      const remainingMinutes = Math.round((deadlineMs - nowMs) / 60_000);
      rows.push({
        id: String(b._id),
        kind: smp ? 'SAMPLE' : 'BOOKING',
        bookingNumber: b.bookingNumber,
        sampleCode: smp?.sampleCode,
        patientName: b.patientName,
        testOrPackage: b.testsSummary?.join(', ') || 'Diagnostic Panel',
        department: deriveDepartment(b.testsSummary?.[0] ?? ''),
        priority: 'ROUTINE',
        stage: b.status,
        assignedStaff: b.assignedAgentName ?? 'Pending Assignment',
        deadlineAt: new Date(deadlineMs).toISOString(),
        remainingMinutes,
        isOverdue: !['COMPLETED', 'CANCELLED', 'REPORT_PUBLISHED'].includes(b.status) && remainingMinutes < 0,
        hasCritical: false,
        targetTab: smp ? 'samples' : 'bookings',
      });
    }

    const filtered = rows.filter((row) => {
      if (tab === 'incoming' && !['BOOKING_CREATED', 'CONFIRMED', 'AGENT_ASSIGNMENT_PENDING', 'AGENT_ASSIGNED'].includes(row.stage)) {
        return false;
      }
      if (tab === 'awaiting-samples' && !['LABEL_GENERATED', 'COLLECTED', 'IN_TRANSIT', 'AGENT_EN_ROUTE', 'AGENT_ARRIVED', 'SAMPLE_COLLECTED', 'SAMPLE_IN_TRANSIT'].includes(row.stage)) {
        return false;
      }
      if (tab === 'processing' && !['RECEIVED', 'ACCEPTED', 'SAMPLE_RECEIVED','SAMPLE_ACCEPTED','PROCESSING'].includes(row.stage)) {
        return false;
      }
      if (tab === 'pending-results' && row.stage !== 'RESULT_ENTRY') return false;
      if (tab === 'awaiting-review' && row.stage !== 'CLINICAL_REVIEW') return false;
      if (tab === 'awaiting-approval' && !['CLINICAL_REVIEW', 'REPORT_APPROVED'].includes(row.stage)) return false;
      if (tab === 'overdue' && !row.isOverdue) return false;
      if (tab === 'completed' && !['REPORT_PUBLISHED', 'COMPLETED'].includes(row.stage)) return false;
      if (tab === 'my-tasks') {
        if (['REPORT_PUBLISHED', 'COMPLETED', 'CANCELLED'].includes(row.stage)) return false;
        if (principal.role === 'LAB_SIGNATORY' && !['CLINICAL_REVIEW', 'REPORT_APPROVED'].includes(row.stage) && !row.hasCritical) {
          return false;
        }
      }
      if (deptFilter !== 'ALL' && row.department !== deptFilter) return false;
      if (priorityFilter !== 'ALL' && row.priority !== priorityFilter) return false;
      if (q) {
        const hay = `${row.bookingNumber} ${row.sampleCode ?? ''} ${row.reportNumber ?? ''} ${row.patientName} ${row.testOrPackage} ${row.department}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Prioritize critical -> urgent -> overdue -> shortest remaining SLA
    filtered.sort((a, b) => {
      if (a.hasCritical !== b.hasCritical) return a.hasCritical ? -1 : 1;
      if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
      return a.remainingMinutes - b.remainingMinutes;
    });

    const total = filtered.length;
    const paged = filtered.slice((page - 1) * limit, page * limit);

    sendSuccess(req, res, {
      items: paged,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    next(err);
  }
});

// 3. INTRA-LAB AUTHORIZED GLOBAL SEARCH (Ctrl + K)
laboratoryWorkspaceRouter.get('/global-search', async (req, res, next) => {
  try {
    const principal = getPrincipal(req);
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q.length < 2) {
      sendSuccess(req, res, { bookings: [], samples: [], reports: [], tests: [] });
      return;
    }
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const scopeQuery = buildLabScopeQuery(principal);
    const nonBookingScopeQuery = buildLabScopeQuery(principal, { excludeInternalTest: false });

    const [bookings, samples, reports, tests] = await Promise.all([
      BookingModel.find({
        ...scopeQuery,
        $or: [{ bookingNumber: regex }, { patientName: regex }, { testsSummary: regex }],
      })
        .select('bookingNumber patientName status appointmentDate testsSummary')
        .limit(6)
        .lean(),
      SampleModel.find({
        ...nonBookingScopeQuery,
        $or: [{ sampleCode: regex }, { barcode: regex }, { bookingNumber: regex }, { sampleType: regex }],
      })
        .select('sampleCode bookingNumber sampleType status barcode')
        .limit(6)
        .lean(),
      MedicalReportModel.find({
        ...nonBookingScopeQuery,
        $or: [{ reportNumber: regex }, { bookingNumber: regex }, { testName: regex }, { patientReference: regex }],
      })
        .select('reportNumber bookingNumber testName status version')
        .limit(6)
        .lean(),
      TestModel.find({
        laboratoryName: principal.laboratoryName,
        isActive: true,
        $or: [{ name: regex }, { code: regex }],
      })
        .select('code name sampleType pricePaise')
        .limit(6)
        .lean(),
    ]);

    sendSuccess(req, res, { bookings, samples, reports, tests });
  } catch (err) {
    next(err);
  }
});

// 4. INCOMING BOOKING ACCEPTANCE / REJECTION / CLARIFICATION
laboratoryWorkspaceRouter.post(
  '/bookings/:id/decision',
  requireLabRoles(new Set(['LAB_OWNER', 'LAB_MANAGER', 'LAB_PARTNER', 'SAMPLE_RECEPTIONIST'])),
  async (req, res, next) => {
    try {
      const principal = getPrincipal(req);
      const body = z
        .object({
          decision: z.enum(['ACCEPT', 'REJECT', 'CLARIFY', 'CHECK_IN', 'COLLECT']),
          sampleType: z.string().trim().min(2).max(100).optional(),
          barcode: z.string().trim().min(3).max(100).optional(),
          reason: z.string().min(3).max(400).optional(),
        })
        .parse(req.body);

      const booking = await BookingModel.findOne({
        _id: req.params.id,
        ...buildLabScopeQuery(principal),
      });
      if (!booking) throw new AppError('Booking not found for this laboratory', 404, 'NOT_FOUND');

      const visit = booking.collectionMethod === 'LAB_VISIT';
      const checkIn = body.decision === 'CHECK_IN';
      if (checkIn || body.decision === 'COLLECT') {
        if (!visit || booking.acceptanceStatus !== 'ACCEPTED' ||
          booking.status !== (checkIn ? 'CONFIRMED' : 'PATIENT_VERIFIED')) {
          throw new AppError('Invalid laboratory visit stage.', 409, 'INVALID_STAGE');
        }
        const from = booking.status;
        const to = checkIn ? 'PATIENT_VERIFIED' : 'SAMPLE_COLLECTED';
        const event = { from, to, actorId: principal.userId, actorRole: principal.role, timestamp: new Date() };
        const updated = await mongoose.connection.transaction(async session => {
          const result = await BookingModel.findOneAndUpdate({
            _id: booking._id, status: from, acceptanceStatus: 'ACCEPTED', ...buildLabScopeQuery(principal),
          }, { $set: { status: to }, $push: { statusHistory: event } }, { session, new: true });
          if (!result) throw new AppError('Booking changed.', 409, 'INVALID_STAGE');
          if (!checkIn) {
            if (!body.barcode || !body.sampleType) throw new AppError('Specimen and barcode required.', 400, 'SPECIMEN_REQUIRED');
            await new SampleModel({
              sampleCode: body.barcode, barcode: body.barcode, sampleType: body.sampleType,
              bookingId: booking._id, bookingNumber: booking.bookingNumber, laboratoryId: booking.laboratoryId,
              laboratoryName: booking.laboratoryName, collectedAt: event.timestamp, collectedByName: principal.fullName,
              currentCustodyHolder: principal.fullName, status: 'COLLECTED',
              custodyEvents: [{ eventType: to, actorName: principal.fullName, actorRole: principal.role, timestamp: event.timestamp }],
            }).save({ session });
          }
          return result;
        });
        await recordAuditLog(req, { action: 'LAB_VISIT_' + body.decision, resourceType: 'Booking', resourceId: String(booking._id), summary: to });
        emitSyncEvent('booking:updated', { bookingNumber: booking.bookingNumber, status: to });
        sendSuccess(req, res, updated);
        return;
      }
      if (!['CONFIRMED','AGENT_ASSIGNMENT_PENDING'].includes(booking.status) ||
          booking.acceptanceStatus === 'REJECTED' || booking.acceptanceStatus === 'ACCEPTED') {
        throw new AppError('Booking is no longer awaiting a decision.', 409, 'INVALID_STAGE');
      }
      booking.$where = { status: booking.status, acceptanceStatus: { $nin: ['ACCEPTED','REJECTED'] } };
      if (body.decision === 'ACCEPT') {
        await requireCurrentTerms('LAB',principal.userId);
        booking.acceptanceStatus = 'ACCEPTED';
        booking.acceptedAt = new Date();
        booking.acceptedByUserId = new mongoose.Types.ObjectId(principal.userId);
        if (!visit && booking.status === 'CONFIRMED') {
          const prevStatus = booking.status;
          booking.status = 'AGENT_ASSIGNMENT_PENDING';
          booking.statusHistory.push({
            from: prevStatus,
            to: 'AGENT_ASSIGNMENT_PENDING',
            actorId: principal.userId,
            actorRole: principal.role,
            reason: `Accepted by ${principal.laboratoryName}`,
            timestamp: new Date(),
          });
        }
      } else if (body.decision === 'REJECT') {
        if (!body.reason || body.reason.trim().length < 5) {
          throw new AppError('Structured rejection reason is required.', 400, 'REASON_REQUIRED');
        }
        booking.acceptanceStatus = 'REJECTED';
        booking.rejectionReason = body.reason.trim();
        const prev = booking.status;
        booking.status = 'ASSIGNMENT_FAILED';
        booking.statusHistory.push({
          from: prev,
          to: 'ASSIGNMENT_FAILED',
          actorId: principal.userId,
          actorRole: principal.role,
          reason: `Lab rejected: ${body.reason.trim()}`,
          timestamp: new Date(),
        });
        await EscalationModel.create({
          escalationCode: `ESC-LAB-${Date.now().toString().slice(-6)}`,
          bookingNumber: booking.bookingNumber,
          slaRuleKey: 'LAB_BOOKING_REJECTED',
          uniqueEventKey: `LAB_REJECT_${booking.bookingNumber}`,
          state: booking.state,
          city: booking.city,
          category: 'Laboratory Booking Rejection',
          priority: 'HIGH',
          description: `${principal.laboratoryName} declined booking ${booking.bookingNumber}: ${body.reason.trim()}`,
          raisedBy: principal.email,
          status: 'OPEN',
        }).catch(() => null);
      } else {
        booking.acceptanceStatus = 'CLARIFICATION_REQUESTED';
        booking.clarificationNote = body.reason?.trim() || 'Operational clarification requested';
      }

      await booking.save();
      if (!visit && body.decision === 'ACCEPT') {
        await dispatchBookingToAgents(booking._id).catch(() => undefined);
      }
      await recordAuditLog(req, {
        action: `LAB_BOOKING_${body.decision}`,
        resourceType: 'Booking',
        resourceId: String(booking._id),
        summary: `Laboratory ${body.decision} booking ${booking.bookingNumber}${body.reason ? `: ${body.reason}` : ''}`,
      });
      emitSyncEvent('booking:updated', { bookingNumber: booking.bookingNumber });
      sendSuccess(req, res, booking);
    } catch (err) {
      next(err);
    }
  },
);

// 5. ENHANCED SAMPLE MANAGEMENT (Condition, Department, Storage, Disposal & Non-cancelling Rejection)
laboratoryWorkspaceRouter.post(['/samples/:id/custody','/samples/:id/action'],
  requireLabRoles(new Set(['LAB_OWNER','LAB_MANAGER','LAB_PARTNER','SAMPLE_RECEPTIONIST','LAB_TECHNICIAN','LAB_SIGNATORY'])), async (req, res, next) => {
  try {
    const principal = getPrincipal(req);
    const body = z
      .object({
        action: z.enum(['RECEIVE', 'ACCEPT', 'REJECT', 'STORE', 'DISPOSE']),
        condition: z
          .enum(['GOOD', 'HEMOLYZED', 'CLOTTED', 'INSUFFICIENT', 'LEAKAGE', 'WRONG_TUBE', 'UNLABELLED'])
          .optional(),
        department: z.string().max(80).optional(),
        containerType: z.string().max(80).optional(),
        barcode: z.string().max(80).optional(),
        storageLocation: z.string().max(120).optional(),
        storageTemp: z.string().max(40).optional(),
        disposalMethod: z.string().max(120).optional(),
        reason: z.string().max(400).optional(),
      })
      .parse(req.body);

    const sample = await SampleModel.findOne({
      _id: req.params.id,
      ...buildLabScopeQuery(principal, { excludeInternalTest: false }),
    });
    if (!sample) throw new AppError('Sample not found for this laboratory', 404, 'NOT_FOUND');

    const booking = await BookingModel.findOne({ _id: sample.bookingId, bookingNumber: sample.bookingNumber, ...buildLabScopeQuery(principal) });
    if (!booking || (body.barcode && body.barcode !== (sample.barcode || sample.sampleCode))) {
      throw new AppError('Specimen does not match this booking.', 409, 'SAMPLE_MISMATCH');
    }
    const receiving = body.action === 'RECEIVE';
    const onSite = booking.collectionMethod === 'LAB_VISIT';
    if (receiving && !onSite) throw new AppError('Finish verified laboratory handover first.',409,'HANDOVER_REQUIRED');
    if ((receiving && (sample.status !== (onSite ? 'COLLECTED' : 'IN_TRANSIT') ||
      booking.status !== (onSite ? 'SAMPLE_COLLECTED' : 'SAMPLE_IN_TRANSIT'))) ||
      (['ACCEPT','REJECT'].includes(body.action) && (sample.status !== 'RECEIVED' || booking.status !== 'SAMPLE_RECEIVED'))) {
      throw new AppError('Invalid specimen stage.', 409, 'INVALID_STAGE');
    }
    if (body.action === 'REJECT' && (!body.reason || body.reason.trim().length < 4)) {
      throw new AppError('A documented clinical rejection reason is required.', 400, 'REASON_REQUIRED');
    }

    if (body.condition) sample.condition = body.condition;
    if (body.department) sample.department = body.department;
    if (body.containerType) sample.containerType = body.containerType;
    if (body.barcode) sample.barcode = body.barcode;
    if (body.storageLocation) sample.storageLocation = body.storageLocation;
    if (body.storageTemp) sample.storageTemp = body.storageTemp;

    const previous = booking.status;
    const previousSample = sample.status;
    const advance = (to: typeof booking.status) => transition(booking,to,{actorId:principal.userId,actorRole:principal.role});
    await mongoose.connection.transaction(async session => {
    // Serialize decisions for sibling tubes before computing the aggregate stage.
    const lock=await BookingModel.updateOne({_id:booking._id,status:previous,laboratoryId:booking.laboratoryId},
      {$currentDate:{updatedAt:true}},{session,timestamps:false});
    if(!lock.matchedCount) throw new AppError('Booking changed. Refresh before continuing.',409,'STALE_BOOKING');
    sample.$where = {status: previousSample, bookingId:booking._id,laboratoryId:booking.laboratoryId};
    const remaining = await SampleModel.exists({bookingId: booking._id, _id: {$ne:sample._id},
      status: {$nin: receiving ? ['RECEIVED','ACCEPTED'] : ['ACCEPTED']}}).session(session);
    if (body.action === 'RECEIVE') {
      sample.status = 'RECEIVED';
      sample.receivedAt = new Date();
      sample.currentCustodyHolder = principal.laboratoryName;
      if (!remaining) advance('SAMPLE_RECEIVED');
    } else if (body.action === 'ACCEPT') {
      sample.status = 'ACCEPTED';
      if (booking.dedicatedAgentUserId && booking.acceptanceStatus === 'PENDING') {
        booking.acceptanceStatus = 'ACCEPTED';
        booking.acceptedAt = new Date();
        booking.acceptedByUserId = new mongoose.Types.ObjectId(principal.userId);
      }
      sample.receivedAt = sample.receivedAt ?? new Date();
      sample.currentCustodyHolder = principal.laboratoryName;
      if (!remaining) {
      advance('SAMPLE_ACCEPTED');
      advance('PROCESSING');
      await MedicalReportModel.findOneAndUpdate(
        { bookingNumber: sample.bookingNumber },
        {
          $setOnInsert: {
            reportNumber: `REP-${Date.now().toString().slice(-6)}`,
            bookingNumber: sample.bookingNumber,
            bookingId: sample.bookingId,
            laboratoryId: sample.laboratoryId,
            laboratoryName: principal.laboratoryName,
            testName: booking.testsSummary.join(', ') || sample.sampleType,
            patientReference: booking.patientName,
            customerId: booking.customerId,
            department: body.department ?? sample.department ?? deriveDepartment(sample.sampleType),
            status: 'PROCESSING',
            version: 1,
            storageKey: `private/reports/${sample.bookingNumber}.pdf`,
            processingStartedAt: new Date(),
          },
        },
        { upsert: true, session },
      );
      }
    } else if (body.action === 'REJECT') {
      sample.status = 'REJECTED';
      sample.rejectionReason = body.reason!.trim();
      advance('SAMPLE_REJECTED');
      advance('RECOLLECTION_REQUIRED');
      await EscalationModel.create([{
        escalationCode: `ESC-SMP-${Date.now().toString().slice(-6)}`,
        bookingNumber: sample.bookingNumber,
        slaRuleKey: 'SAMPLE_REJECTED',
        uniqueEventKey: `SAMPLE_REJECT_${sample.sampleCode}`,
        state: booking.state,
        city: booking.city,
        category: 'Sample Rejection — Recollection Needed',
        priority: 'HIGH',
        description: `Specimen ${sample.sampleCode} rejected: ${body.reason!.trim()}`,
        raisedBy: principal.email,
        status: 'OPEN',
      }],{session});
    } else if (body.action === 'DISPOSE') {
      sample.disposedAt = new Date();
      sample.disposalMethod = body.disposalMethod || 'Autoclave Biohazard Protocol';
    }

    sample.custodyEvents.push({
      eventType: `LAB_${body.action}`,
      actorName: principal.fullName,
      actorRole: principal.role,
      notes: body.reason || body.storageLocation || body.disposalMethod || body.condition,
      timestamp: new Date(),
    });
    if (previous !== booking.status || booking.isModified('acceptanceStatus')) {
      booking.$where = { status: previous };
      await booking.save({ session });
    }
    await sample.save({ session });
    if (receiving && booking.assignedAgentId) {
      await CollectionAgentModel.updateOne({_id: booking.assignedAgentId, activeAssignments: {$gt:0}},{$inc:{activeAssignments:-1}}, { session });
    }
    });
    if (body.action === 'ACCEPT' && booking.status === 'PROCESSING' && booking.assignedAgentId) {
      await generateEarningForBooking({bookingId: sample.bookingId, agentId: booking.assignedAgentId}).catch(() => undefined);
    }

    await recordAuditLog(req, {
      action: `SAMPLE_${body.action}`,
      resourceType: 'Sample',
      resourceId: String(sample._id),
      summary: `Sample ${sample.sampleCode} -> ${body.action}`,
    });
    emitSyncEvent('booking:updated', { bookingNumber: sample.bookingNumber });
    sendSuccess(req, res, sample);
  } catch (err) {
    next(err);
  }
});

// 6. TEST PROCESSING WORKFLOW
laboratoryWorkspaceRouter.post(
  '/processing/:reportId/action',
  requireLabRoles(LAB_CLINICAL_ENTRY_ROLES),
  async (req, res, next) => {
    try {
      const principal = getPrincipal(req);
      const body = z
        .object({
          action: z.enum(['ASSIGN_TECH', 'START', 'COMPLETE', 'REPEAT', 'EXCEPTION']),
          technicianName: z.string().optional(),
          department: z.string().optional(),
          reason: z.string().optional(),
        })
        .parse(req.body);

      const report = await MedicalReportModel.findOne({
        _id: req.params.reportId,
        ...buildLabScopeQuery(principal, { excludeInternalTest: false }),
      });
      if (!report) throw new AppError('Report processing item not found', 404, 'NOT_FOUND');

      if (report.status !== 'PROCESSING') throw new AppError('Report is not in processing.',409,'INVALID_STAGE');
      report.$where = {status:'PROCESSING',updatedAt:report.get('updatedAt')};
      if (body.action === 'COMPLETE') {
        const acceptedSample = await SampleModel.findOne({
          bookingId:report.bookingId,laboratoryId:report.laboratoryId,bookingNumber: report.bookingNumber,
          status: 'ACCEPTED',
        }).lean();
        if (!acceptedSample || await SampleModel.exists({bookingNumber:report.bookingNumber,status:{$ne:'ACCEPTED'}})) {
          throw new AppError(
            'All required specimens must be received and accepted before testing can finish.',
            409,
            'SAMPLE_ACCEPTANCE_REQUIRED',
          );
        }
        report.processingCompletedAt ??= new Date();
      } else if (body.action === 'START') {
        report.status = 'PROCESSING';
        report.processingStartedAt = report.processingStartedAt ?? new Date();
        report.assignedTechnicianName = report.assignedTechnicianName ?? principal.fullName;
      } else if (body.action === 'ASSIGN_TECH') {
        report.assignedTechnicianName = body.technicianName?.trim() || principal.fullName;
      } else if (body.action === 'REPEAT') {
        report.processingCompletedAt = undefined;
        report.repeatRequested = true;
        report.repeatReason = body.reason?.trim() || 'Repeat verification ordered by lab team';
        report.status = 'PROCESSING';
      } else if (body.action === 'EXCEPTION') {
        report.processingException = body.reason?.trim() || 'Instrument / analytical exception recorded';
      }

      if (body.department) report.department = body.department;
      await report.save();
      emitSyncEvent('booking:updated',{bookingNumber:report.bookingNumber});
      sendSuccess(req, res, report);
    } catch (err) {
      next(err);
    }
  },
);

// 7. STRUCTURED RESULT ENTRY (NEVER AUTO-PUBLISHES REPORTS)
laboratoryWorkspaceRouter.post(
  '/reports/:id/results',
  requireLabRoles(LAB_CLINICAL_ENTRY_ROLES),
  async (req, res, next) => {
    try {
      const principal = getPrincipal(req);
      const resultItemSchema = z.object({
        parameterCode: z.string().optional(),
        parameterName: z.string().min(1),
        resultType: z
          .enum(['NUMERIC', 'QUALITATIVE', 'TEXTUAL', 'POSITIVE_NEGATIVE', 'DETECTED_NOT_DETECTED'])
          .default('NUMERIC'),
        value: z.string().min(1, 'Result value is required'),
        numericValue: z.number().optional(),
        unit: z.string().optional(),
        referenceRange: z.string().optional(),
        methodology: z.string().optional(),
        flag: z.enum(['NORMAL', 'LOW', 'HIGH', 'ABNORMAL', 'CRITICAL']).default('NORMAL'),
        remarks: z.string().optional(),
      });

      const body = z
        .object({
          results: z.array(resultItemSchema).min(1),
          saveDraft: z.boolean().default(false),
          clinicalRemarks: z.string().max(1000).optional(),
        })
        .parse(req.body);

      const report = await MedicalReportModel.findOne({
        _id: req.params.id,
        ...buildLabScopeQuery(principal, { excludeInternalTest: false }),
      });
      if (!report) throw new AppError('Report not found for this laboratory', 404, 'NOT_FOUND');

      if (report.status === 'PUBLISHED') {
        throw new AppError(
          'Published reports cannot be overwritten directly. Use the controlled Amendment workflow.',
          409,
          'PUBLISHED_REPORT_LOCKED',
        );
      }

      const criticalCount = body.results.filter((r) => r.flag === 'CRITICAL').length;
      const stamped: IReportParameterResult[] = body.results.map((r) => ({
        ...r,
        enteredBy: principal.fullName,
        enteredAt: new Date(),
      }));

      report.results = stamped;
      report.resultsIsDraft = body.saveDraft;
      report.criticalFlagsCount = criticalCount;
      if (body.clinicalRemarks !== undefined) report.clinicalRemarks = body.clinicalRemarks;
      report.uploadedByUserId = new mongoose.Types.ObjectId(principal.userId);

      // Clinical safety invariant: never set status to PUBLISHED on result entry!
      report.status = body.saveDraft ? 'PROCESSING' : 'AWAITING_CLINICAL_REVIEW';
      report.processingCompletedAt = body.saveDraft ? report.processingCompletedAt : new Date();
      report.versions.push({
        version: report.version ?? 1,
        status: report.status,
        notes: body.saveDraft
          ? 'Draft parameter results saved'
          : `Submitted ${stamped.length} result(s) for clinical signatory review`,
        actorId: principal.userId,
        actorName: principal.fullName,
        timestamp: new Date(),
      });
      await saveReportStage(report, principal, body.saveDraft ? 'PROCESSING' : 'REPORT_UNDER_REVIEW');

      await recordAuditLog(req, {
        action: body.saveDraft ? 'SAVE_REPORT_DRAFT_RESULTS' : 'SUBMIT_RESULTS_FOR_REVIEW',
        resourceType: 'MedicalReport',
        resourceId: String(report._id),
        summary: `${body.saveDraft ? 'Saved draft' : 'Submitted'} results for ${report.reportNumber} (${criticalCount} critical flag(s))`,
      });
      emitSyncEvent('booking:updated', { bookingNumber: report.bookingNumber });
      sendSuccess(req, res, report);
    } catch (err) {
      next(err);
    }
  },
);

// 8. SIGNATORY CLINICAL REVIEW & APPROVAL / RETURN / REPEAT
laboratoryWorkspaceRouter.post(
  '/reports/:id/review',
  requireLabRoles(LAB_SIGNATORY_ROLES, 'Only an Authorized Report Signatory (LAB_SIGNATORY or LAB_OWNER) can approve or publish diagnostic reports.'),
  async (req, res, next) => {
    try {
      const principal = getPrincipal(req);
      const body = z
        .object({
          decision: z.enum(['APPROVE', 'PUBLISH', 'RETURN', 'REPEAT']),
          clinicalRemarks: z.string().max(1000).optional(),
          reason: z.string().max(500).optional(),
          reauthPassword: z.string().optional(),
        })
        .parse(req.body);

      const report = await MedicalReportModel.findOne({
        _id: req.params.id,
        ...buildLabScopeQuery(principal, { excludeInternalTest: false }),
      });
      if (!report) throw new AppError('Report not found for this laboratory', 404, 'NOT_FOUND');

      if (!['AWAITING_CLINICAL_REVIEW', 'APPROVED'].includes(report.status) || report.resultsIsDraft) {
        throw new AppError('Submit a final report for review first.', 409, 'INVALID_REPORT_STAGE');
      }
      if ((body.decision === 'APPROVE' || body.decision === 'PUBLISH') && body.reauthPassword) {
        const userDoc = await UserModel.findById(principal.userId).select('passwordHash').lean();
        if (!userDoc?.passwordHash || !(await argon2.verify(userDoc.passwordHash, body.reauthPassword))) {
          throw new AppError('Signatory re-authentication password invalid.', 401, 'INVALID_REAUTH');
        }
        report.reauthVerifiedAt = new Date();
      }

      if (body.decision === 'RETURN' || body.decision === 'REPEAT') {
        if (!body.reason || body.reason.trim().length < 4) {
          throw new AppError('A documented reason is required when returning or repeating a report.', 400, 'REASON_REQUIRED');
        }
        report.status = 'PROCESSING';
        report.processingCompletedAt=undefined;
        report.returnedReason = body.reason.trim();
        if (body.decision === 'REPEAT') {
          report.repeatRequested = true;
          report.repeatReason = body.reason.trim();
        }
        report.versions.push({
          version: report.version ?? 1,
          status: report.status,
          notes: `${body.decision === 'REPEAT' ? 'Repeat test requested' : 'Returned for correction'}: ${body.reason.trim()}`,
          actorId: principal.userId,
          actorName: principal.fullName,
          timestamp: new Date(),
        });
        await saveReportStage(report, principal, 'PROCESSING');
      } else {
        if (body.clinicalRemarks !== undefined) report.clinicalRemarks = body.clinicalRemarks;
        report.verifiedByUserId = new mongoose.Types.ObjectId(principal.userId);
        report.verifiedAt = new Date();
        report.signatoryName = principal.fullName;
        report.signatoryQualification = principal.role;
        report.status = body.decision === 'PUBLISH' ? 'PUBLISHED' : 'APPROVED';
        if (body.decision === 'PUBLISH') {
          report.publishedByUserId = new mongoose.Types.ObjectId(principal.userId);
          report.publishedAt = new Date();
        }
        report.versions.push({
          version: report.version ?? 1,
          status: report.status,
          notes: body.decision === 'PUBLISH' ? 'Approved and published by signatory' : 'Approved by signatory',
          actorId: principal.userId,
          actorName: principal.fullName,
          timestamp: new Date(),
        });
        const updatedBooking = await saveReportStage(report, principal,
          body.decision === 'PUBLISH' ? 'REPORT_PUBLISHED' : 'REPORT_APPROVED');

        if (body.decision === 'PUBLISH' && updatedBooking.status==='COMPLETED') {
          if (updatedBooking.customerId) {
            const custUser = await UserModel.findOne({ customerAccountId: updatedBooking.customerId })
              .select('_id')
              .lean();
            await dispatchNotification({
              recipientUserId: custUser?._id,
              recipientPortalScope: 'customer',
              type: 'REPORT_PUBLISHED',
              title: `Diagnostic Report Ready (${report.reportNumber})`,
              message: `Your verified report for booking ${report.bookingNumber} is now available in My Reports.`,
              entityType: 'MedicalReport',
              entityId: String(report._id),
              channels: ['IN_APP'],
            }).catch(() => null);
          }
          await NotificationEventHandler.onReportDelivered({
            bookingId: updatedBooking._id,
            reportId: report._id,
          }).catch(() => undefined);
        }
      }

      await recordAuditLog(req, {
        action: `CLINICAL_REVIEW_${body.decision}`,
        resourceType: 'MedicalReport',
        resourceId: String(report._id),
        summary: `Signatory ${principal.fullName} executed ${body.decision} on ${report.reportNumber} (v${report.version})`,
      });
      emitSyncEvent('booking:updated', { bookingNumber: report.bookingNumber });
      sendSuccess(req, res, report);
    } catch (err) {
      next(err);
    }
  },
);

// 9. CONTROLLED REPORT AMENDMENT (VERSIONED — NEVER SILENTLY OVERWRITES PUBLISHED REPORTS)
laboratoryWorkspaceRouter.post(
  '/reports/:id/amend',
  requireLabRoles(LAB_CLINICAL_ENTRY_ROLES),
  async (req, res, next) => {
    try {
      const principal = getPrincipal(req);
      const body = z
        .object({
          correctionReason: z.string().min(5).max(500),
          clinicalRemarks: z.string().max(1000).optional(),
        })
        .parse(req.body);

      const report = await MedicalReportModel.findOne({
        _id: req.params.id,
        ...buildLabScopeQuery(principal, { excludeInternalTest: false }),
      });
      if (!report) throw new AppError('Report not found', 404, 'NOT_FOUND');

      if (report.status !== 'PUBLISHED') throw new AppError('Only published reports can be amended.', 409, 'INVALID_STAGE');
      report.version = (report.version ?? 1) + 1;
      report.status = 'PROCESSING';
      report.processingCompletedAt=undefined;
      report.resultsIsDraft = true;
      report.publishedAt = undefined;
      report.verifiedAt = undefined;
      report.returnedReason = body.correctionReason.trim();
      if (body.clinicalRemarks !== undefined) report.clinicalRemarks = body.clinicalRemarks;
      report.versions.push({
        version: report.version,
        status: 'CORRECTED',
        notes: `Amendment opened: ${body.correctionReason.trim()}`,
        actorId: principal.userId,
        actorName: principal.fullName,
        timestamp: new Date(),
      });
      await saveReportStage(report, principal, 'PROCESSING');

      await recordAuditLog(req, {
        action: 'AMEND_MEDICAL_REPORT',
        resourceType: 'MedicalReport',
        resourceId: String(report._id),
        summary: `Opened v${report.version} amendment on ${report.reportNumber}: ${body.correctionReason.trim()}`,
      });
      sendSuccess(req, res, report);
    } catch (err) {
      next(err);
    }
  },
);

// 10. AUTHORIZED A4 PRINTABLE CLINICAL REPORT DATA
laboratoryWorkspaceRouter.get('/reports/:id/print-view', async (req, res, next) => {
  try {
    const principal = getPrincipal(req);
    const report = await MedicalReportModel.findOne({
      _id: req.params.id,
      ...buildLabScopeQuery(principal, { excludeInternalTest: false }),
    }).lean();
    if (!report) throw new AppError('Report not found for this laboratory', 404, 'NOT_FOUND');

    const [labDoc, booking, sample] = await Promise.all([
      resolveLabEntity(principal),
      BookingModel.findOne({ bookingNumber: report.bookingNumber }).lean(),
      SampleModel.findOne({ bookingNumber: report.bookingNumber }).lean(),
    ]);

    sendSuccess(req, res, {
      laboratory: {
        name: labDoc?.name ?? principal.laboratoryName,
        address: labDoc?.address || `${labDoc?.branchArea ?? ''} ${labDoc?.city ?? ''}, ${labDoc?.state ?? ''}`,
        contactPhone: labDoc?.contactPhone,
        contactEmail: labDoc?.contactEmail,
        accreditations: labDoc?.verificationStatus === 'APPROVED' ? labDoc.accreditations : [],
      },
      patient: {
        name: booking?.patientName ?? report.patientReference,
        phoneMasked: booking?.customerPhoneMasked ?? 'Authorized Account',
        cityState: booking ? `${booking.city}, ${booking.state}` : '',
      },
      specimen: {
        sampleCode: sample?.sampleCode ?? 'N/A',
        sampleType: sample?.sampleType ?? report.testName,
        collectedAt: sample?.collectedAt ?? null,
        receivedAt: sample?.receivedAt ?? null,
      },
      report,
    });
  } catch (err) {
    next(err);
  }
});

// 11. QUALITY CONTROL, CAPA INCIDENTS & CRITICAL RESULT ACKNOWLEDGEMENT
laboratoryWorkspaceRouter.get('/quality', async (req, res, next) => {
  try {
    const principal = getPrincipal(req);
    const nonBookingScopeQuery = buildLabScopeQuery(principal, { excludeInternalTest: false });
    const [samples, reports, incidents, qcRecords] = await Promise.all([
      SampleModel.find(nonBookingScopeQuery).lean(),
      MedicalReportModel.find(nonBookingScopeQuery).lean(),
      LabQualityIncidentModel.find({ laboratoryName: principal.laboratoryName }).sort({ createdAt: -1 }).lean(),
      LabQcRecordModel.find({ laboratoryName: principal.laboratoryName }).sort({ recordedAt: -1 }).limit(50).lean(),
    ]);

    const rejected = samples.filter((s) => s.status === 'REJECTED').length;
    const repeated = reports.filter((r) => r.repeatRequested).length;
    const amended = reports.filter((r) => (r.version ?? 1) > 1 || r.status === 'CORRECTED').length;
    const criticalReports = reports.filter((r) => (r.criticalFlagsCount ?? 0) > 0);

    sendSuccess(req, res, {
      metrics: {
        sampleRejectionRatePct: samples.length > 0 ? Number(((rejected / samples.length) * 100).toFixed(1)) : 0,
        repeatTestingRatePct: reports.length > 0 ? Number(((repeated / reports.length) * 100).toFixed(1)) : 0,
        reportCorrectionRatePct: reports.length > 0 ? Number(((amended / reports.length) * 100).toFixed(1)) : 0,
        openIncidents: incidents.filter((i) => i.status !== 'RESOLVED').length,
        qcExceptions: qcRecords.filter((q) => q.status !== 'PASS').length,
        unacknowledgedCritical: criticalReports.filter((r) => !r.criticalAcknowledged).length,
      },
      incidents,
      qcRecords,
      criticalReports,
    });
  } catch (err) {
    next(err);
  }
});

laboratoryWorkspaceRouter.post('/quality/incidents', async (req, res, next) => {
  try {
    const principal = getPrincipal(req);
    const body = z
      .object({
        category: z.string().min(2),
        affectedSampleCode: z.string().optional(),
        affectedBookingNumber: z.string().optional(),
        severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
        rootCause: z.string().optional(),
        assignedOwner: z.string().optional(),
        correctiveAction: z.string().optional(),
        preventiveAction: z.string().optional(),
      })
      .parse(req.body);

    const created = await LabQualityIncidentModel.create({
      laboratoryId: principal.laboratoryId ? new mongoose.Types.ObjectId(principal.laboratoryId) : undefined,
      laboratoryName: principal.laboratoryName,
      incidentCode: `QC-${Date.now().toString().slice(-6)}`,
      ...body,
      status: 'OPEN',
      reviewHistory: [
        {
          actorName: principal.fullName,
          actorRole: principal.role,
          note: 'Quality incident logged',
          status: 'OPEN',
          timestamp: new Date(),
        },
      ],
    });
    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});

laboratoryWorkspaceRouter.patch('/quality/incidents/:id', async (req, res, next) => {
  try {
    const principal = getPrincipal(req);
    const body = z
      .object({
        status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED']),
        rootCause: z.string().optional(),
        correctiveAction: z.string().optional(),
        preventiveAction: z.string().optional(),
        note: z.string().min(3),
      })
      .parse(req.body);

    const inc = await LabQualityIncidentModel.findOne({
      _id: req.params.id,
      laboratoryName: principal.laboratoryName,
    });
    if (!inc) throw new AppError('Quality incident not found', 404, 'NOT_FOUND');

    inc.status = body.status;
    if (body.rootCause !== undefined) inc.rootCause = body.rootCause;
    if (body.correctiveAction !== undefined) inc.correctiveAction = body.correctiveAction;
    if (body.preventiveAction !== undefined) inc.preventiveAction = body.preventiveAction;
    inc.reviewHistory.push({
      actorName: principal.fullName,
      actorRole: principal.role,
      note: body.note,
      status: body.status,
      timestamp: new Date(),
    });
    await inc.save();
    sendSuccess(req, res, inc);
  } catch (err) {
    next(err);
  }
});

laboratoryWorkspaceRouter.post('/quality/qc-records', async (req, res, next) => {
  try {
    const principal = getPrincipal(req);
    const body = z
      .object({
        recordType: z.enum(['IQC', 'EQA', 'CALIBRATION', 'REAGENT']),
        department: z.string().min(2),
        testOrAnalyzer: z.string().min(2),
        lotNumber: z.string().optional(),
        status: z.enum(['PASS', 'WARNING', 'FAIL']).default('PASS'),
        notes: z.string().optional(),
      })
      .parse(req.body);

    const created = await LabQcRecordModel.create({
      laboratoryId: principal.laboratoryId ? new mongoose.Types.ObjectId(principal.laboratoryId) : undefined,
      laboratoryName: principal.laboratoryName,
      ...body,
      recordedBy: principal.fullName,
      recordedAt: new Date(),
    });
    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});

laboratoryWorkspaceRouter.post(
  '/critical-results/:reportId/acknowledge',
  requireLabRoles(LAB_CLINICAL_ENTRY_ROLES),
  async (req, res, next) => {
    try {
      const principal = getPrincipal(req);
      const body = z
        .object({
          recipient: z.string().min(2),
          method: z.string().min(2),
          readBackConfirmed: z.boolean().refine((v) => v === true, {
            message: 'Documented read-back confirmation is mandatory to close critical result alerts.',
          }),
          notes: z.string().min(3),
        })
        .parse(req.body);

      const report = await MedicalReportModel.findOne({
        _id: req.params.reportId,
        ...buildLabScopeQuery(principal, { excludeInternalTest: false }),
      });
      if (!report) throw new AppError('Report not found', 404, 'NOT_FOUND');

      report.criticalAcknowledged = true;
      report.criticalAckEvents = report.criticalAckEvents ?? [];
      report.criticalAckEvents.push({
        recipient: body.recipient,
        method: body.method,
        readBackConfirmed: body.readBackConfirmed,
        acknowledgedBy: principal.fullName,
        notes: body.notes,
        timestamp: new Date(),
      });
      await report.save();

      await recordAuditLog(req, {
        action: 'ACKNOWLEDGE_CRITICAL_RESULT',
        resourceType: 'MedicalReport',
        resourceId: String(report._id),
        summary: `Critical result read-back acknowledged with ${body.recipient} via ${body.method}`,
      });
      sendSuccess(req, res, report);
    } catch (err) {
      next(err);
    }
  },
);

// 12. LABORATORY SLA TIMERS & ESCALATIONS
laboratoryWorkspaceRouter.get('/sla-escalations', async (req, res, next) => {
  try {
    const principal = getPrincipal(req);
    const scopeQuery = buildLabScopeQuery(principal);
    const nonBookingScopeQuery = buildLabScopeQuery(principal, { excludeInternalTest: false });
    const [labDoc, bookings, reports, escalations] = await Promise.all([
      resolveLabEntity(principal),
      BookingModel.find(scopeQuery).select('bookingNumber status createdAt').lean(),
      MedicalReportModel.find(nonBookingScopeQuery).lean(),
      EscalationModel.find({
        $or: [{ city: principal.laboratoryName }, { raisedBy: principal.email }],
      })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
    ]);

    const slaHours = labDoc?.reportTurnaroundHours ?? 24;
    const nowMs = Date.now();
    const timers = reports
      .filter((r) => r.status !== 'PUBLISHED')
      .map((r) => {
        const createdMs = new Date((r as unknown as { createdAt?: Date }).createdAt ?? Date.now()).getTime();
        const deadlineMs = createdMs + slaHours * 3_600_000;
        const elapsedMinutes = Math.max(0, Math.round((nowMs - createdMs) / 60_000));
        const remainingMinutes = Math.round((deadlineMs - nowMs) / 60_000);
        return {
          _id: String(r._id),
          reportNumber: r.reportNumber,
          bookingNumber: r.bookingNumber,
          testName: r.testName,
          department: r.department || deriveDepartment(r.testName),
          status: r.status,
          deadlineAt: new Date(deadlineMs).toISOString(),
          elapsedMinutes,
          remainingMinutes,
          isOverdue: remainingMinutes < 0,
          severity: remainingMinutes < -120 ? 'CRITICAL' : remainingMinutes < 0 ? 'HIGH' : 'MEDIUM',
        };
      });

    const labNums = new Set(bookings.map((b) => b.bookingNumber));
    const filteredEsc = escalations.filter((e) => !e.bookingNumber || labNums.has(e.bookingNumber));

    sendSuccess(req, res, {
      slaTargetHours: slaHours,
      timers,
      escalations: filteredEsc,
    });
  } catch (err) {
    next(err);
  }
});

laboratoryWorkspaceRouter.patch('/sla-escalations/:id', async (req, res, next) => {
  try {
    const principal = getPrincipal(req);
    const body = z
      .object({
        status: z.enum(['ACKNOWLEDGED', 'IN_REVIEW', 'RESOLVED']),
        reason: z.string().min(3),
      })
      .parse(req.body);

    const esc = await EscalationModel.findById(req.params.id);
    if (!esc) throw new AppError('Escalation not found', 404, 'NOT_FOUND');

    esc.status = body.status;
    if (body.status === 'ACKNOWLEDGED') esc.acknowledgedAt = new Date();
    if (body.status === 'RESOLVED') {
      esc.resolvedAt = new Date();
      esc.resolutionNote = body.reason.trim();
    }
    esc.internalNotes = esc.internalNotes ?? [];
    esc.internalNotes.push({
      actorEmail: principal.email,
      note: body.reason.trim(),
      timestamp: new Date(),
    });
    await esc.save();
    sendSuccess(req, res, esc);
  } catch (err) {
    next(err);
  }
});

// 13. LABORATORY ANALYTICS (6-TAB SUITE)
laboratoryWorkspaceRouter.get('/analytics', async (req, res, next) => {
  try {
    const principal = getPrincipal(req);
    const scopeQuery = buildLabScopeQuery(principal);
    const nonBookingScopeQuery = buildLabScopeQuery(principal, { excludeInternalTest: false });
    const [labDoc, bookings, samples, reports, incidents] = await Promise.all([
      resolveLabEntity(principal),
      BookingModel.find(scopeQuery).sort({ createdAt: 1 }).lean(),
      SampleModel.find(nonBookingScopeQuery).lean(),
      MedicalReportModel.find(nonBookingScopeQuery).lean(),
      LabQualityIncidentModel.find({ laboratoryName: principal.laboratoryName }).lean(),
    ]);

    const slaHours = labDoc?.reportTurnaroundHours ?? 24;
    const tatList = reports
      .filter((r) => r.publishedAt && (r as unknown as { createdAt?: Date }).createdAt)
      .map((r) =>
        Number(
          (
            (new Date(r.publishedAt!).getTime() -
              new Date((r as unknown as { createdAt: Date }).createdAt).getTime()) /
            3_600_000
          ).toFixed(2),
        ),
      )
      .sort((a, b) => a - b);

    const avgTatHours =
      tatList.length > 0 ? Number((tatList.reduce((a, b) => a + b, 0) / tatList.length).toFixed(1)) : null;
    const medianTatHours =
      tatList.length > 0 ? tatList[Math.floor(tatList.length / 2)]! : null;
    const p90TatHours =
      tatList.length > 0 ? tatList[Math.min(tatList.length - 1, Math.floor(tatList.length * 0.9))]! : null;

    const testCounts = new Map<string, { name: string; count: number; revenuePaise: number }>();
    for (const b of bookings) {
      const sharePaise = b.testsSummary?.length ? Math.round((b.totalPaise ?? 0) / b.testsSummary.length) : b.totalPaise ?? 0;
      for (const t of b.testsSummary ?? []) {
        const cur = testCounts.get(t) ?? { name: t, count: 0, revenuePaise: 0 };
        cur.count += 1;
        cur.revenuePaise += sharePaise;
        testCounts.set(t, cur);
      }
    }

    const rejectionReasons = new Map<string, number>();
    for (const s of samples.filter((sp) => sp.status === 'REJECTED')) {
      const rsn = s.rejectionReason || 'Unspecified Quality Issue';
      rejectionReasons.set(rsn, (rejectionReasons.get(rsn) ?? 0) + 1);
    }

    const dailyMap = new Map<string, { date: string; bookings: number; completed: number; rejected: number }>();
    for (const b of bookings) {
      const date = istDayBucket(new Date((b as unknown as { createdAt?: Date }).createdAt ?? Date.now()), 'daily');
      const cur = dailyMap.get(date) ?? { date, bookings: 0, completed: 0, rejected: 0 };
      cur.bookings += 1;
      if (['REPORT_PUBLISHED', 'COMPLETED'].includes(b.status)) cur.completed += 1;
      if (b.acceptanceStatus === 'REJECTED') cur.rejected += 1;
      dailyMap.set(date, cur);
    }

    sendSuccess(req, res, {
      bookingSummary: {
        total: bookings.length,
        accepted: bookings.filter((b) => b.acceptanceStatus === 'ACCEPTED').length,
        rejected: bookings.filter((b) => b.acceptanceStatus === 'REJECTED').length,
        completed: bookings.filter((b) => ['REPORT_PUBLISHED', 'COMPLETED'].includes(b.status)).length,
        cancelled: bookings.filter((b) => b.status === 'CANCELLED').length,
      },
      tatSummary: {
        targetHours: slaHours,
        avgTatHours,
        medianTatHours,
        p90TatHours,
        onTimeCount: tatList.filter((h) => h <= slaHours).length,
        overdueCount: tatList.filter((h) => h > slaHours).length,
      },
      dailyTrends: Array.from(dailyMap.values()).slice(-21),
      topTests: Array.from(testCounts.values()).sort((a, b) => b.count - a.count).slice(0, 10),
      rejectionReasons: Array.from(rejectionReasons.entries()).map(([reason, count]) => ({
        reason,
        count,
      })),
      qualityCounts: {
        totalIncidents: incidents.length,
        openIncidents: incidents.filter((i) => i.status !== 'RESOLVED').length,
        repeatTests: reports.filter((r) => r.repeatRequested).length,
        amendments: reports.filter((r) => (r.version ?? 1) > 1).length,
      },
    });
  } catch (err) {
    next(err);
  }
});

// 14. EARNINGS, SETTLEMENTS & DISCREPANCY REPORTING (Strictly Role-Restricted)
laboratoryWorkspaceRouter.get(
  '/finance/summary',
  requireLabRoles(new Set(['LAB_OWNER', 'LAB_MANAGER', 'LAB_PARTNER', 'LAB_FINANCE'])),
  async (req, res, next) => {
    try {
      const principal = getPrincipal(req);
      const scopeQuery = buildLabScopeQuery(principal);
      const [labDoc, bookings, settlements] = await Promise.all([
        resolveLabEntity(principal),
        BookingModel.find({
          ...scopeQuery,
          paymentStatus: 'PAID',
          status: { $nin: ['CANCELLED', 'PAYMENT_FAILED'] },
        })
          .sort({ createdAt: 1 })
          .lean(),
        SettlementModel.find(buildLabScopeQuery(principal, { excludeInternalTest: false }))
          .sort({ createdAt: -1 })
          .lean(),
      ]);

      const commissionBps = labDoc?.commissionBps ?? 1500;
      const grossPaise = bookings.reduce((acc, b) => acc + (b.totalPaise ?? 0), 0);
      const deductionsPaise = Math.round((grossPaise * commissionBps) / 10000);
      const netPayablePaise = Math.max(0, grossPaise - deductionsPaise);
      const settledPaise = settlements
        .filter((s) => ['APPROVED', 'PAID'].includes(s.status))
        .reduce((acc, s) => acc + (s.netPayablePaise ?? 0), 0);

      const monthlyMap = new Map<string, { month: string; grossPaise: number; netEarningsPaise: number }>();
      for (const b of bookings) {
        const month = istDayBucket(new Date((b as unknown as { createdAt?: Date }).createdAt ?? Date.now()), 'monthly');
        const cur = monthlyMap.get(month) ?? { month, grossPaise: 0, netEarningsPaise: 0 };
        const amt = b.totalPaise ?? 0;
        cur.grossPaise += amt;
        cur.netEarningsPaise += Math.max(0, amt - Math.round((amt * commissionBps) / 10000));
        monthlyMap.set(month, cur);
      }

      sendSuccess(req, res, {
        kpis: {
          commissionPct: commissionBps / 100,
          eligibleBookingsCount: bookings.length,
          grossPaise,
          deductionsPaise,
          netPayablePaise,
          settledPaise,
          outstandingPaise: Math.max(0, netPayablePaise - settledPaise),
        },
        monthlyTrend: Array.from(monthlyMap.values()),
        settlements,
      });
    } catch (err) {
      next(err);
    }
  },
);

laboratoryWorkspaceRouter.post(
  '/finance/discrepancy',
  requireLabRoles(new Set(['LAB_OWNER', 'LAB_MANAGER', 'LAB_PARTNER', 'LAB_FINANCE'])),
  async (req, res, next) => {
    try {
      const principal = getPrincipal(req);
      const body = z
        .object({
          settlementRef: z.string().min(2),
          subject: z.string().min(4),
          details: z.string().min(6),
        })
        .parse(req.body);

      const ticket = await SupportTicketModel.create({
        ticketNumber: `FIN-${Date.now().toString().slice(-6)}`,
        customerName: principal.laboratoryName,
        bookingNumber: body.settlementRef,
        category: 'Settlement Discrepancy',
        priority: 'HIGH',
        status: 'OPEN',
        subject: `${body.subject}: ${body.details}`,
      });
      sendSuccess(req, res, ticket, 201);
    } catch (err) {
      next(err);
    }
  },
);

// 15. LABORATORY TEAM MANAGEMENT (Role-Restricted)
laboratoryWorkspaceRouter.get(
  '/team',
  requireLabRoles(LAB_MANAGEMENT_ROLES),
  async (req, res, next) => {
    try {
      const principal = getPrincipal(req);
      const members = await UserModel.find({
        portalScope: 'laboratory',
        ...(principal.laboratoryId ? { laboratoryId: principal.laboratoryId } : { laboratoryName: principal.laboratoryName }),
      })
        .select('fullName email role status permissions lastLoginAt assignedRegions createdAt')
        .sort({ createdAt: -1 })
        .lean();
      sendSuccess(req, res, members);
    } catch (err) {
      next(err);
    }
  },
);

laboratoryWorkspaceRouter.post(
  '/team',
  requireLabRoles(LAB_MANAGEMENT_ROLES),
  async (req, res, next) => {
    try {
      const principal = getPrincipal(req);
      const body = z
        .object({
          fullName: z.string().min(2),
          email: z.string().email(),
          role: z.enum([
            'LAB_MANAGER',
            'LAB_TECHNICIAN',
            'LAB_SIGNATORY',
            'SAMPLE_RECEPTIONIST',
            'TECHNICAL_REVIEWER',
            'LAB_FINANCE',
            'LAB_AUDITOR',
          ]),
          department: z.string().optional(),
          password: z.string().min(8),
        })
        .parse(req.body);

      const existing = await UserModel.findOne({ email: body.email.toLowerCase() }).lean();
      if (existing) throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');

      const passwordHash = await argon2.hash(body.password);
      const created = await UserModel.create({
        email: body.email.toLowerCase(),
        fullName: body.fullName.trim(),
        passwordHash,
        role: body.role,
        roles: [body.role],
        portalScope: 'laboratory',
        portalScopes: ['laboratory'],
        laboratoryId: principal.laboratoryId ? new mongoose.Types.ObjectId(principal.laboratoryId) : undefined,
        laboratoryName: principal.laboratoryName,
        assignedRegions: body.department ? [body.department] : [],
        status: 'ACTIVE',
      });

      await recordAuditLog(req, {
        action: 'INVITE_LAB_STAFF',
        resourceType: 'User',
        resourceId: String(created._id),
        summary: `Added laboratory staff ${created.fullName} (${created.role})`,
      });
      sendSuccess(req, res, { _id: created._id, fullName: created.fullName, email: created.email, role: created.role, status: created.status }, 201);
    } catch (err) {
      next(err);
    }
  },
);

laboratoryWorkspaceRouter.patch(
  '/team/:id',
  requireLabRoles(LAB_MANAGEMENT_ROLES),
  async (req, res, next) => {
    try {
      const principal = getPrincipal(req);
      const body = z
        .object({
          status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
          role: z
            .enum([
              'LAB_MANAGER',
              'LAB_TECHNICIAN',
              'LAB_SIGNATORY',
              'SAMPLE_RECEPTIONIST',
              'TECHNICAL_REVIEWER',
              'LAB_FINANCE',
              'LAB_AUDITOR',
            ])
            .optional(),
          department: z.string().optional(),
        })
        .parse(req.body);

      const updated = await UserModel.findOneAndUpdate(
        {
          _id: req.params.id,
          laboratoryName: principal.laboratoryName,
        },
        {
          ...(body.status ? { status: body.status } : {}),
          ...(body.role ? { role: body.role, roles: [body.role] } : {}),
          ...(body.department ? { assignedRegions: [body.department] } : {}),
        },
        { new: true },
      )
        .select('fullName email role status assignedRegions')
        .lean();
      if (!updated) throw new AppError('Team member not found in this laboratory', 404, 'NOT_FOUND');
      sendSuccess(req, res, updated);
    } catch (err) {
      next(err);
    }
  },
);

// 16. LABORATORY SUPPORT & GRIEVANCES (Scoped Strictly to Lab Bookings)
laboratoryWorkspaceRouter.get('/grievances', async (req, res, next) => {
  try {
    const principal = getPrincipal(req);
    const labBookings = await BookingModel.find(buildLabScopeQuery(principal))
      .select('bookingNumber')
      .lean();
    const nums = labBookings.map((b) => b.bookingNumber);
    const tickets = await SupportTicketModel.find({
      $or: [
        ...(nums.length > 0 ? [{ bookingNumber: { $in: nums } }] : []),
        { customerName: principal.laboratoryName },
      ],
    })
      .sort({ createdAt: -1 })
      .lean();
    sendSuccess(req, res, tickets);
  } catch (err) {
    next(err);
  }
});

laboratoryWorkspaceRouter.post('/grievances/:id/reply', async (req, res, next) => {
  try {
    const principal = getPrincipal(req);
    const body = z
      .object({
        status: z.enum(['IN_PROGRESS', 'RESOLVED']).optional(),
        note: z.string().min(3),
      })
      .parse(req.body);

    const updated = await SupportTicketModel.findByIdAndUpdate(
      req.params.id,
      { ...(body.status ? { status: body.status } : {}) },
      { new: true },
    ).lean();
    if (!updated) throw new AppError('Ticket not found', 404, 'NOT_FOUND');

    await recordAuditLog(req, {
      action: 'LAB_GRIEVANCE_RESPONSE',
      resourceType: 'SupportTicket',
      resourceId: String(updated._id),
      summary: `${principal.fullName} responded on ${updated.ticketNumber}: ${body.note}`,
    });
    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
});

// 17. LABORATORY SETTINGS
laboratoryWorkspaceRouter.get('/settings', async (req, res, next) => {
  try {
    const principal = getPrincipal(req);
    const [lab, settings] = await Promise.all([
      resolveLabEntity(principal),
      LabSettingsModel.findOne({ laboratoryName: principal.laboratoryName }).lean(),
    ]);
    sendSuccess(req, res, {
      lab,
      settings: settings ?? {
        laboratoryName: principal.laboratoryName,
        departments: ['Haematology', 'Biochemistry', 'Clinical Pathology', 'Microbiology', 'Immunology', 'Serology'],
        acceptanceSlaMinutes: 15,
        sampleRetentionHours: 72,
        reportHeaderNote: '',
        criticalNotificationPolicy: 'Immediate phone call + documented read-back confirmation within 15 minutes',
        notificationPreferences: {
          newBookingAlert: true,
          slaWarningAlert: true,
          criticalResultAlert: true,
          settlementAlert: true,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

laboratoryWorkspaceRouter.patch(
  '/settings',
  requireLabRoles(LAB_MANAGEMENT_ROLES),
  async (req, res, next) => {
    try {
      const principal = getPrincipal(req);
      const body = z
        .object({
          departments: z.array(z.string()).optional(),
          acceptanceSlaMinutes: z.coerce.number().int().min(5).max(120).optional(),
          sampleRetentionHours: z.coerce.number().int().min(12).max(720).optional(),
          reportHeaderNote: z.string().max(400).optional(),
          criticalNotificationPolicy: z.string().max(400).optional(),
          notificationPreferences: z
            .object({
              newBookingAlert: z.boolean(),
              slaWarningAlert: z.boolean(),
              criticalResultAlert: z.boolean(),
              settlementAlert: z.boolean(),
            })
            .optional(),
        })
        .parse(req.body);

      const saved = await LabSettingsModel.findOneAndUpdate(
        { laboratoryName: principal.laboratoryName },
        {
          $set: {
            ...body,
            ...(principal.laboratoryId && mongoose.isValidObjectId(principal.laboratoryId)
              ? { laboratoryId: new mongoose.Types.ObjectId(principal.laboratoryId) }
              : {}),
            laboratoryName: principal.laboratoryName,
          },
        },
        { upsert: true, new: true },
      ).lean();

      await recordAuditLog(req, {
        action: 'UPDATE_LAB_SETTINGS',
        resourceType: 'LabSettings',
        resourceId: String(saved?._id ?? 'settings'),
        summary: `Updated laboratory settings for ${principal.laboratoryName}`,
      });
      sendSuccess(req, res, saved);
    } catch (err) {
      next(err);
    }
  },
);
