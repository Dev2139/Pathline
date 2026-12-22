import React from 'react';
import { Check } from 'lucide-react';
import type { City } from '../../types/location.types';
import { CityLandmarkIcon } from './CityLandmarkIcon';

export const CityCard: React.FC<{
  city: City;
  selected: boolean;
  onSelect: (city: City) => void;
}> = ({ city, selected, onSelect }) => {
  return (
    <button
      type="button"
      onClick={() => onSelect(city)}
      aria-label={city.name}
      aria-pressed={selected}
      title={city.landmarkName ? `${city.name} • ${city.landmarkName}` : city.name}
      className={`group relative flex h-[112px] w-full flex-col items-center justify-center gap-1.5 rounded-xl border p-2 text-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#101828] ${
        selected
          ? 'border-[#FFCC00] bg-[#FFF4C2] shadow-sm ring-1 ring-[#FFCC00]'
          : 'border-[#E4E7EC] bg-[#FFFCF5]/75 hover:-translate-y-0.5 hover:border-[#FFC700] hover:bg-[#FFF9E5]'
      }`}
    >
      {selected ? (
        <span
          aria-hidden="true"
          className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#FFCC00] text-[#101828]"
        >
          <Check className="h-3 w-3 stroke-[3]" />
        </span>
      ) : null}

      <CityLandmarkIcon
        iconKey={city.landmarkIconKey}
        selected={selected}
        className="h-14 w-14 text-[#344054] transition-transform duration-150 group-hover:scale-105 group-hover:text-[#101828]"
      />
      <span
        className={`text-[13px] leading-tight line-clamp-1 ${
          selected ? 'font-bold text-[#101828]' : 'font-semibold text-[#344054]'
        }`}
      >
        {city.name}
      </span>
    </button>
  );
};
