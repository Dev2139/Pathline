import './handover.css';
import React, { useMemo, useRef, useState } from 'react';
import { Camera, CheckCircle2, ClipboardCheck, Eraser, Printer, ShieldCheck, X } from 'lucide-react';
import { SPECIMEN_CONDITIONS, type SpecimenCondition } from '@pathline/shared-types';
import { EnterpriseBadge } from '@pathline/shared-ui';
import { WorkflowOtpBox } from './WorkflowOtpBox';
import { agentPortalService } from '../../services/agentPortalService';
import type { AgentAssignmentDto } from '../../types/agent';

interface LabHandoverViewProps {
  assignments: AgentAssignmentDto[];
  onSubmitHandover: (
    bookingId: string,
    payload: {
      verificationMethod?: 'OTP' | 'MANUAL_PHOTO';
      receiverName: string;
      receiverStaffId?: string;
      receiverMobile?: string;
      receiverPhotoDataUrl?: string;
      sealIntact: true;
      coldChainConfirmed: boolean;
      specimenCondition: SpecimenCondition;
      signatureDataUrl?: string;
      notes?: string;
    },
  ) => Promise<void>;
  busy?: boolean;
  onOtpChanged?: () => void;
}

export const LabHandoverView: React.FC<LabHandoverViewProps> = ({
  assignments,
  onOtpChanged,
  onSubmitHandover,
  busy,
}) => {
  const readyList = useMemo(
    () =>
      assignments.filter(
        (a) =>
          a.isAssignedToMe !== false &&
          ['SAMPLE_COLLECTED', 'SAMPLE_IN_TRANSIT'].includes(a.status),
      ),
    [assignments],
  );
  const completedHandovers = useMemo(
    () =>
      assignments.filter(
        (a) => a.handover || ['SAMPLE_RECEIVED', 'SAMPLE_ACCEPTED', 'COMPLETED'].includes(a.status),
      ),
    [assignments],
  );

  const [selectedBookingId, setSelectedBookingId] = useState<string>(readyList[0]?._id ?? '');
  const activeBooking = readyList.find((r) => r._id === selectedBookingId) ?? readyList[0] ?? null;

  return (
    <div className="handover-view min-w-0 space-y-6 [overflow-wrap:anywhere] [&_button]:min-h-11 [&_select]:min-h-11 [&_input:not([type=checkbox])]:min-h-11">
      <div>
        <h2 className="flex items-center gap-2 font-heading text-xl font-extrabold text-[#101828]">
          <ShieldCheck className="h-5 w-5 text-[#0F766E]" /> Formal Laboratory Handover (Chain of
          Custody)
        </h2>
        <p className="text-xs text-[#667085]">
          Log destination lab receiver staff, biohazard seal verification, 2°C–8°C cold-chain
          attestation, and digital CoC signature.
        </p>
      </div>

      {readyList.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center">
          <ClipboardCheck className="mx-auto h-8 w-8 text-[#98A2B3]" />
          <p className="mt-2 text-sm font-bold text-[#101828]">
            No Specimens Currently Awaiting Lab Drop-off
          </p>
          <p className="mt-1 text-xs text-[#667085]">
            Collected &amp; in-transit patient samples appear here for signed Chain of Custody
            handover.
          </p>
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,5fr)]">
          <div className="min-w-0 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#667085]">
              Ready for Drop-Off ({readyList.length})
            </h3>
            {readyList.map((item) => (
              <button
                key={item._id}
                type="button"
                aria-pressed={activeBooking?._id === item._id}
                disabled={busy}
                onClick={() => setSelectedBookingId(item._id)}
                className={`w-full rounded-2xl border p-4 text-left transition ${
                  activeBooking?._id === item._id
                    ? 'border-[#0F766E] bg-[#F0FDFA]'
                    : 'border-[#E4E7EC] bg-white hover:border-[#FDEC00]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#101828]">
                    {item.bookingNumber}
                  </span>
                  <EnterpriseBadge tone="info">{item.status.replace(/_/g, ' ')}</EnterpriseBadge>
                </div>
                <p className="mt-1.5 text-sm font-extrabold text-[#101828]">
                  {item.laboratoryName}
                </p>
                <p className="mt-0.5 text-xs text-[#475467]">
                  Patient: {item.patientName} • Barcode: {item.sample?.barcode || 'Pending Seal'}
                </p>
              </button>
            ))}
          </div>

          {activeBooking && (
            <HandoverDetails
              key={[
                activeBooking._id,
                activeBooking.sample?._id,
                activeBooking.sample?.barcode,
                activeBooking.testReceiver,
              ].join(':')}
              activeBooking={activeBooking}
              busy={busy}
              onOtpChanged={onOtpChanged}
              onSubmitHandover={onSubmitHandover}
            />
          )}
        </div>
      )}

      {/* Handover Receipts History */}
      {completedHandovers.length > 0 ? (
        <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-heading text-base font-extrabold text-[#101828]">
              <CheckCircle2 className="h-4 w-4 text-[#15803D]" /> Recent Handover Receipts
            </h3>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] px-3 py-1.5 text-xs font-bold text-[#344054]"
            >
              <Printer className="h-3.5 w-3.5" /> Print CoC Log
            </button>
          </div>
          <div className="divide-y divide-[#E4E7EC]">
            {completedHandovers.slice(0, 10).map((item) => (
              <div
                key={item._id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-[#101828]">{item.bookingNumber}</span> •{' '}
                  <span className="font-semibold">{item.laboratoryName}</span>
                  {item.handover ? (
                    <span className="text-[#475467]">
                      {' '}
                      • Received by <strong>{item.handover.receiverName}</strong> (
                      {item.handover.specimenCondition})
                    </span>
                  ) : null}
                </div>
                <span className="text-[#667085]">
                  {item.handover?.handedOverAt
                    ? new Date(item.handover.handedOverAt).toLocaleString('en-IN')
                    : item.appointmentDate}
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
};

function HandoverDetails({
  activeBooking,
  busy,
  onSubmitHandover,
  onOtpChanged,
}: Omit<LabHandoverViewProps, 'assignments'> & { activeBooking: AgentAssignmentDto }) {
  const [verified, setVerified] = useState<string>();
  const verifiedAt = activeBooking.dropoffOtpVerifiedAt || verified;
  const [useManualVerification, setUseManualVerification] = useState(false);
  const [receiverMobile, setReceiverMobile] = useState('');
  const [receiverPhotoDataUrl, setReceiverPhotoDataUrl] = useState<string>('');
  const [photoError, setPhotoError] = useState<string | null>(null);
  const normalizedMobile = receiverMobile.replace(/\D/g, '').slice(-10);
  const manualReady =
    useManualVerification && normalizedMobile.length === 10 && !!receiverPhotoDataUrl;
  const needsVerification = !verifiedAt && !manualReady;
  const sampleId = activeBooking.sample?._id;
  const [receiverName, setReceiverName] = useState('');
  const [receiverStaffId, setReceiverStaffId] = useState('');
  const [sealIntact, setSealIntact] = useState(true);
  const [coldChainConfirmed, setColdChainConfirmed] = useState(true);
  const [specimenCondition, setSpecimenCondition] = useState<SpecimenCondition>('GOOD');
  const [notes, setNotes] = useState('');
  const [hasSignature, setHasSignature] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 800;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setPhotoError('Could not process the selected image.');
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.78);
        setReceiverPhotoDataUrl(compressed);
      };
      img.onerror = () => setPhotoError('Could not read the selected image.');
      img.src = String(reader.result);
    };
    reader.onerror = () => setPhotoError('Failed to load the selected image.');
    reader.readAsDataURL(file);
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#101828';
    ctx.beginPath();
    ctx.moveTo(
      ((e.clientX - rect.left) * canvas.width) / rect.width,
      ((e.clientY - rect.top) * canvas.height) / rect.height,
    );
    drawingRef.current = true;
    setHasSignature(true);
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(
      ((e.clientX - rect.left) * canvas.width) / rect.width,
      ((e.clientY - rect.top) * canvas.height) / rect.height,
    );
    ctx.stroke();
  };

  const endDraw = () => {
    drawingRef.current = false;
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasSignature(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBooking || needsVerification || !sealIntact) return;
    const signatureDataUrl =
      hasSignature && canvasRef.current ? canvasRef.current.toDataURL('image/png') : undefined;
    await onSubmitHandover(activeBooking._id, {
      verificationMethod: verifiedAt ? 'OTP' : 'MANUAL_PHOTO',
      receiverName: receiverName.trim(),
      receiverStaffId: receiverStaffId.trim() || undefined,
      receiverMobile: !verifiedAt && useManualVerification ? normalizedMobile : undefined,
      receiverPhotoDataUrl:
        !verifiedAt && useManualVerification ? receiverPhotoDataUrl : undefined,
      sealIntact: true,
      coldChainConfirmed,
      specimenCondition,
      signatureDataUrl,
      notes: notes.trim() || undefined,
    });
    setReceiverName('');
    setReceiverStaffId('');
    setReceiverMobile('');
    setReceiverPhotoDataUrl('');
    setUseManualVerification(false);
    setNotes('');
    clearSignature();
  };

  return (
    <div className="min-w-0 space-y-4">
      <div className="rounded-2xl border border-teal-100 bg-teal-50 p-4">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F766E]">
          Selected sample #{activeBooking.bookingNumber}
        </span>
        <h3 className="text-lg font-extrabold text-[#101828]">{activeBooking.laboratoryName}</h3>
        <p className="text-xs text-[#667085]">
          Barcode: {activeBooking.sample?.barcode || 'Recorded on sample'} • Patient:{' '}
          {activeBooking.patientName}
        </p>
      </div>

      <WorkflowOtpBox
        key={activeBooking._id}
        activeOtp={activeBooking.activeOtp}
        testReceiver={activeBooking.testReceiver}
        onChanged={onOtpChanged}
        verifiedByName={activeBooking.dropoffOtpVerifiedByName}
        title="Laboratory receipt OTP"
        subtitle="Ask the authorized receiver for the code only after the lab receives the sample."
        sendLabel="Send Drop OTP"
        verifyLabel="Verify Drop OTP"
        verifiedAt={verifiedAt}
        disabled={busy}
        onSendOtp={() => agentPortalService.sendSampleDropOtp(activeBooking._id, sampleId)}
        onResendOtp={() => agentPortalService.resendSampleDropOtp(activeBooking._id, sampleId)}
        onVerifyOtp={async (otp) => {
          const result = await agentPortalService.verifySampleDropOtp(
            activeBooking._id,
            otp,
            sampleId,
          );
          if (result.verified) {
            setVerified(result.verifiedAt);
          }
          return result;
        }}
      />

      {!verifiedAt && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold text-amber-900">
                OTP not received? Verify manually instead
              </p>
              <p className="text-[11px] text-amber-800">
                Capture lab receiver name, mobile number, and a live photo as proof of handover.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setUseManualVerification((prev) => !prev)}
              className="rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              {useManualVerification ? 'Hide Manual Verification' : 'Use Photo Verification'}
            </button>
          </div>

          {useManualVerification && (
            <div className="space-y-3 rounded-xl border border-amber-200 bg-white p-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="handover-manual-receiverName"
                    className="mb-1 block text-xs font-bold text-[#344054]"
                  >
                    Lab Receiver Name *
                  </label>
                  <input
                    type="text"
                    id="handover-manual-receiverName"
                    value={receiverName}
                    onChange={(e) => setReceiverName(e.target.value)}
                    placeholder="Full name of lab receiver"
                    className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="handover-manual-receiverMobile"
                    className="mb-1 block text-xs font-bold text-[#344054]"
                  >
                    Lab Receiver Mobile *
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={14}
                    id="handover-manual-receiverMobile"
                    value={receiverMobile}
                    onChange={(e) => setReceiverMobile(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#344054]">
                  Lab Receiver Photo *
                </label>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
                {receiverPhotoDataUrl ? (
                  <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5">
                    <img
                      src={receiverPhotoDataUrl}
                      alt="Lab receiver verification"
                      className="h-16 w-16 rounded-lg border border-emerald-200 object-cover"
                    />
                    <div className="flex-1 text-xs">
                      <p className="font-bold text-emerald-800">Receiver photo captured</p>
                      <p className="text-[11px] text-emerald-700">Ready for handover verification</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setReceiverPhotoDataUrl('');
                        if (photoInputRef.current) photoInputRef.current.value = '';
                      }}
                      aria-label="Remove receiver photo"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#0F766E] bg-[#F0FDFA] px-4 py-3 text-xs font-bold text-[#0F766E] hover:bg-teal-100"
                  >
                    <Camera className="h-4 w-4" /> Capture / Upload Lab Receiver Photo
                  </button>
                )}
                {photoError && <p className="mt-1 text-[11px] font-semibold text-red-600">{photoError}</p>}
              </div>
              {manualReady && receiverName.trim().length >= 2 && (
                <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" /> Manual verification ready — fill the checklist below and complete handover.
                </p>
              )}
            </div>
          )}
        </div>
      )}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-4 sm:p-5 shadow-sm min-w-0"
      >
        <h3 className="flex items-center gap-2 font-bold text-slate-900">
          <ClipboardCheck className="size-5 text-teal-700" />
          Chain-of-custody checklist
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="handover-receiverName"
              className="mb-1 block text-xs font-bold text-[#344054]"
            >
              Lab Receiver Staff Name *
            </label>
            <input
              type="text"
              required
              minLength={2}
              id="handover-receiverName"
              value={receiverName}
              onChange={(e) => setReceiverName(e.target.value)}
              placeholder="e.g. Suresh Verma (Accession Desk)"
              className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
            />
          </div>
          <div>
            <label
              htmlFor="handover-receiverStaffId"
              className="mb-1 block text-xs font-bold text-[#344054]"
            >
              Receiver Staff ID / Desk Code
            </label>
            <input
              type="text"
              id="handover-receiverStaffId"
              value={receiverStaffId}
              onChange={(e) => setReceiverStaffId(e.target.value)}
              placeholder="e.g. LAB-REC-104"
              className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3 text-xs font-semibold text-[#101828]">
            <input
              type="checkbox"
              checked={sealIntact}
              onChange={(e) => setSealIntact(e.target.checked)}
              className="h-4 w-4 accent-[#0F766E]"
            />
            Tamper Seal &amp; Barcode Intact *
          </label>

          <label className="flex items-center gap-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3 text-xs font-semibold text-[#101828]">
            <input
              type="checkbox"
              checked={coldChainConfirmed}
              onChange={(e) => setColdChainConfirmed(e.target.checked)}
              className="h-4 w-4 accent-[#0F766E]"
            />
            Cold Chain Maintained (2°C–8°C)
          </label>
        </div>

        <div>
          <label
            htmlFor="handover-specimenCondition"
            className="mb-1 block text-xs font-bold text-[#344054]"
          >
            Specimen Condition at Drop-Off
          </label>
          <select
            id="handover-specimenCondition"
            value={specimenCondition}
            onChange={(e) => setSpecimenCondition(e.target.value as SpecimenCondition)}
            className="w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#101828]"
          >
            {SPECIMEN_CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="text-xs font-bold text-[#344054]">
              Receiver / CoC Digital Signature (Optional)
            </label>
            <button
              type="button"
              onClick={clearSignature}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#667085] hover:text-[#101828]"
            >
              <Eraser className="h-3 w-3" /> Clear
            </button>
          </div>
          <canvas
            aria-label="Receiver signature"
            ref={canvasRef}
            width={480}
            height={120}
            onPointerDown={startDraw}
            onPointerMove={moveDraw}
            onPointerUp={endDraw}
            onPointerCancel={endDraw}
            onPointerLeave={endDraw}
            className="h-28 w-full touch-none rounded-xl border border-dashed border-[#94A3B8] bg-[#F8FAFC]"
          />
        </div>

        <div>
          <label htmlFor="handover-notes" className="mb-1 block text-xs font-bold text-[#344054]">
            Handover Notes
          </label>
          <input
            type="text"
            id="handover-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Transit duration, pouch number, or accessory tube remarks"
            className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
          />
        </div>

        <button
          type="submit"
          disabled={busy || needsVerification || !sealIntact || receiverName.trim().length < 2}
          className="w-full rounded-xl bg-[#101828] py-3 text-xs font-extrabold text-[#FDEC00] hover:bg-[#1F2937] disabled:opacity-50"
        >
          ✓ Complete Chain-of-Custody Handover
        </button>
      </form>
    </div>
  );
}
