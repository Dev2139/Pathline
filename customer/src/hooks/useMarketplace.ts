import { useAuthStore } from '../stores/authStore';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { marketplaceService } from '../services/marketplaceService';
import {
  CACHE_POLICIES,
  canonicalKeys,
  readPublicCacheEntry,
  writePublicCache,
} from '../services/prefetchEngine';
import type { CategoryType, CustomerReviewsResponse, DiagnosticTest, HealthCategory, HealthPackage, PackageSortOption, PartnerLab } from '../types/marketplace';

export function useCategories(type?: CategoryType) {
  const slot = `categories_${type || 'ALL'}`;
  const cached = readPublicCacheEntry<HealthCategory[]>(slot);
  return useQuery({
    queryKey: canonicalKeys.categories(type),
    queryFn: async () => {
      const data = await marketplaceService.getCategories(type);
      writePublicCache(slot, data);
      return data;
    },
    initialData: cached?.data,
    initialDataUpdatedAt: cached?.savedAt,
    ...CACHE_POLICIES.CATEGORIES,
  });
}

export function useDiseaseCategories() {
  const cached = readPublicCacheEntry<HealthCategory[]>('disease_categories');
  return useQuery({
    queryKey: canonicalKeys.diseaseCategories(),
    queryFn: async () => {
      const data = await marketplaceService.getDiseaseCategories();
      writePublicCache('disease_categories', data);
      return data;
    },
    initialData: cached?.data,
    initialDataUpdatedAt: cached?.savedAt,
    ...CACHE_POLICIES.CATALOG,
  });
}

export function useDiseaseCategoryBySlug(
  slug: string,
  location?: { city?: string; pincode?: string },
) {
  return useQuery({
    queryKey: ['disease-category', slug, location?.city || '', location?.pincode || ''],
    queryFn: () => marketplaceService.getDiseaseCategoryBySlug(slug, location),
    enabled: Boolean(slug),
    placeholderData: keepPreviousData,
    ...CACHE_POLICIES.CATALOG,
  });
}

export function useTests(params?: { category?: string; q?: string; labId?: string }) {
  const isUnfiltered = !params?.category && !params?.q && !params?.labId;
  const cached = isUnfiltered ? readPublicCacheEntry<DiagnosticTest[]>('tests_all') : undefined;
  return useQuery({
    queryKey: canonicalKeys.tests(params),
    queryFn: async () => {
      const data = await marketplaceService.getTests(params);
      if (isUnfiltered) writePublicCache('tests_all', data);
      return data;
    },
    initialData: cached?.data,
    initialDataUpdatedAt: cached?.savedAt,
    placeholderData: keepPreviousData,
    ...CACHE_POLICIES.CATALOG,
  });
}

export function useTestBySlug(slug: string, location?: { city?: string; pincode?: string }) {
  return useQuery({
    queryKey: ['test', slug, location?.city || '', location?.pincode || ''],
    queryFn: () => marketplaceService.getTestBySlug(slug, location),
    enabled: Boolean(slug),
    ...CACHE_POLICIES.CATALOG,
  });
}

export function usePackages(params?: {
  category?: string;
  audience?: string;
  sort?: PackageSortOption;
  q?: string;
  city?: string;
  pincode?: string;
}) {
  const isUnfiltered = !params?.category && !params?.audience && !params?.sort && !params?.q && !params?.city && !params?.pincode;
  const isCityOnly = !params?.category && !params?.audience && !params?.sort && !params?.q && Boolean(params?.city);
  const slot = isUnfiltered
    ? 'packages_all'
    : isCityOnly
      ? `packages_city_${(params?.city || '').toLowerCase()}`
      : undefined;
  const cached = slot
    ? readPublicCacheEntry<HealthPackage[]>(slot) ?? readPublicCacheEntry<HealthPackage[]>('packages_all')
    : undefined;
  return useQuery({
    queryKey: canonicalKeys.packages(params),
    queryFn: async () => {
      const data = await marketplaceService.getPackages(params);
      if (slot) writePublicCache(slot, data);
      if (isUnfiltered) writePublicCache('packages_all', data);
      return data;
    },
    initialData: cached?.data,
    initialDataUpdatedAt: cached?.savedAt,
    placeholderData: keepPreviousData,
    ...CACHE_POLICIES.CATALOG,
  });
}

