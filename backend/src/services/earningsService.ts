import mongoose from 'mongoose';
import {
  CompensationRuleModel,
  EarningTransactionModel,
  PayoutModel,
  type IEarningTransaction,
  type IPayout,
} from '../models/Earnings.js';
import { BookingModel } from '../models/Operations.js';
import { CollectionAgentModel } from '../models/Partner.js';
import { logger } from '../config/logger.js';

function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

function pointToLatLng(
  point?: { type?: string; coordinates?: [number, number] },
): { lat: number; lng: number } | null {
  if (!point?.coordinates || point.coordinates.length < 2) return null;
  return { lng: point.coordinates[0], lat: point.coordinates[1] };
}

export async function getActiveCompensationRule() {
  const now = new Date();
  return CompensationRuleModel.findOne({
    isActive: true,
    effectiveFrom: { $lte: now },
    $or: [{ effectiveTo: { $gte: now } }, { effectiveTo: null }],
  })
    .sort({ effectiveFrom: -1 })
    .lean();
}

export interface EarningGenerationInput {
  bookingId: string | mongoose.Types.ObjectId;
  agentId: string | mongoose.Types.ObjectId;
  cancellation?: boolean;
  remarks?: string;
}

/**
 * Idempotently generate an earning transaction for a completed assignment.
 * Returns the existing transaction if one already exists for this booking+agent.
 */
export async function generateEarningForBooking(
  input: EarningGenerationInput,
): Promise<IEarningTransaction | null> {
  const bookingId =
    typeof input.bookingId === 'string'
      ? new mongoose.Types.ObjectId(input.bookingId)
      : input.bookingId;
  const agentId =
    typeof input.agentId === 'string'
      ? new mongoose.Types.ObjectId(input.agentId)
      : input.agentId;

  const existing = await EarningTransactionModel.findOne({
    agentId,
    bookingId,
  }).lean();
  if (existing) {
    return existing as unknown as IEarningTransaction;
  }

  const booking = await BookingModel.findById(bookingId).lean();
  if (!booking) {
    logger.warn({ bookingId }, 'Earning generation: booking not found');
    return null;
  }

  const rule = await getActiveCompensationRule();
  if (!rule) {
    logger.warn('Earning generation: no active compensation rule configured');
    return null;
  }

  let distanceKm = 0;
  const agent = await CollectionAgentModel.findById(agentId)
    .select('dispatchLocation lastLocation')
    .lean();
  const pickup = pointToLatLng(booking.collectionLocation);
  const agentPoint =
    pointToLatLng(agent?.dispatchLocation) ??
    (agent?.lastLocation
      ? { lat: agent.lastLocation.lat, lng: agent.lastLocation.lng }
      : null);
  if (pickup && agentPoint) {
    distanceKm = Math.round(haversineKm(agentPoint, pickup) * 10) / 10;
  }

  const baseFeePaise = input.cancellation
    ? (rule.cancellationCompensationPaise ?? 0)
    : (rule.baseFeePaise ?? 0);
  const billableKm = Math.max(0, distanceKm - (rule.minDistanceKm ?? 0));
  const distanceFeePaise = Math.round(billableKm * (rule.perKmPaise ?? 0));
  const incentivesPaise = 0;
  const adjustmentsPaise = 0;
  const totalPaise = Math.max(
    0,
    baseFeePaise + distanceFeePaise + incentivesPaise + adjustmentsPaise,
  );

  try {
    const created = await EarningTransactionModel.create({
      agentId,
      bookingId,
      bookingNumber: booking.bookingNumber,
      baseFeePaise,
      distanceFeePaise,
      distanceKm,
      incentivesPaise,
      adjustmentsPaise,
      totalPaise,
      status: 'PENDING',
      generatedAt: new Date(),
      remarks: input.remarks,
    });
    return created;
  } catch (err) {
    // Race condition: another process created it concurrently.
    if ((err as { code?: number }).code === 11000) {
      const tx = await EarningTransactionModel.findOne({ agentId, bookingId }).lean();
      return tx as unknown as IEarningTransaction;
    }
    throw err;
  }
}

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function startOfWeek(d: Date): Date {
  const x = startOfDay(d);
  const day = x.getDay();
  const diff = (day + 6) % 7; // Monday start
  x.setDate(x.getDate() - diff);
  return x;
}

