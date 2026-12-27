import type { QueryClient } from '@tanstack/react-query';
import { marketplaceService } from './marketplaceService';

export const CACHE_POLICIES = {
  CATEGORIES: { staleTime: 30 * 60_000, gcTime: 60 * 60_000 },
  CATALOG: { staleTime: 10 * 60_000, gcTime: 30 * 60_000 },
  LABS: { staleTime: 5 * 60_000, gcTime: 30 * 60_000 },
  REVIEWS: { staleTime: 15 * 60_000, gcTime: 30 * 60_000 },
  BOOKINGS: { staleTime: 25_000, gcTime: 5 * 60_000 },
} as const;

const ROUTE_LOADERS: Record<string, () => Promise<unknown>> = {
  '/': () => import('../pages/HomePage'),
  '/tests': () => import('../pages/TestsPage'),
  '/packages': () => import('../pages/PackagesPage'),
  '/tests/:slug': () => import('../pages/TestDetailsPage'),
  '/health-packages/:slug': () => import('../pages/PackageDetailsPage'),
  '/labs': () => import('../pages/LabsPage'),
  '/search': () => import('../pages/SearchPage'),
  '/cart': () => import('../pages/CartPage'),
  '/checkout': () => import('../pages/CheckoutPage'),
  '/account': () => import('../pages/AccountPages'),
  '/account/bookings': () => import('../pages/AccountPages'),
  '/account/reports': () => import('../pages/AccountPages'),
  '/support': () => import('../pages/SupportPage'),
  '/contact': () => import('../pages/ContactPage'),
  '/faq': () => import('../pages/InfoPage'),
};

const prefetchedModules = new Set<string>();
let prefetchStartedForKey = '';

function isSlowOrDataSaverConnection(): boolean {
  if (typeof navigator === 'undefined') return false;
  const conn = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;
  if (!conn) return false;
  if (conn.saveData) return true;
  return conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g';
}

function shouldPauseBackgroundPrefetch(): boolean {
  if (typeof document !== 'undefined' && document.hidden) return true;
  if (typeof window !== 'undefined') {
    const p = window.location.pathname;
    if (p.startsWith('/checkout') || p.startsWith('/booking')) return true;
  }
  return isSlowOrDataSaverConnection();
}

/**
 * Preload a route's JS module chunk without mounting it in the DOM.
 * Safe to call on link hover, focus, or during browser idle time.
 */
export function prefetchRouteModule(path: string): void {
  const loader = ROUTE_LOADERS[path];
  if (!loader || prefetchedModules.has(path)) return;
  if (isSlowOrDataSaverConnection()) return;
  prefetchedModules.add(path);
  void loader().catch(() => {
    prefetchedModules.delete(path);
  });
}

async function runWithConcurrency(tasks: Array<() => Promise<unknown>>, limit: number): Promise<void> {
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, tasks.length) }, async () => {
    while (index < tasks.length) {
      if (shouldPauseBackgroundPrefetch()) return;
      const current = index;
      index += 1;
      try {
        await tasks[current]?.();
      } catch {
        // Non-critical background prefetch failures are safely ignored
      }
    }
  });
  await Promise.all(workers);
}

function scheduleIdle(fn: () => void): void {
  if (typeof window === 'undefined') return;
  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof w.requestIdleCallback === 'function') {
    w.requestIdleCallback(fn, { timeout: 2500 });
  } else {
    window.setTimeout(fn, 250);
  }
}

export interface BackgroundPrefetchOptions {
  city?: string;
  pincode?: string;
  isAuthenticated: boolean;
  portalScope?: string;
  userId?: string;
}

/**
 * Global background prefetch engine.
 * Runs only after homepage critical rendering completes.
 * Only executes safe, read-only GET queries using the exact same query keys as pages.
 */
export function startBackgroundPrefetch(
  queryClient: QueryClient,
  opts: BackgroundPrefetchOptions,
): void {
  if (shouldPauseBackgroundPrefetch()) return;
  const runKey = `${opts.city ?? ''}|${opts.pincode ?? ''}|${opts.isAuthenticated ? opts.userId ?? '' : 'guest'}`;
  if (prefetchStartedForKey === runKey) return;
  prefetchStartedForKey = runKey;

  scheduleIdle(() => {
    if (shouldPauseBackgroundPrefetch()) return;

    const apiTasks: Array<() => Promise<unknown>> = [
      () =>
        queryClient.prefetchQuery({
          queryKey: ['categories', 'ALL'],
          queryFn: () => marketplaceService.getCategories(),
          ...CACHE_POLICIES.CATEGORIES,
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: ['categories', 'LIFE_STAGE'],
          queryFn: () => marketplaceService.getCategories('LIFE_STAGE'),
          ...CACHE_POLICIES.CATEGORIES,
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: ['disease-categories'],
          queryFn: () => marketplaceService.getDiseaseCategories(),
          ...CACHE_POLICIES.CATALOG,
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: ['tests', undefined],
          queryFn: () => marketplaceService.getTests(),
          ...CACHE_POLICIES.CATALOG,
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: [
            'package-discovery',
            {
              category: 'ALL',
              audience: undefined,
              sort: 'recommended',
              city: opts.city,
              pincode: opts.pincode,
            },
          ],
          queryFn: () =>
            marketplaceService.getPackageDiscovery({
              category: 'ALL',
              sort: 'recommended',
              city: opts.city,
              pincode: opts.pincode,
            }),
          ...CACHE_POLICIES.CATALOG,
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: ['labs', undefined],
          queryFn: () => marketplaceService.getLabs(),
          ...CACHE_POLICIES.LABS,
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: ['public-reviews'],
          queryFn: () => marketplaceService.getPublicReviews(),
          ...CACHE_POLICIES.REVIEWS,
        }),
    ];

    // Authenticated customer-only safe summary prefetch (never admin/agent/lab or full medical reports)
    if (opts.isAuthenticated && opts.portalScope === 'customer' && opts.userId) {
      apiTasks.push(() =>
        queryClient.prefetchQuery({
          queryKey: ['bookings', opts.userId],
          queryFn: () => marketplaceService.getBookings(),
          ...CACHE_POLICIES.BOOKINGS,
        }),
      );
    }

    void runWithConcurrency(apiTasks, 4).then(() => {
      if (shouldPauseBackgroundPrefetch()) return;
      scheduleIdle(() => {
        [
          '/packages',
          '/tests',
          '/labs',
          '/health-packages/:slug',
          '/tests/:slug',
          '/search',
          '/cart',
          '/account/bookings',
          '/support',
        ].forEach((route) => prefetchRouteModule(route));
      });
    });
  });
}

export function resetPrefetchEngineState(): void {
  prefetchStartedForKey = '';
}
