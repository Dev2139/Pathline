import type { BookingState } from '@pathline/shared-types';
import type { IBooking, ISample } from '../models/Operations.js';

const path: BookingState[] = [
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

type Booking = Pick<
  IBooking,
  | '_id'
  | 'bookingNumber'
  | 'assignedAgentId'
  | 'laboratoryId'
  | 'status'
  | 'statusHistory'
  | 'collectionMethod'
  | 'handover'
  | 'dedicatedAgentUserId'
  | 'pickupOtpVerifiedAt'
  | 'pickupOtpVerifiedByAgentId'
  | 'dropoffOtpVerifiedAt'
  | 'dropoffOtpBinding'
  | 'acceptanceStatus'
  | 'agentAcceptedAt'
>;
type Sample = Pick<
  ISample,
  | 'bookingId'
  | 'bookingNumber'
  | 'laboratoryId'
  | 'collectedByAgentId'
  | 'status'
  | 'collectedAt'
  | 'receivedAt'
  | 'dropoffOtpVerifiedAt'
  | 'custodyEvents'
>;

export function receiptEvidence(b: Booking, samples: Sample[]) {
  const h = b.handover;
  const at = h?.handedOverAt;
  const verified = b.dropoffOtpVerifiedAt;
  if (
    !at ||
    !verified ||
    !b.dropoffOtpBinding ||
    verified > at ||
    !h.sealIntact ||
    !h.receiverName ||
    !b.assignedAgentId ||
    !b.laboratoryId ||
    String(h.handedOverByAgentId) !== String(b.assignedAgentId) ||
    !samples.length ||
    b.collectionMethod === 'LAB_VISIT' ||
    ['REJECTED', 'CLARIFICATION_REQUESTED'].includes(b.acceptanceStatus ?? '')
  )
    return;
  const reset = [...(b.statusHistory ?? [])]
    .reverse()
    .find((e) =>
      [
        'RESCHEDULED',
        'AGENT_ASSIGNED',
        'RECOLLECTION_REQUIRED',
        'COLLECTION_FAILED',
        'AGENT_ASSIGNMENT_PENDING',
      ].includes(e.to),
    );
  if (reset && (!reset.timestamp || reset.timestamp > at)) return;
  if (
    b.statusHistory?.some(
      (e) =>
        (!reset || e.timestamp >= reset.timestamp) &&
        [
          'CANCELLED',
          'SAMPLE_REJECTED',
          'RECOLLECTION_REQUIRED',
          'COLLECTION_FAILED',
          'PROCESSING',
          'REPORT_UNDER_REVIEW',
          'REPORT_APPROVED',
          'REPORT_PUBLISHED',
          'COMPLETED',
        ].includes(e.to),
    )
  )
    return;
  if (
    b.dedicatedAgentUserId &&
    (!b.pickupOtpVerifiedAt || String(b.pickupOtpVerifiedByAgentId) !== String(b.assignedAgentId))
  )
    return;
  if (
    samples.every(
      (s) =>
        String(s.bookingId) === String(b._id) &&
        s.bookingNumber === b.bookingNumber &&
        String(s.laboratoryId) === String(b.laboratoryId) &&
        String(s.collectedByAgentId) === String(b.assignedAgentId) &&
        ['RECEIVED', 'ACCEPTED'].includes(s.status) &&
        s.collectedAt &&
        s.collectedAt <= verified &&
        (!reset || s.collectedAt >= reset.timestamp) &&
        (!b.pickupOtpVerifiedAt || b.pickupOtpVerifiedAt <= s.collectedAt) &&
        s.receivedAt?.getTime() === at.getTime() &&
        s.dropoffOtpVerifiedAt?.getTime() === verified.getTime() &&
        s.custodyEvents?.some(
          (e) =>
            e.eventType === 'SAMPLE_DROP_OTP_VERIFIED' &&
            e.timestamp.getTime() === verified.getTime(),
        ) &&
        s.custodyEvents.some(
          (e) => e.eventType === 'LAB_HANDOVER_COMPLETED' && e.timestamp.getTime() === at.getTime(),
        ),
    )
  )
    return at;
}

export function receiptCorrection(b: Booking, samples: Sample[]) {
  const rank = path.indexOf(b.status);
  if (rank < 0 || rank >= path.indexOf('SAMPLE_RECEIVED')) return;
  const last = b.statusHistory?.at(-1);
  if (last && !path.slice(0, path.indexOf('SAMPLE_RECEIVED') + 1).includes(last.to as BookingState))
    return;
  const at = receiptEvidence(b, samples);
  if (!at || (last && last.timestamp > at)) return;
  return { status: 'SAMPLE_RECEIVED' as const, at };
}

// A verified PIN or an OTP on its own never proves collection.
function collectionEvidence(b: Booking, samples: Sample[]) {
  if (
    !b.assignedAgentId ||
    !b.laboratoryId ||
    b.collectionMethod === 'LAB_VISIT' ||
    ![
      'AGENT_ASSIGNED',
      'AGENT_EN_ROUTE',
      'AGENT_ARRIVED',
      'PATIENT_VERIFIED',
      'SAMPLE_COLLECTED',
    ].includes(b.status) ||
    !samples.length ||
    ['REJECTED', 'CLARIFICATION_REQUESTED'].includes(b.acceptanceStatus ?? '')
  )
    return;
  const reset = [...(b.statusHistory ?? [])]
    .reverse()
    .find((e) =>
      [
        'AGENT_ASSIGNED',
        'RESCHEDULED',
        'AGENT_ASSIGNMENT_PENDING',
        'COLLECTION_FAILED',
        'RECOLLECTION_REQUIRED',
        'SAMPLE_REJECTED',
        'CANCELLED',
      ].includes(e.to),
    );
  if (!reset || reset.to !== 'AGENT_ASSIGNED' || !reset.timestamp) return;
  if (
    b.dedicatedAgentUserId &&
    (!b.pickupOtpVerifiedAt ||
      b.pickupOtpVerifiedAt < reset.timestamp ||
      String(b.pickupOtpVerifiedByAgentId) !== String(b.assignedAgentId))
  )
    return;
  if (
    !samples.every(
      (s) =>
        s.collectedAt &&
        s.collectedAt >= reset.timestamp &&
        (!b.pickupOtpVerifiedAt || b.pickupOtpVerifiedAt <= s.collectedAt) &&
        String(s.bookingId) === String(b._id) &&
        s.bookingNumber === b.bookingNumber &&
        String(s.collectedByAgentId) === String(b.assignedAgentId) &&
        String(s.laboratoryId) === String(b.laboratoryId) &&
        ['COLLECTED', 'IN_TRANSIT'].includes(s.status) &&
        s.custodyEvents?.some(
          (e) =>
            ['SAMPLE_COLLECTED', 'COLLECTED', 'SAMPLE_COLLECTED_AND_IN_TRANSIT'].includes(
              e.eventType,
            ) && e.timestamp >= s.collectedAt!,
        ),
    )
  )
    return;
  const transit = samples.map(
    (s) =>
      s.status === 'IN_TRANSIT' &&
      [...s.custodyEvents]
        .reverse()
        .find(
          (e) =>
            ['SAMPLE_IN_TRANSIT', 'SAMPLE_COLLECTED_AND_IN_TRANSIT'].includes(e.eventType) &&
            e.timestamp >= s.collectedAt!,
        )?.timestamp,
  );
  if (transit.every(Boolean))
    return { status: 'SAMPLE_IN_TRANSIT' as const, at: new Date(Math.max(...transit.map(Number))) };
  if (b.status !== 'SAMPLE_COLLECTED')
    return {
      status: 'SAMPLE_COLLECTED' as const,
      at: new Date(Math.max(...samples.map((s) => Number(s.collectedAt)))),
    };
}

// Explicit projection shared by customer list, order and detail endpoints.
export function customerTracking(
  b: Booking &
    Partial<
      Pick<
        IBooking,
        | 'paymentStatus'
        | 'appointmentDate'
        | 'appointmentSlot'
        | 'patientName'
        | 'laboratoryName'
        | 'addressSummary'
        | 'city'
        | 'state'
        | 'pincode'
        | 'packageSnapshot'
        | 'testsSummary'
        | 'totalPaise'
        | 'assignedAgentName'
        | 'smsLifecycle'
      >
    > & { createdAt?: Date; updatedAt?: Date },
  samples: Sample[],
) {
  const correction = receiptCorrection(b, samples) ?? collectionEvidence(b, samples);
  const status = correction?.status ?? b.status;
  const history = (b.statusHistory ?? [])
    .filter(
      (e) => e.from !== e.to || (e.to === 'AGENT_ASSIGNED' && e.actorRole !== 'COLLECTION_AGENT'),
    )
    .map(({ to, timestamp }) => ({ to, timestamp }));
  if (correction && history.at(-1)?.to !== status)
    history.push({ to: status, timestamp: correction.at });
  const route = path.filter(
    (s) =>
      b.collectionMethod !== 'LAB_VISIT' || (!s.startsWith('AGENT_') && s !== 'SAMPLE_IN_TRANSIT'),
  );
  const i = route.indexOf(status);
  const assigned = history
    .filter((e) => ['AGENT_ASSIGNED', 'RESCHEDULED', 'AGENT_ASSIGNMENT_PENDING'].includes(e.to))
    .at(-1);
  const current = history.filter(
    (e) =>
      !assigned ||
      e.timestamp >= assigned.timestamp ||
      ['CONFIRMED', 'AGENT_ASSIGNMENT_PENDING'].includes(e.to),
  );
  return {
    _id: b._id,
    bookingNumber: b.bookingNumber,
    status,
    paymentStatus: b.paymentStatus,
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
    appointmentDate: b.appointmentDate,
    appointmentSlot: b.appointmentSlot,
    patientName: b.patientName,
    laboratoryName: b.laboratoryName,
    addressSummary: b.addressSummary,
    city: b.city,
    state: b.state,
    pincode: b.pincode,
    packageSnapshot: { name: b.packageSnapshot?.name },
    testsSummary: b.testsSummary,
    totalPaise: b.totalPaise,
    collectionMethod: b.collectionMethod,
    assignedAgentName: b.assignedAgentName,
    agentAcceptedAt: b.agentAcceptedAt,
    agentAcceptanceStatus: b.agentAcceptedAt
      ? 'ACCEPTED'
      : b.assignedAgentId
        ? 'PENDING'
        : undefined,
    acceptanceStatus: b.acceptanceStatus,
    requiresCollectionOtp: !!b.dedicatedAgentUserId,
    pickupOtpVerifiedAt: b.pickupOtpVerifiedAt,
    dropoffOtpVerifiedAt: b.dropoffOtpVerifiedAt,
    smsLifecycle: b.smsLifecycle,
    statusHistory: current,
    collectedAt:
      samples.length &&
      samples.every(
        (s) =>
          s.collectedAt &&
          String(s.bookingId) === String(b._id) &&
          s.bookingNumber === b.bookingNumber &&
          String(s.laboratoryId) === String(b.laboratoryId) &&
          (!assigned || s.collectedAt >= assigned.timestamp),
      )
        ? new Date(Math.max(...samples.map((s) => s.collectedAt!.getTime())))
        : undefined,
    laboratoryReceivedAt: current.filter((e) => e.to === 'SAMPLE_RECEIVED').at(-1)?.timestamp,
    currentStageAt: current.filter((e) => e.to === status).at(-1)?.timestamp,
    completedStages: route.filter(
      (s, j) => (i < 0 || j < i || status === 'COMPLETED') && current.some((e) => e.to === s),
    ),
    nextStage: i >= 0 ? route[i + 1] : undefined,
    reportAvailable: ['REPORT_PUBLISHED', 'COMPLETED'].includes(status),
  };
}
