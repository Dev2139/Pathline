import { AUDIENCE_CATEGORIES } from '../components/navigation/SearchAutocomplete';
import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Filter, MapPin, Search, ShoppingCart, SlidersHorizontal, X } from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { EmptyState, LoadingSkeleton, Modal, YellowButton } from '../components/ui/Primitives';
import { PackageCard } from '../components/packages/PackageCard';
import { useCategories, usePackageDiscovery } from '../hooks/useMarketplace';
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
  const audience = AUDIENCE_CATEGORIES.find((item) => item.query === params.get('q'))?.query ?? '';
  const navigate = useNavigate();
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [fastingFilter, setFastingFilter] = useState<'all' | 'fasting' | 'no-fasting'>('all');
  const [sortBy, setSortBy] = useState<PackageSortOption>('recommended');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [cartConfirmation, setCartConfirmation] = useState<{
    name: string;
    memberCount: number;
  } | null>(null);
  const selectedLocation = useLocationStore((s) => s.selectedLocation);

  const { data: allCategories = [] } = useCategories();
  const { data: discovery, isLoading } = usePackageDiscovery({
    category: 'ALL',
    audience: audience || undefined,
    sort: sortBy,
    city: selectedLocation?.cityName,
    pincode: selectedLocation?.pincode,
  });

  const categoryOptions = useMemo(() => {
    const rawPackages = discovery?.packages ?? [];
    const counts = new Map<string, number>();
    for (const pkg of rawPackages) {
      if (pkg.categorySlug) {
        counts.set(pkg.categorySlug, (counts.get(pkg.categorySlug) ?? 0) + 1);
      }
    }
    const merged = new Map<string, { slug: string; label: string; count: number }>();
    for (const tab of discovery?.filterTabs ?? []) {
      if (tab.slug !== 'ALL') {
        merged.set(tab.slug, { slug: tab.slug, label: tab.label, count: counts.get(tab.slug) ?? tab.count ?? 0 });
      }
    }
    for (const cat of allCategories) {
      if (!merged.has(cat.slug)) {
        merged.set(cat.slug, { slug: cat.slug, label: cat.name, count: counts.get(cat.slug) ?? 0 });
      }
    }
    return Array.from(merged.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }, [allCategories, discovery?.filterTabs, discovery?.packages]);

  const toggleCategory = (slug: string) => {
    setSelectedCategories((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug],
    );
  };

  const packages = useMemo(() => {
    const raw = discovery?.packages ?? [];
    const q = searchQuery.trim().toLowerCase();
    return raw.filter((p) => {
      if (selectedCategories.length > 0 && !selectedCategories.includes(p.categorySlug)) {
        return false;
      }
      if (fastingFilter === 'fasting' && !p.fastingRequired) return false;
      if (fastingFilter === 'no-fasting' && p.fastingRequired) return false;
      if (q) {
        const hay = [p.name, p.shortDescription, p.categorySlug, p.labName, ...(p.includedTests ?? [])]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [discovery?.packages, selectedCategories, fastingFilter, searchQuery]);

  const filterPanel = (
    <div className="space-y-6">
      {(params.get('browse') === 'audience' || audience) && (
        <label className="block text-sm font-bold text-[#101828]">
          Audience Wise
          <select
            className="mt-2 w-full rounded-lg border border-[#E4E7EC] bg-white p-2 text-xs font-medium text-[#101828]"
            value={audience}
            onChange={(event) => setParams({ browse: 'audience', q: event.target.value })}
          >
            <option value="">All audiences</option>
            {AUDIENCE_CATEGORIES.map((item) => (
              <option key={item.query} value={item.query}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      )}

      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#101828]">Package Category</h3>
          {selectedCategories.length > 0 ? (
            <button
              type="button"
              onClick={() => setSelectedCategories([])}
              className="text-[11px] font-bold text-[#F97316] hover:underline"
            >
              Clear ({selectedCategories.length})
            </button>
          ) : null}
        </div>
        <div className="mt-2.5 max-h-[360px] space-y-1.5 overflow-y-auto pr-1">
          <label
            className={`flex cursor-pointer items-center justify-between rounded-lg px-3 py-1.5 text-xs transition ${
              selectedCategories.length === 0
                ? 'bg-[#FFF4C2] font-bold text-[#101828]'
                : 'text-[#344054] hover:bg-[#F8FAFC]'
            }`}
          >
            <span className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={selectedCategories.length === 0}
                onChange={() => setSelectedCategories([])}
                className="h-3.5 w-3.5 accent-[#22C55E]"
              />
              <span>All Packages</span>
            </span>
            <span className="ml-2 shrink-0 text-[11px] tabular-nums text-[#667085]">
              {(discovery?.packages ?? []).length}
            </span>
          </label>
          {categoryOptions.map((tab) => {
            const active = selectedCategories.includes(tab.slug);
            return (
              <label
                key={tab.slug}
                className={`flex cursor-pointer items-center justify-between rounded-lg px-3 py-1.5 text-xs transition ${
                  active
                    ? 'bg-[#FFF4C2] font-bold text-[#101828]'
                    : 'text-[#344054] hover:bg-[#F8FAFC]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => toggleCategory(tab.slug)}
                    className="h-3.5 w-3.5 shrink-0 accent-[#22C55E]"
                  />
                  <span className="truncate">{tab.label}</span>
                </span>
                <span className="ml-2 shrink-0 text-[11px] tabular-nums text-[#667085]">
                  {tab.count}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-bold text-[#101828]">Fasting Requirement</h3>
        <div className="mt-2 space-y-1.5 text-xs text-[#344054]">
          {[
            { value: 'all', label: 'All Packages' },
            { value: 'no-fasting', label: 'No Fasting Required' },
            { value: 'fasting', label: 'Fasting Required' },
          ].map((opt) => (
            <label key={opt.value} className="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="package-fasting"
                checked={fastingFilter === opt.value}
                onChange={() => setFastingFilter(opt.value as typeof fastingFilter)}
                className="accent-[#22C55E]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <MainLayout>
      <div className="min-h-screen bg-[#FFFCF2]">
        <div className="mx-auto max-w-[1440px] px-4 py-4 sm:px-8 sm:py-5 lg:px-16">
          <div className="rounded-[20px] border border-[#F0D98A] bg-white px-5 py-3.5 shadow-xs sm:px-6 sm:py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold leading-tight text-[#101828] sm:text-3xl">
                  Comprehensive Health Checkup Packages
                </h1>
                <p className="mt-1 max-w-2xl text-sm text-[#667085]">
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

          <div className="mt-4 flex flex-col gap-3 border-b border-[#E7E5DF] pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search health packages or included tests..."
                className="h-10 w-full rounded-xl border border-[#E7E5DF] bg-white pl-10 pr-8 text-xs font-medium text-[#101828] outline-none transition focus:border-[#FDEC00] focus:ring-2 focus:ring-[#FDEC00]/30"
              />
              {searchQuery ? (
                <button
                  type="button"
                  aria-label="Clear package search"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#101828]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
              <p className="text-xs font-semibold text-[#475467]">
                Showing <strong className="text-[#101828]">{packages.length}</strong>{' '}
                {packages.length === 1 ? 'Package' : 'Packages'}
              </p>
              <YellowButton
                variant="outline"
                size="sm"
                className="lg:hidden"
                onClick={() => setMobileFilterOpen(true)}
              >
                <Filter className="h-4 w-4" />
                Filters
              </YellowButton>
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#B8860B]" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as PackageSortOption)}
                  aria-label="Sort health packages"
                  className="h-10 rounded-xl border border-[#E7E5DF] bg-white px-3 text-xs font-bold text-[#101828] outline-none focus:border-[#FDEC00]"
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

          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[260px_1fr]">
            <aside className="hidden h-fit rounded-2xl border border-[#E4E7EC] bg-white p-5 lg:block lg:sticky lg:top-28 lg:self-start lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto">
              {filterPanel}
            </aside>

            <div>
              {isLoading ? (
                <LoadingSkeleton count={3} className="lg:grid-cols-3" />
              ) : packages.length === 0 ? (
                <EmptyState
                  title="No packages match your filters"
                  description="Explore all preventive health checkups across partner laboratories."
                  action={
                    <YellowButton
                      onClick={() => {
                        setSelectedCategories([]);
                        setSearchQuery('');
                        setFastingFilter('all');
                        if (audience) setParams({ browse: 'audience' });
                      }}
                    >
                      Show All Packages
                    </YellowButton>
                  }
                />
              ) : (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {packages.map((pkg) => (
                    <PackageCard
                      key={pkg.id}
                      pkg={pkg}
                      variant="compact-grid"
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
      </div>

      <Modal
        open={mobileFilterOpen}
        onClose={() => setMobileFilterOpen(false)}
        title="Filter Health Packages"
      >
        {filterPanel}
        <YellowButton className="mt-6 w-full" onClick={() => setMobileFilterOpen(false)}>
          Apply Filters
        </YellowButton>
      </Modal>
    </MainLayout>
  );
};
