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
    process.env.DEDICATED_COLLECTION_ENABLED !== 'false' &&
    String(booking.customerId) === collectionRoute.customer &&
    booking.collectionMethod === 'HOME'
  );
}

// Called inside the booking transaction so retries cannot reserve the agent twice.
export async function routeCollection(booking: IBooking, session: ClientSession) {
  if (!usesDedicatedCollection(booking)) return;
  if (
    booking.status !== 'CONFIRMED' ||
    booking.assignedAgentId ||
    booking.acceptanceStatus !== 'PENDING'
  ) {
    throw new AppError('Collection is no longer pending.', 409, 'INVALID_STAGE');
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
  const unavailable = new AppError(
    'Your assigned collection team is unavailable. Please contact support.',
    409,
    'COLLECTION_TEAM_UNAVAILABLE',
  );
  if (
    !admin ||
    !user ||
    (user.collectionAgentId && String(user.collectionAgentId) !== collectionRoute.agent)
  )
    throw unavailable;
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
  if (!agent) throw unavailable;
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
    | 'bookingNumber'
    | '_id'
    | 'appointmentDate'
    | 'appointmentSlot'
  >,
) {
  if (!booking.dedicatedAgentUserId || !booking.managingAdminId) return;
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
}
