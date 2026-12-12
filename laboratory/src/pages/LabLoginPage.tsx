import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, Microscope, FileCheck2, FlaskConical, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { labApi } from '../services/labApi';
import { useLabAuthStore } from '../stores/labAuthStore';

const CUSTOMER_PORTAL_URL = import.meta.env.VITE_CUSTOMER_PORTAL_URL || 'https://pathlinecustomer.netlify.app';

export const LabLoginPage: React.FC = () => {
  const { setSession } = useLabAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('Please enter your laboratory email and password.');
      return;
    }
    setLoading(true);
    try {
      const res = await labApi.login(email.trim(), password);
      setSession(res.accessToken, res.staff);
      toast.success(`Welcome back, ${res.staff.fullName}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid laboratory credentials.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-12">
      {/* Left Form Section (45%) */}
      <div className="flex min-h-screen flex-col justify-between px-5 py-8 sm:px-10 lg:col-span-5 lg:px-12 xl:px-16">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFC700] text-[#101828]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 8v8M8 12h8" strokeLinecap="round" />
            </svg>
          </div>
          <div>
            <p className="text-base font-bold text-[#101828]">Pathline</p>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#A66A00]">
              Laboratory Partner
            </p>
          </div>
        </div>

        <div className="my-auto w-full max-w-md py-8">
          <h1 className="text-2xl font-extrabold tracking-tight text-[#101828] sm:text-3xl">
            Welcome Back to Your Laboratory Workspace.
          </h1>
          <p className="mt-2 text-sm text-[#667085]">
            Manage diagnostic bookings, incoming specimens and verified patient reports from one secure platform.
          </p>

          {errorMsg && (
            <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-[#DC2626]">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="lab-email" className="block text-sm font-semibold text-[#101828]">
                Authorized Staff Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                <input
                  id="lab-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="staff@yourlab.in"
                  className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-white pl-10 pr-3.5 text-base text-[#101828] outline-none focus:border-[#FFC700] focus:ring-2 focus:ring-[#FFF5CC]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="lab-password" className="block text-sm font-semibold text-[#101828]">
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                <input
                  id="lab-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-white pl-10 pr-11 text-base text-[#101828] outline-none focus:border-[#FFC700] focus:ring-2 focus:ring-[#FFF5CC]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#667085] hover:bg-[#F8F9FB]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#FFC700] px-4 text-sm font-bold text-[#101828] transition hover:bg-[#F2B900] disabled:opacity-60"
            >
              {loading ? 'Signing In...' : 'Sign In to Laboratory Portal'}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] p-3 text-xs text-[#667085]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#079669]" />
            <span>
              Access is restricted to verified Pathline partner laboratories and authorized signatories.
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-5 text-xs text-[#667085]">
          <a
            href={`${CUSTOMER_PORTAL_URL}/partner/laboratory`}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-[#101828] hover:underline"
          >
            Become a Laboratory Partner →
          </a>
          <div className="flex items-center gap-4">
            <a href={`${CUSTOMER_PORTAL_URL}/privacy-policy`} target="_blank" rel="noreferrer" className="hover:text-[#101828]">
              Privacy
            </a>
            <a href={`${CUSTOMER_PORTAL_URL}/support`} target="_blank" rel="noreferrer" className="hover:text-[#101828]">
              Support
            </a>
          </div>
        </div>
      </div>

      {/* Right Illustration Section (55%) */}
      <div className="hidden bg-[#FFFBEB] p-12 lg:col-span-7 lg:flex lg:flex-col lg:justify-center xl:p-16">
        <div className="mx-auto max-w-xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#FFF5CC] px-3.5 py-1.5 text-xs font-bold text-[#A66A00]">
            <Microscope className="h-4 w-4" />
            Grow Your Diagnostic Reach with Pathline
          </div>
          <h2 className="mt-5 text-3xl font-extrabold leading-tight text-[#101828]">
            Connected Diagnostics, Verified Specimen Custody &amp; Secure Reporting.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#667085]">
            Connect your laboratory with patients, qualified collection professionals and streamlined diagnostic operations.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              { icon: FlaskConical, title: 'Specimen Receiving', desc: 'Barcode-verified custody & physical receipt' },
              { icon: Microscope, title: 'Processing Queue', desc: 'Track samples from receipt to result entry' },
              { icon: FileCheck2, title: 'Private Reports', desc: 'Patient-specific authorized report delivery' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-xs">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF5CC] text-[#A66A00]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <p className="mt-3 text-sm font-bold text-[#101828]">{item.title}</p>
                  <p className="mt-1 text-xs text-[#667085]">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
