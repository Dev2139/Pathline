import { BookingModel, MedicalReportModel, SampleModel } from '../models/Operations.js';
import { TransactionModel, SettlementModel, SupportTicketModel } from '../models/Finance.js';
import { CityModel, ServiceAreaModel, StateModel } from '../models/Location.js';
import { LaboratoryModel, CollectionAgentModel } from '../models/Partner.js';
import { normalizeIndianMobile10 } from '../utils/indianMobile.js';
import { CustomerAccountModel,CustomerOrderModel,CustomerPaymentModel } from '../models/CustomerBooking.js';
import { UserModel } from '../models/User.js';
import { HealthPackageModel,TestModel } from '../models/Catalogue.js';
import { EscalationModel } from '../models/ControlTower.js';
import { EarningTransactionModel } from '../models/Earnings.js';
import type { PipelineStage } from 'mongoose';

// Aggregate before joining so multiple payment attempts never duplicate a booking.
export function bookingLedgerStages(): PipelineStage[] {
  return [
    { $lookup: {
      from: TransactionModel.collection.name, localField:'bookingNumber', foreignField:'bookingNumber',
      pipeline:[
        { $match:{status:'SUCCESS'} },
        { $group:{_id:null,paid:{$sum:'$amountPaise'},commission:{$sum:'$commissionPaise'}} },
      ], as:'payments',
    }},
    { $lookup: {
      from:EarningTransactionModel.collection.name, localField:'_id', foreignField:'bookingId',
      pipeline:[
        { $match:{status:{$in:['PENDING','APPROVED','PAID']}} },
        { $group:{_id:null,earned:{$sum:'$totalPaise'},due:{$sum:{$cond:[{$eq:['$status','PAID']},0,'$totalPaise']}}} },
      ], as:'earnings',
    }},
    { $set:{
      recordedCommission:{$sum:'$payments.commission'},recordedPayment:{$sum:'$payments.paid'},
      recordedEarnings:{$sum:'$earnings.earned'},unpaidEarnings:{$sum:'$earnings.due'},
    }},
  ];
}

export const SERVICEABLE_PIN_QUERY = { isActive: true, isServiceable: { $ne: false } };
export const ACTIVE_LAB_QUERY = { verificationStatus: 'APPROVED' as const, isActive: true };
export const PRODUCTION_BOOKING_FILTER = { isInternalTest: { $ne: true } };

const INDIAN_STATE_CODE_MAP: Record<string, string> = {
  'andhra pradesh': 'AP',
  'arunachal pradesh': 'AR',
  assam: 'AS',
  bihar: 'BR',
  chhattisgarh: 'CG',
  goa: 'GA',
  gujarat: 'GJ',
  haryana: 'HR',
  'himachal pradesh': 'HP',
  jharkhand: 'JH',
  karnataka: 'KA',
  kerala: 'KL',
  'madhya pradesh': 'MP',
  maharashtra: 'MH',
  manipur: 'MN',
  meghalaya: 'ML',
  mizoram: 'MZ',
  nagaland: 'NL',
  odisha: 'OR',
  punjab: 'PB',
  rajasthan: 'RJ',
  sikkim: 'SK',
  'tamil nadu': 'TN',
  telangana: 'TG',
  tripura: 'TR',
  'uttar pradesh': 'UP',
  uttarakhand: 'UK',
  'west bengal': 'WB',
  delhi: 'DL',
  'delhi ncr': 'DL',
  'jammu and kashmir': 'JK',
  ladakh: 'LA',
  chandigarh: 'CH',
  puducherry: 'PY',
};

