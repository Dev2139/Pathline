import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { EmptyState, LoadingSkeleton, YellowButton } from '../components/ui/Primitives';
import { LaboratoryCard } from '../components/laboratories/LaboratoryCard';
import { useLabs } from '../hooks/useMarketplace';
import { useLocationStore } from '../stores/locationStore';

export const LabsPage: React.FC = () => {
  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const city = selectedLocation?.cityName ?? 'All Cities';
  const pincode = selectedLocation?.pincode ?? 'Select PIN';
  const [query, setQuery] = useState('');
  const [onlyHomeCollection, setOnlyHomeCollection] = useState(false);
  const [onlyNabl, setOnlyNabl] = useState(false);

  const { data: labs = [], isLoading } = useLabs({ q: query || undefined });

  const filtered = useMemo(
    () =>
      labs.filter((lab) => {
        if (onlyHomeCollection && !lab.homeCollection) return false;
        if (onlyNabl && !lab.accreditations.some((a) => a.toUpperCase().includes('NABL'))) {
          return false;
        }
        return true;
      }),
    [labs, onlyHomeCollection, onlyNabl],
  );

  return (
    <MainLayout>
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-16">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E4E7EC] pb-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#A16207]">
              Partner Laboratories • {city} ({pincode})
            </p>
            <h1 className="mt-1 text-3xl font-extrabold text-[#101828]">
              Discover Trusted Laboratories
            </h1>
          </div>
          <div className="relative w-full md:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search lab name or area..."
              aria-label="Search partner laboratories"
              className="h-11 w-full rounded-xl border border-[#E4E7EC] bg-white pl-9 pr-3 text-sm focus:border-[#FFCC00] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setOnlyHomeCollection((v) => !v)}
            className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
              onlyHomeCollection
                ? 'border-[#FFCC00] bg-[#FFF4C2] text-[#101828]'
                : 'border-[#E4E7EC] bg-white text-[#344054]'
            }`}
          >
            Home Collection Available
          </button>
          <button
            type="button"
            onClick={() => setOnlyNabl((v) => !v)}
            className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
              onlyNabl
                ? 'border-[#FFCC00] bg-[#FFF4C2] text-[#101828]'
                : 'border-[#E4E7EC] bg-white text-[#344054]'
            }`}
          >
            NABL Accredited (Demo)
          </button>
        </div>

        <div className="mt-6">
          {isLoading ? (
            <LoadingSkeleton count={4} />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="No laboratories match your filters"
              description="Try clearing your search or filter chips to view all partner labs."
              action={
                <YellowButton
                  onClick={() => {
                    setQuery('');
                    setOnlyHomeCollection(false);
                    setOnlyNabl(false);
                  }}
                >
                  Clear Filters
                </YellowButton>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {filtered.map((lab) => (
                <LaboratoryCard key={lab.id} lab={lab} />
              ))}
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  );
};