export function usePackageDiscovery(params?: {
  category?: string;
  audience?: string;
  sort?: PackageSortOption;
  q?: string;
  city?: string;
  pincode?: string;
}) {
  const isDefaultSort = !params?.sort || params.sort === 'recommended';
  const isBaseQuery = (!params?.category || params.category === 'ALL') && !params?.audience && !params?.q && isDefaultSort;
  const slot = isBaseQuery
    ? params?.city
      ? `pkg_discovery_city_${params.city.toLowerCase()}`
      : 'pkg_discovery_all'
    : undefined;
  const cached = slot
    ? readPublicCacheEntry<{ packages: HealthPackage[]; totalCount: number; allLocationTotal: number; filterTabs: Array<{ slug: string; label: string; count: number }>; appliedSort: PackageSortOption; location: { city: string | null; pincode: string | null }; rankingConfig: { mostBookedVisible: boolean; bestValueVisible: boolean } }>(slot) ??
      readPublicCacheEntry<{ packages: HealthPackage[]; totalCount: number; allLocationTotal: number; filterTabs: Array<{ slug: string; label: string; count: number }>; appliedSort: PackageSortOption; location: { city: string | null; pincode: string | null }; rankingConfig: { mostBookedVisible: boolean; bestValueVisible: boolean } }>('pkg_discovery_all')
    : undefined;
  return useQuery({
    queryKey: canonicalKeys.packageDiscovery(params),
    queryFn: async () => {
      const data = await marketplaceService.getPackageDiscovery(params);
      if (slot) writePublicCache(slot, data);
      if (isBaseQuery && !params?.city) writePublicCache('pkg_discovery_all', data);
      return data;
    },
    initialData: cached?.data,
    initialDataUpdatedAt: cached?.savedAt,
    placeholderData: keepPreviousData,
    ...CACHE_POLICIES.CATALOG,
  });
}

export function usePackageBySlug(
  slug: string,
  location?: { city?: string; pincode?: string },
) {
  return useQuery({
    queryKey: ['package', slug, location?.city || '', location?.pincode || ''],
    queryFn: () => marketplaceService.getPackageBySlug(slug, location),
    enabled: Boolean(slug),
    ...CACHE_POLICIES.CATALOG,
  });
}

export function useLabs(params?: { city?: string; pincode?: string; q?: string }) {
  const isUnfiltered = !params?.city && !params?.pincode && !params?.q;
  const cached = isUnfiltered ? readPublicCacheEntry<PartnerLab[]>('labs_all') : undefined;
  return useQuery({
    queryKey: canonicalKeys.labs(params),
    queryFn: async () => {
      const data = await marketplaceService.getLabs(params);
      if (isUnfiltered) writePublicCache('labs_all', data);
      return data;
    },
    initialData: cached?.data,
    initialDataUpdatedAt: cached?.savedAt,
    placeholderData: keepPreviousData,
    ...CACHE_POLICIES.LABS,
  });
}

export function useLabBySlug(slug: string) {
  return useQuery({
    queryKey: ['lab', slug],
    queryFn: () => marketplaceService.getLabBySlug(slug),
    enabled: Boolean(slug),
    ...CACHE_POLICIES.LABS,
  });
}

export function useBookings() {
  const account = useAuthStore((s) => s.user?.id);
  return useQuery({
    queryKey: ['bookings', account],
    refetchOnWindowFocus: 'always',
    refetchInterval: (query) =>
      query.state.data?.some((booking) => !['CANCELLED', 'COMPLETED'].includes(booking.status))
        ? 10_000
        : false,
    refetchIntervalInBackground: false,
    ...CACHE_POLICIES.BOOKINGS,
    queryFn: () => marketplaceService.getBookings(),
  });
}

export function useReports() {
  const account = useAuthStore((s) => s.user?.id);
  return useQuery({
    queryKey: ['reports', account],
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    staleTime: 30_000,
    gcTime: 5 * 60_000,
    queryFn: () => marketplaceService.getReports(),
  });
}

export function usePublicReviews() {
  const cached = readPublicCacheEntry<CustomerReviewsResponse>('public_reviews');
  return useQuery({
    queryKey: canonicalKeys.reviews(),
    queryFn: async () => {
      const data = await marketplaceService.getPublicReviews();
      writePublicCache('public_reviews', data);
      return data;
    },
    initialData: cached?.data,
    initialDataUpdatedAt: cached?.savedAt,
    ...CACHE_POLICIES.REVIEWS,
  });
}
