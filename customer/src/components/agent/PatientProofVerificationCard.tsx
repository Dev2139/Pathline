import React, { useRef, useState } from 'react';
import { Camera, CheckCircle2, Eraser, PenTool } from 'lucide-react';
import { toast } from 'sonner';
import { agentPortalService } from '../../services/agentPortalService';

interface PatientProofVerificationCardProps {
  bookingId: string;
  patientName: string;
  disabled?: boolean;
  onVerified: () => void | Promise<void>;
}

export const PatientProofVerificationCard: React.FC<PatientProofVerificationCardProps> = ({
  bookingId,
  patientName,
  disabled = false,
  onVerified,
}) => {
  const [mode, setMode] = useState<'PHOTO' | 'SIGNATURE'>('PHOTO');
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [hasSignature, setHasSignature] = useState(false);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2.5 * 1024 * 1024) {
      toast.error('Please choose an image smaller than 2.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    const { x, y } = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPoint(e);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0F172A';
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasSignature(true);
  };

  const endDraw = () => {
    drawingRef.current = false;
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  };

  const handleSubmit = async () => {
    let dataUrl = '';
    if (mode === 'PHOTO') {
      if (!photoDataUrl) {
        toast.error('Please capture or upload a customer photo first.');
        return;
      }
      dataUrl = photoDataUrl;
    } else {
      if (!hasSignature || !canvasRef.current) {
        toast.error('Please ask the customer to sign inside the box.');
        return;
      }
      dataUrl = canvasRef.current.toDataURL('image/png');
    }

    setSubmitting(true);
    try {
      await agentPortalService.verifyPatientByProof(bookingId, {
        proofType: mode,
        dataUrl,
        note: note.trim() || undefined,
      });
      toast.success(
        mode === 'PHOTO'
          ? 'Patient verified using photo!'
          : 'Patient verified using signature!',
      );
      await onVerified();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to verify patient');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#CBD5E1] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 font-heading text-base font-extrabold text-[#101828]">
            <Camera className="h-5 w-5 text-[#047857]" /> Fallback: Verify by Photo or Signature
          </h3>
          <p className="mt-0.5 text-xs text-[#475467]">
            If SMS OTP is not received by <strong>{patientName}</strong>, capture their photo or
            signature in person to proceed.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setMode('PHOTO')}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 transition ${
              mode === 'PHOTO' ? 'bg-[#047857] text-white' : 'text-[#475467]'
            }`}
          >
            <Camera className="h-3.5 w-3.5" /> Photo
          </button>
          <button
            type="button"
            onClick={() => setMode('SIGNATURE')}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 transition ${
              mode === 'SIGNATURE' ? 'bg-[#047857] text-white' : 'text-[#475467]'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" /> Signature
          </button>
        </div>
      </div>

      {mode === 'PHOTO' ? (
        <div className="mt-4 space-y-3">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5 text-center transition hover:border-[#047857]">
            {photoDataUrl ? (
              <img
                src={photoDataUrl}
                alt="Customer verification preview"
                className="max-h-48 rounded-lg object-contain"
              />
            ) : (
              <>
                <Camera className="h-7 w-7 text-[#047857]" />
                <span className="mt-2 text-xs font-bold text-[#0F172A]">
                  Tap to Capture or Upload Customer Photo
                </span>
                <span className="mt-0.5 text-[11px] text-[#64748B]">PNG, JPEG, or WebP (max 2.5 MB)</span>
              </>
            )}
            <input
              type="file"
              accept="image/*"
              capture="user"
              onChange={handlePhotoChange}
              className="hidden"
            />
          </label>
        </div>
      ) : (
        <div className="mt-4 space-y-2">
          <div className="overflow-hidden rounded-xl border border-[#CBD5E1] bg-[#FFFCF2]">
            <canvas
              ref={canvasRef}
              width={560}
              height={180}
              onPointerDown={startDraw}
              onPointerMove={moveDraw}
              onPointerUp={endDraw}
              onPointerLeave={endDraw}
              className="h-44 w-full cursor-crosshair touch-none"
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Ask the customer to sign inside the box above.</span>
            <button
              type="button"
              onClick={clearSignature}
              className="inline-flex items-center gap-1 font-bold text-[#B45309] hover:underline"
            >
              <Eraser className="h-3.5 w-3.5" /> Clear
            </button>
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Optional note (e.g., SMS delayed, verified in person)"
          className="flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
        />
        <button
          type="button"
          disabled={
            disabled ||
            submitting ||
            (mode === 'PHOTO' ? !photoDataUrl : !hasSignature)
          }
          onClick={() => void handleSubmit()}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#047857] px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <CheckCircle2 className="h-4 w-4" />
          {submitting ? 'Verifying...' : 'Verify Patient & Continue'}
        </button>
      </div>
    </div>
  );
};
