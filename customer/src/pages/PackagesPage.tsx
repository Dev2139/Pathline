import React, { useMemo, useState } from 'react';
import { MainLayout } from '../layouts/MainLayout';
import { EmptyState, LoadingSkeleton, YellowButton } from '../components/ui/Primitives';
import { PackageCard } from '../components/packages/PackageCard';
import { usePackages } from '../hooks/useMarketplace';

const PACKAGE_TABS = [
  { key: 'all', label: 'All Packages' },
  { key: 'full-body-checkup', label: 'Full Body' },
  { key: 'diabetes', label: 'Diabetes & Heart' },
  { key: 'womens-health', label: "Women's Health" },
  { key: 'senior-citizens', label: 'Senior Citizens' },
];

export const PackagesPage: React.FC = () => {
  const [category, setCategory] = useState('all');
  const [sortBy, setSortBy] = useState<'default' | 'price-asc' | 'price-desc'>('default');
  const { data: packages = [], isLoading } = usePackages({ category });

  const sorted = useMemo(() => {
    if (sortBy === 'price-asc') return [...packages].sort((a, b) => a.pricePaise - b.pricePaise);
    if (sortBy === 'price-desc') return [...packages].sort((a, b) => b.pricePaise - a.pricePaise);
    return packages;
  }, [packages, sortBy]);

  return (
    <MainLayout>
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-16">
        <div className="rounded-[20px] border border-[#FDE68A] bg-[#FFF9E5] p-6 sm:p-10">
          <p className="text-xs font-bold uppercase tracking-wider text-[#A16207]">
            Preventive Health Panels
          </p>
          <h1 className="mt-2 text-3xl font-extrabold text-[#101828] sm:text-4xl">
            Comprehensive Health Packages
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#344054]">
            Curated multi-parameter panels from partner laboratories with doorstep blood sample
            collection.
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {PACKAGE_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setCategory(tab.key)}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                  category === tab.key
                    ? 'bg-[#FFCC00] text-[#101828]'
                    : 'border border-[#E4E7EC] bg-white text-[#344054] hover:bg-[#FFF9E5]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort health packages"
            className="h-10 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-medium text-[#101828]"
          >
            <option value="default">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>

        <div className="mt-6">
          {isLoading ? (
            <LoadingSkeleton count={4} />
          ) : sorted.length === 0 ? (
            <EmptyState
              title="No packages in this category"
              description="Explore all preventive health checkups across partner laboratories."
              action={<YellowButton onClick={() => setCategory('all')}>Show All Packages</YellowButton>}
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {sorted.map((pkg) => (
                <PackageCard key={pkg.id} pkg={pkg} />
              ))}
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  );
};
