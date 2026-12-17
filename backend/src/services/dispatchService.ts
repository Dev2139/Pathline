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
import { emitSyncEvent } from '../sockets/realtime.js';
import { dispatchNotification } from './notificationService.js';
import { logger } from '../config/logger.js';

export interface DispatchConfig {
  radiusKm: number;
  expandRadiusKm: number;
  maxAgents: number;
  offerTtlSec: number;
}

const DEFAULT_CONFIG: DispatchConfig = {
  radiusKm: Number(process.env.DISPATCH_RADIUS_KM ?? 8),
  expandRadiusKm: Number(process.env.DISPATCH_EXPAND_RADIUS_KM ?? 20),
  maxAgents: Number(process.env.DISPATCH_MAX_AGENTS ?? 10),
  offerTtlSec: Number(process.env.DISPATCH_OFFER_TTL_SEC ?? 120),
};

export function getDispatchConfig(): DispatchConfig {
  return DEFAULT_CONFIG;
}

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

export interface EligibleAgent {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  fullName: string;
  phone: string;
  dispatchLocation?: { type: "Point"; coordinates: [number, number]; updatedAt: Date };
  lastLocation?: { lat: number; lng: number };
  pincodes?: string[];
  city?: string;
  distanceKm?: number;
  radiusTier: 'primary' | 'expanded' | 'fallback';
}

export async function findEligibleAgents(
  booking: {
    _id: mongoose.Types.ObjectId | string;
    collectionLocation?: { type?: string; coordinates?: [number, number] };
    pincode: string;
    city: string;
    laboratoryId?: mongoose.Types.ObjectId | string;
  },
  configOverride?: Partial<DispatchConfig>,
): Promise<EligibleAgent[]> {
  const config = { ...getDispatchConfig(), ...configOverride };
  const coords = booking.collectionLocation?.coordinates;

if (!coords || coords.length < 2) {
    // Fallback to pincode/city matching when no GPS coordinates.
    const agents = await CollectionAgentModel.find({
      availability: 'ONLINE',
      approvalStatus: 'APPROVED',
      kycVerified: true,
      $or: [{ pincodes: booking.pincode }, { city: { $regex: new RegExp(`^${booking.city}$`, 'i') } }],
    })
      .limit(config.maxAgents)
      .lean();

    return agents.map((a): EligibleAgent => ({
      _id: a._id,
      userId: a.userId!,
      fullName: a.fullName,
      phone: a.phone,
      dispatchLocation: a.dispatchLocation,
      lastLocation: a.lastLocation,
      pincodes: a.pincodes,
      city: a.city,
      distanceKm: undefined,
      radiusTier: 'fallback' as const,
    }));
  }

  // Construction for $geoNear compatibility
  const point: { type: "Point"; coordinates: [number, number] } = {
    type: "Point",
    coordinates: coords as [number, number],
  };
  const primaryRadiusM = config.radiusKm * 1000;
  const expandedRadiusM = config.expandRadiusKm * 1000;

  // Primary radius search
  const primaryAgents = await CollectionAgentModel.aggregate([
    {
      $geoNear: {
        near: point,
        distanceField: 'distanceMeters',
        maxDistance: primaryRadiusM,
        spherical: true,
        query: {
          availability: 'ONLINE',
          approvalStatus: 'APPROVED',
          kycVerified: true,
        },
      },
    },
    { $limit: config.maxAgents },
  ]);

  let agents: EligibleAgent[] = primaryAgents.map((a) => ({
    ...a,
    distanceKm: Math.round((a.distanceMeters / 1000) * 10) / 10,
    radiusTier: 'primary' as const,
  }));

  // Expanded radius search if needed
  if (agents.length === 0 && config.expandRadiusKm > config.radiusKm) {
    logger.info({ bookingId: booking._id, primaryRadiusKm: config.radiusKm }, 'No agents in primary radius, expanding search');

    const expandedAgents = await CollectionAgentModel.aggregate([
      {
        $geoNear: {
          near: point,
          distanceField: 'distanceMeters',
          maxDistance: expandedRadiusM,
          spherical: true,
          query: {
            availability: 'ONLINE',
            approvalStatus: 'APPROVED',
          },
        },
      },
      { $limit: config.maxAgents },
    ]);

    agents = expandedAgents.map((a) => ({
      ...a,
      distanceKm: Math.round((a.distanceMeters / 1000) * 10) / 10,
      radiusTier: 'expanded' as const,
    }));

    logger.info({ bookingId: booking._id, expandedRadiusKm: config.expandRadiusKm, found: agents.length }, 'Expanded radius search completed');
  }

  // Filter by service area (pincodes) if agent has them configured
  const eligible = agents.filter((a) => {
    if (!a.pincodes || a.pincodes.length === 0) return true;
    return a.pincodes.includes(booking.pincode);
  });

  const result = eligible.slice(0, config.maxAgents);

  logger.info({
    bookingId: booking._id,
    primaryRadiusKm: config.radiusKm,
    expandedRadiusKm: config.expandRadiusKm,
    totalFound: agents.length,
    afterPincodeFilter: result.length,
    tiers: result.map((a) => ({ agentId: a._id, tier: a.radiusTier, distanceKm: a.distanceKm })),
  }, 'Dispatch eligible agents found');

  return result;
}