export function resolveIndianStateCode(stateName: string): string {
  const key = stateName.trim().toLowerCase();
  if (INDIAN_STATE_CODE_MAP[key]) return INDIAN_STATE_CODE_MAP[key]!;
  const words = key.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0]![0] ?? 'I'}${words[1]![0] ?? 'N'}`.toUpperCase();
  }
  return stateName.trim().slice(0, 2).toUpperCase();
}

export interface CommandFilterParams {
  preset?: string;
  from?: string;
  to?: string;
  state?: string;
  city?: string;
  laboratory?: string;
  agent?: string;
  bookingStatus?: string;
  paymentStatus?: string;
  category?: string;
  includeTest?: boolean;
  granularity?: 'daily' | 'weekly' | 'monthly';
}

const IST_OFFSET_MS = 330 * 60 * 1000;

function istDayBounds(utcNow: Date, offsetDays = 0): { start: Date; end: Date } {
  const istNow = new Date(utcNow.getTime() + IST_OFFSET_MS);
  const y = istNow.getUTCFullYear();
  const m = istNow.getUTCMonth();
  const d = istNow.getUTCDate() + offsetDays;
  const startUtcMs = Date.UTC(y, m, d, 0, 0, 0, 0) - IST_OFFSET_MS;
  const endUtcMs = Date.UTC(y, m, d, 23, 59, 59, 999) - IST_OFFSET_MS;
  return { start: new Date(startUtcMs), end: new Date(endUtcMs) };
}

export function resolveCommandDateRange(
  preset?: string,
  fromStr?: string,
  toStr?: string,
  referenceNow: Date = new Date(),
): { start?: Date; end?: Date; prevStart?: Date; prevEnd?: Date; label: string } {
  const istNow = new Date(referenceNow.getTime() + IST_OFFSET_MS);
  const y = istNow.getUTCFullYear();
  const m = istNow.getUTCMonth();
  let start: Date | undefined;
  let end: Date | undefined = referenceNow;
  let label = 'Last 30 Days';

  switch (preset) {
    case 'today': {
      const bounds = istDayBounds(referenceNow, 0);
      start = bounds.start;
      end = referenceNow;
      label = 'Today (IST)';
      break;
    }
    case 'yesterday': {
      const bounds = istDayBounds(referenceNow, -1);
      start = bounds.start;
      end = bounds.end;
      label = 'Yesterday (IST)';
      break;
    }
    case '7d':
      start = new Date(referenceNow.getTime() - 7 * 86_400_000);
      label = 'Last 7 Days';
      break;
    case '30d':
      start = new Date(referenceNow.getTime() - 30 * 86_400_000);
      label = 'Last 30 Days';
      break;
    case '90d':
      start = new Date(referenceNow.getTime() - 90 * 86_400_000);
      label = 'Last 90 Days';
      break;
    case 'this_month': {
      start = new Date(Date.UTC(y, m, 1, 0, 0, 0, 0) - IST_OFFSET_MS);
      label = 'This Month';
      break;
    }
    case 'prev_month': {
      start = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0, 0) - IST_OFFSET_MS);
      end = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999) - IST_OFFSET_MS);
      label = 'Last Month';
      break;
    }
    case 'this_quarter': {
      const qStartMonth = Math.floor(m / 3) * 3;
      start = new Date(Date.UTC(y, qStartMonth, 1, 0, 0, 0, 0) - IST_OFFSET_MS);
      label = 'This Quarter';
      break;
    }
    case 'fy': {
      const fyStartYear = m >= 3 ? y : y - 1;
      start = new Date(Date.UTC(fyStartYear, 3, 1, 0, 0, 0, 0) - IST_OFFSET_MS);
      label = `FY ${fyStartYear}-${String((fyStartYear + 1) % 100).padStart(2, '0')}`;
      break;
    }
    case 'all':
      start = undefined;
      end = undefined;
      label = 'All Time';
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

  let prevStart: Date | undefined;
  let prevEnd: Date | undefined;
  if (start && end) {
    const spanMs = Math.max(86_400_000, end.getTime() - start.getTime());
    prevEnd = new Date(start.getTime() - 1);
    prevStart = new Date(prevEnd.getTime() - spanMs);
  }

  return { start, end, prevStart, prevEnd, label };
}

export function computeSafeDeltaPct(current: number, previous: number): number | null {
  if (!Number.isFinite(previous) || previous <= 0) return null;
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

export function buildProductionBookingMatch(params: CommandFilterParams, usePrevRange = false) {
  const { start, end, prevStart, prevEnd } = resolveCommandDateRange(
    params.preset,
    params.from,
    params.to,
  );
  const rangeStart = usePrevRange ? prevStart : start;
  const rangeEnd = usePrevRange ? prevEnd : end;

  const match: Record<string, unknown> = {};
  if (!params.includeTest) {
    match.isInternalTest = { $ne: true };
  }
  if (params.state && params.state !== 'ALL') match.state = params.state;
  if (params.city && params.city !== 'ALL') match.city = params.city;
  if (params.laboratory && params.laboratory !== 'ALL') match.laboratoryName = params.laboratory;
  if (params.agent && params.agent !== 'ALL') match.assignedAgentName = params.agent;
  if (params.bookingStatus && params.bookingStatus !== 'ALL') match.status = params.bookingStatus;
  if (params.paymentStatus && params.paymentStatus !== 'ALL') match.paymentStatus = params.paymentStatus;
  if (params.category && params.category !== 'ALL') {
    match.testsSummary = {
      $elemMatch: { $regex: params.category.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' },
    };
  }
  if (rangeStart || rangeEnd) {
    match.createdAt = {
      ...(rangeStart ? { $gte: rangeStart } : {}),
      ...(rangeEnd ? { $lte: rangeEnd } : {}),
    };
  }
  return match;
}

const BOOKING_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  PENDING: { label: 'Pending', color: '#F79009' },
  CONFIRMED: { label: 'Confirmed', color: '#2E90FA' },
  AGENT_ASSIGNMENT_PENDING: { label: 'Assignment Pending', color: '#F59E0B' },
  AGENT_ASSIGNED: { label: 'Agent Assigned', color: '#6366F1' },
  AGENT_EN_ROUTE: { label: 'Agent En Route', color: '#06B6D4' },
  AGENT_ARRIVED: { label: 'Agent Arrived', color: '#14B8A6' },
  SAMPLE_COLLECTED: { label: 'Sample Collected', color: '#7F56D9' },
  SAMPLE_IN_TRANSIT: { label: 'Sample In Transit', color: '#8B5CF6' },
  SAMPLE_RECEIVED: { label: 'Sample Received', color: '#A855F7' },
  SAMPLE_ACCEPTED: { label: 'Sample Accepted', color: '#10B981' },
  SAMPLE_REJECTED: { label: 'Sample Rejected', color: '#B42318' },
  PROCESSING: { label: 'Laboratory Processing', color: '#F79009' },
  REPORT_PUBLISHED: { label: 'Report Published', color: '#12B76A' },
  COMPLETED: { label: 'Completed', color: '#059669' },
  CANCELLED: { label: 'Cancelled', color: '#F04438' },
  COLLECTION_FAILED: { label: 'Collection Failed', color: '#991B1B' },
  ASSIGNMENT_FAILED: { label: 'Assignment Failed', color: '#B91C1C' },
};

export function formatBookingStatusMeta(status: string) {
  return (
    BOOKING_STATUS_LABELS[status] ?? {
      label: status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      color: '#667085',
    }
  );
}

async function platformInventory(){
  const [customers,collectors,admins,superAdmins,laboratories,tests,packages,areas,pins,orders,samples,reports,payments]=await Promise.all([
    CustomerAccountModel.countDocuments(),CollectionAgentModel.countDocuments(),
    UserModel.countDocuments({portalScope:'admin'}),UserModel.countDocuments({portalScope:'super-admin'}),
    LaboratoryModel.find().select('name contactPersonMobile contactPhone +dropReceiver').lean(),TestModel.countDocuments(),HealthPackageModel.countDocuments(),
    ServiceAreaModel.countDocuments(),ServiceAreaModel.distinct('pincode'),
    CustomerOrderModel.countDocuments(),SampleModel.countDocuments(),MedicalReportModel.countDocuments(),
    CustomerPaymentModel.countDocuments(),
  ]);
  const staff = await UserModel.find({
    portalScope:'laboratory', status:'ACTIVE', laboratoryId:{$exists:true},
    role:{$in:['LAB_RECEPTION','LAB_TECHNICIAN','LAB_MANAGER','LAB_OWNER']},
    phone:{$exists:true,$nin:['',null]},
  }).select('laboratoryId phone').lean();
  const linked = new Set(staff.filter(s=>normalizeIndianMobile10(s.phone ?? '')).map(s=>String(s.laboratoryId)));
  // An explicit disabled desk blocks all fallback routes, just as in OTPService.
  const receiverIssues = laboratories.filter(lab => lab.dropReceiver
    ? !lab.dropReceiver.active || !normalizeIndianMobile10(lab.dropReceiver.mobile)
    : !linked.has(String(lab._id)) && !normalizeIndianMobile10(lab.contactPersonMobile ?? '') &&
      !normalizeIndianMobile10(lab.contactPhone ?? '')
  ).map(lab=>lab.name).sort();
  return {receiverIssues, inventory:{customers,collectors,admins,superAdmins,laboratories:laboratories.length,tests,packages,areas,pins:pins.filter(Boolean).length,orders,samples,reports,payments}};
}

export async function buildSuperAdminCommandOverview(params: CommandFilterParams) {
  const dateInfo = resolveCommandDateRange(params.preset, params.from, params.to);
  const bookingMatch = buildProductionBookingMatch(params, false);
  const prevBookingMatch =
    dateInfo.prevStart && dateInfo.prevEnd ? buildProductionBookingMatch(params, true) : null;

  const granularityFormat =
    params.granularity === 'monthly'
      ? '%Y-%m'
      : params.granularity === 'weekly'
        ? '%Y-W%V'
        : '%Y-%m-%d';

  const txDateMatch: Record<string, unknown> =
    dateInfo.start || dateInfo.end
      ? {
          createdAt: {
            ...(dateInfo.start ? { $gte: dateInfo.start } : {}),
            ...(dateInfo.end ? { $lte: dateInfo.end } : {}),
          },
        }
      : {};

  const scopedState = params.state && params.state !== 'ALL' ? { state: params.state } : {};
  const scopedTransactions: PipelineStage[] = [
    {$match:txDateMatch},
    {$lookup:{from:BookingModel.collection.name,localField:'bookingNumber',foreignField:'bookingNumber',
      pipeline:[{$match:bookingMatch},{$project:{_id:1}}],as:'booking'}},
    {$match:{'booking.0':{$exists:true}}},
  ];
  const scopedLabs = bookingMatch.laboratoryName || bookingMatch.state || bookingMatch.city ||
    bookingMatch.assignedAgentName || bookingMatch.testsSummary || bookingMatch.status || bookingMatch.paymentStatus
    ? await BookingModel.distinct('laboratoryName',bookingMatch) : null;

  const [
    {inventory, receiverIssues},
    bookingRows,
    prevBookingTotals,
    txByStatus,
    txByMethod,
    settlementAgg,
    statusAgg,
    seriesAgg,
    monthlyAgg,
    heatmapAgg,
    stateAgg,
    earningTotals,
    stateDocs,
    cityDocs,
    areaDocs,
    labs,
    agents,
    totalPatients,
    newPatients,
    customerRepeatAgg,
    escalationsOpen,
    escalationsCritical,
    escalationsResolved,
    reportsPublished,
    reportsPending,
    overdueReportsCount,
    pendingLabsCount,
    openTicketsCount,
    filterOptions,
  ] = await Promise.all([
    platformInventory(),
    BookingModel.find(bookingMatch)
      .select(
        'bookingNumber state city laboratoryName assignedAgentName status paymentStatus totalPaise customerId statusHistory createdAt',
      )
      .lean(),
    prevBookingMatch
      ? BookingModel.aggregate([
          { $match: prevBookingMatch },
          {
            $group: {
              _id: null,
              totalBookings: { $sum: 1 },
              paidRevenuePaise: {
                $sum: { $cond: [{ $eq: ['$paymentStatus', 'PAID'] }, '$totalPaise', 0] },
              },
              completedBookings: {
                $sum: { $cond: [{ $in: ['$status', ['COMPLETED', 'REPORT_PUBLISHED']] }, 1, 0] },
              },
            },
          },
        ])
      : Promise.resolve([]),
    TransactionModel.aggregate([
      ...scopedTransactions,
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          amountPaise: { $sum: '$amountPaise' },
          commissionPaise: { $sum: '$commissionPaise' },
        },
      },
    ]),
    TransactionModel.aggregate([
      ...scopedTransactions,
      { $match: { status: 'SUCCESS' } },
      { $group: { _id: '$method', count: { $sum: 1 }, amountPaise: { $sum: '$amountPaise' } } },
      { $sort: { amountPaise: -1 } },
    ]),
    SettlementModel.aggregate([
      {$match:{...txDateMatch,...(scopedLabs?{laboratoryName:{$in:scopedLabs}}:{}),
        status:{$in:['PENDING','UNDER_REVIEW','APPROVED']}}},
      {
        $group: {
          _id:{$dateToString:{format:granularityFormat,date:'$createdAt',timezone:'Asia/Kolkata'}},
          count: { $sum: 1 },
          grossPaise: { $sum: '$grossPaise' },
          commissionPaise: { $sum: '$commissionPaise' },
          netPayablePaise: { $sum: '$netPayablePaise' },
        },
      },
    ]),
    BookingModel.aggregate([
      { $match: bookingMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    BookingModel.aggregate([
      { $match: bookingMatch },
      ...bookingLedgerStages(),
      {
        $group: {
          _id: { $dateToString: { format: granularityFormat, date: '$createdAt', timezone: 'Asia/Kolkata' } },
          commission:{$sum:'$recordedCommission'},
          agentDue:{$sum:'$unpaidEarnings'},
          bookings: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $in: ['$status', ['COMPLETED', 'REPORT_PUBLISHED']] }, 1, 0] },
          },
          cancelled: {
            $sum: {
              $cond: [{ $in: ['$status', ['CANCELLED', 'COLLECTION_FAILED', 'ASSIGNMENT_FAILED']] }, 1, 0],
            },
          },
          pending: {
            $sum: {
              $cond: [
                {
                  $not: {
                    $in: [
                      '$status',
                      ['COMPLETED', 'REPORT_PUBLISHED', 'CANCELLED', 'COLLECTION_FAILED', 'ASSIGNMENT_FAILED'],
                    ],
                  },
                },
                1,
                0,
              ],
            },
          },
          gbvPaise: { $sum: { $cond: [{ $ne: ['$paymentStatus', 'FAILED'] }, '$totalPaise', 0] } },
          refundedPaise: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'REFUNDED'] }, '$totalPaise', 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    BookingModel.aggregate([
      { $match: bookingMatch },
      ...bookingLedgerStages(),
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: 'Asia/Kolkata' } },
          commission:{$sum:'$recordedCommission'},
          gbvPaise: { $sum: '$totalPaise' },
          bookings: { $sum: 1 },
          refundsPaise: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'REFUNDED'] }, '$totalPaise', 0] } },
        },
      },
      { $sort: { _id: -1 } },
      { $limit: 12 },
    ]),
    BookingModel.aggregate([
      { $match: bookingMatch },
      {
        $group: {
          _id: {
            dayOfWeek: { $dayOfWeek: { date: '$createdAt', timezone: 'Asia/Kolkata' } },
            hour: { $hour: { date: '$createdAt', timezone: 'Asia/Kolkata' } },
          },
          count: { $sum: 1 },
        },
      },
    ]),
    BookingModel.aggregate([
      { $match: bookingMatch },
      ...bookingLedgerStages(),
      {
        $group: {
          _id: '$state',
          commission:{$sum:'$recordedCommission'},
          bookings: { $sum: 1 },
          completedBookings: {
            $sum: { $cond: [{ $in: ['$status', ['COMPLETED', 'REPORT_PUBLISHED']] }, 1, 0] },
          },
          gbvPaise: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'PAID'] }, '$totalPaise', 0] } },
        },
      },
    ]),
    BookingModel.aggregate([
      {$match:bookingMatch},...bookingLedgerStages(),
      {$group:{_id:null,earned:{$sum:'$recordedEarnings'},due:{$sum:'$unpaidEarnings'}}},
    ]),
    StateModel.find().lean(),
    CityModel.find({ isActive: true, ...scopedState }).lean(),
    ServiceAreaModel.find({ ...SERVICEABLE_PIN_QUERY, ...scopedState }).lean(),
    LaboratoryModel.find(scopedState).select('name state city verificationStatus isActive commissionBps').lean(),
    CollectionAgentModel.find(scopedState).select('fullName state city approvalStatus availability').lean(),
    CustomerAccountModel.countDocuments({ status: 'ACTIVE' }),
    dateInfo.start
      ? CustomerAccountModel.countDocuments({ status: 'ACTIVE', createdAt: { $gte: dateInfo.start } })
      : CustomerAccountModel.countDocuments({ status: 'ACTIVE' }),
    BookingModel.aggregate([
      { $match: { ...PRODUCTION_BOOKING_FILTER, customerId: { $ne: null } } },
      { $group: { _id: '$customerId', count: { $sum: 1 } } },
      { $match: { count: { $gte: 2 } } },
      { $count: 'repeatCustomers' },
    ]),
    EscalationModel.countDocuments({ ...scopedState, status: { $ne: 'RESOLVED' } }),
    EscalationModel.countDocuments({ ...scopedState, status: { $ne: 'RESOLVED' }, priority: 'CRITICAL' }),
    EscalationModel.countDocuments({ ...scopedState, status: 'RESOLVED' }),
    MedicalReportModel.countDocuments({ status: 'PUBLISHED' }),
    MedicalReportModel.countDocuments({
      status: { $in: ['AWAITING_SAMPLE', 'PROCESSING', 'AWAITING_CLINICAL_REVIEW', 'DELAYED'] },
    }),
    MedicalReportModel.countDocuments({ status: 'DELAYED' }),
    LaboratoryModel.countDocuments({ ...scopedState, verificationStatus: 'PENDING' }),
    SupportTicketModel.countDocuments({ status: { $ne: 'RESOLVED' } }),
    Promise.all([
      LaboratoryModel.distinct('name', { verificationStatus: 'APPROVED' }),
      CollectionAgentModel.distinct('fullName', { approvalStatus: 'APPROVED' }),
    ]),
  ]);

  const samplesCollected = await SampleModel.countDocuments({
    status: { $in: ['COLLECTED', 'IN_TRANSIT', 'RECEIVED', 'ACCEPTED'] },
  });
  const samplesProcessing = await SampleModel.countDocuments({
    status: { $in: ['RECEIVED', 'ACCEPTED'] },
  });

  const totalBookings = bookingRows.length;
  const completedStatuses = new Set(['COMPLETED', 'REPORT_PUBLISHED']);
  const cancelledStatuses = new Set(['CANCELLED', 'COLLECTION_FAILED', 'ASSIGNMENT_FAILED']);

  const completedBookings = bookingRows.filter((b) => completedStatuses.has(b.status)).length;
  const cancelledBookings = bookingRows.filter((b) => cancelledStatuses.has(b.status)).length;
  const activeBookings = totalBookings - completedBookings - cancelledBookings;
  const pendingBookings = bookingRows.filter((b) =>
    ['PENDING', 'CONFIRMED', 'AGENT_ASSIGNMENT_PENDING'].includes(b.status),
  ).length;

  const bookingGbvPaise = bookingRows
    .filter((b) => b.paymentStatus !== 'FAILED')
    .reduce((acc, b) => acc + (b.totalPaise ?? 0), 0);
  const bookingRefundsPaise = bookingRows
    .filter((b) => b.paymentStatus === 'REFUNDED')
    .reduce((acc, b) => acc + (b.totalPaise ?? 0), 0);

  const txSuccess = txByStatus.find((t) => t._id === 'SUCCESS');
  const txRefunded = txByStatus.find((t) => t._id === 'REFUNDED');
  const txFailed = txByStatus.find((t) => t._id === 'FAILED');
  const txPending = txByStatus.find((t) => t._id === 'PENDING');
  const totalTxAttempts =
    (txSuccess?.count ?? 0) + (txFailed?.count ?? 0) + (txPending?.count ?? 0) + (txRefunded?.count ?? 0);

  const paidPaymentsPaise = txSuccess?.amountPaise ?? 0;
  const platformCommissionPaise = txSuccess?.commissionPaise ?? 0;
  const agentPayablesPaise = earningTotals[0]?.due ?? 0;
  const netPlatformRevenuePaise = platformCommissionPaise;
  const contributionMarginPaise = netPlatformRevenuePaise - (earningTotals[0]?.earned ?? 0);

  const settlementPending = settlementAgg
    .reduce(
      (acc, s) => ({
        count: acc.count + (s.count ?? 0),
        paise: acc.paise + (s.netPayablePaise ?? 0),
      }),
      { count: 0, paise: 0 },
    );

  const laboratoryPayablesPaise = settlementPending.paise;
  const labByPeriod=new Map(settlementAgg.map(row=>[row._id,row.netPayablePaise]));
  const revenueSeries = seriesAgg.map((row) => {
    const netRev = row.commission ?? 0;
    const labShare = labByPeriod.get(row._id)??0;
    const agentShare = row.agentDue ?? 0;
    return {
      period: row._id,
      gbvPaise: row.gbvPaise ?? 0,
      netPlatformRevenuePaise: netRev,
      labPayablesPaise: labShare,
      agentPayablesPaise: agentShare,
      refundsPaise: row.refundedPaise ?? 0,
      bookings: row.bookings ?? 0,
      completed: row.completed ?? 0,
      cancelled: row.cancelled ?? 0,
      pending: row.pending ?? 0,
    };
  });

  // Booking Lifecycle Funnel stages from statusHistory / current statuses
  const stageMatchers = [
    { key: 'CREATED', label: 'Booking Created', statuses: null },
    { key: 'CONFIRMED', label: 'Payment Confirmed', statuses: new Set(['CONFIRMED', 'AGENT_ASSIGNMENT_PENDING', 'AGENT_ASSIGNED', 'AGENT_EN_ROUTE', 'AGENT_ARRIVED', 'SAMPLE_COLLECTED', 'SAMPLE_IN_TRANSIT', 'SAMPLE_RECEIVED', 'SAMPLE_ACCEPTED', 'PROCESSING', 'REPORT_PUBLISHED', 'COMPLETED']) },
    { key: 'ASSIGNED', label: 'Agent Assigned', statuses: new Set(['AGENT_ASSIGNED', 'AGENT_EN_ROUTE', 'AGENT_ARRIVED', 'SAMPLE_COLLECTED', 'SAMPLE_IN_TRANSIT', 'SAMPLE_RECEIVED', 'SAMPLE_ACCEPTED', 'PROCESSING', 'REPORT_PUBLISHED', 'COMPLETED']) },
    { key: 'COLLECTED', label: 'Sample Collected', statuses: new Set(['SAMPLE_COLLECTED', 'SAMPLE_IN_TRANSIT', 'SAMPLE_RECEIVED', 'SAMPLE_ACCEPTED', 'PROCESSING', 'REPORT_PUBLISHED', 'COMPLETED']) },
    { key: 'PROCESSING', label: 'Lab Processing', statuses: new Set(['SAMPLE_RECEIVED', 'SAMPLE_ACCEPTED', 'PROCESSING', 'REPORT_PUBLISHED', 'COMPLETED']) },
    { key: 'REPORTED', label: 'Report Published', statuses: new Set(['REPORT_PUBLISHED', 'COMPLETED']) },
    { key: 'COMPLETED', label: 'Booking Completed', statuses: new Set(['COMPLETED']) },
  ];

  const lifecycleFunnel = stageMatchers.map((stage, index) => {
    const count =
      stage.statuses === null
        ? totalBookings
        : bookingRows.filter(
            (b) =>
              stage.statuses!.has(b.status) ||
              (b.statusHistory ?? []).some((h) => stage.statuses!.has(h.to)),
          ).length;
    const conversionPct = totalBookings > 0 ? Number(((count / totalBookings) * 100).toFixed(1)) : 0;
    return {
      stage: stage.label,
      count,
      conversionPct,
      dropOffPct: index === 0 ? 0 : Math.max(0, Number((100 - conversionPct).toFixed(1))),
    };
  });

  // Turnaround times computed from real statusHistory transitions (null if no transition pairs)
  const stageDurationsMins: number[] = [];
  for (const b of bookingRows) {
    const hist = b.statusHistory ?? [];
    if (hist.length >= 2) {
      const firstEv = hist[0];
      const lastEv = hist[hist.length - 1];
      if (firstEv && lastEv) {
        const first = new Date(firstEv.timestamp).getTime();
        const last = new Date(lastEv.timestamp).getTime();
        if (Number.isFinite(first) && Number.isFinite(last) && last > first) {
          stageDurationsMins.push((last - first) / 60000);
        }
      }
    }
  }
  stageDurationsMins.sort((a, b) => a - b);
  const avgTurnaroundHours =
    stageDurationsMins.length > 0
      ? Number((stageDurationsMins.reduce((a, b) => a + b, 0) / stageDurationsMins.length / 60).toFixed(1))
      : null;
  const medianVal = stageDurationsMins[Math.floor(stageDurationsMins.length / 2)];
  const p90Val = stageDurationsMins[Math.floor(stageDurationsMins.length * 0.9)];
  const medianTurnaroundHours =
    medianVal !== undefined ? Number((medianVal / 60).toFixed(1)) : null;
  const p90TurnaroundHours =
    p90Val !== undefined ? Number((p90Val / 60).toFixed(1)) : null;

  const prev = prevBookingTotals[0];
  const slaCompliancePct =
    totalBookings > 0
      ? Math.max(0, Number((((totalBookings - escalationsOpen) / totalBookings) * 100).toFixed(1)))
      : 100;

  const repeatCustomersCount = customerRepeatAgg[0]?.repeatCustomers ?? 0;

  // Mutually exclusive 5-category booking status donut (no double counting)
  const completedCategoryCount = completedBookings;
  const cancelledCategoryCount = bookingRows.filter((b) => b.status === 'CANCELLED').length;
  const pendingCategoryCount = bookingRows.filter((b) =>
    ['DRAFT', 'PENDING', 'PENDING_PAYMENT', 'CONFIRMED', 'AGENT_ASSIGNMENT_PENDING'].includes(b.status),
  ).length;
  const inProgressCategoryCount = bookingRows.filter((b) =>
    [
      'AGENT_ASSIGNED',
      'AGENT_EN_ROUTE',
      'AGENT_ARRIVED',
      'PATIENT_VERIFIED',
      'SAMPLE_COLLECTED',
      'SAMPLE_IN_TRANSIT',
      'SAMPLE_RECEIVED',
      'SAMPLE_ACCEPTED',
      'PROCESSING',
      'REPORT_UNDER_REVIEW',
      'REPORT_APPROVED',
    ].includes(b.status),
  ).length;
  const otherTerminalCount = Math.max(
    0,
    totalBookings -
      completedCategoryCount -
      cancelledCategoryCount -
      pendingCategoryCount -
      inProgressCategoryCount,
  );

  const consolidatedStatusBuckets = [
    { key: 'COMPLETED', label: 'Completed', color: '#16A34A', count: completedCategoryCount },
    { key: 'IN_PROGRESS', label: 'In Progress', color: '#2563EB', count: inProgressCategoryCount },
    { key: 'PENDING', label: 'Pending', color: '#D97706', count: pendingCategoryCount },
    { key: 'CANCELLED', label: 'Cancelled', color: '#DC2626', count: cancelledCategoryCount },
    { key: 'OTHER', label: 'Failed / Rescheduled', color: '#7C3AED', count: otherTerminalCount },
  ].filter((bucket) => bucket.count > 0 || bucket.key === 'COMPLETED' || bucket.key === 'IN_PROGRESS');

  const activeStateSet = new Set([
    ...stateDocs.filter((s) => s.operationalStatus === 'ACTIVE').map((s) => s.name),
    ...cityDocs.map((c) => c.state),
    ...labs.filter((l) => l.verificationStatus === 'APPROVED' && l.isActive).map((l) => l.state),
  ]);

  const activeCityCount = Math.max(
    cityDocs.length,
    new Set(areaDocs.map((a) => `${a.state}::${a.cityName}`)).size,
  );

  return {
    inventory,
    receiverIssues,
    meta: {
      rangeLabel: dateInfo.label,
      generatedAt: new Date().toISOString(),
      timezone: 'Asia/Kolkata',
    },
    kpis: {
      // Financial
      grossBookingValuePaise: bookingGbvPaise,
      paidPaymentsPaise,
      netPlatformRevenuePaise,
      platformCommissionPaise,
      laboratoryPayablesPaise,
      agentPayablesPaise,
      refundsPaise: txRefunded?.amountPaise ?? bookingRefundsPaise,
      outstandingSettlementsPaise: settlementPending.paise,
      outstandingSettlementsCount: settlementPending.count,
      averageOrderValuePaise: totalBookings > 0 ? Math.round(bookingGbvPaise / totalBookings) : 0,
      contributionMarginPaise,
      paymentSuccessRatePct:
        totalTxAttempts > 0 ? Number((((txSuccess?.count ?? 0) / totalTxAttempts) * 100).toFixed(1)) : null,
      failedPaymentsCount: txFailed?.count ?? 0,
      pendingPaymentsCount: txPending?.count ?? 0,
      // Operational
      totalBookings,
      activeBookings,
      completedBookings,
      cancelledBookings,
      pendingBookings,
      samplesCollected,
      samplesProcessing,
      reportsPublished,
      pendingReports: reportsPending,
      overdueReportsCount,
      pendingLabsCount,
      openTicketsCount,
      slaCompliancePct,
      activeEscalations: escalationsOpen,
      criticalEscalations: escalationsCritical,
      resolvedEscalations: escalationsResolved,
      // Network
      activeStates: activeStateSet.size,
      activeCities: activeCityCount,
      serviceablePincodes: new Set(areaDocs.map(a=>a.pincode).filter(Boolean)).size,
      registeredLabs: labs.length,
      activeLabs: labs.filter((l) => l.verificationStatus === 'APPROVED' && l.isActive).length,
      activeAgents: agents.filter((a) => a.approvalStatus === 'APPROVED').length,
      totalPatients,
      newPatients,
      repeatPatients: repeatCustomersCount,
      repeatRatePct:
        totalPatients > 0 ? Number(((repeatCustomersCount / totalPatients) * 100).toFixed(1)) : 0,
      // Comparison deltas (null when previous period denominator = 0)
      deltas: {
        bookingsDeltaPct: prev ? computeSafeDeltaPct(totalBookings, prev.totalBookings) : null,
        gbvDeltaPct: prev ? computeSafeDeltaPct(bookingGbvPaise, prev.paidRevenuePaise) : null,
        completedDeltaPct: prev ? computeSafeDeltaPct(completedBookings, prev.completedBookings) : null,
      },
    },
    charts: {
      revenueSeries,
      revenueDistribution: [
        { name: 'Pathline Commission Share', value: platformCommissionPaise, color: '#16A34A' },
        { name: 'Laboratory Share', value: laboratoryPayablesPaise, color: '#2563EB' },
        { name: 'Collection Partner Share', value: agentPayablesPaise, color: '#D97706' },
      ],
      waterfall: [
        { stage: 'Gross Booking Value', amountPaise: bookingGbvPaise, type: 'positive' },
        { stage: 'Refunds Issued', amountPaise: -(txRefunded?.amountPaise ?? bookingRefundsPaise), type: 'negative' },
        { stage: 'Laboratory Payables', amountPaise: -laboratoryPayablesPaise, type: 'negative' },
        { stage: 'Collection Partner Payouts', amountPaise: -agentPayablesPaise, type: 'negative' },
        { stage: 'Net Contribution', amountPaise: contributionMarginPaise, type: 'total' },
      ],
      monthlyPerformance: [...monthlyAgg].reverse().map((m) => ({
        month: m._id,
        gbvPaise: m.gbvPaise,
        recognizedRevenuePaise: m.commission ?? 0,
        refundsPaise: m.refundsPaise ?? 0,
        bookings: m.bookings,
      })),
      paymentMethods: txByMethod.map((m) => ({
        method: m._id || 'Other',
        count: m.count,
        amountPaise: m.amountPaise,
      })),
      consolidatedStatusBuckets,
      statusDistribution: statusAgg.map((s) => ({
        status: s._id,
        ...formatBookingStatusMeta(s._id),
        count: s.count,
      })),
      lifecycleFunnel,
      bookingHeatmap: heatmapAgg.map((h) => ({
        dayOfWeek: h._id.dayOfWeek,
        hour: h._id.hour,
        count: h.count,
      })),
      turnaroundStats: {
        avgTurnaroundHours,
        medianTurnaroundHours,
        p90TurnaroundHours,
        sampleSize: stageDurationsMins.length,
      },
      stateRanking: stateAgg
        .map((st) => ({
          state: st._id || 'Unassigned',
          bookings: st.bookings,
          completedBookings: st.completedBookings,
          gbvPaise: st.gbvPaise,
          netRevenuePaise: st.commission ?? 0,
          aovPaise: st.bookings > 0 ? Math.round((st.gbvPaise ?? 0) / st.bookings) : 0,
        }))
        .sort((a, b) => b.gbvPaise - a.gbvPaise),
    },
    filterOptions: {
      cities: cityDocs.map((c) => ({ name: c.name, state: c.state })),
      laboratories: filterOptions[0],
      agents: filterOptions[1],
    },
  };
}
