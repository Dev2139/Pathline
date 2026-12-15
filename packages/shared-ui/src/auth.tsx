import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, UserCheck } from 'lucide-react';

export interface UnifiedLoginCardProps {
  onLogin: (payload: {
    identifier: string;
    password: string;
    rememberMe: boolean;
  }) => Promise<{ mfaRequired?: boolean; maskedHint?: string } | void>;
  onVerifyMfa?: (code: string, rememberMe: boolean) => Promise<void>;
  onForgotPasswordClick?: () => void;
  onRegisterClick?: () => void;
  destinationHint?: string | null;
  initialIdentifier?: string;
}

export const UnifiedLoginForm: React.FC<UnifiedLoginCardProps> = ({
  onLogin,
  onVerifyMfa,
  onForgotPasswordClick,
  onRegisterClick,
  destinationHint,
  initialIdentifier = '',
}) => {
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaHint, setMfaHint] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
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

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#101828] sm:text-3xl">
          Welcome Back
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-[#667085] sm:text-sm">
          Sign in to your Pathline Diagnostics account with your registered email address or mobile
          number.
        </p>
      </div>

      {destinationHint ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs font-semibold text-[#92400E]">
          <UserCheck className="h-4 w-4 shrink-0 text-[#CA8A04]" />
          <span>Sign in to continue to {destinationHint}.</span>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#DC2626]"
        >
          {error}
        </div>
      ) : null}

      {!mfaRequired ? (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="pathline-identifier" className="block text-xs font-semibold text-[#344054]">
              Email Address or Mobile Number
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
              <input
                id="pathline-identifier"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="name@example.com or 9876543210"
                className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] pl-10 pr-3.5 text-sm text-[#101828] placeholder:text-[#98A2B3] focus:border-[#FACC15] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FACC15]/25"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pathline-password" className="block text-xs font-semibold text-[#344054]">
              Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
              <input
                id="pathline-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] pl-10 pr-10 text-sm text-[#101828] placeholder:text-[#98A2B3] focus:border-[#FACC15] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FACC15]/25"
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
                className="h-4 w-4 rounded border-[#D0D5DD] text-[#FACC15] focus:ring-[#FACC15]"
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
            className="mt-1 flex h-11 w-full items-center justify-center rounded-xl bg-[#FACC15] px-5 text-sm font-bold text-[#101828] shadow-sm transition-all hover:bg-[#EAB308] hover:shadow-[0_6px_20px_rgba(250,204,21,0.35)] disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Login'}
          </button>

          {onRegisterClick ? (
            <p className="pt-1 text-center text-xs text-[#667085]">
              New patient on Pathline?{' '}
              <button
                type="button"
                onClick={onRegisterClick}
                className="font-bold text-[#101828] underline decoration-[#FACC15] decoration-2 underline-offset-4 hover:text-[#A16207]"
              >
                Create Patient Account
              </button>
            </p>
          ) : null}
        </form>
      ) : (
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
              className="mt-1.5 h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] px-3.5 text-center font-mono text-lg font-bold tracking-[0.3em] text-[#101828] focus:border-[#FACC15] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex h-11 w-full items-center justify-center rounded-xl bg-[#FACC15] px-5 text-sm font-bold text-[#101828] shadow-sm transition-all hover:bg-[#EAB308] disabled:opacity-60"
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
      )}
    </div>
  );
};
