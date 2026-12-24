import type { BookingState } from '@pathline/shared-types';
import type { IBooking, ISample } from '../models/Operations.js';

const stages: BookingState[] = [
  'CONFIRMED', 'AGENT_ASSIGNMENT_PENDING', 'AGENT_ASSIGNED', 'AGENT_EN_ROUTE',
  'AGENT_ARRIVED', 'PATIENT_VERIFIED', 'SAMPLE_COLLECTED', 'SAMPLE_IN_TRANSIT',
  'SAMPLE_RECEIVED', 'SAMPLE_ACCEPTED', 'PROCESSING',
];
const sampleStages: Partial<Record<ISample['status'], BookingState>> = {
  COLLECTED: 'SAMPLE_COLLECTED',
  IN_TRANSIT: 'SAMPLE_IN_TRANSIT',
  RECEIVED: 'SAMPLE_RECEIVED',
  ACCEPTED: 'SAMPLE_ACCEPTED',
};

// Read-only projection. A receipt proves delivery, never clinical acceptance.
export function customerTrackingStatus(
  booking: Pick<IBooking, 'status' | 'statusHistory' | 'handover'>,
  samples: Pick<ISample, 'status' | 'collectedAt' | 'receivedAt'>[],
): BookingState {
  let status = booking.status;
  if (!stages.includes(status) || status === 'PROCESSING') return status;
  const history = booking.statusHistory ?? [];
  const last = history.at(-1)?.to as BookingState | undefined;
  const advance = (next?: BookingState) => {
    if (next && stages.indexOf(next) > stages.indexOf(status)) status = next;
  };
  if (last && stages.indexOf(last) >= stages.indexOf('SAMPLE_COLLECTED')) advance(last);

  // Discard evidence from a previous collection cycle.
  const reset = [...history].reverse().find(event =>
    ['RESCHEDULED', 'RECOLLECTION_REQUIRED', 'COLLECTION_FAILED', 'AGENT_ASSIGNED'].includes(event.to),
  )?.timestamp?.getTime() ?? 0;
  const receipt = booking.handover?.handedOverAt?.getTime();
  if (receipt && receipt >= reset) advance('SAMPLE_RECEIVED');
  const current = samples.filter(sample =>
    Math.max(sample.receivedAt?.getTime() ?? 0, sample.collectedAt?.getTime() ?? 0) >= reset,
  );
  const [sample] = current;
  if (sample && current.length === 1) advance(sampleStages[sample.status]);
  return status;
}
