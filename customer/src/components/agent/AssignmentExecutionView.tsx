import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BadgeIndianRupee,
  CheckCircle2,
  KeyRound,
  MapPin,
  Navigation,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import type { DoorstepPaymentMode, SpecimenCondition } from '@pathline/shared-types';
import { EnterpriseBadge } from '@pathline/shared-ui';
import { formatInr, agentPortalService } from '../../services/agentPortalService';
import type { AgentAssignmentDto, AgentGeoPoint } from '../../types/agent';
import { AgentMapRoute } from './AgentMapRoute';
import { WorkflowOtpBox } from './WorkflowOtpBox';
import { PatientProofVerificationCard } from './PatientProofVerificationCard';

interface AssignmentExecutionViewProps {
  assignment: AgentAssignmentDto;
  agentLocation: AgentGeoPoint | null;
  onRefreshLocation: () => void;
  onBack: () => void;
  onUpdateStatus: (payload: { nextStatus: string; notes?: string }) => Promise<void>;
  onVerifyPin: (pin: string) => Promise<void>;
  onPickupOtpVerified?: () => void | Promise<void>;
  onCollectPayment: (payload: {
    mode: DoorstepPaymentMode;
    amountPaise: number;
    transactionRef?: string;
    notes?: string;
  }) => Promise<void>;
  onCollectSample: (payload: {
    containerType: string;
    fastingConfirmed: boolean;
    quantityMl: number;
    barcode?: string;
    condition: SpecimenCondition;
    notes?: string;
    startTransit?: boolean;
  }) => Promise<void>;
  onGoToHandover: () => void;
  busy?: boolean;
}

const STAGES = [
  { key: 'AGENT_ASSIGNED', label: 'Accepted' },
  { key: 'AGENT_EN_ROUTE', label: 'En Route' },
  { key: 'AGENT_ARRIVED', label: 'Arrived' },
  { key: 'PATIENT_VERIFIED', label: 'Verified' },
  { key: 'SAMPLE_IN_TRANSIT', label: 'Lab Handover' },
] as const;

const FAILURE_REASONS = [
  'Patient Unavailable / Not Answering',
  'Mandatory Fasting Violated',
  'Doorstep Address Unreachable',
  'Patient Refused Collection',
  'Other Operational Issue',
];

