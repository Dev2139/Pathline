import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { MainLayout } from '../layouts/MainLayout';
import { EmptyState, LoadingSkeleton } from '../components/ui/Primitives';
import { TestCard } from '../components/tests/TestCard';
import { PackageCard } from '../components/packages/PackageCard';
import { LaboratoryCard } from '../components/laboratories/LaboratoryCard';
import { useLabs, usePackages, useTests } from '../hooks/useMarketplace';

export const SearchPage: React.FC = () => {
  const [params] = useSearchParams();
  const q = params.get('q') ?? '';

  const { data: tests = [], isLoading: tLoad } = useTests({ q });
  const { data: packages = [], isLoading: pLoad } = usePackages({ q });
  const { data: labs = [], isLoading: lLoad } = useLabs({ q });

  const isLoading = tLoad || pLoad || lLoad;
  const total = tests.length + packages.length + labs.length;

  return (
    <MainLayout>
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-16">
        <h1 className="text-2xl font-extrabold text-[#101828] sm:text-3xl">
          Search results {q ? `for "${q}"` : ''}
        </h1>
        <p className="mt-1 text-sm text-[#667085]">{total} matching results across tests, packages, and labs</p>

        {isLoading ? (
          <div className="mt-6">
            <LoadingSkeleton count={4} />
          </div>
        ) : total === 0 ? (
          <div className="mt-6">
            <EmptyState
              title="No results found"
              description="Try searching for CBC, Thyroid, Lipid Profile, Full Body Checkup, or a laboratory name."
            />
          </div>
        ) : (
          <div className="mt-8 space-y-10">
            {tests.length > 0 ? (
              <section>
                <h2 className="mb-4 text-xl font-bold text-[#101828]">Lab Tests ({tests.length})</h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {tests.map((t) => (
                    <TestCard key={t.id} test={t} />
                  ))}
                </div>
              </section>
            ) : null}

            {packages.length > 0 ? (
              <section>
                <h2 className="mb-4 text-xl font-bold text-[#101828]">
                  Health Packages ({packages.length})
                </h2>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {packages.map((p) => (
                    <PackageCard key={p.id} pkg={p} />
                  ))}
                </div>
              </section>
            ) : null}

            {labs.length > 0 ? (
              <section>
                <h2 className="mb-4 text-xl font-bold text-[#101828]">
                  Partner Laboratories ({labs.length})
                </h2>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {labs.map((l) => (
                    <LaboratoryCard key={l.id} lab={l} />
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        )}
      </div>
    </MainLayout>
  );
};
