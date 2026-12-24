import type { CustomerBooking } from '../types/marketplace';

type Status = CustomerBooking['status'];
const normal: Status[] = [
  'CONFIRMED',
  'AGENT_ASSIGNMENT_PENDING',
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
  'REPORT_PUBLISHED',
  'COMPLETED',
];
const recovery: Partial<Record<Status, Status>> = {
  DRAFT: 'PENDING_PAYMENT',
  PENDING_PAYMENT: 'CONFIRMED',
  PAYMENT_FAILED: 'PENDING_PAYMENT',
  RESCHEDULED: 'AGENT_ASSIGNMENT_PENDING',
  ASSIGNMENT_FAILED: 'AGENT_ASSIGNMENT_PENDING',
  COLLECTION_FAILED: 'RESCHEDULED',
  SAMPLE_REJECTED: 'RECOLLECTION_REQUIRED',
  RECOLLECTION_REQUIRED: 'AGENT_ASSIGNMENT_PENDING',
};

export function bookingProgress({
  status,
  collectionMethod,
  statusHistory,
}: Pick<CustomerBooking, 'status' | 'collectionMethod' | 'statusHistory'>) {
  const visit = collectionMethod === 'LAB_VISIT';
  const path = normal.filter(
    (key) => !visit || (!key.startsWith('AGENT_') && key !== 'SAMPLE_IN_TRANSIT'),
  );
  const index = path.indexOf(status);
  const history = statusHistory ?? [];
  const timestamps = new Map(history.map((item) => [item.to, item.timestamp]));
  const recorded = Array.from(
    new Set(history.map((item) => item.to as Status).filter((key) => normal.includes(key))),
  );
  const timeline = index >= 0 ? path : [...recorded, status];
  const success = status === 'COMPLETED';
  const ready = success || status === 'REPORT_PUBLISHED';
  const issue = /FAILED|REJECTED|CANCELLED|RECOLLECTION/.test(status);
  const upcoming = index >= 0 ? path[index + 1] : recovery[status];
  const done = new Set(
    timeline.filter(
      (stage, i) =>
        (index < 0 || i < index || success) && timestamps.has(stage) && normal.includes(stage),
    ),
  );
  const completed = done.size;

  const next = visit && upcoming === 'AGENT_ASSIGNMENT_PENDING' ? 'PATIENT_VERIFIED' : upcoming;
  return { index, timeline, success, ready, issue, next, completed, done, timestamps };
}
