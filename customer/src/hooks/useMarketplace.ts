import { useAuthStore } from '../stores/authStore';
import { useQuery } from '@tanstack/react-query';
import { marketplaceService } from '../services/marketplaceService';
import { CACHE_POLICIES } from '../services/prefetchEngine';
import type { CategoryType, PackageSortOption } from '../types/marketplace';

export function useCategories(type?: CategoryType) {
  return useQuery({
    queryKey: ['categories', type ?? 'ALL'],
    queryFn: () => marketplaceService.getCategories(type),
    ...CACHE_POLICIES.CATEGORIES,
  });
}

export function useDiseaseCategories() {
  return useQuery({
    queryKey: ['disease-categories'],
    queryFn: () => marketplaceService.getDiseaseCategories(),
    ...CACHE_POLICIES.CATALOG,
  });
}

export function useDiseaseCategoryBySlug(
  slug: string,
  location?: { city?: string; pincode?: string },
) {
  return useQuery({
    queryKey: ['disease-category', slug, location?.city ?? '', location?.pincode ?? ''],
    queryFn: () => marketplaceService.getDiseaseCategoryBySlug(slug, location),
    enabled: Boolean(slug),
    ...CACHE_POLICIES.CATALOG,
  });
}

export function useTests(params?: { category?: string; q?: string; labId?: string }) {
  return useQuery({
    queryKey: ['tests', params],
    queryFn: () => marketplaceService.getTests(params),
    ...CACHE_POLICIES.CATALOG,
  });
}

export function useTestBySlug(slug: string, location?: { city?: string; pincode?: string }) {
  return useQuery({
    queryKey: ['test', slug, location?.city ?? '', location?.pincode ?? ''],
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
    queryKey: ['packages', params],
    queryFn: () => marketplaceService.getPackages(params),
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
    queryKey: ['package-discovery', params],
    queryFn: () => marketplaceService.getPackageDiscovery(params),
    ...CACHE_POLICIES.CATALOG,
  });
}

export function usePackageBySlug(
  slug: string,
  location?: { city?: string; pincode?: string },
) {
  return useQuery({
    queryKey: ['package', slug, location?.city ?? '', location?.pincode ?? ''],
    queryFn: () => marketplaceService.getPackageBySlug(slug, location),
    enabled: Boolean(slug),
    ...CACHE_POLICIES.CATALOG,
  });
}

export function useLabs(params?: { city?: string; pincode?: string; q?: string }) {
  return useQuery({
    queryKey: ['labs', params],
    queryFn: () => marketplaceService.getLabs(params),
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
    queryKey: ['public-reviews'],
    queryFn: () => marketplaceService.getPublicReviews(),
    ...CACHE_POLICIES.REVIEWS,
  });
}
