import React from 'react';
import type { City } from '../../types/location.types';
import { CityCard } from './CityCard';

export const PopularCities: React.FC<{
  cities: City[];
  selectedCityId?: string;
  isLoading: boolean;
  onSelectCity: (city: City) => void;
}> = ({ cities, selectedCityId, isLoading, onSelectCity }) => {
  const featured = cities.slice(0, 16);

  return (
    <div>
      <h3 className="text-center text-sm font-bold tracking-tight text-[#101828]">
        Popular Cities
      </h3>

      {isLoading ? (
        <div className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-8">
          {Array.from({ length: 16 }).map((_, idx) => (
            <div
              key={idx}
              className="h-[112px] animate-pulse rounded-xl bg-[#F8FAFC] border border-[#E4E7EC]"
            />
          ))}
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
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
