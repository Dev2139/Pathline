import { useState } from 'react';
import { CheckCircle2, Clock, Loader2, SearchCheck, X } from 'lucide-react';
import {
  collectionOnboardingService,
  type TrackApplicationResponse,
} from '../../../services/collectionOnboardingService';

interface TrackApplicationModalProps {
  open: boolean;
  initialReference?: string;
  onClose: () => void;
}

const STATUS_BADGE_MAP: Record<string, string> = {
  PENDING_VERIFICATION: 'bg-[#FFF4CC] text-[#9A6B12] border-[#F3DC9A]',
  UNDER_REVIEW: 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]',
  CORRECTION_REQUIRED: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
  APPROVED: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
  REJECTED: 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]',
};

export function TrackApplicationModal({
  open,
  initialReference = '',
  onClose,
}: TrackApplicationModalProps) {
  const [reference, setReference] = useState(initialReference);
  const [contact, setContact] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackApplicationResponse | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    if (!reference.trim() || !contact.trim()) {
      setError('Enter both your Application Reference ID and registered email or mobile number.');
      return;
    }

    setLoading(true);
    try {
      const res = await collectionOnboardingService.trackApplication({
        applicationReference: reference.trim(),
        contact: contact.trim(),
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to locate matching application.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="track-app-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/65 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[20px] border border-[#E5E7EB] bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="track-app-modal-title"
              className="font-heading text-lg font-bold text-[#101828]"
            >
              Track Collection Partner Application
            </h2>
            <p className="mt-0.5 text-xs text-[#667085]">
              Verify your Reference ID and registered email or mobile number.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close application tracker"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#475467] hover:bg-[#F8FAFC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="track-ref"
              className="mb-1 block text-xs font-semibold text-[#344054]"
            >
              Application Reference ID
            </label>
            <input
              id="track-ref"
              type="text"
              placeholder="e.g. PL-CP-202612-A1B2C3D4"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-sm text-[#101828] uppercase focus:border-[#FACC15] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="track-contact"
              className="mb-1 block text-xs font-semibold text-[#344054]"
            >
              Registered Mobile Number or Email
            </label>
            <input
              id="track-contact"
              type="text"
              placeholder="10-digit mobile number or email address"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-sm text-[#101828] focus:border-[#FACC15] focus:bg-white focus:outline-none"
            />
          </div>

          {error ? (
            <p className="text-xs font-medium text-[#DC2626]" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[10px] bg-[#FACC15] text-xs font-extrabold text-[#101828] hover:bg-[#EAB308] disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <SearchCheck className="h-4 w-4" />
            )}
            <span>Check Application Status</span>
          </button>
        </form>

        {result ? (
          <div className="mt-5 space-y-3 rounded-[14px] border border-[#E5E7EB] bg-[#FFFCF2] p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-heading text-sm font-bold text-[#101828]">
                  {result.applicantName}
                </p>
                <p className="text-[#667085]">
                  {result.city}, {result.state}
                </p>
              </div>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                  STATUS_BADGE_MAP[result.status] ?? 'bg-white text-[#101828]'
                }`}
              >
                {result.status.replace(/_/g, ' ')}
              </span>
            </div>

            {result.correctionReason ? (
              <p className="rounded-lg bg-[#FEF3C7] px-3 py-2 font-medium text-[#92400E]">
                Correction Requested: {result.correctionReason}
              </p>
            ) : null}

            {result.rejectionReason ? (
              <p className="rounded-lg bg-[#FEF2F2] px-3 py-2 font-medium text-[#DC2626]">
                Review Note: {result.rejectionReason}
              </p>
            ) : null}

            <div>
              <p className="font-semibold text-[#344054]">
                {result.approvedPincodes.length > 0
                  ? 'Approved Service PIN Codes:'
                  : 'Requested Service PIN Codes:'}
              </p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {(result.approvedPincodes.length > 0
                  ? result.approvedPincodes
                  : result.preferredPincodes
                ).map((pin) => (
                  <span
                    key={pin}
                    className="rounded-full bg-[#FFF4CC] px-2.5 py-0.5 font-bold text-[#101828]"
                  >
                    {pin}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-1 border-t border-[#E5E7EB] pt-2.5">
              <p className="font-semibold text-[#344054]">KYC Document Verification:</p>
              {result.documents.map((doc) => (
                <div
                  key={`${doc.documentType}-${doc.side}`}
                  className="flex items-center justify-between gap-2 text-[11px]"
                >
                  <span className="truncate text-[#475467]">
                    {doc.documentType.replace(/_/g, ' ')}
                    {doc.side !== 'SINGLE' ? ` (${doc.side})` : ''}
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#101828]">
                    {doc.verificationStatus === 'VERIFIED' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" />
                    ) : (
                      <Clock className="h-3.5 w-3.5 text-[#A16207]" />
                    )}
                    {doc.verificationStatus}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