export const AssignmentExecutionView: React.FC<AssignmentExecutionViewProps> = ({
  assignment,
  agentLocation,
  onRefreshLocation,
  onBack,
  onUpdateStatus,
  onVerifyPin,
  onPickupOtpVerified,
  onCollectPayment,
  onCollectSample,
  onGoToHandover,
  busy,
}) => {
  const [pin, setPin] = useState('');
  const [payMode, setPayMode] = useState<DoorstepPaymentMode>('CASH');
  const [upiRef, setUpiRef] = useState('');
  const [showFailureBox, setShowFailureBox] = useState(false);
  const [failureReason, setFailureReason] = useState(FAILURE_REASONS[0]!);
  const [failureDetail, setFailureDetail] = useState('');

  useEffect(() => {
    setPin('');
  }, [assignment._id]);

  const rawStageIndex = STAGES.findIndex((s) => s.key === assignment.status);
  const resolvedStageIndex =
    assignment.status === 'SAMPLE_RECEIVED' || assignment.status === 'COMPLETED'
      ? STAGES.length
      : assignment.status === 'SAMPLE_COLLECTED'
        ? 4
        : rawStageIndex;

  const canFail = [
    'AGENT_EN_ROUTE',
    'AGENT_ARRIVED',
    'PATIENT_VERIFIED',
  ].includes(assignment.status);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-bold text-[#344054] hover:border-[#FDEC00]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Queue
        </button>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-lg bg-[#101828] px-2.5 py-1 font-mono text-[11px] font-bold text-[#FDEC00]">
            {assignment.bookingNumber}
          </span>
          <EnterpriseBadge tone="info">{assignment.status.replace(/_/g, ' ')}</EnterpriseBadge>
          <EnterpriseBadge tone={assignment.paymentStatus === 'PAID' ? 'success' : 'warning'}>
            {assignment.paymentStatus === 'PAID'
              ? `Paid (${assignment.paymentCollectionMode ?? 'Prepaid'})`
              : `Due: ${formatInr(assignment.totalPaise)}`}
          </EnterpriseBadge>
        </div>
      </div>

      {/* Compact 5-Stage Stepper (horizontal scroll on mobile, 5-up on desktop) */}
      <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white p-2 shadow-sm lg:grid lg:grid-cols-5">
        {STAGES.map((stage, idx) => {
          const done = resolvedStageIndex > idx;
          const active = resolvedStageIndex === idx;
          return (
            <div
              key={stage.key}
              className={`min-w-[100px] shrink-0 rounded-xl border px-2.5 py-1.5 text-xs lg:min-w-0 ${
                done
                  ? 'border-[#BBF7D0] bg-[#DCFCE7] text-[#15803D]'
                  : active
                    ? 'border-[#FDEC00] bg-[#FFFBEB] font-extrabold text-[#101828]'
                    : 'border-[#E4E7EC] bg-[#F8FAFC] text-[#667085]'
              }`}
            >
              <span className="block text-[9px] font-bold uppercase tracking-wider">
                Step {idx + 1}
              </span>
              <span className="whitespace-nowrap text-[11px] font-bold">{stage.label}</span>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        {/* Left: Clinical Stage Actions */}
        <div className="space-y-3 lg:col-span-7">
          {assignment.status === 'AGENT_ASSIGNED' ? (
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 sm:p-5 shadow-sm">
              <h3 className="flex items-center gap-2 font-heading text-base font-extrabold text-[#101828]">
                <Navigation className="h-5 w-5 text-[#0F766E]" /> Step 1: Begin En-Route Transit
              </h3>
              <p className="mt-1 text-xs text-[#475467]">
                Confirm you are departing for {assignment.patientName}&apos;s address in{' '}
                {assignment.city} (PIN {assignment.pincode}). Live GPS tracking notifies the patient.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onUpdateStatus({ nextStatus: 'AGENT_EN_ROUTE' })}
                className="mt-4 w-full sm:w-auto rounded-xl bg-[#0F766E] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#115E59] disabled:opacity-50"
              >
                Start Navigation (En Route) →
              </button>
            </div>
          ) : null}

          {assignment.status === 'AGENT_EN_ROUTE' ? (
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 sm:p-5 shadow-sm">
              <h3 className="flex items-center gap-2 font-heading text-base font-extrabold text-[#101828]">
                <MapPin className="h-5 w-5 text-[#D97706]" /> Step 2: Confirm Doorstep Arrival
              </h3>
              <p className="mt-1 text-xs text-[#475467]">
                {assignment.requiresCollectionOtp
                  ? 'Mark arrival at the doorstep to send a one-time code to the patient’s registered mobile.'
                  : 'Mark arrival at the doorstep to unlock the patient’s collection PIN.'}
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onUpdateStatus({ nextStatus: 'AGENT_ARRIVED' })}
                className="mt-4 w-full sm:w-auto rounded-xl bg-[#101828] px-5 py-2.5 text-xs font-extrabold text-[#FDEC00] hover:bg-[#1F2937] disabled:opacity-50"
              >
                ✓ Mark Arrived at Doorstep
              </button>
            </div>
          ) : null}

          {assignment.status === 'AGENT_ARRIVED' ? (
            <div className="space-y-3">
              <WorkflowOtpBox
                key={assignment._id}
                activeOtp={assignment.activeOtp}
                title="Step 3: Patient pickup OTP"
                subtitle="Ask the patient for the six-digit SMS code only after sample collection."
                sendLabel="Send Pickup OTP"
                verifyLabel="Verify Pickup OTP"
                verifiedAt={assignment.pickupOtpVerifiedAt}
                disabled={busy}
                onSendOtp={() => agentPortalService.sendSamplePickupOtp(assignment._id)}
                onResendOtp={() => agentPortalService.resendSamplePickupOtp(assignment._id)}
                onVerifyOtp={async (otp) => {
                  const res = await agentPortalService.verifySamplePickupOtp(assignment._id, otp);
                  await onPickupOtpVerified?.();
                  return res;
                }}
              />

              {!assignment.requiresCollectionOtp && (
                <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB]/60 p-4 shadow-sm">
                  <h3 className="flex items-center gap-2 font-heading text-sm font-extrabold text-[#101828]">
                    <KeyRound className="h-4 w-4 text-[#B45309]" /> Permanent 4-Digit Collection PIN
                  </h3>
                  <p className="mt-1 text-xs text-[#475467]">
                    Ask <strong>{assignment.patientName}</strong> to tap{' '}
                    <strong>Reveal collection PIN</strong> on their Pathline tracking page and enter it below.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="4-digit PIN"
                      aria-label="4-digit customer verification PIN"
                      className="h-11 w-44 rounded-xl border border-[#F59E0B] bg-white px-4 text-center font-mono text-base font-extrabold tracking-[0.2em] text-[#101828] placeholder:font-sans placeholder:text-sm placeholder:font-semibold placeholder:tracking-normal placeholder:text-[#98A2B3] focus:border-[#D97706] focus:outline-none focus:ring-2 focus:ring-[#FDE68A]"
                    />
                    <button
                      type="button"
                      disabled={busy || pin.length !== 4}
                      onClick={() => void onVerifyPin(pin)}
                      className="h-11 rounded-xl bg-[#101828] px-5 text-xs font-extrabold text-[#FDEC00] transition hover:bg-[#1F2937] disabled:opacity-50"
                    >
                      Verify Patient PIN
                    </button>
                  </div>
                </div>
              )}

              <PatientProofVerificationCard
                bookingId={assignment._id}
                patientName={assignment.patientName}
                disabled={busy}
                onVerified={async () => {
                  await onPickupOtpVerified?.();
                }}
              />
            </div>
          ) : null}

          {['PATIENT_VERIFIED', 'SAMPLE_COLLECTED', 'SAMPLE_IN_TRANSIT'].includes(
            assignment.status,
          ) &&
          assignment.paymentStatus !== 'PAID' &&
          assignment.totalPaise > 0 ? (
            <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-4 shadow-sm">
              <h3 className="flex items-center gap-2 font-heading text-sm font-extrabold text-[#101828]">
                <BadgeIndianRupee className="h-5 w-5 text-[#1D4ED8]" /> Collect Doorstep Payment (
                {formatInr(assignment.totalPaise)})
              </h3>
              <p className="mt-1 text-xs text-[#475467]">
                Record Cash or UPI payment received from the patient to mark this booking Paid.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {(['CASH', 'UPI'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPayMode(m)}
                    className={`rounded-xl px-4 py-2 text-xs font-extrabold ${
                      payMode === m
                        ? 'bg-[#101828] text-[#FDEC00]'
                        : 'border border-[#CBD5E1] bg-white text-[#344054]'
                    }`}
                  >
                    {m === 'CASH' ? '💵 Cash Received' : '📱 UPI Transfer'}
                  </button>
                ))}
              </div>
              {payMode === 'UPI' ? (
                <input
                  type="text"
                  value={upiRef}
                  onChange={(e) => setUpiRef(e.target.value)}
                  placeholder="Enter UPI Transaction Reference / UTR"
                  className="mt-3 w-full rounded-xl border border-[#93C5FD] bg-white px-3 py-2 text-xs text-[#101828]"
                />
              ) : null}
              <button
                type="button"
                disabled={busy || (payMode === 'UPI' && upiRef.trim().length < 4)}
                onClick={() =>
                  void onCollectPayment({
                    mode: payMode,
                    amountPaise: assignment.totalPaise,
                    transactionRef: payMode === 'UPI' ? upiRef.trim() : undefined,
                  })
                }
                className="mt-3 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#1E40AF] disabled:opacity-50"
              >
                Confirm Payment Received ({formatInr(assignment.totalPaise)})
              </button>
            </div>
          ) : null}

          {assignment.status === 'PATIENT_VERIFIED' ? (
            <div className="rounded-2xl border border-[#BBF7D0] bg-[#ECFDF5] p-4 sm:p-5 shadow-sm">
              <h3 className="flex items-center gap-2 font-heading text-base font-extrabold text-[#065F46]">
                <CheckCircle2 className="h-5 w-5 text-[#059669]" /> Patient Verified — Start Lab Transit
              </h3>
              <p className="mt-1 text-xs text-[#047857]">
                Once sample collection is done, proceed directly to laboratory handover at{' '}
                <strong>{assignment.laboratoryName}</strong>.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void onCollectSample({
                    barcode: assignment.sample?.barcode || `BAR-${assignment.bookingNumber.slice(-6)}`,
                    containerType:
                      assignment.sample?.containerType || 'EDTA Purple Top (CBC / HbA1c)',
                    quantityMl: 5,
                    condition: 'GOOD',
                    fastingConfirmed: true,
                    startTransit: true,
                  })
                }
                className="mt-4 w-full sm:w-auto rounded-xl bg-[#0F766E] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#115E59] disabled:opacity-50"
              >
                ✓ Sample Collected — Start Lab Transit →
              </button>
            </div>
          ) : null}

          {assignment.status === 'SAMPLE_COLLECTED' ? (
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 sm:p-5 shadow-sm">
              <h3 className="flex items-center gap-2 font-heading text-base font-extrabold text-[#101828]">
                <Truck className="h-5 w-5 text-[#0F766E]" /> Transit to Laboratory
              </h3>
              <p className="mt-1 text-xs text-[#475467]">
                Start transport to <strong>{assignment.laboratoryName}</strong>.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onUpdateStatus({ nextStatus: 'SAMPLE_IN_TRANSIT' })}
                className="mt-4 w-full sm:w-auto rounded-xl bg-[#0F766E] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#115E59] disabled:opacity-50"
              >
                Start Lab Transit →
              </button>
            </div>
          ) : null}

          {assignment.status === 'SAMPLE_IN_TRANSIT' ? (
            <div className="rounded-2xl border border-[#BBF7D0] bg-[#ECFDF5] p-4 sm:p-5 shadow-sm">
              <h3 className="flex items-center gap-2 font-heading text-base font-extrabold text-[#065F46]">
                <CheckCircle2 className="h-5 w-5 text-[#059669]" /> Ready for Lab Handover
              </h3>
              <p className="mt-1 text-xs text-[#047857]">
                Once you reach <strong>{assignment.laboratoryName}</strong>, verify drop-off via
                OTP or receiver photo to complete the handover.
              </p>
              <button
                type="button"
                onClick={onGoToHandover}
                className="mt-4 w-full sm:w-auto rounded-xl bg-[#101828] px-5 py-2.5 text-xs font-extrabold text-[#FDEC00] hover:bg-[#1F2937]"
              >
                Proceed to Lab Handover Desk →
              </button>
            </div>
          ) : null}

          {canFail ? (
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-3.5">
              {!showFailureBox ? (
                <button
                  type="button"
                  onClick={() => setShowFailureBox(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#DC2626] hover:underline"
                >
                  <ShieldAlert className="h-4 w-4" /> Unable to collect? Report Collection Failure
                </button>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs font-extrabold text-[#991B1B]">
                    Record Structured Collection Exception
                  </p>
                  <select
                    value={failureReason}
                    onChange={(e) => setFailureReason(e.target.value)}
                    className="w-full rounded-xl border border-[#FCA5A5] bg-white px-3 py-2 text-xs text-[#101828]"
                  >
                    {FAILURE_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={failureDetail}
                    onChange={(e) => setFailureDetail(e.target.value)}
                    placeholder="Additional notes for Ops rescheduling..."
                    className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void onUpdateStatus({
                          nextStatus: 'COLLECTION_FAILED',
                          notes: `${failureReason}${failureDetail ? ` — ${failureDetail}` : ''}`,
                        })
                      }
                      className="rounded-xl bg-[#DC2626] px-4 py-2 text-xs font-bold text-white"
                    >
                      Submit Failure Report
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowFailureBox(false)}
                      className="rounded-xl border border-[#E4E7EC] px-3 py-2 text-xs font-semibold text-[#344054]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Right: Patient Summary & Two-Stage Map */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm">
            <h3 className="font-heading text-xs font-extrabold uppercase tracking-wider text-[#667085]">
              Patient &amp; Order Summary
            </h3>
            <p className="mt-1.5 text-base font-extrabold text-[#101828]">
              {assignment.patientName}
            </p>
            <p className="mt-0.5 text-xs text-[#475467]">
              {assignment.addressSummary}, {assignment.city} — PIN {assignment.pincode}
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-[#F8FAFC] p-2">
                <span className="block text-[10px] font-bold uppercase text-[#667085]">Slot</span>
                <span className="font-bold text-[#101828]">
                  {assignment.appointmentDate} • {assignment.appointmentSlot}
                </span>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-2">
                <span className="block text-[10px] font-bold uppercase text-[#667085]">
                  Target Lab
                </span>
                <span className="font-bold text-[#101828]">{assignment.laboratoryName}</span>
              </div>
            </div>
            {assignment.packageName ? (
              <div className="mt-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#A16207]">
                  Package
                </span>
                <span className="text-sm font-extrabold text-[#101828]">
                  {assignment.packageName}
                </span>
              </div>
            ) : null}
            <div className="mt-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#667085]">
                Included Tests ({assignment.testsSummary.length})
              </p>
              <ul className="mt-1.5 grid grid-cols-1 gap-1 text-[11px] text-[#344054] sm:grid-cols-2">
                {assignment.testsSummary.map((t) => (
                  <li
                    key={t}
                    className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-2 py-1 font-medium"
                  >
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <AgentMapRoute
            agentLocation={agentLocation}
            patientCoords={assignment.collectionLocation?.coordinates ?? null}
            patientAddress={assignment.addressSummary}
            laboratoryName={assignment.laboratoryName}
            city={assignment.city}
            stage={
              ['SAMPLE_COLLECTED', 'SAMPLE_IN_TRANSIT', 'SAMPLE_RECEIVED'].includes(assignment.status)
                ? 'TO_LAB'
                : 'TO_PATIENT'
            }
            onRefreshLocation={onRefreshLocation}
          />
        </div>
      </div>
    </div>
  );
};
