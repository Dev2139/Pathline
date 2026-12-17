import mongoose from 'mongoose';
import {
  CompensationRuleModel,
  EarningTransactionModel,
  type IEarningTransaction,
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
    ? rule.cancellationCompensationPaise
    : rule.baseFeePaise;
  const billableKm = Math.max(0, distanceKm - (rule.minDistanceKm ?? 0));
  const distanceFeePaise = Math.round(billableKm * rule.perKmPaise);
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
