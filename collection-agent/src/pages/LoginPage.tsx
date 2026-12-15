import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  derivePkceChallenge,
  generatePkceVerifier,
  validateSafeRedirectPath,
} from '@pathline/api-client';
import type { AuthUserSummary } from '@pathline/shared-types';
import { Loader2, ShieldAlert } from 'lucide-react';
import { agentClient } from '../services/agentApi';
import { useAgentAuthStore, type AgentProfile } from '../stores/agentAuthStore';
import { getAuthPortalOrigin } from '../config/portals';

const PKCE_VERIFIER_KEY = 'pathline_agent_pkce_verifier';

async function launchCentralizedPkceRedirect(options?: { silent?: boolean; nextPath?: string }) {
  const authOrigin = getAuthPortalOrigin();
  const verifier = generatePkceVerifier();
  sessionStorage.setItem(PKCE_VERIFIER_KEY, verifier);
  const challenge = await derivePkceChallenge(verifier);
  const url = new URL('/login', authOrigin);
  url.searchParams.set('redirect_uri', `${window.location.origin}/auth/callback`);
  url.searchParams.set('code_challenge', challenge);
  url.searchParams.set('code_challenge_method', 'S256');
  if (options?.nextPath) url.searchParams.set('next', options.nextPath);
  if (options?.silent) url.searchParams.set('prompt', 'none');
  window.location.replace(url.toString());
}

function mapUserToAgentProfile(user: AuthUserSummary): AgentProfile {
  return {
    id: user.collectionAgentId ?? user.id,
    fullName: user.fullName,
    email: user.email,
    city: user.assignedCities?.[0] ?? 'Ahmedabad',
    zone: user.agentZone ?? user.assignedPincodes?.join(', ') ?? 'Active Zone',
    agentType: user.agentType ?? 'PHLEBOTOMIST',
    qualification: 'Verified Collection Partner',
    availability: user.agentAvailability ?? 'ONLINE',
  };
}

export const LoginPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const nextPath = validateSafeRedirectPath(searchParams.get('next'), '');

  useEffect(() => {
    void launchCentralizedPkceRedirect({ nextPath: nextPath || undefined });
  }, [nextPath]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FFFCF2] p-6">
      <div className="w-full max-w-md rounded-2xl border border-[#F3DC9A] bg-white p-8 text-center shadow-sm">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#CA8A04]" />
        <h1 className="mt-4 text-lg font-extrabold text-[#101828]">
          Redirecting to Pathline Unified Sign-In
        </h1>
        <p className="mt-1.5 text-xs text-[#667085]">
          Collection partners authenticate through the centralized Pathline login page.
        </p>
        <button
          type="button"
          onClick={() => void launchCentralizedPkceRedirect({ nextPath: nextPath || undefined })}
          className="mt-5 inline-flex h-10 items-center justify-center rounded-xl bg-[#FACC15] px-5 text-xs font-bold text-[#101828] hover:bg-[#EAB308]"
        >
          Continue to Pathline Login
        </button>
      </div>
    </div>
  );
};

export const AgentSsoBootstrapPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setSession = useAgentAuthStore((s) => s.setSession);
  const nextPath = validateSafeRedirectPath(searchParams.get('next'), '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void agentClient
      .post<{ accessToken: string; user: AuthUserSummary }>('/auth/refresh')
      .then((res) => {
        if (!active) return;
        if (res.user.portalScope !== 'agent') {
          setError('Your account is not authorized for the Collection Partner Portal.');
          return;
        }
        setSession(res.accessToken, mapUserToAgentProfile(res.user));
        const dest =
          nextPath ||
          res.user.dashboardPath ||
          `/collection/${res.user.collectionAgentId ?? res.user.id}/dashboard`;
        navigate(dest, { replace: true });
      })
      .catch(() => {
        if (!active) return;
        void launchCentralizedPkceRedirect({ silent: true, nextPath: nextPath || undefined });
      });
    return () => {
      active = false;
    };
  }, [navigate, nextPath, setSession]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFCF2] p-6">
        <div className="max-w-md rounded-2xl border border-[#FECACA] bg-white p-6 text-center">
          <ShieldAlert className="mx-auto h-8 w-8 text-[#DC2626]" />
          <p className="mt-3 text-sm font-bold text-[#101828]">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FFFCF2] p-6">
      <div className="text-center">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#CA8A04]" />
        <p className="mt-3 text-xs font-semibold text-[#667085]">Establishing field partner session...</p>
      </div>
    </div>
  );
};

export const AgentAuthCallbackPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setSession = useAgentAuthStore((s) => s.setSession);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const code = searchParams.get('code');
    const nextPath = validateSafeRedirectPath(searchParams.get('next'), '');
    const verifier = sessionStorage.getItem(PKCE_VERIFIER_KEY);
    sessionStorage.removeItem(PKCE_VERIFIER_KEY);

    if (!code || !verifier) {
      setError('Authorization session expired or invalid. Redirecting to login...');
      const timer = setTimeout(() => navigate('/login', { replace: true }), 1500);
      return () => clearTimeout(timer);
    }

    let active = true;
    void agentClient
      .post<{ accessToken: string; user: AuthUserSummary }>('/auth/pkce/token', {
        code,
        codeVerifier: verifier,
        redirectUri: `${window.location.origin}/auth/callback`,
      })
      .then((res) => {
        if (!active) return;
        if (res.user.portalScope !== 'agent') {
          setError('Unauthorized role for Collection Partner Portal.');
          return;
        }
        setSession(res.accessToken, mapUserToAgentProfile(res.user));
        const dest =
          nextPath ||
          res.user.dashboardPath ||
          `/collection/${res.user.collectionAgentId ?? res.user.id}/dashboard`;
        navigate(dest, { replace: true });
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Authentication handoff failed.');
        }
      });

    return () => {
      active = false;
    };
  }, [navigate, searchParams, setSession]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FFFCF2] p-6">
      <div className="max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-6 text-center shadow-sm">
        {error ? (
          <>
            <ShieldAlert className="mx-auto h-8 w-8 text-[#DC2626]" />
            <p className="mt-3 text-sm font-bold text-[#101828]">{error}</p>
            <button
              type="button"
              onClick={() => navigate('/login', { replace: true })}
              className="mt-4 rounded-xl bg-[#FACC15] px-4 py-2 text-xs font-bold text-[#101828]"
            >
              Return to Login
            </button>
          </>
        ) : (
          <>
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#CA8A04]" />
            <p className="mt-3 text-xs font-semibold text-[#667085]">
              Verifying Pathline partner access...
            </p>
          </>
        )}
      </div>
    </div>
  );
};
