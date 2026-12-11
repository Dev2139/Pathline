import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SelectedLocation } from '../types/location.types';

interface LocationStoreState {
  selectedLocation: SelectedLocation | null;
  recentLocations: SelectedLocation[];
  setSelectedLocation: (location: SelectedLocation) => void;
  clearSelectedLocation: () => void;
}

export const useLocationStore = create<LocationStoreState>()(
  persist(
    (set) => ({
      selectedLocation: null,
      recentLocations: [],
      setSelectedLocation: (location) =>
        set((state) => {
          const key = `${location.cityId}:${location.pincode ?? ''}`;
          const deduped = state.recentLocations.filter(
            (item) => `${item.cityId}:${item.pincode ?? ''}` !== key,
          );
          const nextRecent =
            location.serviceabilityStatus === 'available'
              ? [location, ...deduped].slice(0, 3)
              : state.recentLocations;

          return {
            selectedLocation: location,
            recentLocations: nextRecent,
          };
        }),
      clearSelectedLocation: () => set({ selectedLocation: null }),
    }),
    {
      name: 'pathline-customer-location-v1',
      partialize: (state) => ({
        selectedLocation: state.selectedLocation,
        recentLocations: state.recentLocations,
      }),
    },
  ),
);
