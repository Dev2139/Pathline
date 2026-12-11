import { useQuery } from '@tanstack/react-query';
import { locationService } from '../services/location.service';

export function useCities(popularOnly = false) {
  return useQuery({
    queryKey: ['locations', 'cities', { popularOnly }],
    queryFn: () => locationService.getCities({ popularOnly }),
    staleTime: 5 * 60_000,
  });
}

export function useLocationSearch(query: string) {
  return useQuery({
    queryKey: ['locations', 'search', query],
    queryFn: () => locationService.searchLocations(query),
    enabled: query.trim().length >= 2,
    staleTime: 60_000,
  });
}

export function useCityAreas(cityId?: string) {
  return useQuery({
    queryKey: ['locations', 'areas', cityId],
    queryFn: () => locationService.getCityAreas(cityId!),
    enabled: Boolean(cityId),
    staleTime: 5 * 60_000,
  });
}
