import React from 'react';
import { ChevronDown, MapPin } from 'lucide-react';
import { useLocationStore } from '../../stores/locationStore';

export const LocationSelector: React.FC<{
  onOpen: () => void;
  variant?: 'desktop' | 'mobile';
}> = ({ onOpen, variant = 'desktop' }) => {
  const selected = useLocationStore((s) => s.selectedLocation);

  const displayTitle = selected
    ? `${selected.cityName}${selected.locality ? `, ${selected.locality}` : ''}${
        selected.pincode ? ` · ${selected.pincode}` : ''
      }`
    : 'Select your location';

  if (variant === 'mobile') {
    return (
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-center justify-between rounded-xl border border-[#E4E7EC] bg-[#FFF9E5]/70 px-3 py-2 text-xs"
      >
        <span className="flex items-center gap-1.5 font-semibold text-[#101828] truncate">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#A16207]" />
          <span className="truncate">{displayTitle}</span>
        </span>
        <span className="ml-2 shrink-0 font-semibold text-[#A16207]">
          {selected ? 'Change' : 'Select'}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      className="hidden items-center gap-2 rounded-xl border border-[#E4E7EC] bg-[#FFF9E5]/70 px-3 py-2 text-left transition-colors hover:border-[#FFCC00] md:flex"
    >
      <MapPin className="h-4 w-4 shrink-0 text-[#A16207]" />
      <div className="leading-tight max-w-[210px]">
        <p className="text-[11px] font-medium text-[#667085]">Home Collection</p>
        <p className="truncate text-xs font-bold text-[#101828]">{displayTitle}</p>
      </div>
      <ChevronDown className="h-4 w-4 shrink-0 text-[#667085]" />
    </button>
  );
};
