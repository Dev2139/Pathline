import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, RefreshCw, Send, ShieldCheck } from 'lucide-react';
import type { ActiveWorkflowOtp, WorkflowOtpChallengeViewDto } from '../../types/agent';

interface WorkflowOtpBoxProps {
  activeOtp?: ActiveWorkflowOtp | null;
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
  const challenge = sent ?? activeOtp;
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
      setErrorMsg(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setBusyVerify(false);
    }
  };

  if (successInfo) {
    return (
      <div className="rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-4">
        <div className="flex items-center gap-2 text-xs font-extrabold text-[#15803D]">
          <CheckCircle2 className="h-4 w-4" />
          <span>{title} Verified</span>
        </div>
        <p className="mt-1 text-xs text-[#166534]">
          Confirmed {successInfo.name ? `with ${successInfo.name} ` : ''}at{' '}
          {new Date(successInfo.at).toLocaleString('en-IN')}.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="flex items-center gap-2 text-sm font-extrabold text-[#101828]">
            <KeyRound className="h-4 w-4 text-[#B45309]" /> {title}
          </h4>
          <p className="mt-0.5 text-xs text-[#475467]">{subtitle}</p>
        </div>
        {!challenge && (
          <button
            type="button"
            disabled={disabled || busySend}
            onClick={() => void handleSend(false)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#101828] px-3.5 py-2 text-xs font-extrabold text-[#FFCC00] hover:bg-[#1F2937] disabled:opacity-50"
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
              Sent to <strong>{challenge.authorizedRecipientName}</strong> (
              {challenge.maskedRecipientPhone})
              {challenge.simulated ? ' • Test Mode Simulation' : ''}
            </span>
            <span className="font-mono text-[#92400E]">
              Expires {new Date(challenge.expiresAt).toLocaleTimeString('en-IN')}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otpInput}
              onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="6-digit OTP"
              aria-label={title}
              className="w-40 rounded-xl border border-[#F59E0B] bg-white px-3 py-2 text-center font-mono text-base font-extrabold tracking-[0.25em] text-[#101828]"
            />
            <button
              type="button"
              disabled={busyVerify || otpInput.length !== 6}
              onClick={() => void handleVerify()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#115E59] disabled:opacity-50"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {busyVerify ? 'Verifying...' : verifyLabel}
            </button>
            <button
              type="button"
              disabled={
                busySend || cooldownSec > 0 || challenge.resendCount >= challenge.maxResends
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
            Attempts allowed: {challenge.maxAttempts - challenge.failedAttempts} of{' '}
            {challenge.maxAttempts} • Resends used: {challenge.resendCount}/{challenge.maxResends}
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
