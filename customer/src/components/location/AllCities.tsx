import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { City } from '../../types/location.types';

export const AllCities: React.FC<{
  cities: City[];
  selectedCityId?: string;
  onSelectCity: (city: City) => void;
}> = ({ cities, selectedCityId, onSelectCity }) => {
  const [expanded, setExpanded] = useState(false);
  const [activeLetter, setActiveLetter] = useState<string | null>(null);

  const sorted = useMemo(() => [...cities].sort((a, b) => a.name.localeCompare(b.name)), [cities]);
  const letters = useMemo(
    () => Array.from(new Set(sorted.map((c) => c.name.charAt(0).toUpperCase()))),
    [sorted],
  );

  const displayed = useMemo(
    () =>
      activeLetter
        ? sorted.filter((c) => c.name.charAt(0).toUpperCase() === activeLetter)
        : sorted,
    [sorted, activeLetter],
  );

  return (
    <div className="pt-2">
      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold text-[#A16207] transition-colors hover:bg-[#FFF9E5]"
        >
          <span>{expanded ? 'Show Less' : 'View All Cities'}</span>
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      </div>

      {expanded ? (
        <div className="mt-4 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#667085]">
              All Available Cities
            </h4>
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setActiveLetter(null)}
                className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                  activeLetter === null
                    ? 'bg-[#FFCC00] text-[#101828]'
                    : 'text-[#667085] hover:text-[#101828]'
                }`}
              >
                All
              </button>
              {letters.map((letter) => (
                <button
                  key={letter}
                  type="button"
                  onClick={() => setActiveLetter(letter)}
                  className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                    activeLetter === letter
                      ? 'bg-[#FFCC00] text-[#101828]'
                      : 'text-[#667085] hover:text-[#101828]'
                  }`}
                >
                  {letter}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {displayed.map((city) => (
              <button
                key={city.id}
                type="button"
                onClick={() => onSelectCity(city)}
                className={`rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                  city.id === selectedCityId
                    ? 'bg-[#FFF4C2] font-bold text-[#101828]'
                    : 'text-[#344054] hover:bg-white hover:text-[#101828]'
                }`}
              >
                {city.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
};
