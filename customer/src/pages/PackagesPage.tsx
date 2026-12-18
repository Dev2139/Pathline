import { AUDIENCE_CATEGORIES } from '../components/navigation/SearchAutocomplete';
import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, MapPin, ShoppingCart, SlidersHorizontal, X } from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { EmptyState, LoadingSkeleton, YellowButton } from '../components/ui/Primitives';
import { PackageCard } from '../components/packages/PackageCard';
import { usePackageDiscovery } from '../hooks/useMarketplace';
import { useLocationStore } from '../stores/locationStore';
import type { PackageSortOption } from '../types/marketplace';

const SORT_OPTIONS: Array<{ value: PackageSortOption; label: string }> = [
  { value: 'recommended', label: 'Sort: Recommended' },
  { value: 'most_booked', label: 'Sort: Most Booked' },
  { value: 'best_value', label: 'Sort: Best Value' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'most_parameters', label: 'Most Parameters Included' },
  { value: 'highest_savings', label: 'Highest Savings' },
  { value: 'newly_added', label: 'Newly Added' },
];

export const PackagesPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const audience = AUDIENCE_CATEGORIES.find(item => item.query === params.get('q'))?.query ?? '';
  const navigate = useNavigate();
  const [category, setCategory] = useState('ALL');
  const [sortBy, setSortBy] = useState<PackageSortOption>('recommended');
  const [cartConfirmation, setCartConfirmation] = useState<{
    name: string;
    memberCount: number;
  } | null>(null);
  const selectedLocation = useLocationStore((s) => s.selectedLocation);

  const { data: discovery, isLoading } = usePackageDiscovery({
    category,
    audience: audience || undefined,
    sort: sortBy,
    city: selectedLocation?.cityName,
    pincode: selectedLocation?.pincode,
  });

  const packages = discovery?.packages ?? [];
  const filterTabs = discovery?.filterTabs ?? [{ slug: 'ALL', label: 'All Packages', count: packages.length }];

  return (
    <MainLayout>
      <div className="bg-[#FFFCF2] min-h-screen">
        <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-16">
          <div className="rounded-[20px] border border-[#F0D98A] bg-white p-6 sm:p-10 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#B8860B]">
                  Preventive Health Panels
                </p>
                <h1 className="mt-1.5 text-2xl font-extrabold text-[#101828] sm:text-4xl">
                  Comprehensive Health Checkup Packages
                </h1>
                <p className="mt-2 max-w-2xl text-sm text-[#667085]">
                  Curated multi-parameter panels from verified partner laboratories with transparent
                  value comparisons and doorstep collection.
                </p>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-[#E7E5DF] bg-[#FFFCF2] px-3.5 py-2 text-xs font-semibold text-[#101828]">
                <MapPin className="h-4 w-4 text-[#B8860B]" />
                <span>
                  {selectedLocation?.cityName || 'All Cities'}
                  {selectedLocation?.pincode ? ` • ${selectedLocation.pincode}` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('pathline-open-location'))}
                  className="ml-1 font-bold text-[#B8860B] underline"
                >
                  Change
                </button>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3">
            {(params.get('browse') === 'audience' || audience) && (
              <label className="text-sm font-semibold">Audience Wise
                <select className="ml-2 rounded-lg border bg-white p-2" value={audience}
                  onChange={event => setParams({ browse: 'audience', q: event.target.value })}>
                  <option value="">All audiences</option>
                  {AUDIENCE_CATEGORIES.map(item => <option key={item.query} value={item.query}>{item.label}</option>)}
                </select>
              </label>
            )}
            <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {filterTabs.map((tab) => (
                <button
                  key={tab.slug}
                  type="button"
                  onClick={() => setCategory(tab.slug)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                    category === tab.slug
                      ? 'bg-[#FFC700] text-[#101828]'
                      : 'border border-[#E7E5DF] bg-white text-[#344054] hover:border-[#FFC700] hover:bg-[#FFF9E5]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="rounded-full bg-black/5 px-1.5 py-0.5 text-[10px]">
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#E7E5DF] py-3">
              <p className="text-xs font-semibold text-[#475467]">
                Showing <strong className="text-[#101828]">{packages.length}</strong>{' '}
                {packages.length === 1 ? 'Package' : 'Packages'}
              </p>
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#B8860B]" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as PackageSortOption)}
                  aria-label="Sort health packages"
                  className="h-10 rounded-xl border border-[#E7E5DF] bg-white px-3 text-xs font-bold text-[#101828] outline-none focus:border-[#FFC700]"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {cartConfirmation ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#15803D]/30 bg-emerald-50 px-4 py-3 text-xs text-[#101828]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                <span>
                  <strong>{cartConfirmation.name}</strong> ({cartConfirmation.memberCount}{' '}
                  {cartConfirmation.memberCount === 1 ? 'Member' : 'Members'}) added to cart.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCartConfirmation(null)}
                  className="rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 font-semibold"
                >
                  Continue Exploring
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/cart')}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#FFD000] px-3 py-1.5 font-bold"
                >
                  <ShoppingCart className="h-3.5 w-3.5" /> View Cart
                </button>
                <button
                  type="button"
                  onClick={() => setCartConfirmation(null)}
                  className="p-1 text-[#667085]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : null}

          <div className="mt-6">
            {isLoading ? (
              <LoadingSkeleton count={3} />
            ) : packages.length === 0 ? (
              <EmptyState
                title="No packages in this category"
                description="Explore all preventive health checkups across partner laboratories."
                action={<YellowButton onClick={() => { setCategory('ALL'); if (audience) setParams({ browse: 'audience' }); }}>Show All Packages</YellowButton>}
              />
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {packages.map((pkg) => (
                  <PackageCard
                    key={pkg.id}
                    pkg={pkg}
                    variant="grid"
                    onAddedToCart={(added, count) =>
                      setCartConfirmation({ name: added.name, memberCount: count })
                    }
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </MainLayout>
  );
};
