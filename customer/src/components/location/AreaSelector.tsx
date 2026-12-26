import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Loader2, MapPin, Search, XCircle } from 'lucide-react';
import type { City, ServiceArea, ServiceabilityResult } from '../../types/location.types';
import { useCityAreas } from '../../hooks/useLocationQueries';
import { locationService } from '../../services/location.service';
import { CityLandmarkIcon } from './CityLandmarkIcon';
import { YellowButton } from '../ui/Primitives';

export const AreaSelector: React.FC<{
  city: City;
  initialResult?: ServiceabilityResult | null;
  onChangeCity: () => void;
  onConfirmLocation: (result: ServiceabilityResult) => void;
}> = ({ city, initialResult = null, onChangeCity, onConfirmLocation }) => {
  const { data: areas = [], isLoading: areasLoading } = useCityAreas(city.id);
  const [areaFilter, setAreaFilter] = useState('');
  const [pincode, setPincode] = useState(initialResult?.pincode ?? '');
  const [checking, setChecking] = useState(false);
  const [serviceability, setServiceability] = useState<ServiceabilityResult | null>(initialResult);
  const [pinError, setPinError] = useState<string | null>(null);

  useEffect(() => {
    if (initialResult) {
      setPincode(initialResult.pincode);
      setServiceability(initialResult);
      setPinError(null);
    }
  }, [initialResult]);

  // If the selected city/town has a single PIN area in Uttarakhand_PIN_Code_List.xlsx, preselect it automatically
  useEffect(() => {
    if (!areasLoading && areas.length === 1 && !initialResult && !pincode && !serviceability) {
      const onlyArea = areas[0]!;
      setPincode(onlyArea.pincode);
      setServiceability({
        serviceable: onlyArea.homeCollectionAvailable,
        cityId: city.id,
        cityName: city.name,
        state: city.state,
        district: city.district ?? onlyArea.district,
        locality: onlyArea.locality,
        pincode: onlyArea.pincode,
        availableLabCount: onlyArea.homeCollectionAvailable ? 1 : 0,
        message: onlyArea.homeCollectionAvailable
          ? `Home collection & doorstep bookings available in ${onlyArea.locality}, ${city.name}.`
          : "We haven't reached this area yet.",
      });
    }
  }, [areas, areasLoading, city, initialResult, pincode, serviceability]);

  const filteredAreas = useMemo(() => {
    const q = areaFilter.trim().toLowerCase();
    if (!q) return areas;
    return areas.filter(
      (a) => a.locality.toLowerCase().includes(q) || a.pincode.includes(q),
    );
  }, [areas, areaFilter]);

  const verifyPincode = async (pin: string) => {
    setPinError(null);
    if (!/^[1-9][0-9]{5}$/.test(pin.trim())) {
      setPinError('Enter a valid 6-digit Indian PIN code.');
      setServiceability(null);
      return;
    }
    setChecking(true);
    try {
      const res = await locationService.checkServiceability(pin.trim());
      setServiceability(res);
    } catch {
      setPinError('Unable to verify PIN code right now. Please try again.');
      setServiceability(null);
    } finally {
      setChecking(false);
    }
  };

  const handleSelectLocality = (area: ServiceArea) => {
    setPincode(area.pincode);
    setPinError(null);
    setServiceability({
      serviceable: area.homeCollectionAvailable,
      cityId: city.id,
      cityName: city.name,
      state: city.state,
      district: city.district ?? area.district,
      locality: area.locality,
      pincode: area.pincode,
      availableLabCount: area.homeCollectionAvailable ? 1 : 0,
      message: area.homeCollectionAvailable
        ? `Home collection & doorstep bookings available in ${area.locality}, ${city.name}.`
        : "We haven't reached your area yet.",
    });
  };

  return (
    <div className="space-y-6">
      {/* Selected City Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#FDE68A] bg-[#FFF9E5] p-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
            <CityLandmarkIcon iconKey={city.landmarkIconKey} selected className="h-12 w-12" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#A16207]">
              Selected City
            </p>
            <h3 className="text-lg font-extrabold text-[#101828]">
              {city.name},{' '}
              <span className="font-medium text-[#344054]">
                {city.district && city.district !== city.name
                  ? `${city.district}, ${city.state}`
                  : city.state}
              </span>
            </h3>
          </div>
        </div>

        <button
          type="button"
          onClick={onChangeCity}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3.5 py-2 text-xs font-semibold text-[#101828] hover:border-[#FDEC00]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Change City
        </button>
      </div>

      <div>
        <h3 className="text-base font-bold text-[#101828]">Choose your collection area</h3>
        <p className="mt-1 text-xs text-[#667085]">
          Enter your 6-digit Uttarakhand PIN code or select your post office / locality below.
        </p>
      </div>

      {/* PIN Code & Locality Filter */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="area-pincode" className="block text-xs font-semibold text-[#344054]">
            6-Digit PIN Code
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              id="area-pincode"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pincode}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, '');
                setPincode(val);
                if (val.length === 6) {
                  void verifyPincode(val);
                } else {
                  setPinError(null);
                }
              }}
              placeholder={`e.g. ${areas[0]?.pincode ?? '248001'}`}
              className="h-11 flex-1 rounded-xl border border-[#E4E7EC] px-3.5 text-sm font-medium text-[#101828] focus:border-[#FDEC00] focus:outline-none focus:ring-2 focus:ring-[#FFF4C2]"
            />
            <YellowButton
              variant="outline"
              onClick={() => void verifyPincode(pincode)}
              disabled={checking}
            >
              {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Verify'}
            </YellowButton>
          </div>
          {pinError ? <p className="mt-1 text-xs text-[#DC2626]">{pinError}</p> : null}
        </div>

        <div>
          <label htmlFor="locality-filter" className="block text-xs font-semibold text-[#344054]">
            Search Locality or PIN in {city.name}
          </label>
          <div className="relative mt-1.5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
            <input
              id="locality-filter"
              type="text"
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              placeholder={`e.g. ${areas[0]?.locality ?? city.name}...`}
              className="h-11 w-full rounded-xl border border-[#E4E7EC] pl-9 pr-3 text-sm focus:border-[#FDEC00] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Popular Localities */}
      <div>
        <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#667085]">
          Serviceable Localities & PINs in {city.name} ({filteredAreas.length})
        </p>
        {areasLoading ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-11 animate-pulse rounded-xl bg-[#F8FAFC]" />
            ))}
          </div>
        ) : filteredAreas.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#E4E7EC] p-4 text-center text-xs text-[#667085]">
            No pre-listed localities match your filter. Enter any 6-digit Uttarakhand PIN code above
            to check serviceability.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
            {filteredAreas.map((area) => {
              const active =
                serviceability?.pincode === area.pincode &&
                serviceability?.locality === area.locality;
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => handleSelectLocality(area)}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
                    active
                      ? 'border-[#FDEC00] bg-[#FFF4C2] font-bold text-[#101828]'
                      : 'border-[#E4E7EC] bg-white text-[#344054] hover:border-[#FDEC00] hover:bg-[#FFF9E5]'
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#A16207]" />
                    <span className="truncate">{area.locality}</span>
                  </span>
                  <span className="ml-2 shrink-0 text-[11px] font-semibold text-[#667085]">
                    {area.pincode}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Live Serviceability Result Panel */}
      {serviceability ? (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-2xl border p-4 sm:p-5 ${
            serviceability.serviceable
              ? 'border-[#BBF7D0] bg-[#F0FDF4]'
              : 'border-[#FECACA] bg-[#FEF2F2]'
          }`}
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              {serviceability.serviceable ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" />
              ) : (
                <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
              )}
              <div>
                <p
                  className={`text-sm font-bold ${
                    serviceability.serviceable ? 'text-[#15803D]' : 'text-[#DC2626]'
                  }`}
                >
                  {serviceability.message}
                </p>
                <p className="mt-1 text-xs text-[#344054]">
                  {serviceability.serviceable
                    ? `${serviceability.cityName}${serviceability.locality ? `, ${serviceability.locality}` : ''} • PIN ${serviceability.pincode} • Verified Uttarakhand zone`
                    : `PIN ${serviceability.pincode} is outside our verified Uttarakhand list. Try another Uttarakhand PIN code or browse available cities.`}
                </p>
              </div>
            </div>

            {serviceability.serviceable ? (
              <YellowButton size="md" onClick={() => onConfirmLocation(serviceability)}>
                Confirm Location
              </YellowButton>
            ) : (
              <YellowButton variant="outline" size="sm" onClick={onChangeCity}>
                Browse Available Cities
              </YellowButton>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};
