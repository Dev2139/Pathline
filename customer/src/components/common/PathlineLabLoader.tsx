import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useIsFetching, useQueryClient } from '@tanstack/react-query';
import { PATHLINE_LOGO_URL } from './BrandMark';
import { useAuthStore } from '../../stores/authStore';
import { useLocationStore } from '../../stores/locationStore';
import {
  resetPrefetchEngineState,
  startBackgroundPrefetch,
} from '../../services/prefetchEngine';

interface PathlineLabLoaderProps {
  message?: string;
  fullScreen?: boolean;
  fadingOut?: boolean;
}

/**
 * Branded Pathline Diagnostics initialization loader.
 * Centered official logo with smooth yellow/orange/green minimal progress bar.
 * Solid opaque off-white background so nothing flashes behind it.
 */
export const PathlineLabLoader: React.FC<PathlineLabLoaderProps> = ({
  message = 'Preparing your healthcare experience',
  fullScreen = true,
  fadingOut = false,
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Pathline Diagnostics"
      className={`${
        fullScreen ? 'fixed inset-0 z-[99999]' : 'min-h-[60vh] w-full'
      } flex flex-col items-center justify-center bg-[#FFFCF2] px-6 transition-opacity duration-300 motion-reduce:transition-none ${
        fadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Subtle brand glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-64 w-64 rounded-full bg-[#FDEC00]/18 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute translate-x-12 translate-y-8 h-52 w-52 rounded-full bg-[#22C55E]/12 blur-3xl"
      />

      <div className="relative flex flex-col items-center text-center">
        <img
          src={PATHLINE_LOGO_URL}
          alt="Pathline Diagnostics"
          className="h-16 w-auto max-w-[240px] object-contain sm:h-20"
          decoding="sync"
          fetchPriority="high"
        />

        {/* Thin animated brand progress indicator */}
        <div className="mt-6 h-1 w-52 overflow-hidden rounded-full bg-[#E5E7EB]">
          <div className="pathline-progress-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[#FDEC00] via-[#F97316] to-[#22C55E]" />
        </div>

        <p className="mt-3 text-xs font-medium tracking-wide text-[#475467]">{message}</p>
      </div>
    </div>
  );
};

let initialHomepageBootCompleted = false;

/**
 * Displays the branded full-screen loader ONLY on the initial visit to the homepage (`/`).
 * Never appears again during internal navigation, returning to `/`, location changes, or filters.
 * Dismisses immediately once homepage active queries settle, then starts background prefetching.
 */
export const HomepageInitLoader: React.FC = () => {
  const location = useLocation();
  const isFetching = useIsFetching();
  const queryClient = useQueryClient();
  const { isAuthenticated, user } = useAuthStore();
  const selectedLocation = useLocationStore((s) => s.selectedLocation);

  const shouldBootOnMount = !initialHomepageBootCompleted && location.pathname === '/';
  const [visible, setVisible] = useState<boolean>(shouldBootOnMount);
  const [fadingOut, setFadingOut] = useState(false);
  const [sawFirstFrame, setSawFirstFrame] = useState(false);
  const prevUserIdRef = useRef<string | undefined>(user?.id);

  // Clear private user-scoped caches on logout or account switch
  useEffect(() => {
    const prevId = prevUserIdRef.current;
    prevUserIdRef.current = user?.id;
    if (prevId && prevId !== user?.id) {
      resetPrefetchEngineState();
      queryClient.removeQueries({ queryKey: ['bookings'] });
      queryClient.removeQueries({ queryKey: ['reports'] });
      queryClient.removeQueries({ queryKey: ['customer-profile-checkout'] });
      queryClient.removeQueries({ queryKey: ['workspace-notifications'] });
    }
  }, [user?.id, queryClient]);

  // Dismiss homepage loader the instant initial queries finish (or bounded timeout)
  useEffect(() => {
    if (!visible) return;
    const frame = window.requestAnimationFrame(() => setSawFirstFrame(true));
    const safetyTimer = window.setTimeout(() => {
      initialHomepageBootCompleted = true;
      setFadingOut(true);
      window.setTimeout(() => setVisible(false), 260);
    }, 4500);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(safetyTimer);
    };
  }, [visible]);

  useEffect(() => {
    if (visible && sawFirstFrame && isFetching === 0) {
      initialHomepageBootCompleted = true;
      setFadingOut(true);
      const hideTimer = window.setTimeout(() => setVisible(false), 260);
      return () => window.clearTimeout(hideTimer);
    }
  }, [visible, sawFirstFrame, isFetching]);

  // Start global background prefetching once homepage is ready (or on non-home initial entry)
  useEffect(() => {
    if (visible && !fadingOut) return;
    startBackgroundPrefetch(queryClient, {
      city: selectedLocation?.cityName,
      pincode: selectedLocation?.pincode,
      isAuthenticated,
      portalScope: user?.portalScope,
      userId: user?.id,
    });
  }, [visible, fadingOut, queryClient, selectedLocation?.cityName, selectedLocation?.pincode, isAuthenticated, user?.portalScope, user?.id]);

  if (!visible) return null;
  return <PathlineLabLoader fadingOut={fadingOut} />;
};

interface RouteErrorBoundaryState {
  hasError: boolean;
  isChunkError: boolean;
}

/**
 * Catches stale dynamic-import chunk errors (common after deployments)
 * and recovers gracefully instead of showing a blank white page.
 */
export class RouteErrorBoundary extends React.Component<
  { children: React.ReactNode },
  RouteErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, isChunkError: false };
  }

  static getDerivedStateFromError(error: Error): RouteErrorBoundaryState {
    const msg = error?.message ?? '';
    const isChunkError =
      /ChunkLoadError|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(
        msg,
      );
    return { hasError: true, isChunkError };
  }

  override componentDidCatch(error: Error) {
    const msg = error?.message ?? '';
    const isChunkError =
      /ChunkLoadError|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(
        msg,
      );
    if (isChunkError) {
      try {
        const key = 'pathline_chunk_reload_once';
        if (!window.sessionStorage.getItem(key)) {
          window.sessionStorage.setItem(key, '1');
          window.location.reload();
        }
      } catch {
        // Ignore storage errors
      }
    }
  }

  override render() {
    if (this.state.hasError) {
      if (this.state.isChunkError) {
        return (
          <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFFCF2] px-6 text-center">
            <PathlineLabLoader
              fullScreen={false}
              message="Updating Pathline Diagnostics to the latest version…"
            />
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-xl bg-[#22C55E] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-[#16A34A]"
            >
              Reload Page
            </button>
          </div>
        );
      }

      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFFCF2] px-6 text-center">
          <h1 className="font-heading text-2xl font-extrabold text-[#101828]">
            Pathline Diagnostics
          </h1>
          <p className="mt-2 max-w-md text-sm text-[#475467]">
            Something went wrong while loading this page. Please reload to continue smoothly.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-xl bg-[#F97316] px-6 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-[#EA580C]"
          >
            Reload Page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
