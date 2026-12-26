import mongoose, { type ClientSession } from 'mongoose';
import { AppError } from '../middleware/errorHandler.js';
import type { IBooking } from '../models/Operations.js';
import { CollectionAgentModel } from '../models/Partner.js';
import { UserModel } from '../models/User.js';
import { dispatchNotification } from './notificationService.js';

// Temporary account-specific routing. Never match an editable profile name or email.
export const collectionRoute = {
  customer: '6b2bc151273f02c0ccadb2e7',
  agent: '6b1a403b23c2bb4425e9b8a8',
  agentUser: '6b1b9be53237944e2f782735',
  admin: '6b1a403b23c2bb4425e9b897',
};

export function usesDedicatedCollection(booking: IBooking) {
  return (
    process.env.DEDICATED_COLLECTION_ENABLED === 'true' &&
    String(booking.customerId) === collectionRoute.customer &&
    booking.collectionMethod === 'HOME'
  );
}

// Called inside the booking transaction. Never blocks customer checkout if no
// dedicated agent is currently online; leaves the booking unassigned in
// CONFIRMED + acceptanceStatus=PENDING for dynamic PIN-code-based broadcast.
export async function routeCollection(booking: IBooking, session: ClientSession) {
  if (!usesDedicatedCollection(booking)) return;
  if (
    booking.status !== 'CONFIRMED' ||
    booking.assignedAgentId ||
    booking.acceptanceStatus !== 'PENDING'
  ) {
    return;
  }
  const admin = await UserModel.exists({
    _id: collectionRoute.admin,
    portalScope: 'admin',
    status: 'ACTIVE',
  }).session(session);
  const user = await UserModel.findOne({
    _id: collectionRoute.agentUser,
    portalScope: 'agent',
    status: 'ACTIVE',
  })
    .select('collectionAgentId phone')
    .session(session)
    .lean();
  if (
    !admin ||
    !user ||
    (user.collectionAgentId && String(user.collectionAgentId) !== collectionRoute.agent)
  ) {
    return;
  }
  const agent = await CollectionAgentModel.findOneAndUpdate(
    {
      _id: collectionRoute.agent,
      approvalStatus: 'APPROVED',
      kycVerified: { $ne: false },
      agentType: 'PHLEBOTOMIST',
      qualification: /\S/,
      availability: 'ONLINE',
      $or: [{ userId: user._id }, ...(user.phone ? [{ userId: null, phone: user.phone }] : [])],
    },
    { $inc: { activeAssignments: 1 } },
    { session },
  );
  if (!agent) return;
  booking.managingAdminId = new mongoose.Types.ObjectId(collectionRoute.admin);
  booking.dedicatedAgentUserId = user._id;
  booking.assignedAgentId = agent._id;
  booking.assignedAgentName = agent.fullName.replace(/\s*\(demo\)$/i, '');
  booking.statusHistory.push({
    from: booking.status,
    to: 'AGENT_ASSIGNED',
    actorId: 'system',
    actorRole: 'SYSTEM',
    reason: 'Assigned to the designated collection team',
    timestamp: new Date(),
  });
  booking.status = 'AGENT_ASSIGNED';
}

export async function notifyCollectionTeam(
  booking: Pick<
    IBooking,
    | 'dedicatedAgentUserId'
    | 'managingAdminId'
    | 'assignedAgentId'
    | 'bookingNumber'
    | '_id'
    | 'appointmentDate'
    | 'appointmentSlot'
    | 'pincode'
    | 'city'
    | 'collectionMethod'
  >,
) {
  // Case 1: Dedicated agent assigned — notify assigned agent + managing admin.
  if (booking.dedicatedAgentUserId && booking.managingAdminId) {
    const notice = {
      type: 'COLLECTION_ASSIGNED',
      title: 'Collection assigned: ' + booking.bookingNumber,
      message: booking.appointmentDate + ' ' + booking.appointmentSlot,
      entityType: 'Booking',
      entityId: String(booking._id),
    };
    await Promise.all([
      dispatchNotification({
        ...notice,
        recipientPortalScope: 'agent',
        recipientUserId: booking.dedicatedAgentUserId,
      }),
      dispatchNotification({
        ...notice,
        recipientPortalScope: 'admin',
        recipientUserId: booking.managingAdminId,
      }),
    ]);
    return;
  }

  // Case 2: Unassigned HOME collection — broadcast persistently to every
  // approved active collection agent covering the exact normalized 6-digit PIN.
  if (booking.assignedAgentId || booking.collectionMethod === 'LAB_VISIT') return;
  const normalizedPin = String(booking.pincode ?? '').replace(/\D/g, '').slice(0, 6);
  if (!/^[1-9]\d{5}$/.test(normalizedPin)) return;

  const eligibleAgents = await CollectionAgentModel.find({
    approvalStatus: 'APPROVED',
    kycVerified: { $ne: false },
    pincodes: normalizedPin,
    userId: { $ne: null },
  })
    .select('userId')
    .limit(50)
    .lean();

  if (eligibleAgents.length > 0) {
    await Promise.all(
      eligibleAgents
        .filter((ag) => ag.userId)
        .map((ag) =>
          dispatchNotification({
            recipientPortalScope: 'agent',
            recipientUserId: ag.userId!,
            type: 'NEW_COLLECTION_REQUEST',
            title: 'New Sample Collection Request',
            message: `Available in ${booking.city ? `${booking.city} — ` : ''}${normalizedPin} (${booking.appointmentDate} ${booking.appointmentSlot}).`,
            entityType: 'Booking',
            entityId: String(booking._id),
          }),
        ),
    );
  } else if (booking.managingAdminId) {
    await dispatchNotification({
      recipientPortalScope: 'admin',
      recipientUserId: booking.managingAdminId,
      type: 'MANUAL_ASSIGNMENT_REQUIRED',
      title: `Manual assignment needed: ${booking.bookingNumber}`,
      message: `No approved collection agent currently covers PIN ${normalizedPin} (${booking.appointmentDate} ${booking.appointmentSlot}).`,
      entityType: 'Booking',
      entityId: String(booking._id),
    });
  }
}
