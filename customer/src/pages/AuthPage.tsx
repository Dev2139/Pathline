import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Lock, Phone, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { BrandMark } from '../components/common/BrandMark';
import { YellowButton } from '../components/ui/Primitives';
import { useAuthStore } from '../stores/authStore';
import { marketplaceService } from '../services/marketplaceService';
import heroImg from '../assets/illustrations/life-stages/lifestage-wellness.jpg';

export const AuthPage: React.FC<{ mode: 'login' | 'register' | 'forgot-password' }> = ({
  mode,
}) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setSession = useAuthStore((s) => s.setSession);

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
    if (resendSeconds <= 0) return;
    const t = setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendSeconds]);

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

  const handleRequestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    if (demoPhone ? phone !== demoPhone : !/^[6-9]\d{9}$/.test(phone.trim())) {
      setError(
        demoPhone ? 'Use the reserved demo account number.' : 'Enter a valid 10-digit Indian mobile number.',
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
      const result = await marketplaceService.verifyCustomerOtp(phone.trim(), code);
      setSession({
        id: result.customer.id,
        name: result.customer.fullName || 'Customer',
        phone: result.customer.phone,
        email: result.customer.email || undefined,
      });
      let customer = result.customer;
      if (mode === 'register') {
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
      setSession({
        id: customer.id,
        name: customer.fullName || 'Customer',
        phone: customer.phone,
        email: customer.email || undefined,
      });
      if (mode !== 'register' || customer.fullName === fullName.trim()) {
        toast.success('Signed in securely.');
      }
      const redirect = searchParams.get('redirect');
      navigate(redirect?.startsWith('/') && !redirect.startsWith('//') ? redirect : '/account');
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

  const title =
    mode === 'register'
      ? 'Create your patient account'
      : mode === 'forgot-password'
        ? 'Verify your mobile number'
        : 'Welcome back';

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#F8FAFC] lg:grid-cols-12">
      <div className="relative hidden flex-col justify-between bg-[#FFF9E5] p-12 lg:col-span-5 lg:flex">
        <BrandMark />
        <div className="my-auto space-y-6">
          <div className="overflow-hidden rounded-2xl border-4 border-white shadow-lg">
            <img
              src={heroImg}
              alt="Home blood sample collection"
              className="h-64 w-full object-cover"
            />
          </div>
          <h2 className="text-3xl font-extrabold text-[#101828]">
            Private reports, doorstep care, verified labs.
          </h2>
          <ul className="space-y-2.5 text-sm text-[#344054]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
              OTP-verified bookings & specimen chain of custody
            </li>
            <li className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#15803D]" />
              Encrypted private medical report locker
            </li>
          </ul>
        </div>
        <p className="text-xs text-[#667085]">Protected by portal-isolated session security.</p>
      </div>

      <div className="flex flex-col justify-center px-4 py-6 sm:px-8 lg:col-span-7 lg:px-20">
        <div className="mx-auto w-full max-w-md rounded-2xl border border-[#E4E7EC] bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6 lg:hidden">
            <BrandMark />
          </div>

          <h1 className="text-2xl font-extrabold text-[#101828]">{title}</h1>
          <p className="mt-1.5 text-sm text-[#667085]">
            {mode === 'forgot-password'
              ? 'Use a verified mobile number to securely sign in to your account.'
              : 'Sign in quickly using your 10-digit mobile number and OTP.'}
          </p>

          {error ? (
            <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-medium text-[#DC2626]">
              {error}
            </div>
          ) : null}

          {!otpSent ? (
            <form onSubmit={handleRequestOtp} className="mt-6 space-y-4">
              {mode === 'register' ? (
                <div>
                  <label htmlFor="full-name" className="block text-xs font-semibold text-[#344054]">
                    Full Name
                  </label>
                  <input
                    id="full-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#E4E7EC] px-3.5 text-sm focus:border-[#FFCC00] focus:outline-none"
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
                    maxLength={10}
                    value={phone}
                    readOnly={Boolean(demoPhone)}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                    placeholder="10-digit Indian mobile number"
                    className="h-11 w-full rounded-xl border border-[#E4E7EC] pl-10 pr-3.5 text-sm focus:border-[#FFCC00] focus:outline-none"
                  />
                </div>
                {demoPhone ? (
                  <p className="text-sm font-semibold text-[#A16207]">
                    Demo account. Use fictional details only; demo code: 123456.
                  </p>
                ) : null}
                {mode === 'register' ? (
                  <>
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
                      className="h-11 w-full rounded-xl border border-[#E4E7EC] px-3.5 text-sm focus:border-[#FFCC00] focus:outline-none"
                      required
                    />
                    <label htmlFor="gender" className="block text-xs font-semibold text-[#344054]">
                      Gender
                    </label>
                    <select
                      id="gender"
                      value={gender}
                      onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')}
                      className="h-11 w-full rounded-xl border border-[#E4E7EC] px-3.5 text-sm focus:border-[#FFCC00] focus:outline-none"
                    >
                      <option>Female</option>
                      <option>Male</option>
                      <option>Other</option>
                    </select>
                  </>
                ) : null}
              </div>

              <YellowButton type="submit" size="lg" className="w-full" disabled={working}>
                {working ? 'Sending code…' : 'Send OTP'}
              </YellowButton>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
              <div className="flex items-center justify-between text-xs text-[#667085]">
                <span>OTP sent to +91 {phone}</span>
                <button
                  type="button"
                  onClick={() => {
                    setOtpSent(false);
                    setOtp(Array<string>(6).fill(''));
                  }}
                  className="font-semibold text-[#A16207] hover:underline"
                >
                  Change number
                </button>
              </div>
              {demoOtp ? (
                <p className="text-sm font-semibold text-[#A16207]">Demo mode: enter 123456.</p>
              ) : null}
              <div>
                <label className="block text-xs font-semibold text-[#344054]">6-Digit OTP</label>
                <div
                  className="mt-2 flex justify-between gap-2"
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
                      className="h-11 w-10 rounded-xl border border-[#E4E7EC] text-center text-base font-bold focus:border-[#FFCC00] focus:outline-none sm:w-12"
                    />
                  ))}
                </div>
              </div>
              <YellowButton
                type="submit"
                size="lg"
                className="w-full"
                disabled={working || otp.join('').length !== 6}
              >
                {working ? 'Verifying…' : 'Verify & Continue'}
              </YellowButton>
              <button
                type="button"
                disabled={working || resendSeconds > 0}
                onClick={() => void handleRequestOtp()}
                className="w-full text-center text-xs font-semibold text-[#A16207] disabled:text-[#667085]"
              >
                {resendSeconds > 0
                  ? `Resend OTP in ${resendSeconds}s`
                  : working
                    ? 'Sending…'
                    : 'Resend OTP'}
              </button>
            </form>
          )}

          <div className="mt-6 flex items-center justify-between border-t border-[#E4E7EC] pt-4 text-xs text-[#667085]">
            {mode === 'login' ? (
              <>
                <Link to="/register" className="font-semibold text-[#A16207] hover:underline">
                  New here? Create account
                </Link>
                <Link to="/forgot-password" className="hover:underline">
                  Account recovery
                </Link>
              </>
            ) : (
              <Link to="/login" className="font-semibold text-[#A16207] hover:underline">
                Already have an account? Sign in
              </Link>
            )}
          </div>

          <p className="mt-4 flex items-center gap-1.5 text-[11px] text-[#667085]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#15803D]" />
            <span>
              By continuing, you agree to our{' '}
              <Link to="/terms" className="underline">
                Terms
              </Link>{' '}
              and{' '}
              <Link to="/privacy-policy" className="underline">
                Privacy Policy
              </Link>
              .
            </span>
          </p>
        </div>
      </div>
    </div>
  );
};
