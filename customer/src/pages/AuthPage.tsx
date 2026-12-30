import {SiteStrip} from '../features/admin/Published';
import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Lock, Mail, Phone, ShieldCheck, User } from 'lucide-react';
import { toast } from 'sonner';
import { UnifiedLoginForm } from '@pathline/shared-ui';
import { validateSafeRedirectPath } from '@pathline/api-client';
import type { AuthUserSummary } from '@pathline/shared-types';
import { BrandMark,SuperLogo } from '../components/common/BrandMark';
import { useAuthStore } from '../stores/authStore';
import { marketplaceService } from '../services/marketplaceService';
import { getPortalOrigin, isTrustedPortalRedirectUri } from '../config/portals';
import authIllustrationImg from '../assets/illustrations/auth-portal-hero.webp';

type AuthMode = 'login' | 'register' | 'forgot-password' | 'reset-password' | 'accept-invitation';

export const AuthPage: React.FC<{ mode: AuthMode }> = ({ mode }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const setSession = useAuthStore((s) => s.setSession);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const storedUser = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);

  const stateFrom = (location.state as { from?: string } | null)?.from;
  const rawRedirect = searchParams.get('redirect') || stateFrom || null;
  const safeRedirectCandidate = validateSafeRedirectPath(rawRedirect, '/');
  const isAuthPagePath = (p: string) =>
    /^\/(?:login|register|forgot-password|reset-password)(?:[/?#]|$)/.test(p);
  const safeRedirect = isAuthPagePath(safeRedirectCandidate) ? '/' : safeRedirectCandidate;
  const redirectQuery =
    rawRedirect && safeRedirect !== '/' ? `?redirect=${encodeURIComponent(safeRedirect)}` : '';

  const pkceRedirectUri = searchParams.get('redirect_uri');
  const pkceChallenge = searchParams.get('code_challenge');
  const pkceNext = searchParams.get('next');
  const silentPrompt = searchParams.get('prompt') === 'none';

  // Pending MFA challenge token
  const [mfaToken, setMfaToken] = useState<string | null>(null);

  const [phone, setPhone] = useState('');
  const [regStep, setRegStep] = useState<'MOBILE' | 'OTP' | 'DETAILS'>('MOBILE');
  const [regOtpCode, setRegOtpCode] = useState('');
  const [regVerificationToken, setRegVerificationToken] = useState<string | null>(null);
  const [regResendIn, setRegResendIn] = useState(0);

  useEffect(() => {
    if (regResendIn <= 0) return;
    const timer = window.setTimeout(() => setRegResendIn((v) => Math.max(0, v - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [regResendIn]);

  // Registration & Recovery state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [dateOfBirth, setDateOfBirth] = useState(''); // Displayed in DD/MM/YYYY format

  const computedAge = useMemo(() => {
    const match = dateOfBirth.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!match) return null;
    const dd = Number(match[1]);
    const mm = Number(match[2]);
    const yyyy = Number(match[3]);
    if (yyyy < 1900 || mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
    const dobDate = new Date(Date.UTC(yyyy, mm - 1, dd));
    if (dobDate.getUTCFullYear() !== yyyy || dobDate.getUTCMonth() !== mm - 1 || dobDate.getUTCDate() !== dd) return null;
    const now = new Date();
    let age = now.getUTCFullYear() - yyyy;
    const mDiff = now.getUTCMonth() - (mm - 1);
    if (mDiff < 0 || (mDiff === 0 && now.getUTCDate() < dd)) age -= 1;
    return age >= 0 && age <= 130 ? age : null;
  }, [dateOfBirth]);

  const formatDobInput = (raw: string): string => {
    const digits = raw.replace(/\D/g, '').slice(0, 8);
    if (digits.length <= 2) return digits;
    if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
  };

  const parseDobToIso = (dmy: string): string | null => {
    const match = dmy.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!match) return null;
    const dd = Number(match[1]);
    const mm = Number(match[2]);
    const yyyy = Number(match[3]);
    if (yyyy < 1900 || mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
    const dt = new Date(Date.UTC(yyyy, mm - 1, dd));
    if (dt.getUTCFullYear() !== yyyy || dt.getUTCMonth() !== mm - 1 || dt.getUTCDate() !== dd) {
      return null;
    }
    return `${String(yyyy).padStart(4, '0')}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  };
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
        allowedSections: user.allowedSections,
        staffType: user.staffType,
        dashboardPath: user.dashboardPath,
      },
      issuedAccessToken,
    );

    if (user.portalScope === 'customer') {
      toast.success('Signed in securely.');
      navigate(safeRedirect, { replace: true });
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

  const handleSendLoginOtp = async (identifier: string) => {
    return marketplaceService.sendUnifiedLoginOtp(identifier);
  };

  const handleVerifyLoginOtp = async (payload: {
    identifier: string;
    code: string;
    rememberMe: boolean;
  }) => {
    const result = await marketplaceService.verifyUnifiedLoginOtp(payload);
    await completeAuthenticatedRouting(result.user, result.accessToken);
  };

  const handleSendRegisterOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    if (!/^[6-9]\d{9}$/.test(phone.trim())) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setWorking(true);
    try {
      await marketplaceService.sendRegisterOtp(phone.trim());
      setRegStep('OTP');
      setRegOtpCode('');
      setRegVerificationToken(null);
      setRegResendIn(60);
      toast.success(`OTP sent to +91 ${phone.trim()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send OTP. Please try again.');
    } finally {
      setWorking(false);
    }
  };

  const handleConfirmRegisterOtpStep = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleaned = regOtpCode.replace(/\D/g, '');
    if (cleaned.length !== 6) {
      setError('Enter the 6-digit OTP sent to your mobile number.');
      return;
    }
    setWorking(true);
    try {
      const res = await marketplaceService.verifyRegisterOtp(phone.trim(), cleaned);
      setRegOtpCode(cleaned);
      setRegVerificationToken(res.verificationToken);
      setRegStep('DETAILS');
      toast.success('Mobile number verified! Complete your profile details.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Incorrect verification code.');
    } finally {
      setWorking(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^[6-9]\d{9}$/.test(phone.trim())) {
      setError('Enter a valid 10-digit Indian mobile number.');
      setRegStep('MOBILE');
      return;
    }
    if (!regVerificationToken && regOtpCode.replace(/\D/g, '').length !== 6) {
      setError('Verify your mobile number with the 6-digit OTP first.');
      setRegStep('OTP');
      return;
    }
    if (fullName.trim().length < 2) {
      setError('Enter your full name.');
      return;
    }
    if (!email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (!dateOfBirth.trim()) {
      setError('Date of Birth (and Age) is required.');
      return;
    }
    const parsedDob = parseDobToIso(dateOfBirth);
    if (!parsedDob) {
      setError('Enter Date of Birth in DD/MM/YYYY format (e.g. 20/12/2000).');
      return;
    }
    if (new Date(`${parsedDob}T00:00:00.000Z`).getTime() > Date.now()) {
      setError('Date of birth cannot be in the future.');
      return;
    }
    const isoDob: string = parsedDob;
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
      const result = await marketplaceService.registerPatientAccount({
        verificationToken: regVerificationToken || undefined,
        code: regVerificationToken ? undefined : regOtpCode.trim(),
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        dateOfBirth: isoDob,
        gender,
      });
      await completeAuthenticatedRouting(result.user, result.accessToken);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to register patient account.';
      setError(msg);
      if (/otp|code|expired|invalid/i.test(msg)) {
        setRegStep('OTP');
      }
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

  const destinationLabel =
    safeRedirect.includes('/reports')
      ? 'My Reports'
      : safeRedirect.includes('/bookings')
        ? 'My Bookings'
        : null;

  return (
    <div className="flex h-dvh w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#FDEC00] via-[#FDE047] to-[#FFE885] px-3 py-3 sm:px-6 sm:py-4">
      <div className="flex max-h-full w-full max-w-[1040px] flex-col justify-between overflow-y-auto rounded-[24px] bg-white px-5 py-4 shadow-[0_24px_60px_rgba(16,24,40,0.14)] sm:px-8 sm:py-5 lg:px-10 lg:py-6">
        <div className="flex shrink-0 items-center justify-between gap-4">
          {safeRedirect?.startsWith('/super-admin')?<SuperLogo size="auth"/>:<BrandMark darkText size="auth" />}
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FFFCF2] px-3 py-1 text-xs font-bold text-[#344054] transition-colors hover:border-[#FDEC00] hover:text-[#101828]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </Link>
        </div>{mode==='register'&&<SiteStrip footer/>}

        <div className="mt-3 grid grid-cols-1 items-center gap-5 lg:mt-4 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            {mode === 'login' ? (
              <UnifiedLoginForm
                onLogin={handleUnifiedLogin}
                onSendLoginOtp={handleSendLoginOtp}
                onVerifyLoginOtp={handleVerifyLoginOtp}
                onVerifyMfa={handleVerifyMfa}
                onForgotPasswordClick={() => navigate(`/forgot-password${redirectQuery}`)}
                onRegisterClick={() => navigate(`/register${redirectQuery}`)}
                destinationHint={destinationLabel}
              />
            ) : null}

            {mode === 'register' ? (
              <div className="space-y-3">
                <div>
                  <h1 className="text-xl font-extrabold text-[#101828] sm:text-2xl">
                    Create Patient Account
                  </h1>
                  <p className="mt-0.5 text-xs text-[#667085]">
                    {regStep === 'MOBILE'
                      ? 'Step 1 of 3 — Verify your mobile number with an SMS OTP.'
                      : regStep === 'OTP'
                        ? `Step 2 of 3 — Enter the 6-digit OTP sent to +91 ${phone}.`
                        : 'Step 3 of 3 — Complete your profile details to create your account.'}
                  </p>
                </div>

                {/* 3-step visual progress bar */}
                <div className="grid grid-cols-3 gap-1.5 text-[10px] font-bold">
                  {[
                    { key: 'MOBILE', label: '1. Mobile' },
                    { key: 'OTP', label: '2. Verify OTP' },
                    { key: 'DETAILS', label: '3. Details' },
                  ].map((item, idx) => {
                    const stepIndex = regStep === 'MOBILE' ? 0 : regStep === 'OTP' ? 1 : 2;
                    const active = idx === stepIndex;
                    const done = idx < stepIndex;
                    return (
                      <div
                        key={item.key}
                        className={`rounded-lg px-2 py-1 text-center transition ${
                          active
                            ? 'bg-[#22C55E] text-white'
                            : done
                              ? 'bg-[#DCFCE7] text-[#15803D]'
                              : 'bg-[#F2F4F7] text-[#667085]'
                        }`}
                      >
                        {done ? '✓ ' : ''}
                        {item.label}
                      </div>
                    );
                  })}
                </div>

                {error ? (
                  <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#DC2626]">
                    {error}
                  </div>
                ) : null}

                {regStep === 'MOBILE' ? (
                  <form onSubmit={handleSendRegisterOtp} className="space-y-3">
                    <div>
                      <label htmlFor="reg-phone-step1" className="block text-[11px] font-semibold text-[#344054]">
                        Mobile Number
                      </label>
                      <div className="relative mt-1 flex items-center">
                        <span className="inline-flex h-10 items-center rounded-l-xl border border-r-0 border-[#E5E7EB] bg-[#F8FAFC] px-3 text-xs font-bold text-[#344054]">
                          +91
                        </span>
                        <input
                          id="reg-phone-step1"
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          autoFocus
                          value={phone}
                          onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="Enter 10-digit mobile number"
                          className="h-10 w-full rounded-r-xl border border-[#E5E7EB] bg-[#FFFCF2] px-3 text-sm font-semibold text-[#101828] focus:border-[#FDEC00] focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={working || phone.length !== 10}
                      className="h-10 w-full rounded-xl bg-[#22C55E] text-sm font-extrabold text-white shadow-sm transition hover:bg-[#16A34A] disabled:opacity-50"
                    >
                      {working ? 'Sending OTP...' : 'Send OTP'}
                    </button>
                    <p className="text-center text-xs text-[#667085]">
                      Already registered?{' '}
                      <Link to={`/login${redirectQuery}`} className="font-bold text-[#101828] underline">
                        Back to Login
                      </Link>
                    </p>
                  </form>
                ) : null}

                {regStep === 'OTP' ? (
                  <form onSubmit={handleConfirmRegisterOtpStep} className="space-y-3">
                    <div className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] px-3 py-2 text-xs">
                      <span className="font-semibold text-[#344054]">
                        OTP sent to <strong className="text-[#101828]">+91 {phone}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setRegStep('MOBILE');
                        }}
                        className="font-bold text-[#F97316] hover:underline"
                      >
                        Change
                      </button>
                    </div>
                    <div>
                      <label htmlFor="reg-otp-code" className="block text-[11px] font-semibold text-[#344054]">
                        Enter 6-Digit OTP
                      </label>
                      <input
                        id="reg-otp-code"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        autoFocus
                        value={regOtpCode}
                        onChange={(e) => setRegOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="••••••"
                        className="mt-1 h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] px-4 text-center text-lg font-extrabold tracking-[0.45em] text-[#101828] focus:border-[#22C55E] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={working || regOtpCode.length !== 6}
                      className="h-10 w-full rounded-xl bg-[#22C55E] text-sm font-extrabold text-white shadow-sm transition hover:bg-[#16A34A] disabled:opacity-50"
                    >
                      Continue to Details
                    </button>
                    <div className="flex items-center justify-between text-xs text-[#667085]">
                      <button
                        type="button"
                        disabled={regResendIn > 0 || working}
                        onClick={() => void handleSendRegisterOtp()}
                        className="font-bold text-[#101828] hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {regResendIn > 0 ? `Resend OTP in ${regResendIn}s` : 'Resend OTP'}
                      </button>
                      <Link to={`/login${redirectQuery}`} className="font-bold text-[#101828] underline">
                        Back to Login
                      </Link>
                    </div>
                  </form>
                ) : null}

                {regStep === 'DETAILS' ? (
                  <form onSubmit={handleRegister} className="space-y-2">
                    <div className="flex items-center justify-between rounded-xl border border-[#BBF7D0] bg-[#ECFDF5] px-3 py-1.5 text-[11px] font-semibold text-[#15803D]">
                      <span>Verified mobile: +91 {phone}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setRegStep('OTP');
                        }}
                        className="underline"
                      >
                        Edit OTP
                      </button>
                    </div>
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
                          className="h-9 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] pl-9 pr-3 text-xs text-[#101828] focus:border-[#FDEC00] focus:bg-white focus:outline-none sm:text-sm"
                        />
                      </div>
                    </div>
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
                          className="h-9 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] pl-9 pr-2.5 text-xs text-[#101828] focus:border-[#FDEC00] focus:bg-white focus:outline-none sm:text-sm"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-5">
                        <label htmlFor="reg-dob" className="block text-[11px] font-semibold text-[#344054]">
                          DOB (DD/MM/YYYY) *
                        </label>
                        <div className="relative mt-0.5 flex items-center">
                          <input
                            id="reg-dob"
                            required
                            type="text"
                            inputMode="numeric"
                            maxLength={10}
                            placeholder="DD/MM/YYYY"
                            value={dateOfBirth}
                            onChange={(e) => setDateOfBirth(formatDobInput(e.target.value))}
                            className="h-9 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] pl-2.5 pr-8 text-xs text-[#101828] focus:border-[#FDEC00] focus:bg-white focus:outline-none sm:text-sm"
                          />
                          <input
                            type="date"
                            aria-label="Pick Date of Birth"
                            max={new Date().toISOString().slice(0, 10)}
                            onChange={(e) => {
                              const v = e.target.value;
                              if (v && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
                                const [y, m, d] = v.split('-');
                                setDateOfBirth(`${d}/${m}/${y}`);
                              }
                            }}
                            className="absolute right-1 h-6 w-6 cursor-pointer opacity-70"
                            title="Pick date from calendar"
                          />
                        </div>
                      </div>
                      <div className="col-span-3">
                        <label htmlFor="reg-age" className="block text-[11px] font-semibold text-[#344054]">
                          Age *
                        </label>
                        <input
                          id="reg-age"
                          type="text"
                          readOnly
                          value={computedAge !== null ? `${computedAge} yrs` : ''}
                          placeholder="Auto"
                          className="mt-0.5 h-9 w-full rounded-xl border border-[#E5E7EB] bg-[#F2F4F7] px-2 text-center text-xs font-bold text-[#101828]"
                        />
                      </div>
                      <div className="col-span-4">
                        <label htmlFor="reg-gender" className="block text-[11px] font-semibold text-[#344054]">
                          Gender
                        </label>
                        <select
                          id="reg-gender"
                          value={gender}
                          onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')}
                          className="mt-0.5 h-9 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] px-2 text-xs text-[#101828] focus:border-[#FDEC00] focus:bg-white focus:outline-none sm:text-sm"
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
                            className="h-9 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] pl-9 pr-8 text-xs text-[#101828] focus:border-[#FDEC00] focus:bg-white focus:outline-none sm:text-sm"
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
                          className="mt-0.5 h-9 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] px-2.5 text-xs text-[#101828] focus:border-[#FDEC00] focus:bg-white focus:outline-none sm:text-sm"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={working}
                      className="h-10 w-full rounded-xl bg-[#FDEC00] text-sm font-bold text-[#101828] shadow-sm hover:bg-[#FFD000] disabled:opacity-60"
                    >
                      {working ? 'Creating Account...' : 'Create Patient Account'}
                    </button>
                    <p className="text-center text-xs text-[#667085]">
                      Already registered?{' '}
                      <Link to={`/login${redirectQuery}`} className="font-bold text-[#101828] underline">
                        Back to Login
                      </Link>
                    </p>
                  </form>
                ) : null}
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
                      className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#FFFCF2] px-3.5 text-sm text-[#101828] focus:border-[#FDEC00] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={working}
                      className="h-11 w-full rounded-xl bg-[#FDEC00] text-sm font-bold text-[#101828] hover:bg-[#FDEC00]"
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
                    className="h-11 w-full rounded-xl bg-[#FDEC00] text-sm font-bold text-[#101828] hover:bg-[#FDEC00]"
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
