import { useAuthStore } from '../stores/authStore';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { marketplaceService } from '../services/marketplaceService';
import {
  CACHE_POLICIES,
  canonicalKeys,
  readPublicCache,
  writePublicCache,
} from '../services/prefetchEngine';
import type { CategoryType, CustomerReviewsResponse, DiagnosticTest, HealthCategory, PackageSortOption, PartnerLab } from '../types/marketplace';

export function useCategories(type?: CategoryType) {
  const slot = `categories_${type || 'ALL'}`;
  return useQuery({
    queryKey: canonicalKeys.categories(type),
    queryFn: async () => {
      const data = await marketplaceService.getCategories(type);
      writePublicCache(slot, data);
      return data;
    },
    initialData: () => readPublicCache<HealthCategory[]>(slot),
    initialDataUpdatedAt: 0,
    ...CACHE_POLICIES.CATEGORIES,
  });
}

export function useDiseaseCategories() {
  return useQuery({
    queryKey: canonicalKeys.diseaseCategories(),
    queryFn: async () => {
      const data = await marketplaceService.getDiseaseCategories();
      writePublicCache('disease_categories', data);
      return data;
    },
    initialData: () => readPublicCache<HealthCategory[]>('disease_categories'),
    initialDataUpdatedAt: 0,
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
  return useQuery({
    queryKey: canonicalKeys.tests(params),
    queryFn: async () => {
      const data = await marketplaceService.getTests(params);
      if (isUnfiltered) writePublicCache('tests_all', data);
      return data;
    },
    initialData: isUnfiltered ? () => readPublicCache<DiagnosticTest[]>('tests_all') : undefined,
    initialDataUpdatedAt: isUnfiltered ? 0 : undefined,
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
  return useQuery({
    queryKey: canonicalKeys.packages(params),
    queryFn: () => marketplaceService.getPackages(params),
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
  return useQuery({
    queryKey: canonicalKeys.packageDiscovery(params),
    queryFn: () => marketplaceService.getPackageDiscovery(params),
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
  return useQuery({
    queryKey: canonicalKeys.labs(params),
    queryFn: async () => {
      const data = await marketplaceService.getLabs(params);
      if (isUnfiltered) writePublicCache('labs_all', data);
      return data;
    },
    initialData: isUnfiltered ? () => readPublicCache<PartnerLab[]>('labs_all') : undefined,
    initialDataUpdatedAt: isUnfiltered ? 0 : undefined,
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
  return useQuery({
    queryKey: canonicalKeys.reviews(),
    queryFn: async () => {
      const data = await marketplaceService.getPublicReviews();
      writePublicCache('public_reviews', data);
      return data;
    },
    initialData: () => readPublicCache<CustomerReviewsResponse>('public_reviews'),
    initialDataUpdatedAt: 0,
    ...CACHE_POLICIES.REVIEWS,
  });
}
