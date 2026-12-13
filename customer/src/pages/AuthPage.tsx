import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Lock, Phone, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { BrandMark } from '../components/common/BrandMark';
import { YellowButton } from '../components/ui/Primitives';
import { useAuthStore } from '../stores/authStore';
import heroImg from '../assets/illustrations/life-stages/lifestage-wellness.jpg';

export const AuthPage: React.FC<{ mode: 'login' | 'register' | 'forgot-password' }> = ({ mode }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setSession = useAuthStore((s) => s.setSession);

  const [phone, setPhone] = useState('');
  const [fullName, setFullName] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const t = setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendSeconds]);

  const handleRequestOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^[6-9]\d{9}$/.test(phone.trim())) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (mode === 'register' && fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    setOtpSent(true);
    setResendSeconds(30);
    toast.info('OTP flow ready. Connect POST /api/v1/auth/request-otp for live SMS delivery.');
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Enter the 6-digit OTP.');
      return;
    }
    if (!import.meta.env.DEV) {
      setError('Live backend authentication endpoint is required in production.');
      return;
    }
    setSession({
      id: 'usr-demo-1',
      name: fullName.trim() || 'Aarav Sharma (Demo)',
      phone: phone.trim(),
    });
    toast.success('Signed in (Development Demo Session)');
    const redirect = searchParams.get('redirect');
    navigate(redirect?.startsWith('/') ? redirect : '/account');
  };

  const title =
    mode === 'register'
      ? 'Create your patient account'
      : mode === 'forgot-password'
        ? 'Recover your account'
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
              ? 'Verify your mobile number to regain access to your account.'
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
                <label htmlFor="mobile-number" className="block text-xs font-semibold text-[#344054]">
                  Mobile Number
                </label>
                <div className="relative mt-1.5">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                  <input
                    id="mobile-number"
                    type="tel"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                    placeholder="10-digit Indian mobile number"
                    className="h-11 w-full rounded-xl border border-[#E4E7EC] pl-10 pr-3.5 text-sm focus:border-[#FFCC00] focus:outline-none"
                  />
                </div>
              </div>

              <YellowButton type="submit" size="lg" className="w-full">
                Send OTP
              </YellowButton>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
              <div className="flex items-center justify-between text-xs text-[#667085]">
                <span>OTP sent to +91 {phone}</span>
                <button
                  type="button"
                  onClick={() => setOtpSent(false)}
                  className="font-semibold text-[#A16207] hover:underline"
                >
                  Change number
                </button>
              </div>
              <div>
                <label htmlFor="otp-input" className="block text-xs font-semibold text-[#344054]">
                  6-Digit OTP
                </label>
                <input
                  id="otp-input"
                  type="text"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 6-digit OTP"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#E4E7EC] px-3.5 text-center text-base font-bold tracking-[0.35em] focus:border-[#FFCC00] focus:outline-none"
                />
              </div>
              <YellowButton type="submit" size="lg" className="w-full">
                Verify & Continue
              </YellowButton>
              <button
                type="button"
                disabled={resendSeconds > 0}
                onClick={() => setResendSeconds(30)}
                className="w-full text-center text-xs font-semibold text-[#A16207] disabled:text-[#667085]"
              >
                {resendSeconds > 0 ? `Resend OTP in ${resendSeconds}s` : 'Resend OTP'}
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
              <Link to="/terms" className="underline">Terms</Link> and{' '}
              <Link to="/privacy-policy" className="underline">Privacy Policy</Link>.
            </span>
          </p>
        </div>
      </div>
    </div>
  );
};
