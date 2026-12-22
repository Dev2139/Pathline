import React, { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Lock, Mail, Phone, ShieldCheck, User } from 'lucide-react';
import { toast } from 'sonner';
import { UnifiedLoginForm } from '@pathline/shared-ui';
import { validateSafeRedirectPath } from '@pathline/api-client';
import type { AuthUserSummary } from '@pathline/shared-types';
import { BrandMark } from '../components/common/BrandMark';
import { useAuthStore } from '../stores/authStore';
import { marketplaceService } from '../services/marketplaceService';
import { getPortalOrigin, isTrustedPortalRedirectUri } from '../config/portals';
import authIllustrationImg from '../assets/illustrations/auth-portal-hero.jpg';

type AuthMode = 'login' | 'register' | 'forgot-password' | 'reset-password' | 'accept-invitation';

export const AuthPage: React.FC<{ mode: AuthMode }> = ({ mode }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setSession = useAuthStore((s) => s.setSession);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const storedUser = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);

  const rawRedirect = searchParams.get('redirect');
  const safeRedirect = validateSafeRedirectPath(rawRedirect, '/account');
  const redirectQuery = rawRedirect ? `?redirect=${encodeURIComponent(safeRedirect)}` : '';

  const pkceRedirectUri = searchParams.get('redirect_uri');
  const pkceChallenge = searchParams.get('code_challenge');
  const pkceNext = searchParams.get('next');
  const silentPrompt = searchParams.get('prompt') === 'none';

  // Pending MFA challenge token
  const [mfaToken, setMfaToken] = useState<string | null>(null);

  // Patient OTP fallback toggle (preserved for existing mobile-OTP convenience)
  const [useMobileOtp, setUseMobileOtp] = useState(false);
  const [phone, setPhone] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState(Array<string>(6).fill(''));
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [resendSeconds, setResendSeconds] = useState(0);

  // Registration & Recovery state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Female');
  const [recoveryIdentifier, setRecoveryIdentifier] = useState('');
  const [recoverySent, setRecoverySent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  const completeAuthenticatedRouting = async (
    user: AuthUserSummary,
    issuedAccessToken?: string | null,
  ) => {
    // Handle OIDC PKCE cross-portal authorization code redirect if initiated from another Pathline app
    if (pkceRedirectUri && pkceChallenge && isTrustedPortalRedirectUri(pkceRedirectUri)) {
      try {
        const pkce = await marketplaceService.issuePkceCode(
          { codeChallenge: pkceChallenge, redirectUri: pkceRedirectUri },
          issuedAccessToken,
        );
        const dest = new URL(pkceRedirectUri);
        dest.searchParams.set('code', pkce.code);
        dest.searchParams.set('next', pkceNext || user.dashboardPath);
        window.location.replace(dest.toString());
        return;
      } catch {
        // Fallback to standard workspace routing below
      }
    }

    // Persist session locally if user holds customer access or initiated from unified portal
    setSession(
      {
        id: user.portalScope === 'customer' ? (user.customerAccountId ?? user.id) : user.id,
        name: user.fullName || 'User',
        phone: user.phone ?? '',
        email: user.email || undefined,
        role: user.role,
        canonicalRole: user.canonicalRole,
        portalScope: user.portalScope,
        portalScopes: user.portalScopes,
        permissions: user.permissions,
        customerAccountId: user.customerAccountId,
        laboratoryId: user.laboratoryId,
        collectionAgentId: user.collectionAgentId,
        assignedStates: user.assignedStates,
        dashboardPath: user.dashboardPath,
      },
      issuedAccessToken,
    );

    if (user.portalScope === 'customer') {
      toast.success('Signed in securely.');
      navigate(rawRedirect ? safeRedirect : '/account', { replace: true });
      return;
    }

    // Cross-portal SSO bounce into the authorized workspace application
    const targetOrigin = getPortalOrigin(user.portalScope);
    if (targetOrigin === window.location.origin) {
      navigate(user.dashboardPath, { replace: true });
      return;
    }

    const ssoUrl = new URL('/auth/sso', targetOrigin);
    ssoUrl.searchParams.set('next', user.dashboardPath);
    window.location.replace(ssoUrl.toString());
  };

  // Handle silent PKCE handoff when user already has an active unified session
  useEffect(() => {
    if (
      mode === 'login' &&
      pkceRedirectUri &&
      pkceChallenge &&
      isTrustedPortalRedirectUri(pkceRedirectUri) &&
      (silentPrompt || (isAuthenticated && accessToken))
    ) {
      let active = true;
      void marketplaceService
        .getUnifiedMe()
        .then(async ({ user }) => {
          if (!active) return;
          const pkce = await marketplaceService.issuePkceCode(
            { codeChallenge: pkceChallenge, redirectUri: pkceRedirectUri },
            accessToken,
          );
          const dest = new URL(pkceRedirectUri);
          dest.searchParams.set('code', pkce.code);
          dest.searchParams.set('next', pkceNext || user.dashboardPath);
          window.location.replace(dest.toString());
        })
        .catch(() => {
          // User not signed in silently — stay on /login form
        });
      return () => {
        active = false;
      };
    }
    return undefined;
  }, [accessToken, isAuthenticated, mode, pkceChallenge, pkceNext, pkceRedirectUri, silentPrompt]);

  useEffect(() => {
    setOtpSent(false);
    setOtp(Array<string>(6).fill(''));
  }, [mode, phone]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const t = setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendSeconds]);

  // Redirect already authenticated users unless completing a PKCE cross-portal redirect
  if (isAuthenticated && storedUser && mode === 'login' && !pkceRedirectUri) {
    if (!storedUser.portalScope || storedUser.portalScope === 'customer') {
      return <Navigate to={safeRedirect} replace />;
    }
    const targetPath =
      storedUser.dashboardPath ||
      (storedUser.portalScope === 'super-admin'
        ? '/super-admin/dashboard'
        : storedUser.portalScope === 'admin'
          ? `/admin/${storedUser.id}/dashboard`
          : storedUser.portalScope === 'laboratory'
            ? `/laboratory/${storedUser.laboratoryId ?? storedUser.id}/dashboard`
            : `/collection/${storedUser.collectionAgentId ?? storedUser.id}/dashboard`);
    const targetOrigin = getPortalOrigin(storedUser.portalScope);
    if (typeof window !== 'undefined' && targetOrigin !== window.location.origin) {
      const ssoUrl = new URL('/auth/sso', targetOrigin);
      ssoUrl.searchParams.set('next', targetPath);
      window.location.replace(ssoUrl.toString());
      return null;
    }
    return <Navigate to={targetPath} replace />;
  }

  const handleUnifiedLogin = async (payload: {
    identifier: string;
    password: string;
    rememberMe: boolean;
  }) => {
    const result = await marketplaceService.unifiedLogin(payload);
    if (result.mfaRequired && result.mfaToken) {
      setMfaToken(result.mfaToken);
      return { mfaRequired: true, maskedHint: result.maskedHint };
    }
    if (result.user && result.accessToken) {
      await completeAuthenticatedRouting(result.user, result.accessToken);
    }
    return { mfaRequired: false };
  };

  const handleVerifyMfa = async (code: string, rememberMe: boolean) => {
    if (!mfaToken) throw new Error('MFA challenge expired. Sign in again.');
    const result = await marketplaceService.verifyUnifiedMfa({ mfaToken, code, rememberMe });
    await completeAuthenticatedRouting(result.user, result.accessToken);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) {
      setError('Enter your full name.');
      return;
    }
    if (!email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(phone.trim())) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError('Password must be at least 8 characters and include a letter and number.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setWorking(true);
    try {
      if (!otpSent) {
        await handleRequestOtp();
        return;
      }
      const result = await marketplaceService.registerPatientAccount({
        code: otp.join(''),
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        dateOfBirth: dateOfBirth || undefined,
        gender,
      });
      await completeAuthenticatedRouting(result.user, result.accessToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register patient account.');
    } finally {
      setWorking(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!recoveryIdentifier.trim()) {
      setError('Enter your registered email address or mobile number.');
      return;
    }
    setWorking(true);
    try {
      await marketplaceService.forgotPassword(recoveryIdentifier.trim());
      setRecoverySent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process recovery request.');
    } finally {
      setWorking(false);
    }
  };

  const handleResetOrInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const token = searchParams.get('token') ?? '';
    if (!token) {
      setError('Verification token is missing from the URL.');
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError('Password must be at least 8 characters with letters and numbers.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setWorking(true);
    try {
      if (mode === 'reset-password') {
        await marketplaceService.resetPassword({ token, newPassword: password });
        toast.success('Password updated cleanly. Sign in with your new password.');
        navigate('/login', { replace: true });
      } else {
        const res = await marketplaceService.acceptInvitation({
          token,
          fullName: fullName.trim() || undefined,
          password,
        });
        await completeAuthenticatedRouting(res.user, res.accessToken);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete request.');
    } finally {
      setWorking(false);
    }
  };

  const handleRequestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    if (!/^[6-9]\d{9}$/.test(phone.trim())) {
      setError(
        'Enter a valid 10-digit Indian mobile number.',
      );
      return;
    }
    setWorking(true);
    try {
      const result = await marketplaceService.requestCustomerOtp(phone.trim(), mode === 'register' ? 'register' : 'login', otpSent);
      setOtpSent(true);
      setResendSeconds(result.resendInSeconds);
      setOtp(Array<string>(6).fill(''));
      window.setTimeout(() => otpRefs.current[0]?.focus(), 0);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to send OTP.');
    } finally {
      setWorking(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const code = otp.join('');
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit OTP.');
      return;
    }
    setWorking(true);
    try {
      const authResult = await marketplaceService.verifyCustomerOtp(phone.trim(), code);
      setSession(
        {
          id: authResult.customer.id,
          name: authResult.customer.fullName || 'Customer',
          phone: authResult.customer.phone,
          email: authResult.customer.email || undefined,
          portalScope: 'customer',
          canonicalRole: 'PATIENT',
        },
        authResult.accessToken,
      );
      toast.success('Signed in securely.');
      navigate(safeRedirect, { replace: true });
    } catch (verifyError) {
      setError(verifyError instanceof Error ? verifyError.message : 'Unable to verify OTP.');
    } finally {
      setWorking(false);
    }
  };

  const handleOtpInput = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    setOtp((current) => current.map((item, position) => (position === index ? digit : item)));
    if (digit && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const resendButton = (
    <button type="button" className="text-sm font-semibold text-[#946200] disabled:text-slate-500"
      disabled={working || resendSeconds > 0} onClick={() => void handleRequestOtp()}>
      {resendSeconds > 0 ? 'Resend in ' + resendSeconds + 's' : 'Resend OTP'}
    </button>
  );

  const destinationLabel =
    safeRedirect.includes('/reports')
      ? 'My Reports'
      : safeRedirect.includes('/bookings')
        ? 'My Bookings'
        : null;

  return (
    <div className="flex h-dvh w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#FACC15] via-[#FDE047] to-[#FFE885] px-3 py-3 sm:px-6 sm:py-4">
      <div className="flex max-h-full w-full max-w-[1040px] flex-col justify-between overflow-y-auto rounded-[24px] bg-white px-5 py-4 shadow-[0_24px_60px_rgba(16,24,40,0.14)] sm:px-8 sm:py-5 lg:px-10 lg:py-6">
        <div className="flex shrink-0 items-center justify-between gap-4">
          <BrandMark darkText />
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FFFCF2] px-3 py-1 text-xs font-bold text-[#344054] transition-colors hover:border-[#FACC15] hover:text-[#101828]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </Link>
        </div>

        <div className="mt-3 grid grid-cols-1 items-center gap-5 lg:mt-4 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            {mode === 'login' && !useMobileOtp ? (
              <>
                <UnifiedLoginForm
                  onLogin={handleUnifiedLogin}
                  onVerifyMfa={handleVerifyMfa}
                  onForgotPasswordClick={() => navigate(`/forgot-password${redirectQuery}`)}
                  onRegisterClick={() => navigate(`/register${redirectQuery}`)}
                  destinationHint={destinationLabel}
                />
                <div className="mt-2.5 border-t border-[#F2F4F7] pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => setUseMobileOtp(true)}
                    className="text-xs font-semibold text-[#667085] hover:text-[#101828] hover:underline"
                  >
                    Patient quick sign-in with Mobile OTP instead
                  </button>
                </div>
              </>
            ) : null}

            {mode === 'login' && useMobileOtp ? (
              <div className="space-y-4">
                <div>
                  <h1 className="text-2xl font-extrabold text-[#101828]">Patient OTP Sign-In</h1>
                  <p className="mt-1 text-xs text-[#667085]">
                    Verify your 10-digit mobile number with a one-time SMS code.
                  </p>
                </div>
                {error ? (
                  <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#DC2626]">
                    {error}
                  </div>
                ) : null}
                {!otpSent ? (
                  <form onSubmit={handleRequestOtp} className="space-y-3.5">
                    <div>
                      <label htmlFor="otp-mobile" className="block text-xs font-semibold text-[#344054]">
                        Mobile Number
                      </label>
                      <div className="relative mt-1.5">
                        <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                        <input
                          id="otp-mobile"
                          type="tel"
                          maxLength={10}
                          value={phone}
                          onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                          placeholder="10-digit Indian mobile number"
                          className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] pl-10 pr-3 text-sm text-[#101828] focus:border-[#FACC15] focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={working}
                      className="h-11 w-full rounded-xl bg-[#FACC15] text-sm font-bold text-[#101828] hover:bg-[#EAB308] disabled:opacity-60"
                    >
                      {working ? 'Sending OTP...' : 'Send OTP'}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div className="flex justify-between gap-1.5">
                      {otp.map((digit, index) => (
                        <input
                          key={index}
                          ref={(el) => {
                            otpRefs.current[index] = el;
                          }}
                          value={digit}
                          onChange={(e) => handleOtpInput(index, e.target.value)}
                          maxLength={1}
                          inputMode="numeric"
                          className="h-11 w-10 rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] text-center text-base font-bold text-[#101828] focus:border-[#FACC15] focus:bg-white focus:outline-none"
                        />
                      ))}
                    </div>
                    {resendButton}
                    <button type="button" className="ml-3 text-sm" onClick={() => setOtpSent(false)}>Change number</button>
                    <button
                      type="submit"
                      disabled={working}
                      className="h-11 w-full rounded-xl bg-[#FACC15] text-sm font-bold text-[#101828] hover:bg-[#EAB308]"
                    >
                      {working ? 'Verifying...' : 'Verify & Sign In'}
                    </button>
                  </form>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setUseMobileOtp(false);
                    setError(null);
                  }}
                  className="text-xs font-bold text-[#A16207] hover:underline"
                >
                  Back to Password Login
                </button>
              </div>
            ) : null}

            {mode === 'register' ? (
              <div className="space-y-2.5">
                <div>
                  <h1 className="text-xl font-extrabold text-[#101828] sm:text-2xl">
                    Create Patient Account
                  </h1>
                  <p className="mt-0.5 text-xs text-[#667085]">
                    Register to book diagnostic tests, compare labs, and access verified reports.
                  </p>
                </div>
                {error ? (
                  <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#DC2626]">
                    {error}
                  </div>
                ) : null}
                <form onSubmit={handleRegister} className="space-y-2">
                  <div>
                    <label htmlFor="reg-name" className="block text-[11px] font-semibold text-[#344054]">
                      Full Name
                    </label>
                    <div className="relative mt-0.5">
                      <User className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
                      <input
                        id="reg-name"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Enter your full name"
                        className="h-9 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] pl-9 pr-3 text-xs text-[#101828] focus:border-[#FACC15] focus:bg-white focus:outline-none sm:text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="reg-email" className="block text-[11px] font-semibold text-[#344054]">
                        Email Address
                      </label>
                      <div className="relative mt-0.5">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
                        <input
                          id="reg-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="name@example.com"
                          className="h-9 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] pl-9 pr-2.5 text-xs text-[#101828] focus:border-[#FACC15] focus:bg-white focus:outline-none sm:text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="reg-phone" className="block text-[11px] font-semibold text-[#344054]">
                        Mobile Number
                      </label>
                      <div className="relative mt-0.5">
                        <Phone className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
                        <input
                          id="reg-phone"
                          type="tel"
                          maxLength={10}
                          value={phone}
                          onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                          placeholder="10-digit mobile"
                          className="h-9 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] pl-9 pr-2.5 text-xs text-[#101828] focus:border-[#FACC15] focus:bg-white focus:outline-none sm:text-sm"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="reg-dob" className="block text-[11px] font-semibold text-[#344054]">
                        Date of Birth
                      </label>
                      <input
                        id="reg-dob"
                        type="date"
                        max={new Date().toISOString().slice(0, 10)}
                        value={dateOfBirth}
                        onChange={(e) => setDateOfBirth(e.target.value)}
                        className="mt-0.5 h-9 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] px-2.5 text-xs text-[#101828] focus:border-[#FACC15] focus:bg-white focus:outline-none sm:text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-gender" className="block text-[11px] font-semibold text-[#344054]">
                        Gender
                      </label>
                      <select
                        id="reg-gender"
                        value={gender}
                        onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')}
                        className="mt-0.5 h-9 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] px-2.5 text-xs text-[#101828] focus:border-[#FACC15] focus:bg-white focus:outline-none sm:text-sm"
                      >
                        <option value="Female">Female</option>
                        <option value="Male">Male</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="reg-pass" className="block text-[11px] font-semibold text-[#344054]">
                        Password
                      </label>
                      <div className="relative mt-0.5">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
                        <input
                          id="reg-pass"
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Min 8 chars + number"
                          className="h-9 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] pl-9 pr-8 text-xs text-[#101828] focus:border-[#FACC15] focus:bg-white focus:outline-none sm:text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#667085]"
                        >
                          {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="reg-confirm" className="block text-[11px] font-semibold text-[#344054]">
                        Confirm Password
                      </label>
                      <input
                        id="reg-confirm"
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repeat password"
                        className="mt-0.5 h-9 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] px-2.5 text-xs text-[#101828] focus:border-[#FACC15] focus:bg-white focus:outline-none sm:text-sm"
                      />
                    </div>
                  </div>
                  {otpSent && <>
                    <label className="block text-xs font-semibold text-[#344054]">Verification code
                      <input autoComplete="one-time-code" required pattern="[0-9]{6}" maxLength={6} inputMode="numeric"
                        value={otp.join('')} onChange={event => setOtp(event.target.value.replace(/[^0-9]/g, '').split(''))}
                        className="mt-0.5 block h-9 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] px-3 text-sm" />
                    </label>
                    {resendButton}
                  </>}
                  <button
                    type="submit"
                    disabled={working}
                    className="h-10 w-full rounded-xl bg-[#FACC15] text-sm font-bold text-[#101828] shadow-sm hover:bg-[#EAB308] disabled:opacity-60"
                  >
                    {working ? 'Please wait...' : otpSent ? 'Create Patient Account' : 'Send OTP'}
                  </button>
                  <p className="text-center text-xs text-[#667085]">
                    Already registered?{' '}
                    <Link to={`/login${redirectQuery}`} className="font-bold text-[#101828] underline">
                      Back to Login
                    </Link>
                  </p>
                </form>
              </div>
            ) : null}

            {mode === 'forgot-password' ? (
              <div className="space-y-4">
                <div>
                  <h1 className="text-2xl font-extrabold text-[#101828]">Forgot Password</h1>
                  <p className="mt-1 text-xs text-[#667085]">
                    Enter your registered email address or mobile number to receive recovery
                    instructions.
                  </p>
                </div>
                {error ? (
                  <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#DC2626]">
                    {error}
                  </div>
                ) : null}
                {recoverySent ? (
                  <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-4 text-xs text-[#166534]">
                    If an active account matches your email or mobile number, password reset
                    instructions have been dispatched.
                  </div>
                ) : (
                  <form onSubmit={handleForgotSubmit} className="space-y-3.5">
                    <input
                      type="text"
                      value={recoveryIdentifier}
                      onChange={(e) => setRecoveryIdentifier(e.target.value)}
                      placeholder="Email address or 10-digit mobile number"
                      className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] px-3.5 text-sm text-[#101828] focus:border-[#FACC15] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={working}
                      className="h-11 w-full rounded-xl bg-[#FACC15] text-sm font-bold text-[#101828] hover:bg-[#EAB308]"
                    >
                      {working ? 'Sending...' : 'Send Reset Link'}
                    </button>
                  </form>
                )}
                <Link to="/login" className="block text-center text-xs font-bold text-[#A16207] hover:underline">
                  Return to Login
                </Link>
              </div>
            ) : null}

            {mode === 'reset-password' || mode === 'accept-invitation' ? (
              <div className="space-y-4">
                <div>
                  <h1 className="text-2xl font-extrabold text-[#101828]">
                    {mode === 'accept-invitation' ? 'Activate Your Account' : 'Set New Password'}
                  </h1>
                  <p className="mt-1 text-xs text-[#667085]">
                    {mode === 'accept-invitation'
                      ? 'Set your private password to activate your Pathline workspace access.'
                      : 'Choose a strong password containing at least 8 characters and a number.'}
                  </p>
                </div>
                {error ? (
                  <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#DC2626]">
                    {error}
                  </div>
                ) : null}
                <form onSubmit={handleResetOrInviteSubmit} className="space-y-3">
                  {mode === 'accept-invitation' ? (
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Full Name (optional update)"
                      className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] px-3 text-sm text-[#101828]"
                    />
                  ) : null}
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="New Password"
                    className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] px-3 text-sm text-[#101828]"
                  />
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm Password"
                    className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] px-3 text-sm text-[#101828]"
                  />
                  <button
                    type="submit"
                    disabled={working}
                    className="h-11 w-full rounded-xl bg-[#FACC15] text-sm font-bold text-[#101828] hover:bg-[#EAB308]"
                  >
                    {working
                      ? 'Saving...'
                      : mode === 'accept-invitation'
                        ? 'Activate & Enter Portal'
                        : 'Update Password'}
                  </button>
                </form>
              </div>
            ) : null}

            <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#667085]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#15803D]" />
              <span>
                Single Pathline identity security. Agree to{' '}
                <Link to="/terms" className="underline hover:text-[#101828]">
                  Terms
                </Link>{' '}
                &amp;{' '}
                <Link to="/privacy-policy" className="underline hover:text-[#101828]">
                  Privacy Policy
                </Link>
                .
              </span>
            </p>
          </div>

          <div className="hidden items-center justify-center lg:col-span-7 lg:flex">
            <img
              src={authIllustrationImg}
              alt="Pathline Diagnostics unified healthcare platform"
              className="max-h-[340px] w-full max-w-[460px] rounded-2xl object-contain"
            />
          </div>
        </div>

        <div className="mt-4 flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#F2F4F7] pt-3 text-[11px] text-[#667085]">
          <span>&copy; {new Date().getFullYear()} Pathline Diagnostics</span>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/partner/laboratory" className="font-semibold text-[#344054] hover:underline">
              Laboratory Partnership
            </Link>
            <Link to="/partner/collection" className="font-bold text-[#CA8A04] hover:underline">
              Become a Collection Partner
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
