import type { QueryClient } from '@tanstack/react-query';
import { marketplaceService, customerApiClient } from './marketplaceService';
import { locationService } from './location.service';
import { idbClearAll, idbGetAllValid, idbSet } from './idbCache';
import type { PackageSortOption } from '../types/marketplace';

export const CACHE_POLICIES = {
  CATEGORIES: { staleTime: 60 * 60_000, gcTime: 24 * 60 * 60_000 },
  CATALOG: { staleTime: 30 * 60_000, gcTime: 24 * 60 * 60_000 },
  LABS: { staleTime: 10 * 60_000, gcTime: 60 * 60_000 },
  REVIEWS: { staleTime: 30 * 60_000, gcTime: 24 * 60 * 60_000 },
  BOOKINGS: { staleTime: 30_000, gcTime: 10 * 60_000 },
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
const PERSIST_TTL_MS = 24 * 60 * 60_000; // 24 hours max persistence
const CATALOG_VERSION_KEY = 'pathline_catalog_version_v1';

// In-memory mirror so IDB-hydrated records are synchronously readable without blocking
const memoryMirror = new Map<string, { data: unknown; savedAt: number }>();

export function readPublicCacheEntry<T>(slot: string): { data: T; savedAt: number } | undefined {
  const mem = memoryMirror.get(slot);
  if (mem && Date.now() - mem.savedAt <= PERSIST_TTL_MS) {
    return mem as { data: T; savedAt: number };
  }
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
    memoryMirror.set(slot, parsed);
    return parsed;
  } catch {
    return undefined;
  }
}

export function readPublicCache<T>(slot: string): T | undefined {
  return readPublicCacheEntry<T>(slot)?.data;
}

export function writePublicCache<T>(slot: string, data: T): void {
  const savedAt = Date.now();
  memoryMirror.set(slot, { data, savedAt });
  if (typeof window === 'undefined') return;
  const key = `${PERSIST_PREFIX}${slot}`;
  try {
    const serialized = JSON.stringify({ savedAt, data });
    if (serialized.length < 1_500_000) {
      window.sessionStorage.setItem(key, serialized);
      window.localStorage.setItem(key, serialized);
    }
  } catch {
    // Ignore storage quota or private-mode errors — IndexedDB handles large payloads below
  }
  // Persist to IndexedDB asynchronously (no 5 MB localStorage ceiling)
  void idbSet(slot, data, PERSIST_TTL_MS);
}

/**
 * Hydrates TanStack Query's in-memory cache from persistent IndexedDB on app startup
 * so returning visitors and browser refreshes render immediately with zero waiting.
 */
export async function hydrateQueryClientFromIdb(queryClient: QueryClient): Promise<number> {
  const entries = await idbGetAllValid();
  let hydrated = 0;
  for (const entry of entries) {
    memoryMirror.set(entry.key, { data: entry.data, savedAt: entry.savedAt });
    let queryKey: readonly unknown[] | null = null;
    if (entry.key === 'categories_ALL') queryKey = canonicalKeys.categories('ALL');
    else if (entry.key === 'categories_LIFE_STAGE') queryKey = canonicalKeys.categories('LIFE_STAGE');
    else if (entry.key === 'categories_HEALTH_CONCERN') queryKey = canonicalKeys.categories('HEALTH_CONCERN');
    else if (entry.key === 'categories_ORGAN') queryKey = canonicalKeys.categories('ORGAN');
    else if (entry.key === 'disease_categories') queryKey = canonicalKeys.diseaseCategories();
    else if (entry.key === 'tests_all') queryKey = canonicalKeys.tests();
    else if (entry.key === 'packages_all') queryKey = canonicalKeys.packages();
    else if (entry.key.startsWith('packages_city_')) {
      queryKey = canonicalKeys.packages({ city: entry.key.replace('packages_city_', '') });
    } else if (entry.key === 'labs_all') queryKey = canonicalKeys.labs();
    else if (entry.key === 'public_reviews') queryKey = canonicalKeys.reviews();

    if (queryKey && !queryClient.getQueryData(queryKey)) {
      queryClient.setQueryData(queryKey, entry.data, { updatedAt: entry.savedAt });
      hydrated += 1;
    }
  }
  return hydrated;
}

/**
 * Lightweight version check against GET /api/v1/public/cache-version.
 * If an Admin/Super Admin updated tests, packages, labs, or content,
 * clears stale public caches and triggers silent background revalidation.
 */
export async function syncCatalogVersion(queryClient: QueryClient): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const res = await customerApiClient.get<{ version: number; updatedAt: string }>(
      '/public/cache-version',
    );
    const serverVersion = String(res.version ?? '');
    if (!serverVersion) return;
    const localVersion = window.localStorage.getItem(CATALOG_VERSION_KEY);
    if (localVersion && localVersion !== serverVersion) {
      memoryMirror.clear();
      await idbClearAll();
      Object.keys(window.localStorage)
        .filter((k) => k.startsWith(PERSIST_PREFIX))
        .forEach((k) => window.localStorage.removeItem(k));
      Object.keys(window.sessionStorage)
        .filter((k) => k.startsWith(PERSIST_PREFIX))
        .forEach((k) => window.sessionStorage.removeItem(k));
      void queryClient.invalidateQueries({ queryKey: ['categories'] });
      void queryClient.invalidateQueries({ queryKey: ['disease-categories'] });
      void queryClient.invalidateQueries({ queryKey: ['tests'] });
      void queryClient.invalidateQueries({ queryKey: ['packages'] });
      void queryClient.invalidateQueries({ queryKey: ['package-discovery'] });
      void queryClient.invalidateQueries({ queryKey: ['labs'] });
      void queryClient.invalidateQueries({ queryKey: ['public-reviews'] });
    }
    window.localStorage.setItem(CATALOG_VERSION_KEY, serverVersion);
  } catch {
    // Non-blocking: existing valid cached data remains active offline/on error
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
