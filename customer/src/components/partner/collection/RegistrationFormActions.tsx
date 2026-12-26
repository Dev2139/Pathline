import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Send } from 'lucide-react';
import type { ValidationFieldError } from './types';

interface RegistrationFormActionsProps {
  hasUnsavedData: boolean;
  submitting: boolean;
  submitError: string | null;
  validationErrors: ValidationFieldError[];
  onConfirmCancel: () => void;
}

export function RegistrationFormActions({
  hasUnsavedData,
  submitting,
  submitError,
  validationErrors,
  onConfirmCancel,
}: RegistrationFormActionsProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleCancelClick = () => {
    if (hasUnsavedData) {
      setConfirmOpen(true);
    } else {
      onConfirmCancel();
    }
  };

  return (
    <>
      {validationErrors.length > 0 ? (
        <div
          role="alert"
          className="rounded-[14px] border border-[#FCA5A5] bg-[#FEF2F2] p-4"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
            <div>
              <p className="font-heading text-sm font-bold text-[#991B1B]">
                Please fix {validationErrors.length} highlighted field
                {validationErrors.length > 1 ? 's' : ''} before submitting:
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#B91C1C]">
                {validationErrors.slice(0, 6).map((err) => (
                  <li key={err.field}>
                    <button
                      type="button"
                      onClick={() => {
                        const target = document.getElementById(err.elementId);
                        target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        target?.focus();
                      }}
                      className="text-left underline hover:text-[#7F1D1D]"
                    >
                      {err.message}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : null}

      {submitError ? (
        <div
          role="alert"
          className="rounded-[14px] border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#DC2626]"
        >
          {submitError}
        </div>
      ) : null}

      <div className="flex flex-col-reverse gap-3 rounded-[18px] border border-[#F3DC9A] bg-[#FFFCF2] p-4 shadow-[0_2px_10px_rgba(16,24,40,0.03)] sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
        <button
          type="button"
          onClick={handleCancelClick}
          disabled={submitting}
          className="inline-flex h-12 w-full items-center justify-center rounded-[12px] border border-[#D0D5DD] bg-white px-6 text-sm font-bold text-[#344054] transition-colors hover:bg-[#F8FAFC] disabled:opacity-60 sm:w-auto"
        >
          Cancel
        </button>

        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-4">
          <span className="hidden items-center gap-1.5 text-xs text-[#667085] md:inline-flex">
            <CheckCircle2 className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
            <span>Reviewed by Admin Operations Team</span>
          </span>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-[12px] bg-[#FDEC00] px-7 text-sm font-extrabold text-[#101828] shadow-[0_3px_10px_rgba(250,204,21,0.28)] transition-colors hover:bg-[#FDEC00] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Submitting Application...</span>
              </>
            ) : (
              <>
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Submit Application</span>
              </>
            )}
          </button>
        </div>
      </div>

      {confirmOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-[18px] border border-[#E5E7EB] bg-white p-6 shadow-2xl">
            <h3
              id="cancel-confirm-title"
              className="font-heading text-lg font-bold text-[#101828]"
            >
              Discard Unsaved Application?
            </h3>
            <p className="mt-2 text-sm text-[#475467]">
              You have entered information in the Collection Partner registration form. Leaving now
              will clear your entered details.
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="inline-flex h-10 items-center justify-center rounded-[10px] border border-[#D0D5DD] bg-white px-4 text-xs font-bold text-[#344054] hover:bg-[#F8FAFC]"
              >
                Continue Application
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmOpen(false);
                  onConfirmCancel();
                }}
                className="inline-flex h-10 items-center justify-center rounded-[10px] bg-[#DC2626] px-4 text-xs font-bold text-white hover:bg-[#B91C1C]"
              >
                Discard &amp; Leave
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
