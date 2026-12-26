import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useIsFetching } from '@tanstack/react-query';

interface PathlineLabLoaderProps {
  message?: string;
  fullScreen?: boolean;
}

/**
 * Brand-themed Pathline Diagnostic Lab loader with an animated
 * laboratory test tube, rising reagent bubbles, and analyzer scan line.
 */
export const PathlineLabLoader: React.FC<PathlineLabLoaderProps> = ({
  message = 'Preparing your diagnostic results…',
  fullScreen = true,
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Pathline Diagnostic Lab"
      className={`${
        fullScreen ? 'fixed inset-0 z-[9999]' : 'min-h-[60vh] w-full'
      } flex flex-col items-center justify-center bg-[#FFFCF2]/96 px-6 backdrop-blur-sm`}
    >
      {/* Ambient brand glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-64 w-64 rounded-full bg-[#FDEC00]/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute translate-x-16 translate-y-10 h-52 w-52 rounded-full bg-[#22C55E]/15 blur-3xl"
      />

      <div className="relative flex flex-col items-center">
        {/* Orbit ring + Animated Test Tube */}
        <div className="relative flex h-28 w-28 items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full border-2 border-dashed border-[#22C55E]/40 animate-[spin_9s_linear_infinite]"
          />
          <span
            aria-hidden="true"
            className="absolute inset-2 rounded-full border-[3px] border-transparent border-t-[#FDEC00] border-r-[#22C55E] animate-[spin_1.6s_linear_infinite]"
          />

          <svg
            width="58"
            height="72"
            viewBox="0 0 58 72"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="relative drop-shadow-sm"
          >
            <defs>
              <clipPath id="pathline-tube-clip">
                <path d="M19 15 H39 V51 C39 56.5228 34.5228 61 29 61 C23.4772 61 19 56.5228 19 51 V15 Z" />
              </clipPath>
              <linearGradient id="pathline-reagent" x1="29" y1="22" x2="29" y2="61" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#34D399" />
                <stop offset="55%" stopColor="#22C55E" />
                <stop offset="100%" stopColor="#16A34A" />
              </linearGradient>
            </defs>

            {/* Glass tube body */}
            <path
              d="M19 15 H39 V51 C39 56.5228 34.5228 61 29 61 C23.4772 61 19 56.5228 19 51 V15 Z"
              fill="#FFFFFF"
            />

            {/* Animated filling reagent + bubbles */}
            <g clipPath="url(#pathline-tube-clip)">
              <rect
                x="18"
                y="26"
                width="22"
                height="38"
                fill="url(#pathline-reagent)"
                className="pathline-tube-fill"
              />
              <circle cx="25" cy="52" r="2.2" fill="#FDEC00" className="pathline-bubble pathline-bubble-1" />
              <circle cx="32" cy="56" r="1.8" fill="#FFFFFF" opacity="0.85" className="pathline-bubble pathline-bubble-2" />
              <circle cx="29" cy="48" r="1.5" fill="#FFF3B0" className="pathline-bubble pathline-bubble-3" />

              {/* Measurement ticks */}
              <line x1="20" y1="30" x2="24" y2="30" stroke="#101828" strokeOpacity="0.25" strokeWidth="1.2" />
              <line x1="20" y1="38" x2="25" y2="38" stroke="#101828" strokeOpacity="0.25" strokeWidth="1.2" />
              <line x1="20" y1="46" x2="24" y2="46" stroke="#101828" strokeOpacity="0.25" strokeWidth="1.2" />

              {/* Analyzer scan beam */}
              <rect
                x="17"
                y="20"
                width="24"
                height="2.5"
                rx="1.25"
                fill="#FDEC00"
                className="pathline-scan-beam"
              />
            </g>

            {/* Tube glass outline & rim */}
            <path
              d="M19 15 H39 V51 C39 56.5228 34.5228 61 29 61 C23.4772 61 19 56.5228 19 51 V15 Z"
              stroke="#101828"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <rect x="15" y="10" width="28" height="5" rx="2.5" fill="#FDEC00" stroke="#101828" strokeWidth="2.2" />
          </svg>
        </div>

        {/* Brand Lockup */}
        <h2 className="mt-5 font-heading text-xl font-extrabold tracking-tight text-[#101828] sm:text-2xl">
          Pathline Diagnostic Lab
        </h2>
        <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#16A34A]">
          Tested with Trust, Delivered with Care
        </p>

        {/* Progress shimmer bar */}
        <div className="mt-4 h-1.5 w-52 overflow-hidden rounded-full bg-[#E5E7EB]">
          <div className="pathline-progress-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[#22C55E] via-[#FDEC00] to-[#22C55E]" />
        </div>

        <p className="mt-2.5 text-xs font-medium text-[#475467]">{message}</p>
      </div>
    </div>
  );
};

/**
 * Keeps the Pathline Diagnostic Lab loader visible on every route transition
 * until the route renders and its active initial data queries finish loading.
 */
export const RouteLoadingOverlay: React.FC = () => {
  const location = useLocation();
  const isFetching = useIsFetching();
  const prevPathRef = useRef(location.pathname);
  const [transitioning, setTransitioning] = useState(true);
  const [minElapsed, setMinElapsed] = useState(false);

  useEffect(() => {
    const isInitialMount = prevPathRef.current === location.pathname && !minElapsed;
    if (prevPathRef.current !== location.pathname || isInitialMount) {
      prevPathRef.current = location.pathname;
      setTransitioning(true);
      setMinElapsed(false);

      const minTimer = window.setTimeout(() => {
        setMinElapsed(true);
      }, 280);

      // Safety cap so slow optional endpoints/polls can never block the screen forever
      const maxTimer = window.setTimeout(() => {
        setTransitioning(false);
        setMinElapsed(true);
      }, 5500);

      return () => {
        window.clearTimeout(minTimer);
        window.clearTimeout(maxTimer);
      };
    }
  }, [location.pathname]);

  useEffect(() => {
    if (transitioning && minElapsed && isFetching === 0) {
      const settleTimer = window.setTimeout(() => {
        setTransitioning(false);
      }, 120);
      return () => window.clearTimeout(settleTimer);
    }
  }, [transitioning, minElapsed, isFetching]);

  if (!transitioning) return null;
  return <PathlineLabLoader message="Loading tests, packages & lab details…" />;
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
              message="Updating Pathline Diagnostic Lab to the latest version…"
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
            Pathline Diagnostic Lab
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
