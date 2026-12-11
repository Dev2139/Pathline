import React from 'react';
import { Clock } from 'lucide-react';
import type { SelectedLocation } from '../../types/location.types';

export const RecentLocations: React.FC<{
  locations: SelectedLocation[];
  onSelect: (loc: SelectedLocation) => void;
}> = ({ locations, onSelect }) => {
  if (locations.length === 0) return null;

  return (
    <div>
      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#667085]">
        Recent Locations
      </p>
      <div className="flex flex-wrap gap-2">
        {locations.slice(0, 3).map((loc) => (
          <button
            key={`${loc.cityId}-${loc.pincode ?? ''}`}
            type="button"
            onClick={() => onSelect(loc)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-3.5 py-1.5 text-xs font-medium text-[#344054] transition-colors hover:border-[#FFCC00] hover:bg-[#FFF9E5]"
          >
            <Clock className="h-3.5 w-3.5 text-[#A16207]" />
            <span>
              {loc.cityName}
              {loc.locality ? ` — ${loc.locality}` : ''}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
