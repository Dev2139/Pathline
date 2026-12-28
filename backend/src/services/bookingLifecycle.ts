import type { ClientSession } from 'mongoose';
import { BookingModel } from '../models/Operations.js';
import { CustomerOrderModel } from '../models/CustomerBooking.js';
import { canTransitionBookingState, type BookingState } from '@pathline/shared-types';
import type { IBooking } from '../models/Operations.js';
import { AppError } from '../middleware/errorHandler.js';

type Actor = Pick<
  IBooking['statusHistory'][number],
  'actorId' | 'actorRole' | 'actorName' | 'reason'
>;

// Call after role and resource checks, within the same write as the clinical evidence.
export function transition(booking: IBooking, to: BookingState, actor: Actor, at = new Date()) {
  const from = booking.status;
  if (from === to) return;
  const directReceipt =
    from === 'SAMPLE_COLLECTED' &&
    to === 'SAMPLE_RECEIVED' &&
    (booking.collectionMethod === 'LAB_VISIT' || !!booking.handover?.handedOverAt);
  const correction =
    ['REPORT_UNDER_REVIEW', 'REPORT_APPROVED', 'COMPLETED', 'REPORT_PUBLISHED'].includes(from) &&
    ['PROCESSING', 'REPORT_UNDER_REVIEW'].includes(to) &&
    actor.actorRole !== 'COLLECTION_AGENT';
  if (!canTransitionBookingState(from, to) && !directReceipt && !correction)
    throw new AppError('Invalid booking transition.', 409, 'INVALID_TRANSITION');
  if (
    actor.actorRole === 'COLLECTION_AGENT' &&
    ![
      'AGENT_EN_ROUTE',
      'AGENT_ARRIVED',
      'PATIENT_VERIFIED',
      'SAMPLE_COLLECTED',
      'SAMPLE_IN_TRANSIT',
      'SAMPLE_RECEIVED',
      'COLLECTION_FAILED',
    ].includes(to)
  )
    throw new AppError('Laboratory action required.', 403, 'FORBIDDEN');
  const hasOtpHandover = !!booking.dropoffOtpVerifiedAt && !!booking.dropoffOtpBinding;
  const hasManualPhotoHandover =
    booking.handover?.verificationMethod === 'MANUAL_PHOTO' &&
    !!booking.handover?.receiverMobile &&
    !!booking.handover?.receiverPhotoUrl;
  if (
    to === 'SAMPLE_RECEIVED' &&
    booking.collectionMethod !== 'LAB_VISIT' &&
    (!booking.handover?.sealIntact || (!hasOtpHandover && !hasManualPhotoHandover))
  )
    throw new AppError('Verified handover required.', 409, 'HANDOVER_REQUIRED');
  booking.statusHistory.push({ ...actor, from, to, timestamp: at });
  booking.status = to;
}

export async function syncOrder(booking: IBooking, session: ClientSession) {
  if (!booking.orderId) return;
  const order = await CustomerOrderModel.findOne({
    _id: booking.orderId,
    customerId: booking.customerId,
    bookingIds: booking._id,
    status: { $ne: 'CANCELLED' },
  }).session(session);
  if (!order) throw new AppError('Order mismatch.', 409, 'ORDER_MISMATCH');
  const items = await BookingModel.find({
    _id: { $in: order.bookingIds },
    orderId: order._id,
    customerId: booking.customerId,
  })
    .select('status')
    .session(session);
  if (items.length !== order.bookingIds.length)
    throw new AppError('Missing order items.', 409, 'ORDER_MISMATCH');
  order.status = items.every((b) => b.status === 'COMPLETED')
    ? 'COMPLETED'
    : items.every((b) => b.status === 'CANCELLED')
      ? 'CANCELLED'
      : items.some((b) => ['COMPLETED', 'CANCELLED'].includes(b.status))
        ? 'PARTIAL'
        : 'CONFIRMED';
  order.markModified('status');
  await order.save({ session });
}
