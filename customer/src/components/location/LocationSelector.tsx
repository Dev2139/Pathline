import React from 'react';
import { ChevronDown, MapPin } from 'lucide-react';
import { useLocationStore } from '../../stores/locationStore';

export const LocationSelector: React.FC<{
  onOpen: () => void;
  variant?: 'desktop' | 'mobile';
}> = ({ onOpen, variant = 'desktop' }) => {
  const selected = useLocationStore((s) => s.selectedLocation);

  const rawCityName = selected?.cityName?.trim() || '';
  const isValidCity = Boolean(rawCityName) && rawCityName.toLowerCase() !== 'unsupported area';

  const fullLocation = isValidCity && selected
    ? `${rawCityName}${selected.locality && selected.locality !== rawCityName ? `, ${selected.locality}` : ''}${
        selected.pincode ? ` · ${selected.pincode}` : ''
      }`
    : 'Select your location';

  const shortLocation = isValidCity
    ? rawCityName
    : selected?.locality && selected.locality.toLowerCase() !== 'unsupported area'
      ? selected.locality
      : 'Select location';

  if (variant === 'mobile') {
    return (
      <button
        type="button"
        onClick={onOpen}
        title={fullLocation}
        className="flex w-full items-center justify-between rounded-xl border border-[#D6E7F5] bg-[#EAF5FF] px-3 py-2 text-xs"
      >
        <span className="flex items-center gap-1.5 font-semibold text-[#0F172A] truncate">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0369A1]" />
          <span className="truncate">{shortLocation}</span>
        </span>
        <span className="ml-2 shrink-0 font-semibold text-[#0369A1]">
          {selected ? 'Change' : 'Select'}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      title={fullLocation}
      className="hidden items-center gap-2 rounded-xl border border-[#D6E7F5] bg-[#EAF5FF] px-3 py-2 text-left transition-colors hover:border-[#7DD3FC] md:flex"
    >
      <MapPin className="h-4 w-4 shrink-0 text-[#0369A1]" />
      <div className="leading-tight max-w-[140px]">
        <p className="text-[10px] font-medium text-[#475569]">Home Collection</p>
        <p className="truncate text-xs font-bold text-[#0F172A]">{shortLocation}</p>
      </div>
      <ChevronDown className="h-4 w-4 shrink-0 text-[#475569]" />
    </button>
  );
};