export function startOfMonth(d: Date): Date {
  const x = new Date(d);
  x.setDate(1);
  x.setHours(0, 0, 0, 0);
  return x;
}

/**
 * Get daily earnings summary for an agent
 */
export async function getDailyEarningsSummary(
  agentId: string | mongoose.Types.ObjectId,
  date: Date = new Date(),
): Promise<{
  date: Date;
  totalPaise: number;
  completedCount: number;
  cancelledCount: number;
  breakdown: Array<{
    bookingId: mongoose.Types.ObjectId;
    bookingNumber: string;
    status: string;
    baseFeePaise: number;
    distanceFeePaise: number;
    distanceKm: number;
    totalPaise: number;
    generatedAt: Date;
  }>;
}> {
  const agentObjId =
    typeof agentId === 'string' ? new mongoose.Types.ObjectId(agentId) : agentId;
  const start = startOfDay(date);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);

  const transactions = await EarningTransactionModel.find({
    agentId: agentObjId,
    generatedAt: { $gte: start, $lt: end },
  })
    .sort({ generatedAt: -1 })
    .lean();

  let totalPaise = 0;
  let completedCount = 0;
  let cancelledCount = 0;
  const breakdown = transactions.map((tx) => {
    totalPaise += tx.totalPaise;
    if (tx.status === 'APPROVED' || tx.status === 'PAID') completedCount++;
    if (tx.status === 'CANCELLED') cancelledCount++;
    return {
      bookingId: tx.bookingId,
      bookingNumber: tx.bookingNumber ?? 'Unknown',
      status: tx.status,
      baseFeePaise: tx.baseFeePaise,
      distanceFeePaise: tx.distanceFeePaise,
      distanceKm: tx.distanceKm ?? 0,
      totalPaise: tx.totalPaise,
      generatedAt: tx.generatedAt,
    };
  });

  return { date: start, totalPaise, completedCount, cancelledCount, breakdown };
}

/**
 * Get weekly earnings summary for an agent
 */
export async function getWeeklyEarningsSummary(
  agentId: string | mongoose.Types.ObjectId,
  date: Date = new Date(),
): Promise<{
  weekStart: Date;
  weekEnd: Date;
  totalPaise: number;
  dailyBreakdown: Array<{
    date: Date;
    totalPaise: number;
    completedCount: number;
    cancelledCount: number;
  }>;
  assignmentBreakdown: Array<{
    bookingId: mongoose.Types.ObjectId;
    bookingNumber: string;
    date: Date;
    status: string;
    baseFeePaise: number;
    distanceFeePaise: number;
    distanceKm: number;
    totalPaise: number;
  }>;
}> {
  const agentObjId =
    typeof agentId === 'string' ? new mongoose.Types.ObjectId(agentId) : agentId;
  const weekStart = startOfWeek(date);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);

  const transactions = await EarningTransactionModel.find({
    agentId: agentObjId,
    generatedAt: { $gte: weekStart, $lt: weekEnd },
  })
    .sort({ generatedAt: -1 })
    .lean();

  let totalPaise = 0;
  const dailyMap = new Map<string, { totalPaise: number; completedCount: number; cancelledCount: number }>();
  const assignmentBreakdown: Array<{
    bookingId: mongoose.Types.ObjectId;
    bookingNumber: string;
    date: Date;
    status: string;
    baseFeePaise: number;
    distanceFeePaise: number;
    distanceKm: number;
    totalPaise: number;
  }> = [];

  for (const tx of transactions) {
    totalPaise += tx.totalPaise;
    const dayKey = tx.generatedAt.toISOString().split('T')[0] ?? '';
    const dayData = dailyMap.get(dayKey) || { totalPaise: 0, completedCount: 0, cancelledCount: 0 };
    dayData.totalPaise += tx.totalPaise;
    if (tx.status === 'APPROVED' || tx.status === 'PAID') dayData.completedCount++;
    if (tx.status === 'CANCELLED') dayData.cancelledCount++;
    dailyMap.set(dayKey, dayData);

    assignmentBreakdown.push({
      bookingId: tx.bookingId,
      bookingNumber: tx.bookingNumber ?? 'Unknown',
      date: tx.generatedAt,
      status: tx.status,
      baseFeePaise: tx.baseFeePaise,
      distanceFeePaise: tx.distanceFeePaise,
      distanceKm: tx.distanceKm ?? 0,
      totalPaise: tx.totalPaise,
    });
  }

  const dailyBreakdown = Array.from(dailyMap.entries())
    .map(([dateStr, data]) => ({ date: new Date(dateStr), ...data }))
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  return { weekStart, weekEnd, totalPaise, dailyBreakdown, assignmentBreakdown };
}

