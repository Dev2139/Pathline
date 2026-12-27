import type { QueryClient } from '@tanstack/react-query';
import { marketplaceService } from './marketplaceService';
import type { PackageSortOption } from '../types/marketplace';

export const CACHE_POLICIES = {
  CATEGORIES: { staleTime: 30 * 60_000, gcTime: 60 * 60_000 },
  CATALOG: { staleTime: 10 * 60_000, gcTime: 30 * 60_000 },
  LABS: { staleTime: 5 * 60_000, gcTime: 30 * 60_000 },
  REVIEWS: { staleTime: 15 * 60_000, gcTime: 30 * 60_000 },
  BOOKINGS: { staleTime: 25_000, gcTime: 5 * 60_000 },
} as const;

// ---------------------------------------------------------------------------
// Canonical Query Key Builders — guaranteed 100% cache hit between prefetch & pages
// ---------------------------------------------------------------------------
export const canonicalKeys = {
  categories: (type?: string) => ['categories', type || 'ALL'] as const,
  diseaseCategories: () => ['disease-categories'] as const,
  tests: (params?: { category?: string; q?: string; labId?: string }) =>
    ['tests', params?.category || '', params?.q || '', params?.labId || ''] as const,
  packages: (params?: {
    category?: string;
    audience?: string;
    sort?: PackageSortOption;
    q?: string;
    city?: string;
    pincode?: string;
  }) =>
    [
      'packages',
      params?.category || 'ALL',
      params?.audience || '',
      params?.sort || '',
      params?.q || '',
      params?.city || '',
      params?.pincode || '',
    ] as const,
  packageDiscovery: (params?: {
    category?: string;
    audience?: string;
    sort?: PackageSortOption;
    q?: string;
    city?: string;
    pincode?: string;
  }) =>
    [
      'package-discovery',
      params?.category || 'ALL',
      params?.audience || '',
      params?.sort || 'recommended',
      params?.q || '',
      params?.city || '',
      params?.pincode || '',
    ] as const,
  labs: (params?: { city?: string; pincode?: string; q?: string }) =>
    ['labs', params?.city || '', params?.pincode || '', params?.q || ''] as const,
  reviews: () => ['public-reviews'] as const,
};

// ---------------------------------------------------------------------------
// Safe Versioned Public Catalog Persistence (non-sensitive public data ONLY)
// Never stores auth tokens, customer profile, reports, bookings, or payments.
// ---------------------------------------------------------------------------
const PERSIST_PREFIX = 'pathline_pub_v1:';
const PERSIST_TTL_MS = 30 * 60_000;

export function readPublicCache<T>(slot: string): T | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = window.localStorage.getItem(`${PERSIST_PREFIX}${slot}`);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { savedAt: number; data: T };
    if (!parsed || typeof parsed.savedAt !== 'number') return undefined;
    if (Date.now() - parsed.savedAt > PERSIST_TTL_MS) {
      window.localStorage.removeItem(`${PERSIST_PREFIX}${slot}`);
      return undefined;
    }
    return parsed.data;
  } catch {
    return undefined;
  }
}

export function writePublicCache<T>(slot: string, data: T): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify({ savedAt: Date.now(), data });
    if (serialized.length < 400_000) {
      window.localStorage.setItem(`${PERSIST_PREFIX}${slot}`, serialized);
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

// ---------------------------------------------------------------------------
// Route JS Module Preloading
// ---------------------------------------------------------------------------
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
    w.requestIdleCallback(fn, { timeout: 1800 });
  } else {
    window.setTimeout(fn, 180);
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
 * Hydrates public catalog immediately using canonical keys shared with every page.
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

    const locationParam = opts.city || opts.pincode
      ? { city: opts.city, pincode: opts.pincode }
      : undefined;

    const apiTasks: Array<() => Promise<unknown>> = [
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
          queryKey: canonicalKeys.packageDiscovery({
            category: 'ALL',
            sort: 'recommended',
            city: opts.city,
            pincode: opts.pincode,
          }),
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
          queryKey: canonicalKeys.packages(locationParam),
          queryFn: () => marketplaceService.getPackages(locationParam),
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
    ];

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
