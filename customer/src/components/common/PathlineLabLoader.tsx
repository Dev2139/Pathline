import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { PATHLINE_LOGO_URL } from './BrandMark';
import { useAuthStore } from '../../stores/authStore';
import { useLocationStore } from '../../stores/locationStore';
import { marketplaceService } from '../../services/marketplaceService';
import { locationService } from '../../services/location.service';
import {
  CACHE_POLICIES,
  canonicalKeys,
  resetPrefetchEngineState,
  startBackgroundPrefetch,
  writePublicCache,
} from '../../services/prefetchEngine';

interface PathlineLabLoaderProps {
  message?: string;
  progress?: number;
  fullScreen?: boolean;
  fadingOut?: boolean;
}

/**
 * Branded Pathline Diagnostics initialization loader.
 * Displays the official logo, a real 0%-100% progress bar tied to
 * actual homepage resource readiness, and fades out smoothly when ready.
 */
export const PathlineLabLoader: React.FC<PathlineLabLoaderProps> = ({
  message = 'Preparing your healthcare experience',
  progress,
  fullScreen = true,
  fadingOut = false,
}) => {
  const clamped =
    typeof progress === 'number' ? Math.max(0, Math.min(100, Math.round(progress))) : undefined;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Pathline Diagnostics"
      className={`${
        fullScreen ? 'fixed inset-0 z-[99999]' : 'min-h-[60vh] w-full'
      } flex flex-col items-center justify-center bg-[#FFFFFF] px-6 transition-opacity duration-300 motion-reduce:transition-none ${
        fadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Subtle brand glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-64 w-64 rounded-full bg-[#FDEC00]/16 blur-3xl"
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

        {/* Real progress bar (0% -> 100%) or indeterminate shimmer when used outside init */}
        <div className="mt-6 h-1.5 w-56 overflow-hidden rounded-full bg-[#E5E7EB]">
          {clamped !== undefined ? (
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#FDEC00] via-[#F97316] to-[#22C55E] transition-[width] duration-200 ease-out motion-reduce:transition-none"
              style={{ width: `${clamped}%` }}
            />
          ) : (
            <div className="pathline-progress-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[#FDEC00] via-[#F97316] to-[#22C55E]" />
          )}
        </div>

        <div className="mt-3 flex items-center gap-2 text-xs font-medium tracking-wide text-[#475467]">
          <span>{message}</span>
          {clamped !== undefined ? (
            <span className="font-bold tabular-nums text-[#101828]">{clamped}%</span>
          ) : null}
        </div>
      </div>
    </div>
  );
};

const SESSION_BOOT_KEY = 'pathline-home-booted-v1';

function hasBootedThisSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(SESSION_BOOT_KEY) === '1';
  } catch {
    return false;
  }
}

function markBootedThisSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SESSION_BOOT_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

/**
 * Displays the branded full-screen loader ONLY on the first visit of a session to `/`.
 * Fires ALL public website APIs concurrently (`Promise.allSettled()`) with a real
 * 0% -> 100% progress bar, persists public catalog responses to localStorage,
 * and never shows again on any internal page or subsequent visit in the same session.
 */
export const HomepageInitLoader: React.FC = () => {
  const location = useLocation();
  const queryClient = useQueryClient();
  const { isAuthenticated, user } = useAuthStore();
  const selectedLocation = useLocationStore((s) => s.selectedLocation);

  const shouldBootOnMount = !hasBootedThisSession() && location.pathname === '/';
  const [visible, setVisible] = useState<boolean>(shouldBootOnMount);
  const [fadingOut, setFadingOut] = useState(false);
  const [progress, setProgress] = useState(0);
  const startedBootRef = useRef(false);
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

  // Fire ALL public read-only APIs simultaneously on the first session homepage visit
  useEffect(() => {
    if (!visible || startedBootRef.current) return;
    startedBootRef.current = true;
    let cancelled = false;

    const locationParam = selectedLocation
      ? { city: selectedLocation.cityName, pincode: selectedLocation.pincode }
      : undefined;

    const allConcurrentTasks: Array<() => Promise<unknown>> = [
      () =>
        queryClient.prefetchQuery({
          queryKey: canonicalKeys.categories('ALL'),
          queryFn: async () => {
            const data = await marketplaceService.getCategories();
            writePublicCache('categories_ALL', data);
            return data;
          },
          ...CACHE_POLICIES.CATEGORIES,
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: canonicalKeys.categories('LIFE_STAGE'),
          queryFn: async () => {
            const data = await marketplaceService.getCategories('LIFE_STAGE');
            writePublicCache('categories_LIFE_STAGE', data);
            return data;
          },
          ...CACHE_POLICIES.CATEGORIES,
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: canonicalKeys.categories('HEALTH_CONCERN'),
          queryFn: async () => {
            const data = await marketplaceService.getCategories('HEALTH_CONCERN');
            writePublicCache('categories_HEALTH_CONCERN', data);
            return data;
          },
          ...CACHE_POLICIES.CATEGORIES,
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: canonicalKeys.categories('ORGAN'),
          queryFn: async () => {
            const data = await marketplaceService.getCategories('ORGAN');
            writePublicCache('categories_ORGAN', data);
            return data;
          },
          ...CACHE_POLICIES.CATEGORIES,
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: canonicalKeys.diseaseCategories(),
          queryFn: async () => {
            const data = await marketplaceService.getDiseaseCategories();
            writePublicCache('disease_categories', data);
            return data;
          },
          ...CACHE_POLICIES.CATALOG,
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: canonicalKeys.tests(),
          queryFn: async () => {
            const data = await marketplaceService.getTests();
            writePublicCache('tests_all', data);
            return data;
          },
          ...CACHE_POLICIES.CATALOG,
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: canonicalKeys.packages(locationParam),
          queryFn: () => marketplaceService.getPackages(locationParam),
          ...CACHE_POLICIES.CATALOG,
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: canonicalKeys.packageDiscovery(locationParam),
          queryFn: () => marketplaceService.getPackageDiscovery(locationParam),
          ...CACHE_POLICIES.CATALOG,
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: canonicalKeys.labs(),
          queryFn: async () => {
            const data = await marketplaceService.getLabs();
            writePublicCache('labs_all', data);
            return data;
          },
          ...CACHE_POLICIES.LABS,
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: canonicalKeys.reviews(),
          queryFn: async () => {
            const data = await marketplaceService.getPublicReviews();
            writePublicCache('public_reviews', data);
            return data;
          },
          ...CACHE_POLICIES.REVIEWS,
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: ['locations', 'cities', false],
          queryFn: () => locationService.getCities({ popularOnly: false }),
          ...CACHE_POLICIES.CATEGORIES,
        }),
    ];

    const total = allConcurrentTasks.length;
    let completed = 0;

    const dismiss = () => {
      if (cancelled || hasBootedThisSession()) return;
      markBootedThisSession();
      setProgress(100);
      setFadingOut(true);
      window.setTimeout(() => {
        if (!cancelled) setVisible(false);
      }, 260);
    };

    const safetyTimer = window.setTimeout(dismiss, 4500);

    const trackedPromises = allConcurrentTasks.map((task) =>
      task()
        .catch(() => undefined)
        .finally(() => {
          completed += 1;
          if (!cancelled) {
            setProgress((completed / total) * 100);
          }
        }),
    );

    void Promise.allSettled(trackedPromises).then(() => {
      window.clearTimeout(safetyTimer);
      dismiss();
    });

    return () => {
      cancelled = true;
      window.clearTimeout(safetyTimer);
    };
  }, [visible, queryClient, selectedLocation]);

  // Launch independent Background Website Prefetch Engine alongside/after homepage init
  useEffect(() => {
    startBackgroundPrefetch(queryClient, {
      city: selectedLocation?.cityName,
      pincode: selectedLocation?.pincode,
      isAuthenticated,
      portalScope: user?.portalScope,
      userId: user?.id,
    });
  }, [
    queryClient,
    selectedLocation?.cityName,
    selectedLocation?.pincode,
    isAuthenticated,
    user?.portalScope,
    user?.id,
  ]);

  if (!visible) return null;
  return <PathlineLabLoader progress={progress} fadingOut={fadingOut} />;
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
          <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFFFFF] px-6 text-center">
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
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFFFFF] px-6 text-center">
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
