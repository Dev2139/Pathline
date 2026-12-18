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
  const popularCities = allCities.filter((c) => c.isPopular);

  const [activeCity, setActiveCity] = useState<City | null>(null);
  const [showUttarakhandCities, setShowUttarakhandCities] = useState(false);
  const [detectedResult, setDetectedResult] = useState<ServiceabilityResult | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      setActiveCity(null);
      setDetectedResult(null);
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
        void locationService.reverseGeocode(coords.latitude, coords.longitude).then(result => {
          if (!canDetect() || !result.serviceable || !result.cityId) return;
          setSelectedLocation({
            cityId: result.cityId, cityName: result.cityName, state: result.state ?? '',
            pincode: result.pincode, locality: result.locality, serviceabilityStatus: 'available',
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
      toast.info(
        `Location updated to ${nextLoc.cityName}. Please verify laboratory availability for your ${cartItems.length} cart item(s).`,
      );
    } else {
      toast.success(
        `Location set to ${nextLoc.cityName}${nextLoc.locality ? `, ${nextLoc.locality}` : ''}`,
      );
    }
    onClose();
  };

  const handleSelectSearchResult = (res: LocationSearchResult) => {
    if (res.type === 'area' && res.area) {
      setActiveCity(res.city);
      setDetectedResult({
        serviceable: res.area.homeCollectionAvailable,
        cityId: res.city.id,
        cityName: res.city.name,
        state: res.city.state,
        locality: res.area.locality,
        pincode: res.area.pincode,
        availableLabCount: 2,
        message: 'Great! Home sample collection is available in your area.',
      });
    } else {
      setActiveCity(res.city);
      setDetectedResult(null);
    }
  };

  const handleDetected = (result: ServiceabilityResult) => {
    const matchedCity =
      allCities.find((c) => c.id === result.cityId || c.name === result.cityName) ?? allCities[0];
    if (matchedCity) {
      setActiveCity(matchedCity);
      setDetectedResult(result);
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
                  <LocationSearch onSelectResult={handleSelectSearchResult} />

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
                          isUttarakhandSelected={allCities.some(
                            (c) => c.id === selectedLocation?.cityId && c.state.toLowerCase() === 'uttarakhand',
                          )}
                          isLoading={citiesLoading}
                          onSelectCity={(city) => {
                            setActiveCity(city);
                            setDetectedResult(null);
                            setShowUttarakhandCities(false);
                          }}
                          onSelectUttarakhand={() => setShowUttarakhandCities((v) => !v)}
                        />

                        {showUttarakhandCities && (
                          <div className="rounded-2xl border border-[#FFC700] bg-[#FFFBEB] p-4">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <h4 className="text-sm font-bold text-[#101828]">
                                  Select Your City in Uttarakhand
                                </h4>
                                <p className="text-xs text-[#667085]">
                                  Discover Pathline diagnostic centres and home sample collection services available near you.
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setShowUttarakhandCities(false)}
                                className="text-xs font-semibold text-[#667085] hover:text-[#101828]"
                              >
                                Close
                              </button>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2">
                              {allCities
                                .filter((c) => c.state.toLowerCase() === 'uttarakhand')
                                .map((city) => (
                                  <button
                                    key={city.id}
                                    type="button"
                                    onClick={() => {
                                      setActiveCity(city);
                                      setDetectedResult(null);
                                      setShowUttarakhandCities(false);
                                    }}
                                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                                      city.id === selectedLocation?.cityId
                                        ? 'border-[#FFC700] bg-[#FFC700] text-[#101828]'
                                        : 'border-[#E4E7EC] bg-white text-[#101828] hover:border-[#FFC700]'
                                    }`}
                                  >
                                    {city.name}
                                  </button>
                                ))}
                            </div>
                          </div>
                        )}

                        <AllCities
                          cities={allCities}
                          selectedCityId={selectedLocation?.cityId}
                          onSelectCity={(city) => {
                            setActiveCity(city);
                            setDetectedResult(null);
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
                    applyConfirmedLocation({
                      cityId: activeCity.id,
                      cityName: activeCity.name,
                      state: activeCity.state,
                      landmarkIconKey: activeCity.landmarkIconKey,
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
