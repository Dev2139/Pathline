import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { EmptyState, LoadingSkeleton } from '../components/ui/Primitives';
import { TestCard } from '../components/tests/TestCard';
import { PackageCard } from '../components/packages/PackageCard';
import { LaboratoryCard } from '../components/laboratories/LaboratoryCard';
import { marketplaceService } from '../services/marketplaceService';
import { useLocationStore } from '../stores/locationStore';
import { getDiseaseCategoryIcon } from '../components/health/diseaseCategoryIcons';

export const SearchPage: React.FC = () => {
  const [params] = useSearchParams();
  const q = params.get('q') ?? '';
  const selectedLocation = useLocationStore((s) => s.selectedLocation);

  const { data, isLoading } = useQuery({
    queryKey: ['catalog-search', q, selectedLocation?.cityName ?? ''],
    queryFn: () => marketplaceService.searchCatalog(q, selectedLocation?.cityName),
    enabled: Boolean(q.trim()),
  });

  const categories = data?.categories ?? [];
  const tests = data?.tests ?? [];
  const packages = data?.packages ?? [];
  const labs = data?.labs ?? [];
  const total = categories.length + tests.length + packages.length + labs.length;

  return (
    <MainLayout>
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-16">
        <h1 className="text-2xl font-extrabold text-[#101828] sm:text-3xl">
          Search results {q ? `for "${q}"` : ''}
        </h1>
        <p className="mt-1 text-sm text-[#667085]">
          {total} matching results across disease categories, tests, packages, and labs
        </p>

        {isLoading ? (
          <div className="mt-6">
            <LoadingSkeleton count={4} />
          </div>
        ) : total === 0 ? (
          <div className="mt-6">
            <EmptyState
              title="No results found"
              description="Try searching for CBC, Thyroid, Lipid Profile, HbA1c, Kidney, or a laboratory name."
            />
          </div>
        ) : (
          <div className="mt-8 space-y-10">
            {categories.length > 0 ? (
              <section>
                <h2 className="mb-4 text-xl font-bold text-[#101828]">
                  Disease Categories ({categories.length})
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {categories.map((cat) => {
                    const Icon = getDiseaseCategoryIcon(cat.illustrationKey, cat.slug);
                    return (
                      <Link
                        key={cat.id}
                        to={`/health-categories/${cat.slug}`}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-[#E7E5DC] bg-white p-4 transition hover:border-[#FDEC00] hover:bg-[#FFFBEB]"
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
                            <Icon className="h-5 w-5" />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-[#101828]">{cat.name}</p>
                            <p className="mt-0.5 line-clamp-1 text-xs text-[#475467]">
                              {cat.shortDescription || cat.description}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="h-4 w-4 shrink-0 text-[#A16207]" />
                      </Link>
                    );
                  })}
                </div>
              </section>
            ) : null}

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
