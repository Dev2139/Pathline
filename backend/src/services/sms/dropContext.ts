import { createHash } from 'node:crypto';
import { env } from '../../config/env.js';
import type { IBooking, ISample } from '../../models/Operations.js';

export function usesTestReceiver(booking: { isInternalTest?: boolean }) {
  if (!env.LAB_DROP_OTP_TEST_MODE) return false;
  const until = env.LAB_DROP_OTP_TEST_UNTIL;
  if (until && Date.now() >= Date.parse(until)) return false;
  if (booking.isInternalTest === true) return true;
  // Production builds require an explicit, time-limited test window.
  return env.LAB_DROP_OTP_TEST_ALL_LABS && (env.NODE_ENV !== 'production' || !!until);
}

// A verified receipt belongs to one collection, even if a specimen record is reused.
export function dropBinding(
  booking: Pick<IBooking, '_id' | 'assignedAgentId' | 'laboratoryId' | 'isInternalTest'>,
  sample:
    | Pick<
        ISample,
        '_id' | 'barcode' | 'collectedAt' | 'laboratoryId' | 'collectedByAgentId' | 'status'
      >
    | null
    | undefined,
) {
  if (
    !sample ||
    !booking.laboratoryId ||
    !booking.assignedAgentId ||
    !['COLLECTED', 'IN_TRANSIT'].includes(sample.status) ||
    (sample.laboratoryId && String(sample.laboratoryId) !== String(booking.laboratoryId)) ||
    String(sample.collectedByAgentId) !== String(booking.assignedAgentId)
  )
    return undefined;
  return createHash('sha256')
    .update(
      JSON.stringify([
        booking._id,
        booking.assignedAgentId,
        booking.laboratoryId,
        sample._id,
        sample.barcode,
        sample.collectedAt,
        booking.isInternalTest === true,
        usesTestReceiver(booking),
      ]),
    )
    .digest('hex');
}
