import mongoose from 'mongoose';
import { CollectionAgentModel } from '../models/Partner.js';
import { BookingModel } from '../models/Operations.js';
import { emitSyncEvent } from '../sockets/realtime.js';
import { dispatchNotification } from './notificationService.js';
import { env } from '../config/env.js';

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

/**
 * Find eligible online agents for a booking using geospatial search.
 * Expands radius if no agents found in primary radius.
 */
export async function findEligibleAgents(
  booking: {
    _id: mongoose.Types.ObjectId | string;
    collectionLocation?: { type?: string; coordinates?: [number, number] };
    pincode: string;
    city: string;
    laboratoryId?: mongoose.Types.ObjectId | string;
  },
  configOverride?: Partial<DispatchConfig>,
) {
  const config = { ...getDispatchConfig(), ...configOverride };
  const coords = booking.collectionLocation?.coordinates;
  if (!coords || coords.length < 2) {
    // Fallback to pincode/city matching when no GPS coordinates.
    return CollectionAgentModel.find({
      availability: 'ONLINE',
      approvalStatus: 'APPROVED',
      kycVerified: true,
      $or: [{ pincodes: booking.pincode }, { city: { $regex: new RegExp(`^${booking.city}$`, 'i') } }],
    })
      .limit(config.maxAgents)
      .lean();
  }

  const point = { type: 'Point', coordinates: coords as [number, number] };
  const metersToKm = (m: number) => m;

  let agents = await CollectionAgentModel.find({
    availability: 'ONLINE',
    approvalStatus: 'APPROVED',
    kycVerified: true,
    dispatchLocation: {
      $near: {
        $geometry: point,
        $maxDistance: config.radiusKm * 1000,
      },
    },
  }).lean();

  if (agents.length === 0 && config.expandRadiusKm > config.radiusKm) {
    agents = await CollectionAgentModel.find({
      availability: 'ONLINE',
      approvalStatus: 'APPROVED',
      kycVerified: true,
      dispatchLocation: {
        $near: {
          $geometry: point,
          $maxDistance: config.expandRadiusKm * 1000,
        },
      },
    }).lean();
  }

  // Filter by service area (pincodes) if agent has them configured
  const eligible = agents.filter((a) => {
    if (!a.pincodes || a.pincodes.length === 0) return true;
    return a.pincodes.includes(booking.pincode);
  });

  return eligible.slice(0, config.maxAgents);
}

/**
 * Dispatch a booking to eligible nearby agents. Sets acceptance deadline and emits
 * real-time offer events to each agent's Socket.IO room.
 */
export async function dispatchBookingToAgents(
  bookingId: mongoose.Types.ObjectId | string,
): Promise<{ offeredAgents: number }> {
  const booking = await BookingModel.findById(bookingId).lean();
  if (!booking) return { offeredAgents: 0 };
  if (booking.status !== 'AGENT_ASSIGNMENT_PENDING') return { offeredAgents: 0 };

  const config = getDispatchConfig();
  const agents = await findEligibleAgents(booking);

  const deadline = new Date(Date.now() + config.offerTtlSec * 1000);
  await BookingModel.findByIdAndUpdate(bookingId, {
    $set: { acceptanceDeadline: deadline },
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

  return { offeredAgents: agents.length };
}
