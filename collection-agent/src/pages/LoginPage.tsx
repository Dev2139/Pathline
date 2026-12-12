import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, CheckCircle2, HelpCircle, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { agentApi } from '../services/agentApi';
import { useAgentAuthStore } from '../stores/agentAuthStore';

const CUSTOMER_PORTAL_URL = import.meta.env.VITE_CUSTOMER_PORTAL_URL || 'https://pathlinecustomer.netlify.app';

export const LoginPage: React.FC = () => {
  const { setSession } = useAgentAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('Please enter your registered email and password.');
      return;
    }
    setLoading(true);
    try {
      const res = await agentApi.login(email.trim(), password);
      setSession(res.accessToken, res.agent);
      toast.success(`Welcome back, ${res.agent.fullName}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in. Please check your credentials.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] lg:grid lg:grid-cols-12">
      {/* Left Split Panel - Desktop */}
      <div className="hidden bg-[#101828] p-10 text-white lg:col-span-6 lg:flex lg:flex-col lg:justify-between xl:col-span-7 xl:p-14">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFC700] text-lg font-extrabold text-[#101828]">
            P+
          </div>
          <div>
            <p className="text-base font-bold tracking-tight text-white">Pathline Diagnostics</p>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#FFC700]">
              Collection Partner Portal
            </p>
          </div>
        </div>

        <div className="my-auto max-w-xl py-8">
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white xl:text-4xl">
            Delivering Better Healthcare, One Collection at a Time.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#D0D5DD]">
            Manage patient visits, collect samples responsibly, maintain specimen traceability and
            track your professional earnings through the Pathline Collection Partner platform.
          </p>

          <div className="mt-8 space-y-3.5">
            {[
              'Manage assigned patient visits & live collection schedules',
              'Maintain secure barcode-verified sample custody & lab handover',
              'Track completed assignments and transparent settlements',
            ].map((item) => (
              <div key={item} className="flex items-center gap-3 text-sm text-[#E4E7EC]">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#FFC700]" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#1D2939] pt-6 text-xs text-[#98A2B3]">
          <span>Authorized Field Operations Network</span>
          <span>Pathline Diagnostics</span>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="flex min-h-screen flex-col justify-center px-4 py-8 sm:px-8 lg:col-span-6 lg:bg-white lg:px-12 xl:col-span-5">
        <div className="mx-auto w-full max-w-md">
          {/* Mobile Brand Header */}
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFC700] text-base font-extrabold text-[#101828]">
              P+
            </div>
            <div>
              <p className="text-base font-bold text-[#101828]">Pathline Diagnostics</p>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                Collection Partner
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 shadow-sm sm:p-8 lg:border-0 lg:p-0 lg:shadow-none">
            <h2 className="text-2xl font-bold tracking-tight text-[#101828]">
              Welcome Back, Collection Partner
            </h2>
            <p className="mt-1.5 text-sm text-[#667085]">
              Sign in to access your assignments and manage your field operations.
            </p>

            {errorMsg && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700"
              >
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label htmlFor="agent-email" className="block text-sm font-medium text-[#344054]">
                  Registered Email
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                  <input
                    id="agent-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@pathlinehealth.in"
                    className="h-11 w-full rounded-xl border border-[#E4E7EC] bg-white pl-10 pr-3.5 text-base text-[#101828] outline-none transition focus:border-[#FFC700] focus:ring-2 focus:ring-[#FFF9E6]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="agent-password" className="block text-sm font-medium text-[#344054]">
                    Password
                  </label>
                  <a
                    href={`${CUSTOMER_PORTAL_URL}/support`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium text-[#667085] hover:text-[#101828]"
                  >
                    Forgot password?
                  </a>
                </div>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                  <input
                    id="agent-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="h-11 w-full rounded-xl border border-[#E4E7EC] bg-white pl-10 pr-11 text-base text-[#101828] outline-none transition focus:border-[#FFC700] focus:ring-2 focus:ring-[#FFF9E6]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#667085] hover:bg-[#F7F8FA] hover:text-[#101828]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#FFC700] px-4 text-sm font-bold text-[#101828] transition hover:bg-[#F5B800] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Signing In...' : 'Sign In'}
                {!loading && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#E4E7EC] bg-[#F7F8FA] p-3 text-xs text-[#667085]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#101828]" />
              <span>
                This portal is exclusively for authorized and verified Pathline collection partners.
              </span>
            </div>

            <div className="mt-6 flex flex-col gap-2 border-t border-[#E4E7EC] pt-5 text-xs text-[#667085] sm:flex-row sm:items-center sm:justify-between">
              <a
                href={`${CUSTOMER_PORTAL_URL}/partner/collection`}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#101828] hover:underline"
              >
                Interested in becoming a collection partner? Apply Now
              </a>
              <a
                href={`${CUSTOMER_PORTAL_URL}/support`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#667085] hover:text-[#101828]"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                Partner Support
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
