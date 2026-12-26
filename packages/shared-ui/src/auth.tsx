import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck, Smartphone, UserCheck } from 'lucide-react';

export interface UnifiedLoginCardProps {
  onLogin: (payload: {
    identifier: string;
    password: string;
    rememberMe: boolean;
  }) => Promise<{ mfaRequired?: boolean; maskedHint?: string } | void>;
  onSendLoginOtp?: (identifier: string) => Promise<{
    maskedPhone?: string;
    expiresInSeconds?: number;
    resendInSeconds?: number;
  }>;
  onVerifyLoginOtp?: (payload: {
    identifier: string;
    code: string;
    rememberMe: boolean;
  }) => Promise<void>;
  onVerifyMfa?: (code: string, rememberMe: boolean) => Promise<void>;
  onForgotPasswordClick?: () => void;
  onRegisterClick?: () => void;
  destinationHint?: string | null;
  initialIdentifier?: string;
}

export const UnifiedLoginForm: React.FC<UnifiedLoginCardProps> = ({
  onLogin,
  onSendLoginOtp,
  onVerifyLoginOtp,
  onVerifyMfa,
  onForgotPasswordClick,
  onRegisterClick,
  destinationHint,
  initialIdentifier = '',
}) => {
  const [loginMethod, setLoginMethod] = useState<'password' | 'otp'>('password');
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // MFA (TOTP) challenge state
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaHint, setMfaHint] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');

  // Independent OTP Login state
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpMaskedPhone, setOtpMaskedPhone] = useState<string | null>(null);
  const [resendSeconds, setResendSeconds] = useState(0);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const t = window.setTimeout(() => setResendSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [resendSeconds]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim()) {
      setError('Enter your registered email address or mobile number.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      const res = await onLogin({ identifier: identifier.trim(), password, rememberMe });
      if (res?.mfaRequired) {
        setMfaRequired(true);
        setMfaHint(res.maskedHint ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async () => {
    setError(null);
    if (!identifier.trim()) {
      setError('Enter your registered email address or mobile number.');
      return;
    }
    if (!onSendLoginOtp) {
      setError('OTP login is not configured.');
      return;
    }
    setLoading(true);
    try {
      const res = await onSendLoginOtp(identifier.trim());
      setOtpSent(true);
      setOtpCode('');
      setOtpMaskedPhone(res?.maskedPhone ?? null);
      setResendSeconds(res?.resendInSeconds ?? 60);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpSent) {
      await handleSendOtp();
      return;
    }
    setError(null);
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError('Enter the 6-digit OTP sent to your registered mobile number.');
      return;
    }
    if (!onVerifyLoginOtp) return;
    setLoading(true);
    try {
      await onVerifyLoginOtp({
        identifier: identifier.trim(),
        code: otpCode.trim(),
        rememberMe,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid or expired OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(mfaCode.trim())) {
      setError('Enter the 6-digit verification code.');
      return;
    }
    if (!onVerifyMfa) return;
    setLoading(true);
    try {
      await onVerifyMfa(mfaCode.trim(), rememberMe);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  };

  const switchMethod = (method: 'password' | 'otp') => {
    setLoginMethod(method);
    setError(null);
    if (method === 'password') {
      setOtpSent(false);
      setOtpCode('');
    }
  };

  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-[#101828] sm:text-2xl">
          Welcome Back
        </h1>
        <p className="mt-1 text-xs leading-snug text-[#667085]">
          Sign in to your Pathline Diagnostics account using either your password or a one-time SMS
          OTP.
        </p>
      </div>

      {destinationHint ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1.5 text-xs font-semibold text-[#92400E]">
          <UserCheck className="h-4 w-4 shrink-0 text-[#CA8A04]" />
          <span>Sign in to continue to {destinationHint}.</span>
        </div>
      ) : null}

      {!mfaRequired && onSendLoginOtp && onVerifyLoginOtp ? (
        <div
          role="tablist"
          aria-label="Choose login method"
          className="grid grid-cols-2 gap-1 rounded-xl border border-[#E4E7EC] bg-[#F2F4F7] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={loginMethod === 'password'}
            onClick={() => switchMethod('password')}
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-all ${
              loginMethod === 'password'
                ? 'bg-white text-[#101828] shadow-sm'
                : 'text-[#667085] hover:text-[#101828]'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>Password</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={loginMethod === 'otp'}
            onClick={() => switchMethod('otp')}
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-all ${
              loginMethod === 'otp'
                ? 'bg-white text-[#047857] shadow-sm'
                : 'text-[#667085] hover:text-[#101828]'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>Mobile OTP</span>
          </button>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#DC2626]"
        >
          {error}
        </div>
      ) : null}

      {mfaRequired ? (
        <form onSubmit={handleMfaSubmit} className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#CA8A04]" />
            <div>
              <p className="font-bold">Two-Factor Authentication Required</p>
              <p className="mt-0.5">
                Enter the 6-digit authenticator code{mfaHint ? ` for ${mfaHint}` : ''}.
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="pathline-mfa" className="block text-xs font-semibold text-[#344054]">
              6-Digit Authenticator Code
            </label>
            <input
              id="pathline-mfa"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              className="mt-1.5 h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] px-3.5 text-center font-mono text-lg font-bold tracking-[0.3em] text-[#101828] focus:border-[#059669] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex h-11 w-full items-center justify-center rounded-xl bg-[#047857] px-5 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#065F46] active:bg-[#064E3B] disabled:opacity-60"
          >
            {loading ? 'Verifying...' : 'Verify & Continue'}
          </button>

          <button
            type="button"
            onClick={() => {
              setMfaRequired(false);
              setMfaCode('');
              setError(null);
            }}
            className="w-full text-center text-xs font-semibold text-[#667085] hover:text-[#101828]"
          >
            Back to login
          </button>
        </form>
      ) : loginMethod === 'otp' && onSendLoginOtp && onVerifyLoginOtp ? (
        <form onSubmit={handleOtpSubmit} className="space-y-3">
          <div>
            <label htmlFor="pathline-otp-identifier" className="block text-xs font-semibold text-[#344054]">
              Email Address or Mobile Number
            </label>
            <div className="relative mt-1">
              <Smartphone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
              <input
                id="pathline-otp-identifier"
                type="text"
                autoComplete="username"
                disabled={otpSent}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="name@example.com or 9876543210"
                className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] pl-9 pr-3.5 text-sm text-[#101828] placeholder:text-[#98A2B3] focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#059669]/20 disabled:opacity-70"
              />
            </div>
          </div>

          {otpSent ? (
            <>
              <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2 text-xs text-[#065F46]">
                A 6-digit login OTP has been sent to your registered mobile
                {otpMaskedPhone ? ` (${otpMaskedPhone})` : ''}. Valid for 5 minutes.
              </div>
              <div>
                <label htmlFor="pathline-login-otp" className="block text-xs font-semibold text-[#344054]">
                  Enter 6-Digit OTP
                </label>
                <input
                  id="pathline-login-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="mt-1 h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] px-3.5 text-center font-mono text-lg font-bold tracking-[0.35em] text-[#101828] focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                />
              </div>
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setOtpSent(false);
                    setOtpCode('');
                    setError(null);
                  }}
                  className="font-semibold text-[#667085] hover:text-[#101828]"
                >
                  Change email/number
                </button>
                <button
                  type="button"
                  disabled={loading || resendSeconds > 0}
                  onClick={() => void handleSendOtp()}
                  className="font-bold text-[#047857] hover:underline disabled:text-[#98A2B3] disabled:no-underline"
                >
                  {resendSeconds > 0 ? `Resend OTP (${resendSeconds}s)` : 'Resend OTP'}
                </button>
              </div>
            </>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="flex h-10 w-full items-center justify-center rounded-xl bg-[#047857] px-5 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#065F46] active:bg-[#064E3B] disabled:opacity-60"
          >
            {loading ? (otpSent ? 'Verifying...' : 'Sending OTP...') : otpSent ? 'Verify & Login' : 'Send OTP'}
          </button>

          {onRegisterClick ? (
            <p className="pt-0.5 text-center text-xs text-[#667085]">
              New patient on Pathline?{' '}
              <button
                type="button"
                onClick={onRegisterClick}
                className="font-bold text-[#101828] underline decoration-[#FDEC00] decoration-2 underline-offset-4 hover:text-[#047857]"
              >
                Create Patient Account
              </button>
            </p>
          ) : null}
        </form>
      ) : (
        <form onSubmit={handlePasswordSubmit} className="space-y-2.5">
          <div>
            <label htmlFor="pathline-identifier" className="block text-xs font-semibold text-[#344054]">
              Email Address or Mobile Number
            </label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
              <input
                id="pathline-identifier"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="name@example.com or 9876543210"
                className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] pl-9 pr-3.5 text-sm text-[#101828] placeholder:text-[#98A2B3] focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pathline-password" className="block text-xs font-semibold text-[#344054]">
              Password
            </label>
            <div className="relative mt-1">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
              <input
                id="pathline-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] pl-9 pr-9 text-sm text-[#101828] placeholder:text-[#98A2B3] focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#101828]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-0.5 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#344054]">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-[#D0D5DD] accent-[#047857]"
              />
              <span>Remember me</span>
            </label>
            {onForgotPasswordClick ? (
              <button
                type="button"
                onClick={onForgotPasswordClick}
                className="font-bold text-[#A16207] hover:text-[#101828] hover:underline"
              >
                Forgot Password?
              </button>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex h-10 w-full items-center justify-center rounded-xl bg-[#047857] px-5 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#065F46] active:bg-[#064E3B] disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Login'}
          </button>

          {onRegisterClick ? (
            <p className="pt-0.5 text-center text-xs text-[#667085]">
              New patient on Pathline?{' '}
              <button
                type="button"
                onClick={onRegisterClick}
                className="font-bold text-[#101828] underline decoration-[#FDEC00] decoration-2 underline-offset-4 hover:text-[#047857]"
              >
                Create Patient Account
              </button>
            </p>
          ) : null}
        </form>
      )}
    </div>
  );
};