/**
 * Get monthly earnings summary for an agent
 */
export async function getMonthlyEarningsSummary(
  agentId: string | mongoose.Types.ObjectId,
  date: Date = new Date(),
): Promise<{
  monthStart: Date;
  monthEnd: Date;
  totalPaise: number;
  weeklyBreakdown: Array<{
    weekStart: Date;
    totalPaise: number;
    completedCount: number;
  }>;
  assignmentBreakdown: Array<{
    bookingId: mongoose.Types.ObjectId;
    bookingNumber: string;
    date: Date;
    status: string;
    baseFeePaise: number;
    distanceFeePaise: number;
    distanceKm: number;
    totalPaise: number;
  }>;
}> {
  const agentObjId =
    typeof agentId === 'string' ? new mongoose.Types.ObjectId(agentId) : agentId;
  const monthStart = startOfMonth(date);
  const monthEnd = new Date(monthStart);
  monthEnd.setMonth(monthEnd.getMonth() + 1);

  const transactions = await EarningTransactionModel.find({
    agentId: agentObjId,
    generatedAt: { $gte: monthStart, $lt: monthEnd },
  })
    .sort({ generatedAt: -1 })
    .lean();

  let totalPaise = 0;
  const weeklyMap = new Map<string, { totalPaise: number; completedCount: number }>();
  const assignmentBreakdown: Array<{
    bookingId: mongoose.Types.ObjectId;
    bookingNumber: string;
    date: Date;
    status: string;
    baseFeePaise: number;
    distanceFeePaise: number;
    distanceKm: number;
    totalPaise: number;
  }> = [];

  for (const tx of transactions) {
    totalPaise += tx.totalPaise;
    const weekStart = startOfWeek(tx.generatedAt);
    const weekKey = weekStart.toISOString().split('T')[0] ?? '';
    const weekData = weeklyMap.get(weekKey) || { totalPaise: 0, completedCount: 0 };
    weekData.totalPaise += tx.totalPaise;
    if (tx.status === 'APPROVED' || tx.status === 'PAID') weekData.completedCount++;
    weeklyMap.set(weekKey, weekData);

    assignmentBreakdown.push({
      bookingId: tx.bookingId,
      bookingNumber: tx.bookingNumber ?? 'Unknown',
      date: tx.generatedAt,
      status: tx.status,
      baseFeePaise: tx.baseFeePaise,
      distanceFeePaise: tx.distanceFeePaise,
      distanceKm: tx.distanceKm ?? 0,
      totalPaise: tx.totalPaise,
    });
  }

  const weeklyBreakdown = Array.from(weeklyMap.entries())
    .map(([weekStartStr, data]) => ({ weekStart: new Date(weekStartStr), ...data }))
    .sort((a, b) => a.weekStart.getTime() - b.weekStart.getTime());

  return { monthStart, monthEnd, totalPaise, weeklyBreakdown, assignmentBreakdown };
}

/**
 * Get payout history for an agent
 */