export async function dispatchBookingToAgents(
  bookingId: mongoose.Types.ObjectId | string,
): Promise<{ offeredAgents: number; agents: EligibleAgent[] }> {
  const booking = await BookingModel.findById(bookingId).lean();
  if (!booking) return { offeredAgents: 0, agents: [] };
  if (booking.status !== 'AGENT_ASSIGNMENT_PENDING') return { offeredAgents: 0, agents: [] };

  const config = getDispatchConfig();
  const agents = await findEligibleAgents(booking);

  const deadline = new Date(Date.now() + config.offerTtlSec * 1000);
  await BookingModel.findByIdAndUpdate(bookingId, {
    $set: {
      acceptanceDeadline: deadline,
      dispatchConfig: {
        radiusKm: config.radiusKm,
        expandRadiusKm: config.expandRadiusKm,
        offerTtlSec: config.offerTtlSec,
      },
    },
  });

  for (const agent of agents) {
    emitSyncEvent(
      'booking:updated',
      {
        type: 'NEW_OFFER',
        bookingId: String(booking._id),
        bookingNumber: booking.bookingNumber,
        locality: `${booking.city} · PIN ${booking.pincode}`,
        appointmentDate: booking.appointmentDate,
        appointmentSlot: booking.appointmentSlot,
        laboratoryName: booking.laboratoryName,
        testsSummary: booking.testsSummary,
        expiresAt: deadline.toISOString(),
        offerTtlSec: config.offerTtlSec,
        distanceKm: agent.distanceKm,
        radiusTier: agent.radiusTier,
      },
      { agentId: String(agent._id) },
    );

    void dispatchNotification({
      recipientPortalScope: 'agent',
      type: 'NEW_COLLECTION_OFFER',
      title: 'New nearby collection request',
      message: `Home sample collection in ${booking.city} (${booking.pincode})`,
      entityType: 'Booking',
      entityId: String(booking._id),
      channels: ['IN_APP'],
    });
  }

  if (agents.length === 0) {
    // No eligible agent: notify admin operations and retain in queue.
    void dispatchNotification({
      recipientPortalScope: 'admin',
      type: 'DISPATCH_NO_AGENT',
      title: 'No collection agent available',
      message: `Booking ${booking.bookingNumber} could not be auto-dispatched.`,
      entityType: 'Booking',
      entityId: String(booking._id),
      channels: ['IN_APP'],
    });
  }

  return { offeredAgents: agents.length, agents };
}

export async function isOfferValid(
  bookingId: mongoose.Types.ObjectId | string,
  agentId: mongoose.Types.ObjectId | string,
): Promise<{ valid: boolean; reason?: string; deadline?: Date }> {
  const booking = await BookingModel.findById(bookingId)
    .select('status acceptanceDeadline assignedAgentId')
    .lean();

  if (!booking) {
    return { valid: false, reason: 'Booking not found' };
  }

  if (booking.status !== 'AGENT_ASSIGNMENT_PENDING') {
    return { valid: false, reason: `Booking status is ${booking.status}, not assignable` };
  }

  if (booking.assignedAgentId && String(booking.assignedAgentId) !== String(agentId)) {
    return { valid: false, reason: 'Booking already assigned to another agent' };
  }

  if (booking.acceptanceDeadline && new Date() > new Date(booking.acceptanceDeadline)) {
    return { valid: false, reason: 'Offer expired', deadline: booking.acceptanceDeadline };
  }

  return { valid: true, deadline: booking.acceptanceDeadline };
}

export async function redispatchBooking(
  bookingId: mongoose.Types.ObjectId | string,
  excludeAgentIds: (mongoose.Types.ObjectId | string)[] = [],
): Promise<{ offeredAgents: number }> {
  const booking = await BookingModel.findById(bookingId).lean();
  if (!booking) return { offeredAgents: 0 };

  if (booking.status !== 'AGENT_ASSIGNMENT_PENDING') {
    logger.warn({ bookingId, status: booking.status }, 'Attempted redispatch on non-assignable booking');
    return { offeredAgents: 0 };
  }

  const config = getDispatchConfig();
  const excludeIds = excludeAgentIds.map((id) => new mongoose.Types.ObjectId(id));

  const collectionPoint = booking.collectionLocation?.coordinates && booking.collectionLocation.coordinates.length >= 2
    ? { type: 'Point' as const, coordinates: booking.collectionLocation.coordinates as [number, number] }
    : undefined;

  const agents = await CollectionAgentModel.find({
    availability: 'ONLINE',
    approvalStatus: 'APPROVED',
    kycVerified: true,
    _id: { $nin: excludeIds },
    $or: [
      ...(collectionPoint
        ? [{
            dispatchLocation: {
              $near: {
                $geometry: collectionPoint,
                $maxDistance: config.expandRadiusKm * 1000,
              },
            },
          }]
        : []),
      { pincodes: booking.pincode },
    ],
  }).limit(config.maxAgents).lean();

  const deadline = new Date(Date.now() + config.offerTtlSec * 1000);
  await BookingModel.findByIdAndUpdate(bookingId, {
    $set: { acceptanceDeadline: deadline },
    $push: { offeredToAgentIds: { $each: agents.map((a) => a._id) } },
  });

  for (const agent of agents) {
    emitSyncEvent(
      'booking:updated',
      {
        type: 'NEW_OFFER',
        bookingId: String(booking._id),
        bookingNumber: booking.bookingNumber,
        locality: `${booking.city} · PIN ${booking.pincode}`,
        appointmentDate: booking.appointmentDate,
        appointmentSlot: booking.appointmentSlot,
        laboratoryName: booking.laboratoryName,
        testsSummary: booking.testsSummary,
        expiresAt: deadline.toISOString(),
        offerTtlSec: config.offerTtlSec,
      },
      { agentId: String(agent._id) },
    );
  }

  return { offeredAgents: agents.length };
}