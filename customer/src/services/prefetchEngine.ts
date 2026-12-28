import type { QueryClient } from '@tanstack/react-query';
import { marketplaceService } from './marketplaceService';
import { locationService } from './location.service';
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

export function readPublicCacheEntry<T>(slot: string): { data: T; savedAt: number } | undefined {
  if (typeof window === 'undefined') return undefined;
  const key = `${PERSIST_PREFIX}${slot}`;
  try {
    const raw = window.sessionStorage.getItem(key) ?? window.localStorage.getItem(key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { savedAt: number; data: T };
    if (!parsed || typeof parsed.savedAt !== 'number') return undefined;
    if (Date.now() - parsed.savedAt > PERSIST_TTL_MS) {
      window.sessionStorage.removeItem(key);
      window.localStorage.removeItem(key);
      return undefined;
    }
    return parsed;
  } catch {
    return undefined;
  }
}

export function readPublicCache<T>(slot: string): T | undefined {
  return readPublicCacheEntry<T>(slot)?.data;
}

export function writePublicCache<T>(slot: string, data: T): void {
  if (typeof window === 'undefined') return;
  const key = `${PERSIST_PREFIX}${slot}`;
  try {
    const serialized = JSON.stringify({ savedAt: Date.now(), data });
    if (serialized.length < 1_500_000) {
      window.sessionStorage.setItem(key, serialized);
      window.localStorage.setItem(key, serialized);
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
  '/careers': () => import('../pages/CareersPage'),
  '/health-calculators': () => import('../pages/HealthCalculatorsHubPage'),
  '/partner/collection': () => import('../pages/CollectionPartnerPage'),
  '/partner/laboratory': () => import('../pages/LaboratoryPartnerPage'),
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

  const locationParam = opts.city || opts.pincode
    ? { city: opts.city, pincode: opts.pincode }
    : undefined;

  // Immediately preload every main route JS chunk in parallel (zero idle delay!)
  const routesToPreload = [
    '/packages',
    '/tests',
    '/labs',
    '/health-packages/:slug',
    '/tests/:slug',
    '/search',
    '/cart',
    '/checkout',
    '/account',
    '/support',
    '/careers',
    '/health-calculators',
    '/contact',
  ];
  routesToPreload.forEach((route) => prefetchRouteModule(route));

  // Immediately fire ALL secondary APIs concurrently right alongside the homepage!
  const apiTasks: Array<() => Promise<unknown>> = [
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
        queryKey: canonicalKeys.packages(),
        queryFn: async () => {
          const data = await marketplaceService.getPackages();
          writePublicCache('packages_all', data);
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
        queryKey: canonicalKeys.labs(),
        queryFn: async () => {
          const data = await marketplaceService.getLabs();
          writePublicCache('labs_all', data);
          return data;
        },
        ...CACHE_POLICIES.LABS,
      }),
    ...(opts.city
      ? [
          () =>
            queryClient.prefetchQuery({
              queryKey: canonicalKeys.labs({ city: opts.city }),
              queryFn: () => marketplaceService.getLabs({ city: opts.city }),
              ...CACHE_POLICIES.LABS,
            }),
        ]
      : []),
    () =>
      queryClient.prefetchQuery({
        queryKey: ['locations', 'cities', false],
        queryFn: () => locationService.getCities({ popularOnly: false }),
        ...CACHE_POLICIES.CATEGORIES,
      }),
    ...(locationParam
      ? [
          () =>
            queryClient.prefetchQuery({
              queryKey: canonicalKeys.packages(locationParam),
              queryFn: () => marketplaceService.getPackages(locationParam),
              ...CACHE_POLICIES.CATALOG,
            }),
        ]
      : []),
  ];

  if (opts.isAuthenticated && opts.portalScope === 'customer' && opts.userId) {
    apiTasks.push(
      () =>
        queryClient.prefetchQuery({
          queryKey: ['bookings', opts.userId],
          queryFn: () => marketplaceService.getBookings(),
          ...CACHE_POLICIES.BOOKINGS,
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: ['reports', opts.userId],
          queryFn: () => marketplaceService.getReports(),
          ...CACHE_POLICIES.CATALOG,
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: ['customer-booking-addresses', true],
          queryFn: () => marketplaceService.getBookingAddresses(),
          ...CACHE_POLICIES.LABS,
        }),
    );
  }

  void runWithConcurrency(apiTasks, 6);
}

export function resetPrefetchEngineState(): void {
  prefetchStartedForKey = '';
}
