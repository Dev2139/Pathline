import React, { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Phone, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { BrandMark } from '../components/common/BrandMark';
import { useAuthStore } from '../stores/authStore';
import { marketplaceService } from '../services/marketplaceService';
import authIllustrationImg from '../assets/illustrations/auth-portal-hero.jpg';

export const AuthPage: React.FC<{ mode: 'login' | 'register' | 'forgot-password' }> = ({
  mode,
}) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setSession = useAuthStore((s) => s.setSession);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const storedUser = useAuthStore((s) => s.user);

  const rawRedirect = searchParams.get('redirect');
  const safeRedirect =
    rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : '/account';
  const redirectQuery = rawRedirect ? `?redirect=${encodeURIComponent(safeRedirect)}` : '';

  const [phone, setPhone] = useState('');
  const [demoPhone, setDemoPhone] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Other');
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtp, setDemoOtp] = useState(false);
  const [otp, setOtp] = useState(Array<string>(6).fill(''));
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    let active = true;
    void marketplaceService
      .getCustomerOtpMode()
      .then((config) => {
        if (active && config.demoMode && config.demoPhone) {
          setDemoPhone(config.demoPhone);
          setPhone(config.demoPhone);
        }
      })
      .catch((configError: unknown) => {
        if (active) {
          setError(
            configError instanceof Error
              ? `Unable to load sign-in configuration: ${configError.message}`
              : 'Unable to load sign-in configuration.',
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const t = setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendSeconds]);

  // Keep already-authenticated returning users signed in automatically
  if (isAuthenticated && storedUser) {
    return <Navigate to={safeRedirect} replace />;
  }

  const handleRequestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    if (demoPhone ? phone !== demoPhone : !/^[6-9]\d{9}$/.test(phone.trim())) {
      setError(
        demoPhone
          ? 'Use the reserved demo account number.'
          : 'Enter a valid 10-digit Indian mobile number.',
      );
      return;
    }
    if (mode === 'register' && (fullName.trim().length < 2 || !dateOfBirth)) {
      setError('Enter your full name and date of birth.');
      return;
    }
    setWorking(true);
    try {
      const result = await marketplaceService.requestCustomerOtp(phone.trim());
      setOtpSent(true);
      setDemoOtp(result.demoMode);
      setResendSeconds(result.resendInSeconds);
      setOtp(Array<string>(6).fill(''));
      window.setTimeout(() => otpRefs.current[0]?.focus(), 0);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to send a verification code.',
      );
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
      let customer = authResult.customer;
      if (mode === 'register' && !customer.demoAccount) {
        try {
          customer = await marketplaceService.updateCustomerProfile({
            fullName: fullName.trim(),
            dateOfBirth,
            gender,
          });
        } catch (profileError) {
          toast.error(
            profileError instanceof Error
              ? `Signed in, but profile details were not saved: ${profileError.message}`
              : 'Signed in, but profile details were not saved.',
          );
        }
      }
      setSession(
        {
          id: customer.id,
          name: customer.fullName || 'Customer',
          phone: customer.phone,
          email: customer.email || undefined,
        },
        authResult.accessToken,
      );
      if (mode !== 'register' || customer.demoAccount || customer.fullName === fullName.trim()) {
        toast.success('Signed in securely. Your login is saved on this browser.');
      }
      navigate(safeRedirect, { replace: true });
    } catch (verifyError) {
      setError(verifyError instanceof Error ? verifyError.message : 'Unable to verify the code.');
    } finally {
      setWorking(false);
    }
  };

  const handleOtpInput = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    setOtp((current) => current.map((item, position) => (position === index ? digit : item)));
    if (digit && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpPaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    event.preventDefault();
    setOtp(Array.from({ length: 6 }, (_, index) => pasted[index] ?? ''));
    otpRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const headingMain =
    mode === 'register' ? 'Sign Up' : mode === 'forgot-password' ? 'Recover' : 'Sign In';
  const headingAccent =
    mode === 'register' ? 'as Patient' : mode === 'forgot-password' ? 'Account' : 'to Pathline';

  const destinationLabel =
    safeRedirect.includes('/reports')
      ? 'My Reports'
      : safeRedirect.includes('/bookings')
        ? 'My Bookings'
        : null;

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-gradient-to-br from-[#FACC15] via-[#FDE047] to-[#FFE885] px-4 py-6 sm:px-6 sm:py-10">
      <div className="w-full max-w-[1040px] rounded-[24px] bg-white p-6 shadow-[0_24px_60px_rgba(16,24,40,0.14)] sm:p-10 lg:px-14 lg:py-10">
        {/* Card Header: Logo + Home Back Link */}
        <div className="flex items-center justify-between gap-4">
          <BrandMark darkText />
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FFFCF2] px-3.5 py-1.5 text-xs font-bold text-[#344054] transition-colors hover:border-[#FACC15] hover:text-[#101828]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </Link>
        </div>

        {/* Main Two-Column Content */}
        <div className="mt-7 grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left Column: Form */}
          <div className="lg:col-span-5">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h1 className="font-heading text-3xl font-extrabold tracking-tight text-[#101828]">
                {headingMain}
              </h1>
              <span className="font-heading text-sm font-bold text-[#CA8A04]">
                {headingAccent}
              </span>
            </div>

            <p className="mt-2.5 text-xs leading-relaxed text-[#667085] sm:text-sm">
              {mode === 'forgot-password'
                ? 'Verify your registered mobile number with a one-time code to access your Pathline account.'
                : 'Sign in with your 10-digit mobile number to book diagnostic tests, view bookings, and download verified reports.'}
            </p>

            {destinationLabel ? (
              <div className="mt-3.5 inline-flex items-center gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs font-semibold text-[#92400E]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#CA8A04]" />
                <span>Sign in first to open {destinationLabel}. Your session stays saved.</span>
              </div>
            ) : null}

            {error ? (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#DC2626]"
              >
                {error}
              </div>
            ) : null}

            {!otpSent ? (
              <form onSubmit={handleRequestOtp} className="mt-5 space-y-3.5">
                {mode === 'register' ? (
                  <div>
                    <label
                      htmlFor="full-name"
                      className="block text-xs font-semibold text-[#344054]"
                    >
                      Full Name
                    </label>
                    <input
                      id="full-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter your full name"
                      className="mt-1.5 h-11 w-full rounded-[10px] border border-transparent bg-[#F3F4F6] px-3.5 text-sm text-[#101828] placeholder:text-[#98A2B3] transition-colors focus:border-[#FACC15] focus:bg-white focus:outline-none"
                    />
                  </div>
                ) : null}

                <div>
                  <label
                    htmlFor="mobile-number"
                    className="block text-xs font-semibold text-[#344054]"
                  >
                    Mobile Number
                  </label>
                  <div className="relative mt-1.5">
                    <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                    <input
                      id="mobile-number"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={phone}
                      readOnly={Boolean(demoPhone)}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                      placeholder="10-digit Indian mobile number"
                      className="h-11 w-full rounded-[10px] border border-transparent bg-[#F3F4F6] pl-10 pr-3.5 text-sm text-[#101828] placeholder:text-[#98A2B3] transition-colors focus:border-[#FACC15] focus:bg-white focus:outline-none"
                    />
                  </div>
                  {demoPhone ? (
                    <p className="mt-1.5 text-xs font-semibold text-[#A16207]">
                      Demo account active · Enter demo OTP 123456 on next step.
                    </p>
                  ) : (
                    <p className="mt-1.5 text-[11px] text-[#667085]">
                      A 6-digit one-time verification code will be sent via SMS.
                    </p>
                  )}
                </div>

                {mode === 'register' ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="date-of-birth"
                        className="block text-xs font-semibold text-[#344054]"
                      >
                        Date of Birth
                      </label>
                      <input
                        id="date-of-birth"
                        type="date"
                        max={new Date().toISOString().slice(0, 10)}
                        value={dateOfBirth}
                        onChange={(e) => setDateOfBirth(e.target.value)}
                        required
                        className="mt-1.5 h-11 w-full rounded-[10px] border border-transparent bg-[#F3F4F6] px-3 text-sm text-[#101828] transition-colors focus:border-[#FACC15] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="gender" className="block text-xs font-semibold text-[#344054]">
                        Gender
                      </label>
                      <select
                        id="gender"
                        value={gender}
                        onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')}
                        className="mt-1.5 h-11 w-full rounded-[10px] border border-transparent bg-[#F3F4F6] px-3 text-sm text-[#101828] transition-colors focus:border-[#FACC15] focus:bg-white focus:outline-none"
                      >
                        <option>Female</option>
                        <option>Male</option>
                        <option>Other</option>
                      </select>
                    </div>
                  </div>
                ) : null}

                {/* Bottom Action Row Matching Reference Layout */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="text-xs text-[#667085]">
                    {mode === 'login' ? (
                      <>
                        New here?{' '}
                        <Link
                          to={`/register${redirectQuery}`}
                          className="font-bold text-[#CA8A04] hover:underline"
                        >
                          Sign Up
                        </Link>
                      </>
                    ) : (
                      <>
                        Have an account?{' '}
                        <Link
                          to={`/login${redirectQuery}`}
                          className="font-bold text-[#CA8A04] hover:underline"
                        >
                          Sign In
                        </Link>
                      </>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={working}
                    className="inline-flex h-11 min-w-[136px] items-center justify-center rounded-[10px] bg-[#FACC15] px-6 text-sm font-bold text-[#101828] shadow-[0_6px_16px_rgba(250,204,21,0.32)] transition-colors hover:bg-[#EAB308] disabled:opacity-60"
                  >
                    {working ? 'Sending…' : mode === 'register' ? 'Register' : 'Send OTP'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
                <div className="flex items-center justify-between text-xs text-[#667085]">
                  <span>OTP sent to +91 {phone}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpSent(false);
                      setOtp(Array<string>(6).fill(''));
                    }}
                    className="font-bold text-[#CA8A04] hover:underline"
                  >
                    Change number
                  </button>
                </div>

                {demoOtp ? (
                  <p className="text-xs font-semibold text-[#A16207]">
                    Demo mode: enter 123456.
                  </p>
                ) : null}

                <div>
                  <label className="block text-xs font-semibold text-[#344054]">6-Digit OTP</label>
                  <div
                    className="mt-2 flex justify-between gap-1.5 sm:gap-2"
                    aria-label="Six-digit verification code"
                  >
                    {otp.map((digit, index) => (
                      <input
                        key={index}
                        ref={(element) => {
                          otpRefs.current[index] = element;
                        }}
                        value={digit}
                        onChange={(event) => handleOtpInput(index, event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Backspace' && !otp[index] && index > 0)
                            otpRefs.current[index - 1]?.focus();
                        }}
                        onPaste={handleOtpPaste}
                        aria-label={`Verification digit ${index + 1}`}
                        inputMode="numeric"
                        autoComplete={index === 0 ? 'one-time-code' : 'off'}
                        maxLength={1}
                        className="h-11 w-10 rounded-[10px] border border-transparent bg-[#F3F4F6] text-center text-base font-bold text-[#101828] focus:border-[#FACC15] focus:bg-white focus:outline-none sm:w-11"
                      />
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    disabled={working || resendSeconds > 0}
                    onClick={() => void handleRequestOtp()}
                    className="text-xs font-bold text-[#CA8A04] hover:underline disabled:text-[#667085]"
                  >
                    {resendSeconds > 0
                      ? `Resend OTP in ${resendSeconds}s`
                      : working
                        ? 'Sending…'
                        : 'Resend OTP'}
                  </button>

                  <button
                    type="submit"
                    disabled={working || otp.join('').length !== 6}
                    className="inline-flex h-11 min-w-[148px] items-center justify-center rounded-[10px] bg-[#FACC15] px-6 text-sm font-bold text-[#101828] shadow-[0_6px_16px_rgba(250,204,21,0.32)] transition-colors hover:bg-[#EAB308] disabled:opacity-60"
                  >
                    {working ? 'Verifying…' : 'Verify & Sign In'}
                  </button>
                </div>
              </form>
            )}

            <p className="mt-5 flex items-center gap-1.5 text-[11px] text-[#667085]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#15803D]" />
              <span>
                Login stays saved on this browser for faster access. Agree to our{' '}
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

          {/* Right Column: Editorial Flat Illustration Matching Reference Layout */}
          <div className="hidden items-center justify-center lg:col-span-7 lg:flex">
            <img
              src={authIllustrationImg}
              alt="Pathline customer booking diagnostic tests and viewing digital lab reports"
              className="w-full max-w-[520px] rounded-2xl object-contain"
            />
          </div>
        </div>

        {/* Bottom Subtle Footer Row Inside White Card */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#F2F4F7] pt-4 text-[11px] text-[#667085]">
          <span>&copy; {new Date().getFullYear()} Pathline Diagnostics</span>
          <div className="flex flex-wrap items-center gap-4">
            {mode === 'login' ? (
              <Link to={`/forgot-password${redirectQuery}`} className="hover:text-[#101828] hover:underline">
                Account recovery
              </Link>
            ) : null}
            <span>
              Partner Portal?{' '}
              <Link to="/partner/collection" className="font-bold text-[#CA8A04] hover:underline">
                Join Collection Network
              </Link>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
