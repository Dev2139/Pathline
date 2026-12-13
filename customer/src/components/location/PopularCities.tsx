import React from 'react';
import { Check } from 'lucide-react';
import type { City } from '../../types/location.types';
import { CityCard } from './CityCard';

export const PopularCities: React.FC<{
  cities: City[];
  selectedCityId?: string;
  isUttarakhandSelected?: boolean;
  isLoading: boolean;
  onSelectCity: (city: City) => void;
  onSelectUttarakhand?: () => void;
}> = ({
  cities,
  selectedCityId,
  isUttarakhandSelected = false,
  isLoading,
  onSelectCity,
  onSelectUttarakhand,
}) => {
  const featured = cities.slice(0, 6);

  return (
    <div>
      <h3 className="text-center text-sm font-bold tracking-tight text-[#101828]">
        Popular Cities
      </h3>

      {isLoading ? (
        <div className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          {Array.from({ length: 7 }).map((_, idx) => (
            <div
              key={idx}
              className="h-[112px] animate-pulse rounded-xl border border-[#E4E7EC] bg-[#F8FAFC]"
            />
          ))}
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {featured.map((city) => (
            <CityCard
              key={city.id}
              city={city}
              selected={city.id === selectedCityId}
              onSelect={onSelectCity}
            />
          ))}

          {onSelectUttarakhand && (
            <button
              type="button"
              onClick={onSelectUttarakhand}
              className={`group relative flex flex-col items-center justify-center rounded-xl border p-3 text-center transition-all ${
                isUttarakhandSelected
                  ? 'border-[#FFC700] bg-[#FFFBEB] ring-1 ring-[#FFC700]'
                  : 'border-[#E4E7EC] bg-white hover:border-[#FFC700] hover:bg-[#FFFBEB]/60'
              }`}
            >
              {isUttarakhandSelected && (
                <span className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-[#FFC700] text-[#101828]">
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                </span>
              )}
              <img
                src="/images/cities/uttarakhand.svg"
                alt="Uttarakhand"
                className="h-12 w-12 object-contain transition-transform group-hover:scale-105"
              />
              <span className="mt-2 text-xs font-bold text-[#101828]">Uttarakhand</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
