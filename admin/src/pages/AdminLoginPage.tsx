import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@pathline/shared-ui';
import { adminApi } from '../services/adminApi';
import { useAdminAuthStore } from '../stores/adminAuthStore';

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const setSession = useAdminAuthStore((s) => s.setSession);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await adminApi.login(email, password);
      if (res.mfaRequired && res.mfaToken) {
        setMfaToken(res.mfaToken);
        toast.info('MFA verification required');
      } else if (res.accessToken && res.user) {
        setSession(res.accessToken, res.user);
        navigate(res.user.portalScope === 'super-admin' ? '/super/dashboard' : '/dashboard');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaToken) return;
    setError(null);
    setLoading(true);
    try {
      const res = await adminApi.verifyMfa(mfaToken, mfaCode);
      setSession(res.accessToken, res.user);
      toast.success(`Authenticated as ${res.user.role}`);
      navigate(res.user.portalScope === 'super-admin' ? '/super/dashboard' : '/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid MFA code');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#F8FAFC] lg:grid-cols-12">
      <div className="hidden flex-col justify-between bg-[#111827] p-12 text-white lg:col-span-5 lg:flex">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFCC00] font-extrabold text-[#101828]">
            +
          </span>
          <div>
            <p className="font-bold text-white">Pathline Diagnostics</p>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FFCC00]">
              Operations Control Centre
            </p>
          </div>
        </div>
        <div className="space-y-4">
          <h1 className="text-3xl font-extrabold leading-tight text-white">
            Real-time diagnostic dispatch, specimen custody & SLA monitoring.
          </h1>
          <p className="text-sm text-[#98A2B3]">
            Protected by portal-isolated JWT audiences, MFA enforcement, and immutable audit logs.
          </p>
        </div>
        <p className="flex items-center gap-2 text-xs text-[#98A2B3]">
          <ShieldCheck className="h-4 w-4 text-[#FFCC00]" />
          Authorized regional administrators only
        </p>
      </div>

      <div className="flex items-center justify-center p-6 lg:col-span-7">
        <div className="w-full max-w-md rounded-2xl border border-[#E4E7EC] bg-white p-8 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#A16207]">
            <Lock className="h-4 w-4" />
            Admin Portal Sign In
          </div>
          <h2 className="mt-2 text-2xl font-extrabold text-[#101828]">
            {mfaToken ? 'Two-Factor Verification' : 'Sign in to Operations'}
          </h2>

          {error ? (
            <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-medium text-[#DC2626]">
              {error}
            </div>
          ) : null}

          {!mfaToken ? (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label htmlFor="admin-email" className="block text-xs font-semibold text-[#344054]">
                  Work Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@pathlinehealth.in"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#E4E7EC] px-3.5 text-sm focus:border-[#FFCC00] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="admin-password" className="block text-xs font-semibold text-[#344054]">
                  Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#E4E7EC] px-3.5 text-sm focus:border-[#FFCC00] focus:outline-none"
                />
              </div>
              <Button type="submit" disabled={loading} className="w-full bg-[#FFCC00] hover:bg-[#F5B800] text-[#101828]">
                {loading ? 'Verifying...' : 'Continue'}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyMfa} className="mt-6 space-y-4">
              <p className="text-xs text-[#667085]">
                Enter the 6-digit authenticator code to complete your Admin session.
              </p>
              <input
                type="text"
                maxLength={6}
                required
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                className="h-12 w-full rounded-xl border border-[#E4E7EC] text-center text-lg font-bold tracking-[0.4em] focus:border-[#FFCC00] focus:outline-none"
              />
              <Button type="submit" disabled={loading} className="w-full bg-[#FFCC00] hover:bg-[#F5B800] text-[#101828]">
                {loading ? 'Verifying MFA...' : 'Verify & Enter Dashboard'}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
