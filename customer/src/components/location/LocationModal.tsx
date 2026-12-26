import React, { useEffect, useRef, useState } from 'react';
import { MapPin, ShieldCheck, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { useCities } from '../../hooks/useLocationQueries';
import { locationService } from '../../services/location.service';
import { useLocationStore } from '../../stores/locationStore';
import { useCartStore } from '../../stores/cartStore';
import type {
  City,
  LocationSearchResult,
  SelectedLocation,
  ServiceabilityResult,
} from '../../types/location.types';
import { LocationSearch } from './LocationSearch';
import { DetectLocationButton } from './DetectLocationButton';
import { RecentLocations } from './RecentLocations';
import { PopularCities } from './PopularCities';
import { AllCities } from './AllCities';
import { AreaSelector } from './AreaSelector';

export const LocationModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const queryClient = useQueryClient();
  const { selectedLocation, recentLocations, setSelectedLocation } = useLocationStore();
  const cartItems = useCartStore((s) => s.items);

  const { data: allCities = [], isLoading: citiesLoading, isError, refetch } = useCities(false);
  const flaggedPopular = allCities.filter((c) => c.isPopular);
  const popularCities = flaggedPopular.length > 0 ? flaggedPopular : allCities.slice(0, 7);

  const [activeCity, setActiveCity] = useState<City | null>(null);
  const [detectedResult, setDetectedResult] = useState<ServiceabilityResult | null>(null);
  const [pinLookupError, setPinLookupError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      setActiveCity(null);
      setDetectedResult(null);
      setPinLookupError(null);
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    const key = 'pathline-location-attempt-v1';
    const canDetect = () => {
      const state = useLocationStore.getState();
      return !state.selectedLocation?.cityId && !state.selectedLocation?.pincode && !state.modalOpen;
    };
    async function detect() {
      if (!navigator.geolocation || !canDetect() || localStorage.getItem(key)) return;
      const permission = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null);
      if (!canDetect() || localStorage.getItem(key)) return;
      localStorage.setItem(key, '1');
      if (permission?.state === 'denied') return;
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        if (!canDetect()) return;
        void locationService.reverseGeocode(coords.latitude, coords.longitude).then((result) => {
          if (!canDetect() || !result.serviceable || !result.cityId) return;
          setSelectedLocation({
            cityId: result.cityId,
            cityName: result.cityName,
            state: result.state ?? '',
            pincode: result.pincode,
            locality: result.locality,
            serviceabilityStatus: 'available',
          });
          for (const name of ['labs', 'tests', 'packages', 'package-discovery']) {
            void queryClient.invalidateQueries({ queryKey: [name] });
          }
        }).catch(() => undefined);
      }, () => undefined, { timeout: 8000, maximumAge: 60000 });
    }
    void detect().catch(() => undefined);
  }, [queryClient, setSelectedLocation]);

  const applyConfirmedLocation = (nextLoc: SelectedLocation) => {
    setSelectedLocation(nextLoc);
    void queryClient.invalidateQueries({ queryKey: ['labs'] });
    void queryClient.invalidateQueries({ queryKey: ['tests'] });
    void queryClient.invalidateQueries({ queryKey: ['packages'] });

    if (cartItems.length > 0) {
      toast.success(
        `Location updated to ${nextLoc.cityName}${nextLoc.locality && nextLoc.locality !== nextLoc.cityName ? `, ${nextLoc.locality}` : ''}.`,
      );
    } else {
      toast.success(
        `Location set to ${nextLoc.cityName}${nextLoc.locality && nextLoc.locality !== nextLoc.cityName ? `, ${nextLoc.locality}` : ''}`,
      );
    }
    onClose();
  };

  const handleSelectSearchResult = (res: LocationSearchResult) => {
    setPinLookupError(null);
    if (res.type === 'area' && res.area) {
      setActiveCity(res.city);
      setDetectedResult({
        serviceable: res.area.homeCollectionAvailable,
        cityId: res.city.id,
        cityName: res.city.name,
        state: res.city.state,
        district: res.city.district ?? res.area.district,
        locality: res.area.locality,
        pincode: res.area.pincode,
        availableLabCount: res.area.homeCollectionAvailable ? 1 : 0,
        message: `Home collection & doorstep bookings available in ${res.area.locality}, ${res.city.name}.`,
      });
    } else {
      setActiveCity(res.city);
      setDetectedResult(null);
    }
  };

  const handleDirectPincodeCheck = async (pin: string) => {
    setPinLookupError(null);
    try {
      const result = await locationService.checkServiceability(pin);
      if (result.serviceable) {
        const matchedCity =
          allCities.find(
            (c) => c.id === result.cityId || c.name.toLowerCase() === result.cityName.toLowerCase(),
          ) ?? {
            id: result.cityId ?? `uk-${result.cityName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
            name: result.cityName,
            slug: `uttarakhand-${result.cityName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
            state: result.state ?? 'Uttarakhand',
            district: result.district,
            aliases: [],
            landmarkName: result.cityName,
            landmarkIconKey: 'uttarakhand-hills',
            isPopular: false,
            isActive: true,
            displayOrder: 50,
          };
        setActiveCity(matchedCity);
        setDetectedResult(result);
      } else {
        setPinLookupError(result.message);
      }
    } catch {
      setPinLookupError(`Unable to verify PIN ${pin}. Please select a city below.`);
    }
  };

  const handleDetected = (result: ServiceabilityResult) => {
    setPinLookupError(null);
    const matchedCity =
      allCities.find((c) => c.id === result.cityId || c.name === result.cityName) ?? allCities[0];
    if (matchedCity) {
      setActiveCity(matchedCity);
      setDetectedResult(result);
    } else if (!result.serviceable) {
      setPinLookupError(result.message);
    }
  };

  const handleRecentClick = async (loc: SelectedLocation) => {
    if (loc.pincode) {
      const check = await locationService.checkServiceability(loc.pincode);
      if (check.serviceable) {
        applyConfirmedLocation({
          ...loc,
          serviceabilityStatus: 'available',
        });
        return;
      }
    }
    const matchedCity = allCities.find((c) => c.id === loc.cityId);
    if (matchedCity) {
      setActiveCity(matchedCity);
    }
  };

  return (
    <AnimatePresence>
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="location-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#101828]/55 backdrop-blur-[2px]"
          />

          <motion.div
            ref={dialogRef}
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.2 }}
            className="relative z-10 flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-auto sm:max-h-[85vh] sm:w-[1040px] sm:max-w-[92vw] sm:rounded-[20px]"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#E4E7EC] px-5 py-5 sm:px-8 sm:py-6">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
                  <MapPin className="h-5 w-5" />
                </span>
                <div>
                  <h2
                    id="location-modal-title"
                    className="font-heading text-lg font-extrabold text-[#101828] sm:text-xl"
                  >
                    Where would you like your sample collected?
                  </h2>
                  <p className="mt-1 text-xs text-[#667085] sm:text-sm">
                    Select your city or enter your PIN code to discover available laboratories and
                    home collection services.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close location selector"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#667085] transition-colors hover:bg-[#F8FAFC] hover:text-[#101828]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6 sm:px-8 sm:py-6">
              {!activeCity ? (
                <>
                  <LocationSearch
                    onSelectResult={handleSelectSearchResult}
                    onCheckPincode={(pin) => void handleDirectPincodeCheck(pin)}
                  />

                  {pinLookupError ? (
                    <div
                      role="alert"
                      className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs font-medium text-[#DC2626]"
                    >
                      {pinLookupError}
                    </div>
                  ) : null}

                  <DetectLocationButton onDetected={handleDetected} />

                  <RecentLocations locations={recentLocations} onSelect={handleRecentClick} />

                  <div className="border-t border-[#E4E7EC] pt-5">
                    {isError ? (
                      <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-center text-xs text-[#DC2626]">
                        Unable to load supported cities.{' '}
                        <button
                          type="button"
                          onClick={() => void refetch()}
                          className="font-bold underline"
                        >
                          Retry
                        </button>
                      </div>
                    ) : (
                      <>
                        <PopularCities
                          cities={popularCities}
                          selectedCityId={selectedLocation?.cityId}
                          isLoading={citiesLoading}
                          onSelectCity={(city) => {
                            setActiveCity(city);
                            setDetectedResult(null);
                            setPinLookupError(null);
                          }}
                        />

                        <AllCities
                          cities={allCities}
                          selectedCityId={selectedLocation?.cityId}
                          onSelectCity={(city) => {
                            setActiveCity(city);
                            setDetectedResult(null);
                            setPinLookupError(null);
                          }}
                        />
                      </>
                    )}
                  </div>
                </>
              ) : (
                <AreaSelector
                  city={activeCity}
                  initialResult={detectedResult}
                  onChangeCity={() => {
                    setActiveCity(null);
                    setDetectedResult(null);
                  }}
                  onConfirmLocation={(res) => {
                    const matchedCity = res.cityId
                      ? allCities.find((c) => c.id === res.cityId)
                      : allCities.find(
                          (c) => c.name.toLowerCase() === res.cityName.toLowerCase(),
                        );
                    applyConfirmedLocation({
                      cityId: matchedCity?.id ?? res.cityId ?? activeCity.id,
                      cityName: matchedCity?.name ?? res.cityName ?? activeCity.name,
                      state: matchedCity?.state ?? res.state ?? activeCity.state,
                      landmarkIconKey:
                        matchedCity?.landmarkIconKey ?? activeCity.landmarkIconKey,
                      locality: res.locality,
                      pincode: res.pincode,
                      serviceabilityStatus: 'available',
                    });
                  }}
                />
              )}
            </div>

            {/* Privacy Footer */}
            <div className="flex items-center justify-center gap-2 border-t border-[#E4E7EC] bg-[#F8FAFC] px-5 py-3 text-center text-xs text-[#667085] sm:px-8">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#15803D]" />
              <span>
                Your location helps us find available home collection services. Precise GPS
                coordinates are never stored unnecessarily.
              </span>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
};