export async function getPayoutHistory(
  agentId: string | mongoose.Types.ObjectId,
  options: { limit?: number; offset?: number; status?: string } = {},
): Promise<{
  payouts: Array<{
    payoutId: mongoose.Types.ObjectId;
    periodStart: Date;
    periodEnd: Date;
    periodLabel: string;
    totalPaise: number;
    status: string;
    initiatedAt?: Date;
    completedAt?: Date;
    utr?: string;
  }>;
  total: number;
}> {
  const agentObjId =
    typeof agentId === 'string' ? new mongoose.Types.ObjectId(agentId) : agentId;
  const { limit = 20, offset = 0, status } = options;

  const query: Record<string, unknown> = { agentId: agentObjId };
  if (status) query.status = status;

  const [payouts, total] = await Promise.all([
    PayoutModel.find(query)
      .sort({ periodEnd: -1 })
      .skip(offset)
      .limit(limit)
      .lean(),
    PayoutModel.countDocuments(query),
  ]);

  return {
    payouts: payouts.map((p) => ({
      payoutId: p._id,
      periodStart: p.periodStart,
      periodEnd: p.periodEnd,
      periodLabel: p.periodLabel,
      totalPaise: p.totalPaise,
      status: p.status,
      initiatedAt: p.initiatedAt,
      completedAt: p.completedAt,
      utr: p.utr,
    })),
    total,
  };
}

/**
 * Generate CSV export for agent earnings
 */
