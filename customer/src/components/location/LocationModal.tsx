import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, MapPin, Search, ShieldCheck, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { useCities } from '../../hooks/useLocationQueries';
import { locationService } from '../../services/location.service';
import { useLocationStore } from '../../stores/locationStore';
import type { City, SelectedLocation, ServiceabilityResult } from '../../types/location.types';
import { DetectLocationButton } from './DetectLocationButton';
import { CityLandmarkIcon } from './CityLandmarkIcon';

export const LocationModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const queryClient = useQueryClient();
  const { selectedLocation, setSelectedLocation } = useLocationStore();

  const { data: allCities = [], isLoading: citiesLoading, isError, refetch } = useCities(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [detectError, setDetectError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const popularCities = useMemo(() => {
    const flagged = allCities.filter((c) => c.isPopular);
    return (flagged.length > 0 ? flagged : allCities).slice(0, 8);
  }, [allCities]);

  const filteredCities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allCities;
    return allCities.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.state.toLowerCase().includes(q) ||
        (c.district ?? '').toLowerCase().includes(q),
    );
  }, [allCities, searchQuery]);

  useEffect(() => {
    if (!open) {
      setSearchQuery('');
      setDetectError(null);
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    const key = 'pathline-auto-geo-prompted-v1';
    let cancelled = false;
    const canDetect = () => {
      const state = useLocationStore.getState();
      return !cancelled && !state.selectedLocation?.cityId;
    };

    const timer = window.setTimeout(() => {
      void (async () => {
        if (!navigator.geolocation || !canDetect() || localStorage.getItem(key)) return;
        const permission = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null);
        if (!canDetect() || localStorage.getItem(key)) return;
        localStorage.setItem(key, '1');
        if (permission?.state === 'denied') return;
        navigator.geolocation.getCurrentPosition(
          ({ coords }) => {
            if (!canDetect()) return;
            void locationService
              .reverseGeocode(coords.latitude, coords.longitude)
              .then((result) => {
                if (!canDetect() || !result.cityName) return;
                const cityId =
                  result.cityId ??
                  `city-${result.cityName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
                setSelectedLocation({
                  cityId,
                  cityName: result.cityName,
                  state: result.state ?? '',
                  pincode: result.pincode ?? '',
                  serviceabilityStatus: 'available',
                });
                void queryClient.invalidateQueries({ queryKey: ['labs'] });
                void queryClient.invalidateQueries({ queryKey: ['package-discovery'] });
                toast.success(`Location detected: ${result.cityName}`);
              })
              .catch(() => undefined);
          },
          () => undefined,
          { timeout: 10000, maximumAge: 60000 },
        );
      })().catch(() => undefined);
    }, 600);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [queryClient, setSelectedLocation]);

  const selectCity = (city: City, override?: Partial<SelectedLocation>) => {
    const nextLoc: SelectedLocation = {
      cityId: city.id,
      cityName: city.name,
      state: city.state,
      pincode: override?.pincode ?? '',
      serviceabilityStatus: 'available',
    };
    setSelectedLocation(nextLoc);
    void queryClient.invalidateQueries({ queryKey: ['labs'] });
    void queryClient.invalidateQueries({ queryKey: ['package-discovery'] });
    toast.success(`Location set to ${city.name}`);
    onClose();
  };

  const handleDetected = (result: ServiceabilityResult) => {
    setDetectError(null);
    const matched = allCities.find(
      (c) => c.id === result.cityId || c.name.toLowerCase() === result.cityName.toLowerCase(),
    );
    if (matched) {
      selectCity(matched, { pincode: result.pincode });
    } else if (result.serviceable && result.cityName) {
      setSelectedLocation({
        cityId: result.cityId ?? `city-${result.cityName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        cityName: result.cityName,
        state: result.state ?? '',
        pincode: result.pincode,
        serviceabilityStatus: 'available',
      });
      void queryClient.invalidateQueries({ queryKey: ['labs'] });
      void queryClient.invalidateQueries({ queryKey: ['package-discovery'] });
      toast.success(`Location set to ${result.cityName}`);
      onClose();
    } else {
      setDetectError(result.message || 'Could not detect your city. Please select it below.');
    }
  };

  const isSearching = searchQuery.trim().length > 0;

  return (
    <AnimatePresence>
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="location-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#101828]/50 backdrop-blur-[2px]"
          />

          <motion.div
            ref={dialogRef}
            initial={{ opacity: 0, scale: 0.96, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 flex max-h-[84vh] w-full max-w-[560px] flex-col overflow-hidden rounded-2xl border border-[#E8E3D7] bg-white shadow-2xl"
          >
            {/* Compact Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[#E4E7EC] px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
                  <MapPin className="h-4 w-4" />
                </span>
                <div>
                  <h2
                    id="location-modal-title"
                    className="font-heading text-base font-extrabold text-[#101828]"
                  >
                    Select Your City
                  </h2>
                  <p className="text-[11px] text-[#667085]">
                    Choose your city to see nearby labs &amp; home collection.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close city selector"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#667085] transition hover:bg-[#F2F4F7] hover:text-[#101828]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Compact Body */}
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {/* City Search Bar */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search your city (e.g. Ahmedabad, Dehradun)"
                  className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] pl-10 pr-8 text-xs font-medium text-[#101828] outline-none transition focus:border-[#FDEC00] focus:bg-white focus:ring-2 focus:ring-[#FDEC00]/30"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    aria-label="Clear city search"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#101828]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>

              {detectError ? (
                <div
                  role="alert"
                  className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[11px] font-medium text-[#DC2626]"
                >
                  {detectError}
                </div>
              ) : null}

              <DetectLocationButton onDetected={handleDetected} />

              {isError ? (
                <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-center text-xs text-[#DC2626]">
                  Unable to load cities.{' '}
                  <button
                    type="button"
                    onClick={() => void refetch()}
                    className="font-bold underline"
                  >
                    Retry
                  </button>
                </div>
              ) : citiesLoading ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="h-10 animate-pulse rounded-xl bg-[#F2F4F7]" />
                  ))}
                </div>
              ) : (
                <>
                  {/* Popular Cities */}
                  {!isSearching && popularCities.length > 0 ? (
                    <div>
                      <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                        Popular Cities
                      </p>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        {popularCities.map((city) => {
                          const active =
                            selectedLocation?.cityId === city.id ||
                            selectedLocation?.cityName?.toLowerCase() === city.name.toLowerCase();
                          const iconKey = (city.landmarkIconKey || city.name || '')
                            .trim()
                            .toLowerCase()
                            .replace(/\s+/g, '-');
                          return (
                            <button
                              key={city.id}
                              type="button"
                              onClick={() => selectCity(city)}
                              aria-pressed={active}
                              title={city.landmarkName ? `${city.name} • ${city.landmarkName}` : city.name}
                              className={`group relative flex h-[96px] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-center transition-all duration-150 ${
                                active
                                  ? 'border-[#FDEC00] bg-[#FFF4C2] text-[#101828] shadow-sm ring-1 ring-[#FDEC00]'
                                  : 'border-[#E4E7EC] bg-[#FFFCF5]/80 text-[#344054] hover:-translate-y-0.5 hover:border-[#FDEC00] hover:bg-[#FFF9E5]'
                              }`}
                            >
                              {active ? (
                                <span
                                  aria-hidden="true"
                                  className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#FDEC00] text-[#101828]"
                                >
                                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                                </span>
                              ) : null}
                              <CityLandmarkIcon
                                iconKey={iconKey}
                                selected={active}
                                className="h-11 w-11 shrink-0 text-[#344054] transition-transform duration-150 group-hover:scale-105 group-hover:text-[#101828]"
                              />
                              <span
                                className={`w-full truncate text-[12px] leading-tight ${
                                  active ? 'font-extrabold text-[#101828]' : 'font-semibold text-[#344054]'
                                }`}
                              >
                                {city.name}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {/* All Cities (or filtered search results) */}
                  <div>
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                      {isSearching
                        ? `Matching Cities (${filteredCities.length})`
                        : `All Cities (${allCities.length})`}
                    </p>
                    {filteredCities.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[#E4E7EC] bg-[#FFFCF2] p-5 text-center text-xs text-[#667085]">
                        No city found for &ldquo;{searchQuery}&rdquo;.
                      </div>
                    ) : (
                      <div className="grid max-h-[220px] grid-cols-2 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-3">
                        {filteredCities.map((city) => {
                          const active =
                            selectedLocation?.cityId === city.id ||
                            selectedLocation?.cityName?.toLowerCase() === city.name.toLowerCase();
                          return (
                            <button
                              key={city.id}
                              type="button"
                              onClick={() => selectCity(city)}
                              className={`flex items-center justify-between gap-1 rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                                active
                                  ? 'border-[#FDEC00] bg-[#FFF4C2] font-bold text-[#101828]'
                                  : 'border-[#F2F4F7] bg-white font-medium text-[#344054] hover:border-[#FDEC00] hover:bg-[#FFFCF2]'
                              }`}
                            >
                              <span className="truncate">{city.name}</span>
                              {active ? (
                                <Check className="h-3 w-3 shrink-0 text-[#16A34A]" />
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Subtle Footer */}
            <div className="flex items-center justify-center gap-1.5 border-t border-[#E4E7EC] bg-[#F8FAFC] px-4 py-2.5 text-[11px] text-[#667085]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
              <span>All tests &amp; packages are available in every listed city.</span>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
};
