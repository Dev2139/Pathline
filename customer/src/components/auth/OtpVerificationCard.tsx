import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';

const OFFICIAL_LOGO_URL =
  'https://res.cloudinary.com/urzka7oz/image/upload/v1798127669/WhatsApp_Image_2026-12-24_at_2.41.41_PM.webp';

export interface OtpVerificationCardProps {
  title?: string;
  subtitle?: string;
  maskedRecipient?: string;
  expiresInSeconds?: number;
  resendInSeconds?: number;
  attemptsRemaining?: number | null;
  verifying?: boolean;
  resending?: boolean;
  verified?: boolean;
  error?: string | null;
  onVerify: (code: string) => void;
  onResend: () => void;
  onBack: () => void;
}

export const OtpVerificationCard: React.FC<OtpVerificationCardProps> = ({
  title = 'Verify OTP',
  subtitle = 'Enter the 6-digit verification code sent to your registered mobile number.',
  maskedRecipient,
  expiresInSeconds = 300,
  resendInSeconds = 60,
  attemptsRemaining = null,
  verifying = false,
  resending = false,
  verified = false,
  error = null,
  onVerify,
  onResend,
  onBack,
}) => {
  const [digits, setDigits] = useState<string[]>(Array(6).fill(''));
  const [expiryLeft, setExpiryLeft] = useState(expiresInSeconds);
  const [resendLeft, setResendLeft] = useState(resendInSeconds);
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    setExpiryLeft(expiresInSeconds);
  }, [expiresInSeconds]);

  useEffect(() => {
    setResendLeft(resendInSeconds);
  }, [resendInSeconds]);

  useEffect(() => {
    if (expiryLeft <= 0 && resendLeft <= 0) return;
    const t = window.setInterval(() => {
      setExpiryLeft((s) => Math.max(0, s - 1));
      setResendLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [expiryLeft, resendLeft]);

  useEffect(() => {
    inputsRef.current[0]?.focus();
  }, []);

  const code = digits.join('');

  const updateDigit = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }
    if (clean.length > 1) {
      const next = Array(6).fill('');
      clean
        .slice(0, 6)
        .split('')
        .forEach((ch, i) => {
          next[i] = ch;
        });
      setDigits(next);
      const focusIdx = Math.min(clean.length, 5);
      inputsRef.current[focusIdx]?.focus();
      return;
    }
    setDigits((prev) => {
      const next = [...prev];
      next[index] = clean;
      return next;
    });
    if (index < 5) inputsRef.current[index + 1]?.focus();
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
    if (e.key === 'Enter' && code.length === 6 && expiryLeft > 0 && !verifying) {
      onVerify(code);
    }
  };

  const formatMmSs = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-[#EFE6CC] bg-white p-6 shadow-[0_18px_48px_rgba(16,24,40,0.12)]">
      <div className="flex flex-col items-center text-center">
        <img
          src={OFFICIAL_LOGO_URL}
          alt="Pathline Diagnostics"
          className="h-12 w-auto rounded-lg object-contain"
        />
        <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#FFF9E5] px-3 py-1 text-[11px] font-bold text-[#926B00]">
          <ShieldCheck className="h-3.5 w-3.5" /> Secure 2-Step Verification
        </span>
        <h2 className="mt-3 font-heading text-xl font-extrabold text-[#101828]">{title}</h2>
        <p className="mt-1 text-xs text-[#667085]">{subtitle}</p>
        {maskedRecipient ? (
          <p className="mt-1.5 font-mono text-xs font-bold text-[#101828]">{maskedRecipient}</p>
        ) : null}
      </div>

      {verified ? (
        <div className="mt-6 flex flex-col items-center gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-5 text-center">
          <CheckCircle2 className="h-10 w-10 text-[#047857]" />
          <p className="text-sm font-extrabold text-[#065F46]">OTP Verified Successfully</p>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          <div className="flex justify-center gap-2" role="group" aria-label="Six-digit OTP code">
            {digits.map((digit, idx) => (
              <input
                key={idx}
                ref={(el) => {
                  inputsRef.current[idx] = el;
                }}
                type="text"
                inputMode="numeric"
                autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                maxLength={6}
                aria-label={`OTP digit ${idx + 1}`}
                value={digit}
                onChange={(e) => updateDigit(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                className="h-12 w-11 rounded-xl border-2 border-[#E4E7EC] bg-[#FFFCF5] text-center font-mono text-lg font-extrabold text-[#101828] transition focus:border-[#FFC700] focus:bg-white focus:outline-none sm:w-12"
              />
            ))}
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-center text-xs font-semibold text-[#DC2626]"
            >
              {error}
            </div>
          ) : null}

          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className={expiryLeft > 0 ? 'text-[#475467]' : 'text-[#DC2626]'}>
              {expiryLeft > 0 ? `Expires in ${formatMmSs(expiryLeft)}` : 'OTP expired — resend code'}
            </span>
            {attemptsRemaining !== null ? (
              <span className="text-[#926B00]">{attemptsRemaining} attempts left</span>
            ) : null}
          </div>

          <button
            type="button"
            disabled={code.length !== 6 || expiryLeft <= 0 || verifying}
            onClick={() => onVerify(code)}
            className="h-11 w-full rounded-xl bg-gradient-to-r from-[#101828] to-[#1D2939] text-xs font-extrabold text-[#FFC700] shadow-sm transition hover:opacity-95 disabled:opacity-50"
          >
            {verifying ? 'Verifying OTP...' : 'Verify OTP'}
          </button>

          <div className="flex items-center justify-between pt-1 text-xs">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 font-semibold text-[#475467] hover:text-[#101828]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
            <button
              type="button"
              disabled={resendLeft > 0 || resending}
              onClick={() => {
                setDigits(Array(6).fill(''));
                inputsRef.current[0]?.focus();
                onResend();
              }}
              className="inline-flex items-center gap-1 font-bold text-[#F97316] disabled:text-[#98A2B3]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
              {resendLeft > 0 ? `Resend in ${resendLeft}s` : 'Resend OTP'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
