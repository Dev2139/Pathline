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
  const [activeDistrict, setActiveDistrict] = useState<string>('ALL');

  const sorted = useMemo(() => {
    const seen = new Set<string>();
    const deduped: City[] = [];
    for (const city of [...cities].sort((a, b) => a.name.localeCompare(b.name))) {
      const key = `${city.name.trim().toLowerCase()}|${(city.state || '').trim().toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(city);
      }
    }
    return deduped;
  }, [cities]);
  const districts = useMemo(
    () =>
      Array.from(new Set(sorted.map((c) => c.district).filter((d): d is string => Boolean(d)))).sort(
        (a, b) => a.localeCompare(b),
      ),
    [sorted],
  );

  const districtFiltered = useMemo(
    () =>
      activeDistrict === 'ALL' ? sorted : sorted.filter((c) => c.district === activeDistrict),
    [sorted, activeDistrict],
  );

  const letters = useMemo(
    () => Array.from(new Set(districtFiltered.map((c) => c.name.charAt(0).toUpperCase()))),
    [districtFiltered],
  );

  const displayed = useMemo(
    () =>
      activeLetter
        ? districtFiltered.filter((c) => c.name.charAt(0).toUpperCase() === activeLetter)
        : districtFiltered,
    [districtFiltered, activeLetter],
  );

  if (cities.length === 0) return null;

  return (
    <div className="pt-2">
      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold text-[#A16207] transition-colors hover:bg-[#FFF9E5]"
        >
          <span>{expanded ? 'Show Less' : `View All Cities (${cities.length})`}</span>
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      </div>

      {expanded ? (
        <div className="mt-4 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] pb-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#667085]">
                All Available Cities ({displayed.length})
              </h4>
              {districts.length > 0 ? (
                <select
                  aria-label="Filter cities by district"
                  value={activeDistrict}
                  onChange={(e) => {
                    setActiveDistrict(e.target.value);
                    setActiveLetter(null);
                  }}
                  className="h-7 rounded-lg border border-[#E4E7EC] bg-white px-2.5 text-[11px] font-semibold text-[#101828] focus:border-[#FFCC00] focus:outline-none"
                >
                  <option value="ALL">All Districts ({districts.length})</option>
                  {districts.map((dist) => (
                    <option key={dist} value={dist}>
                      {dist}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>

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
                <span className="block truncate font-medium">{city.name}</span>
                {city.district &&
                city.district.trim().toLowerCase() !== city.name.trim().toLowerCase() ? (
                  <span className="block truncate text-[10px] text-[#667085]">{city.district}</span>
                ) : city.state &&
                  city.state.trim().toLowerCase() !== city.name.trim().toLowerCase() ? (
                  <span className="block truncate text-[10px] text-[#667085]">{city.state}</span>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
};
