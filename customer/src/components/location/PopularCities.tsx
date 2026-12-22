import React from 'react';
import type { City } from '../../types/location.types';
import { CityCard } from './CityCard';

export const PopularCities: React.FC<{
  cities: City[];
  selectedCityId?: string;
  isLoading: boolean;
  onSelectCity: (city: City) => void;
}> = ({ cities, selectedCityId, isLoading, onSelectCity }) => {
  const featured = cities.slice(0, 7);

  return (
    <div>
      <div className="flex flex-col items-center gap-0.5 text-center">
        <h3 className="text-sm font-bold tracking-tight text-[#101828]">Popular Cities</h3>
        <p className="text-[11px] text-[#667085]">
          Serving Uttarakhand cities and verified PIN code zones
        </p>
      </div>

      {isLoading ? (
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          {Array.from({ length: 7 }).map((_, idx) => (
            <div
              key={idx}
              className="h-[112px] animate-pulse rounded-xl border border-[#E4E7EC] bg-[#F8FAFC]"
            />
          ))}
        </div>
      ) : featured.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-[#E4E7EC] p-4 text-center text-xs text-[#667085]">
          Use the search bar above to look up any Uttarakhand city, area, or 6-digit PIN code.
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          {featured.map((city) => (
            <CityCard
              key={city.id}
              city={city}
              selected={city.id === selectedCityId}
              onSelect={onSelectCity}
            />
          ))}
        </div>
      )}
    </div>
  );
};
