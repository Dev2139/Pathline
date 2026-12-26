import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, RefreshCw, Send, ShieldCheck } from 'lucide-react';
import type { ActiveWorkflowOtp, WorkflowOtpChallengeViewDto } from '../../types/agent';

interface WorkflowOtpBoxProps {
  activeOtp?: ActiveWorkflowOtp | null;
  testReceiver?: boolean;
  onChanged?: () => void;
  title: string;
  subtitle: string;
  sendLabel: string;
  verifyLabel: string;
  verifiedAt?: string | null;
  verifiedByName?: string | null;
  disabled?: boolean;
  disabledReason?: string;
  onSendOtp: () => Promise<WorkflowOtpChallengeViewDto>;
  onResendOtp: () => Promise<WorkflowOtpChallengeViewDto>;
  onVerifyOtp: (otp: string) => Promise<{
    verified: boolean;
    verifiedAt: string;
    authorizedRecipientName: string;
  }>;
}

export const WorkflowOtpBox: React.FC<WorkflowOtpBoxProps> = ({
  activeOtp,
  testReceiver,
  onChanged,
  title,
  subtitle,
  sendLabel,
  verifyLabel,
  verifiedAt,
  verifiedByName,
  disabled,
  disabledReason,
  onSendOtp,
  onResendOtp,
  onVerifyOtp,
}) => {
  const [sent, setChallenge] = useState<ActiveWorkflowOtp | null>(null);
  const challenge =
    activeOtp &&
    (!sent ||
      Date.parse(activeOtp.expiresAt) > Date.parse(sent.expiresAt) ||
      (activeOtp.expiresAt === sent.expiresAt && activeOtp.failedAttempts > sent.failedAttempts))
      ? activeOtp
      : sent;
  const [now, setNow] = useState(Date.now);
  const expiresIn = challenge
    ? Math.max(0, Math.ceil((Date.parse(challenge.expiresAt) - now) / 1000))
    : 0;
  const badge = (testReceiver || challenge?.testReceiver) && (
    <span className="rounded-full border border-amber-300 bg-white px-2 py-1 text-xs font-bold text-amber-900">
      Test Receiver
    </span>
  );
  const [otpInput, setOtpInput] = useState('');
  const [cooldownSec, setCooldownSec] = useState(0);
  const [busySend, setBusySend] = useState(false);
  const [busyVerify, setBusyVerify] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{ at: string; name?: string } | null>(
    verifiedAt ? { at: verifiedAt, name: verifiedByName ?? undefined } : null,
  );

  useEffect(() => {
    if (verifiedAt) {
      setSuccessInfo({ at: verifiedAt, name: verifiedByName ?? undefined });
    }
  }, [verifiedAt, verifiedByName]);

  useEffect(() => {
    if (!challenge?.resendAvailableAt) {
      setCooldownSec(0);
      return;
    }
    const tick = () => {
      setNow(Date.now());
      const remaining = Math.max(
        0,
        Math.ceil((new Date(challenge.resendAvailableAt).getTime() - Date.now()) / 1000),
      );
      setCooldownSec(remaining);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [challenge?.resendAvailableAt]);

  const handleSend = async (isResend: boolean) => {
    setErrorMsg(null);
    setBusySend(true);
    try {
      const next = isResend ? await onResendOtp() : await onSendOtp();
      setChallenge(next);
      onChanged?.();
      setOtpInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send OTP via SMS gateway.');
    } finally {
      setBusySend(false);
    }
  };

  const handleVerify = async () => {
    if (otpInput.length !== 6) return;
    setErrorMsg(null);
    setBusyVerify(true);
    try {
      const res = await onVerifyOtp(otpInput);
      if (res.verified) {
        setSuccessInfo({ at: res.verifiedAt, name: res.authorizedRecipientName });
        setOtpInput('');
      }
    } catch (err) {
      const code=(err as {code?:string})?.code;
      if (challenge && (code==='OTP_LOCKED'||code==='OTP_MISMATCH')) {
        setChallenge({ ...challenge, failedAttempts: code==="OTP_LOCKED"?challenge.maxAttempts:challenge.failedAttempts+1 });
        setOtpInput('');
      }
      setErrorMsg(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setBusyVerify(false);
      onChanged?.();
    }
  };

  if (successInfo) {
    return (
      <div className="rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-4">
        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-[#15803D]">
          <CheckCircle2 className="h-4 w-4" />
          <span>{title} Verified</span>
          {badge}
        </div>
        <p className="mt-1 text-xs text-[#166534]">
          Confirmed {successInfo.name ? `with ${successInfo.name} ` : ''}at{' '}
          {new Date(successInfo.at).toLocaleString('en-IN')}.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-[#101828]">
            <KeyRound className="h-4 w-4 text-[#B45309]" /> {title} {badge}
          </h4>
          <p className="mt-0.5 text-xs text-[#475467]">{subtitle}</p>
        </div>
        {!challenge && (
          <button
            type="button"
            disabled={disabled || busySend}
            onClick={() => void handleSend(false)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#101828] px-3.5 py-2 text-xs font-extrabold text-[#FDEC00] hover:bg-[#1F2937] disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {busySend ? 'Sending...' : sendLabel}
          </button>
        )}
      </div>

      {disabled && disabledReason ? (
        <p className="mt-2 text-[11px] font-semibold text-[#92400E]">{disabledReason}</p>
      ) : null}

      {challenge ? (
        <div className="mt-3 space-y-2.5 border-t border-[#FDE68A] pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#344054]">
            <span>
              SMS submission accepted for <strong>{challenge.authorizedRecipientName}</strong> (
              {challenge.maskedRecipientPhone})
              {challenge.simulated ? ' • Test Mode Simulation' : ''}
            </span>
            <span className="font-mono text-[#92400E]">
              {expiresIn
                ? 'Expires in ' +
                  Math.floor(expiresIn / 60) +
                  ':' +
                  String(expiresIn % 60).padStart(2, '0')
                : 'Code expired'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="password"
              autoComplete="one-time-code"
              disabled={
                busySend ||
                busyVerify ||
                disabled ||
                !expiresIn ||
                challenge.failedAttempts >= challenge.maxAttempts
              }
              inputMode="numeric"
              maxLength={6}
              value={otpInput}
              onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="6-digit OTP"
              aria-label={title}
              className="w-40 max-w-full min-w-0 rounded-xl border border-[#F59E0B] bg-white px-3 py-2 text-center font-mono text-base font-extrabold tracking-[0.25em] text-[#101828]"
            />
            <button
              type="button"
              disabled={
                disabled ||
                busySend ||
                busyVerify ||
                !expiresIn ||
                challenge.failedAttempts >= challenge.maxAttempts ||
                otpInput.length !== 6
              }
              onClick={() => void handleVerify()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#115E59] disabled:opacity-50"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {busyVerify ? 'Verifying...' : verifyLabel}
            </button>
            <button
              type="button"
              disabled={
                busyVerify ||
                disabled ||
                busySend ||
                cooldownSec > 0 ||
                challenge.resendCount >= challenge.maxResends
              }
              onClick={() => void handleSend(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-bold text-[#344054] hover:border-[#101828] disabled:opacity-50"
            >
              <RefreshCw className="h-3 w-3" />
              {challenge.resendCount >= challenge.maxResends
                ? 'Resend limit reached'
                : cooldownSec > 0
                  ? `Resend (${cooldownSec}s)`
                  : 'Resend OTP'}
            </button>
          </div>
          <p className="text-[11px] text-[#667085]">
            Attempts remaining: {challenge.maxAttempts - challenge.failedAttempts} of{' '}
            {challenge.maxAttempts} • Resends remaining:{' '}
            {challenge.maxResends - challenge.resendCount}/{challenge.maxResends}
          </p>
        </div>
      ) : null}

      {errorMsg ? (
        <div
          role="alert"
          className="mt-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#B91C1C]"
        >
          {errorMsg}
        </div>
      ) : null}
    </div>
  );
};