export async function generateEarningsCsv(
  agentId: string | mongoose.Types.ObjectId,
  options: {
    startDate?: Date;
    endDate?: Date;
    includePending?: boolean;
  } = {},
): Promise<string> {
  const agentObjId =
    typeof agentId === 'string' ? new mongoose.Types.ObjectId(agentId) : agentId;
  const { startDate, endDate, includePending = true } = options;

  const query: Record<string, unknown> = { agentId: agentObjId };
  if (startDate || endDate) {
    query.generatedAt = {};
    if (startDate) (query.generatedAt as Record<string, Date>).$gte = startDate;
    if (endDate) (query.generatedAt as Record<string, Date>).$lte = endDate;
  }
  if (!includePending) {
    query.status = { $in: ['APPROVED', 'PAID'] };
  }

  const transactions = await EarningTransactionModel.find(query)
    .sort({ generatedAt: -1 })
    .lean();

  const headers = [
    'Date',
    'Booking Number',
    'Status',
    'Base Fee (₹)',
    'Distance Fee (₹)',
    'Distance (km)',
    'Incentives (₹)',
    'Adjustments (₹)',
    'Total (₹)',
    'Remarks',
  ];

function csvCell(raw: string | number | undefined): string {
  const str = String(raw ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (safe.includes(',') || safe.includes('"') || safe.includes('\n')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

  const rows = transactions.map((tx) => [
    csvCell(tx.generatedAt.toISOString().split('T')[0]),
    csvCell(tx.bookingNumber ?? 'Unknown'),
    csvCell(tx.status),
    csvCell((tx.baseFeePaise / 100).toFixed(2)),
    csvCell((tx.distanceFeePaise / 100).toFixed(2)),
    csvCell((tx.distanceKm ?? 0).toFixed(1)),
    csvCell((tx.incentivesPaise / 100).toFixed(2)),
    csvCell((tx.adjustmentsPaise / 100).toFixed(2)),
    csvCell((tx.totalPaise / 100).toFixed(2)),
    csvCell(tx.remarks || ''),
  ]);

  return [headers.map((h) => csvCell(h)).join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export async function getAgentWalletSummary(
  agentId: string | mongoose.Types.ObjectId,
): Promise<{
  walletBalancePaise: number;
  withdrawablePaise: number;
  pendingApprovalPaise: number;
  paidPaise: number;
  lastWeekReceivedPaise: number;
  baseFeePaise: number;
  perKmPaise: number;
}> {
  const agentObjId =
    typeof agentId === 'string' ? new mongoose.Types.ObjectId(agentId) : agentId;
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [txBuckets, lastWeekPayouts, rule] = await Promise.all([
    EarningTransactionModel.aggregate<{ _id: string; total: number }>([
      {
        $match: {
          agentId: agentObjId,
          status: { $in: ['PENDING', 'APPROVED', 'PAID'] },
        },
      },
      {
        $group: {
          _id: {
            $cond: [
              {
                $and: [
                  { $eq: ['$status', 'APPROVED'] },
                  { $ne: [{ $ifNull: ['$payoutId', null] }, null] },
                ],
              },
              'WITHDRAWAL_PENDING',
              '$status',
            ],
          },
          total: { $sum: '$totalPaise' },
        },
      },
    ]),
    PayoutModel.aggregate<{ _id: null; total: number }>([
      {
        $match: {
          agentId: agentObjId,
          status: 'COMPLETED',
          completedAt: { $gte: sevenDaysAgo },
        },
      },
      { $group: { _id: null, total: { $sum: '$totalPaise' } } },
    ]),
    getActiveCompensationRule(),
  ]);

  const bucketMap = new Map(txBuckets.map((b) => [b._id, b.total]));
  const withdrawablePaise = bucketMap.get('APPROVED') ?? 0;
  const pendingApprovalPaise =
    (bucketMap.get('PENDING') ?? 0) + (bucketMap.get('WITHDRAWAL_PENDING') ?? 0);
  const paidPaise = bucketMap.get('PAID') ?? 0;

  return {
    walletBalancePaise: withdrawablePaise,
    withdrawablePaise,
    pendingApprovalPaise,
    paidPaise,
    lastWeekReceivedPaise: lastWeekPayouts[0]?.total ?? 0,
    baseFeePaise: rule?.baseFeePaise ?? 15000,
    perKmPaise: rule?.perKmPaise ?? 1000,
  };
}

/**
 * Atomically claim unclaimed APPROVED earnings into a PENDING withdrawal payout request.
 */
export async function requestAgentWithdrawal(input: {
  agentId: string | mongoose.Types.ObjectId;
  requestedByUserId: string | mongoose.Types.ObjectId;
  method: 'BANK_TRANSFER' | 'UPI';
  destinationMasked: string;
}): Promise<IPayout | null> {
  const agentObjId =
    typeof input.agentId === 'string' ? new mongoose.Types.ObjectId(input.agentId) : input.agentId;
  const userObjId =
    typeof input.requestedByUserId === 'string'
      ? new mongoose.Types.ObjectId(input.requestedByUserId)
      : input.requestedByUserId;

  const eligible = await EarningTransactionModel.find({
    agentId: agentObjId,
    status: 'APPROVED',
    $or: [{ payoutId: null }, { payoutId: { $exists: false } }],
  })
    .sort({ generatedAt: 1 })
    .lean();

  if (eligible.length === 0) return null;

  const now = new Date();
  const payoutId = new mongoose.Types.ObjectId();

  // Claim rows atomically BEFORE creating the Payout record to avoid orphaned payouts
  const claimed = await EarningTransactionModel.updateMany(
    {
      _id: { $in: eligible.map((e) => e._id) },
      status: 'APPROVED',
      $or: [{ payoutId: null }, { payoutId: { $exists: false } }],
    },
    { $set: { payoutId } },
  );

  if (claimed.modifiedCount === 0) {
    return null;
  }

  const claimedDocs = await EarningTransactionModel.find({ payoutId })
    .select('_id totalPaise generatedAt')
    .lean();
  const claimedList = claimedDocs.length > 0 ? claimedDocs : eligible;
  const finalTotalPaise = claimedList.reduce((sum, tx) => sum + tx.totalPaise, 0);
  if (finalTotalPaise <= 0) {
    await EarningTransactionModel.updateMany({ payoutId }, { $unset: { payoutId: 1 } });
    return null;
  }

  try {
    const payout = await PayoutModel.create({
      _id: payoutId,
      agentId: agentObjId,
      periodLabel: `Withdrawal ${now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`,
      periodStart: claimedList[0]!.generatedAt ?? eligible[0]!.generatedAt,
      periodEnd: now,
      totalPaise: finalTotalPaise,
      status: 'PENDING',
      payoutMethod: input.method,
      destinationMasked: input.destinationMasked,
      requestedByAgentId: agentObjId,
      requestedAt: now,
      earningIds: claimedList.map((e) => e._id),
      createdBy: userObjId,
    });
    return payout;
  } catch (err) {
    await EarningTransactionModel.updateMany({ payoutId }, { $unset: { payoutId: 1 } }).catch(
      () => undefined,
    );
    throw err;
  }
}

/**
 * Approve earnings for payout (admin action)
 */
export async function approveEarningsForPayout(
  agentId: string | mongoose.Types.ObjectId,
  periodStart: Date,
  periodEnd: Date,
  adminId: string | mongoose.Types.ObjectId,
): Promise<IPayout | null> {
  const agentObjId =
    typeof agentId === 'string' ? new mongoose.Types.ObjectId(agentId) : agentId;
  const adminObjId =
    typeof adminId === 'string' ? new mongoose.Types.ObjectId(adminId) : adminId;

  // Exclude earnings already claimed by a pending agent withdrawal
  const earnings = await EarningTransactionModel.find({
    agentId: agentObjId,
    status: 'APPROVED',
    generatedAt: { $gte: periodStart, $lte: periodEnd },
    $or: [{ payoutId: null }, { payoutId: { $exists: false } }],
  }).lean();

  if (earnings.length === 0) {
    return null;
  }

  const totalPaise = earnings.reduce((sum, e) => sum + e.totalPaise, 0);

  // Create payout record
  const payout = await PayoutModel.create({
    agentId: agentObjId,
    periodStart,
    periodEnd,
    periodLabel: `${periodStart.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}`,
    totalPaise,
    status: 'PENDING',
    earningIds: earnings.map((e) => e._id),
    createdBy: adminObjId,
  });

  // Update unclaimed earnings atomically to reference payout
  await EarningTransactionModel.updateMany(
    {
      _id: { $in: earnings.map((e) => e._id) },
      status: 'APPROVED',
      $or: [{ payoutId: null }, { payoutId: { $exists: false } }],
    },
    { $set: { payoutId: payout._id, status: 'PAID', paidAt: new Date() } },
  );

  return payout;
}

/**
 * Mark payout as completed (admin action)
 */
export async function completePayout(
  payoutId: string | mongoose.Types.ObjectId,
  utr: string,
  adminId: string | mongoose.Types.ObjectId,
): Promise<IPayout | null> {
  const payoutObjId =
    typeof payoutId === 'string' ? new mongoose.Types.ObjectId(payoutId) : payoutId;
  const adminObjId =
    typeof adminId === 'string' ? new mongoose.Types.ObjectId(adminId) : adminId;

  const completedAt = new Date();
  const payout = await PayoutModel.findOneAndUpdate(
    { _id: payoutObjId, status: { $in: ['PENDING', 'PROCESSING'] } },
    {
      $set: {
        status: 'COMPLETED',
        utr,
        completedAt,
        updatedBy: adminObjId,
      },
    },
    { new: true },
  ).lean();

  if (payout) {
    await EarningTransactionModel.updateMany(
      {
        $or: [{ payoutId: payoutObjId }, { _id: { $in: payout.earningIds ?? [] } }],
        status: { $in: ['PENDING', 'APPROVED'] },
      },
      { $set: { status: 'PAID', paidAt: completedAt } },
    );
  }

  return payout as unknown as IPayout | null;
}

/**
 * Get earnings overview for dashboard (today, week, month totals)
 */
export async function getEarningsOverview(
  agentId: string | mongoose.Types.ObjectId,
): Promise<{
  today: { totalPaise: number; completedCount: number };
  week: { totalPaise: number; completedCount: number };
  month: { totalPaise: number; completedCount: number };
  pendingPaise: number;
}> {
  const agentObjId =
    typeof agentId === 'string' ? new mongoose.Types.ObjectId(agentId) : agentId;
  const now = new Date();

  const [today, week, month, pending] = await Promise.all([
    getDailyEarningsSummary(agentObjId, now),
    getWeeklyEarningsSummary(agentObjId, now),
    getMonthlyEarningsSummary(agentObjId, now),
    EarningTransactionModel.aggregate([
      { $match: { agentId: agentObjId, status: 'PENDING' } },
      { $group: { _id: null, total: { $sum: '$totalPaise' } } },
    ]),
  ]);

  return {
    today: { totalPaise: today.totalPaise, completedCount: today.completedCount },
    week: { totalPaise: week.totalPaise, completedCount: week.dailyBreakdown.reduce((s, d) => s + d.completedCount, 0) },
    month: { totalPaise: month.totalPaise, completedCount: month.weeklyBreakdown.reduce((s, w) => s + w.completedCount, 0) },
    pendingPaise: pending[0]?.total || 0,
  };
}