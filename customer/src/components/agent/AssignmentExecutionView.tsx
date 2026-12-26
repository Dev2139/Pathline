import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BadgeIndianRupee,
  Barcode,
  Camera,
  CheckCircle2,
  FlaskConical,
  KeyRound,
  MapPin,
  Navigation,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import { SPECIMEN_CONDITIONS, type DoorstepPaymentMode, type SpecimenCondition } from '@pathline/shared-types';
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
  { key: 'PATIENT_VERIFIED', label: 'Patient Verified' },
  { key: 'SAMPLE_COLLECTED', label: 'Collected' },
  { key: 'SAMPLE_IN_TRANSIT', label: 'In Transit' },
] as const;

const TUBE_TYPES = [
  'EDTA Purple Top (CBC / HbA1c)',
  'SST Yellow Gel / Red Top (Biochemistry)',
  'Sodium Fluoride Grey Top (Glucose)',
  'Sodium Citrate Light Blue (Coagulation)',
  'Sterile Container (Urine / Stool)',
];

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
  const [barcode, setBarcode] = useState(
    assignment.sample?.barcode || `BAR-${assignment.bookingNumber.slice(-6)}`,
  );
  const [containerType, setContainerType] = useState(
    assignment.sample?.containerType || TUBE_TYPES[0]!,
  );
  const [quantityMl, setQuantityMl] = useState('5');
  const [condition, setCondition] = useState<SpecimenCondition>(
    assignment.sample?.condition || 'GOOD',
  );
  const [fastingConfirmed, setFastingConfirmed] = useState(true);
  const [collectNotes, setCollectNotes] = useState('');
  const [showFailureBox, setShowFailureBox] = useState(false);
  const [failureReason, setFailureReason] = useState(FAILURE_REASONS[0]!);
  const [failureDetail, setFailureDetail] = useState('');
  const [scanHint, setScanHint] = useState<string | null>(null);

  useEffect(() => {
    setBarcode(assignment.sample?.barcode || `BAR-${assignment.bookingNumber.slice(-6)}`);
    setContainerType(assignment.sample?.containerType || TUBE_TYPES[0]!);
    setPin('');
  }, [assignment._id, assignment.bookingNumber, assignment.sample?.barcode, assignment.sample?.containerType]);

  const stageIndex = STAGES.findIndex((s) => s.key === assignment.status);
  const resolvedStageIndex =
    assignment.status === 'SAMPLE_RECEIVED' || assignment.status === 'COMPLETED'
      ? STAGES.length
      : stageIndex;

  const canFail = [
    'AGENT_EN_ROUTE',
    'AGENT_ARRIVED',
    'PATIENT_VERIFIED',
  ].includes(assignment.status);

  const handleCameraScan = async () => {
    const DetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts?: { formats?: string[] }) => {
          detect: (src: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
        };
      }
    ).BarcodeDetector;
    if (!DetectorCtor) {
      setScanHint(
        'Camera BarcodeDetector not supported in this browser — enter printed vial barcode manually.',
      );
      return;
    }
    setScanHint('Camera scanner ready — align printed vacutainer barcode with your camera or enter manually below.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3 py-2 text-xs font-bold text-[#344054] hover:border-[#FFCC00]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Queue
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-[#101828] px-3 py-1 font-mono text-xs font-bold text-[#FFCC00]">
            {assignment.bookingNumber}
          </span>
          <EnterpriseBadge tone="info">{assignment.status.replace(/_/g, ' ')}</EnterpriseBadge>
          <EnterpriseBadge tone={assignment.paymentStatus === 'PAID' ? 'success' : 'warning'}>
            {assignment.paymentStatus === 'PAID'
              ? `Paid (${assignment.paymentCollectionMode ?? 'Prepaid'})`
              : `Due at Doorstep: ${formatInr(assignment.totalPaise)}`}
          </EnterpriseBadge>
        </div>
      </div>

      {/* 6-Stage Stepper */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm sm:grid-cols-3 lg:grid-cols-6">
        {STAGES.map((stage, idx) => {
          const done = resolvedStageIndex > idx;
          const active = resolvedStageIndex === idx;
          return (
            <div
              key={stage.key}
              className={`rounded-xl border px-3 py-2 text-xs ${
                done
                  ? 'border-[#BBF7D0] bg-[#DCFCE7] text-[#15803D]'
                  : active
                    ? 'border-[#FFCC00] bg-[#FFFBEB] font-extrabold text-[#101828]'
                    : 'border-[#E4E7EC] bg-[#F8FAFC] text-[#667085]'
              }`}
            >
              <span className="block text-[10px] font-bold uppercase tracking-wider">
                Step {idx + 1}
              </span>
              <span className="font-bold">{stage.label}</span>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Clinical Stage Actions */}
        <div className="space-y-4 lg:col-span-7">
          {assignment.status === 'AGENT_ASSIGNED' ? (
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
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
                className="mt-4 rounded-xl bg-[#0F766E] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#115E59] disabled:opacity-50"
              >
                Start Navigation (En Route) →
              </button>
            </div>
          ) : null}

          {assignment.status === 'AGENT_EN_ROUTE' ? (
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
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
                className="mt-4 rounded-xl bg-[#101828] px-5 py-2.5 text-xs font-extrabold text-[#FFCC00] hover:bg-[#1F2937] disabled:opacity-50"
              >
                ✓ Mark Arrived at Doorstep
              </button>
            </div>
          ) : null}

          {assignment.status === 'AGENT_ARRIVED' ? (
            <div className="space-y-4">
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

              <PatientProofVerificationCard
                bookingId={assignment._id}
                patientName={assignment.patientName}
                disabled={busy}
                onVerified={async () => {
                  await onPickupOtpVerified?.();
                }}
              />

              {!assignment.requiresCollectionOtp && <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
                <h3 className="flex items-center gap-2 font-heading text-base font-extrabold text-[#101828]">
                  <KeyRound className="h-5 w-5 text-[#B45309]" /> Step 3B: Permanent 4-Digit
                  Collection PIN (Fallback)
                </h3>
                <p className="mt-1 text-xs text-[#475467]">
                  Alternatively, ask <strong>{assignment.patientName}</strong> to read their 4-digit
                  Collection PIN from the Pathline tracking screen.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="4-digit PIN"
                    aria-label="4-digit customer verification PIN"
                    className="w-40 rounded-xl border border-[#F59E0B] bg-white px-4 py-2.5 text-center font-mono text-lg font-extrabold tracking-[0.3em] text-[#101828]"
                  />
                  <button
                    type="button"
                    disabled={busy || pin.length !== 4}
                    onClick={() => void onVerifyPin(pin)}
                    className="rounded-xl bg-[#101828] px-5 py-2.5 text-xs font-extrabold text-[#FFCC00] disabled:opacity-50"
                  >
                    Verify Patient PIN
                  </button>
                </div>
              </div>}
            </div>
          ) : null}

          {['PATIENT_VERIFIED', 'SAMPLE_COLLECTED', 'SAMPLE_IN_TRANSIT'].includes(
            assignment.status,
          ) &&
          assignment.paymentStatus !== 'PAID' &&
          assignment.totalPaise > 0 ? (
            <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-5 shadow-sm">
              <h3 className="flex items-center gap-2 font-heading text-base font-extrabold text-[#101828]">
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
                        ? 'bg-[#101828] text-[#FFCC00]'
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
            <div className="space-y-4">
              {/* Clinical Sample Collection Form */}
              <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
                <h3 className="flex items-center gap-2 font-heading text-base font-extrabold text-[#101828]">
                  <FlaskConical className="h-5 w-5 text-[#0F766E]" /> Step 4: Clinical Sample Collection &amp; Barcode Seal
                </h3>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 flex items-center gap-1 text-xs font-bold text-[#344054]">
                      <Barcode className="h-3.5 w-3.5" /> Unique Tube / Vial Barcode ID *
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={barcode}
                        onChange={(e) => setBarcode(e.target.value.toUpperCase())}
                        placeholder="e.g. BAR-908212"
                        className="flex-1 rounded-xl border border-[#D0D5DD] px-3 py-2 font-mono text-xs font-bold text-[#101828]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleCameraScan()}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#E4E7EC] px-3 py-2 text-xs font-bold text-[#344054] hover:border-[#FFCC00]"
                      >
                        <Camera className="h-3.5 w-3.5" /> Scan
                      </button>
                    </div>
                    {scanHint ? <p className="mt-1 text-[11px] text-[#667085]">{scanHint}</p> : null}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#344054]">
                      Primary Vacutainer / Container
                    </label>
                    <select
                      value={containerType}
                      onChange={(e) => setContainerType(e.target.value)}
                      className="w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#101828]"
                    >
                      {TUBE_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#344054]">
                      Draw Volume (mL)
                    </label>
                    <input
                      type="number"
                      min="0.5"
                      max="500"
                      step="0.5"
                      value={quantityMl}
                      onChange={(e) => setQuantityMl(e.target.value)}
                      className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs font-semibold text-[#101828]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#344054]">
                      Observed Specimen Condition
                    </label>
                    <select
                      value={condition}
                      onChange={(e) => setCondition(e.target.value as SpecimenCondition)}
                      className="w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#101828]"
                    >
                      {SPECIMEN_CONDITIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2 pt-5">
                    <input
                      id="fasting-confirm-chk"
                      type="checkbox"
                      checked={fastingConfirmed}
                      onChange={(e) => setFastingConfirmed(e.target.checked)}
                      className="h-4 w-4 accent-[#0F766E]"
                    />
                    <label htmlFor="fasting-confirm-chk" className="text-xs font-semibold text-[#101828]">
                      Patient Fasting / Prep Status Confirmed
                    </label>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-[#344054]">
                      Phlebotomy / Tube Inversion Notes
                    </label>
                    <input
                      type="text"
                      value={collectNotes}
                      onChange={(e) => setCollectNotes(e.target.value)}
                      placeholder="e.g. Gentle 8x inversion completed, stored at 4°C gel pouch"
                      className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
                    />
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy || barcode.trim().length < 3}
                    onClick={() =>
                      void onCollectSample({
                        barcode: barcode.trim(),
                        containerType,
                        quantityMl: Number(quantityMl) || 5,
                        condition,
                        fastingConfirmed,
                        notes: collectNotes.trim() || undefined,
                        startTransit: true,
                      })
                    }
                    className="rounded-xl bg-[#0F766E] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#115E59] disabled:opacity-50"
                  >
                    ✓ Seal Specimen &amp; Start Lab Transit
                  </button>
                  <button
                    type="button"
                    disabled={busy || barcode.trim().length < 3}
                    onClick={() =>
                      void onCollectSample({
                        barcode: barcode.trim(),
                        containerType,
                        quantityMl: Number(quantityMl) || 5,
                        condition,
                        fastingConfirmed,
                        notes: collectNotes.trim() || undefined,
                        startTransit: false,
                      })
                    }
                    className="rounded-xl border border-[#D0D5DD] bg-white px-4 py-2.5 text-xs font-bold text-[#344054] hover:border-[#FFCC00] disabled:opacity-50"
                  >
                    Save Collected Only
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {assignment.status === 'SAMPLE_COLLECTED' ? (
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
              <h3 className="flex items-center gap-2 font-heading text-base font-extrabold text-[#101828]">
                <Truck className="h-5 w-5 text-[#0F766E]" /> Step 5: Cold-Chain Transit to Laboratory
              </h3>
              <p className="mt-1 text-xs text-[#475467]">
                Barcode <strong>{assignment.sample?.barcode}</strong> is sealed. Begin cold-chain
                transport to <strong>{assignment.laboratoryName}</strong>.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onUpdateStatus({ nextStatus: 'SAMPLE_IN_TRANSIT' })}
                className="mt-4 rounded-xl bg-[#0F766E] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#115E59] disabled:opacity-50"
              >
                Start Lab Transit →
              </button>
            </div>
          ) : null}

          {assignment.status === 'SAMPLE_IN_TRANSIT' ? (
            <div className="rounded-2xl border border-[#BBF7D0] bg-[#ECFDF5] p-5 shadow-sm">
              <h3 className="flex items-center gap-2 font-heading text-base font-extrabold text-[#065F46]">
                <CheckCircle2 className="h-5 w-5 text-[#059669]" /> Ready for Formal Lab Handover (CoC)
              </h3>
              <p className="mt-1 text-xs text-[#047857]">
                Once you reach <strong>{assignment.laboratoryName}</strong>, complete the Chain of
                Custody receiver &amp; signature log.
              </p>
              <button
                type="button"
                onClick={onGoToHandover}
                className="mt-4 rounded-xl bg-[#101828] px-5 py-2.5 text-xs font-extrabold text-[#FFCC00] hover:bg-[#1F2937]"
              >
                Proceed to Lab Handover Desk →
              </button>
            </div>
          ) : null}

          {canFail ? (
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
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
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
            <h3 className="font-heading text-sm font-extrabold uppercase tracking-wider text-[#667085]">
              Patient &amp; Order Summary
            </h3>
            <p className="mt-2 text-base font-extrabold text-[#101828]">{assignment.patientName}</p>
            <p className="mt-1 text-xs text-[#475467]">
              {assignment.addressSummary}, {assignment.city} — PIN {assignment.pincode}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-[#F8FAFC] p-2.5">
                <span className="block text-[10px] font-bold uppercase text-[#667085]">Slot</span>
                <span className="font-bold text-[#101828]">
                  {assignment.appointmentDate} • {assignment.appointmentSlot}
                </span>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-2.5">
                <span className="block text-[10px] font-bold uppercase text-[#667085]">
                  Target Lab
                </span>
                <span className="font-bold text-[#101828]">{assignment.laboratoryName}</span>
              </div>
            </div>
            <div className="mt-3">
              <p className="text-[11px] font-bold uppercase text-[#667085]">Included Tests</p>
              <ul className="mt-1 space-y-1 text-xs text-[#344054]">
                {assignment.testsSummary.map((t) => (
                  <li key={t}>• {t}</li>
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
