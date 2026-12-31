import { ORGAN_CATEGORIES } from '../components/navigation/SearchAutocomplete';
import React, { useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Filter, MapPin, Search, SlidersHorizontal, X } from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { EmptyState, LoadingSkeleton, Modal, YellowButton } from '../components/ui/Primitives';
import { TestCard } from '../components/tests/TestCard';
import { useCategories, useTests } from '../hooks/useMarketplace';
import { useLocationStore } from '../stores/locationStore';

export const TestsPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const organ = ORGAN_CATEGORIES.find((item) => item.query === params.get('q'))?.query;
  const { slug: categoryParam } = useParams<{ slug?: string }>();
  const selectedLocation = useLocationStore((s) => s.selectedLocation);

  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    categoryParam ? [categoryParam] : [],
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [fastingFilter, setFastingFilter] = useState<'all' | 'fasting' | 'no-fasting'>('all');
  const [sortBy, setSortBy] = useState<'relevance' | 'price-asc' | 'price-desc'>('relevance');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const { data: categories = [] } = useCategories();
  const { data: allTests = [], isLoading } = useTests({});

  const categoryTabs = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of allTests) {
      const slug = (t.categorySlug || '').trim().toLowerCase();
      if (slug) counts.set(slug, (counts.get(slug) ?? 0) + 1);
    }
    const seenNames = new Set<string>();
    const uniqueCats = categories.filter((cat) => {
      const key = cat.name.trim().toLowerCase();
      if (seenNames.has(key)) return false;
      seenNames.add(key);
      return true;
    });
    return [
      { slug: '', label: 'All Categories', count: allTests.length },
      ...uniqueCats.map((cat) => ({
        slug: cat.slug,
        label: cat.name,
        count: counts.get(cat.slug.toLowerCase()) ?? 0,
      })),
    ];
  }, [allTests, categories]);

  const toggleCategory = (slug: string) => {
    if (!slug) {
      setSelectedCategories([]);
      return;
    }
    setSelectedCategories((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug],
    );
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allTests.filter((t) => {
      if (
        selectedCategories.length > 0 &&
        !selectedCategories.some(
          (slug) => slug.toLowerCase() === (t.categorySlug || '').toLowerCase(),
        )
      ) {
        return false;
      }
      if (
        organ &&
        !organ
          .toLowerCase()
          .split(' ')
          .some((word) =>
            [t.name, t.shortName, t.categorySlug, ...(t.aliases ?? [])]
              .join(' ')
              .toLowerCase()
              .includes(word),
          )
      ) {
        return false;
      }
      if (fastingFilter === 'fasting' && !t.fastingRequired) return false;
      if (fastingFilter === 'no-fasting' && t.fastingRequired) return false;
      if (q) {
        const hay = [
          t.name,
          t.shortName,
          t.code,
          t.labName,
          t.sampleType,
          t.categorySlug,
          ...(t.aliases ?? []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.pricePaise - b.pricePaise);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.pricePaise - a.pricePaise);
    return list;
  }, [allTests, selectedCategories, fastingFilter, sortBy, organ, searchQuery]);

  const filterPanel = (
    <div className="space-y-5">
      {(params.get('browse') === 'organ' || organ) && (
        <label className="block text-sm font-bold text-[#101828]">
          Organ Wise
          <select
            className="mt-2 w-full rounded-lg border border-[#E7E5DF] bg-white p-2 text-xs"
            value={organ ?? ''}
            onChange={(event) => setParams({ browse: 'organ', q: event.target.value })}
          >
            <option value="">All organs</option>
            {ORGAN_CATEGORIES.map((item) => (
              <option key={item.query} value={item.query}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      )}

      <div>
        <h3 className="text-sm font-bold text-[#101828]">Health Category</h3>
        <div className="mt-2.5 max-h-[420px] space-y-1 overflow-y-auto pr-1">
          {categoryTabs.map((tab) => {
            const active =
              tab.slug === ''
                ? selectedCategories.length === 0
                : selectedCategories.includes(tab.slug);
            return (
              <label
                key={tab.slug || 'all'}
                className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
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
            { value: 'all', label: 'All Tests' },
            { value: 'no-fasting', label: 'No Fasting Required' },
            { value: 'fasting', label: 'Fasting Required' },
          ].map((opt) => (
            <label key={opt.value} className="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="fasting"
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
                  Diagnostic Lab Tests
                </h1>
                <p className="mt-1 max-w-2xl text-sm text-[#667085]">
                  Individual pathology and radiology tests with home sample collection and verified
                  digital reports.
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
                placeholder="Search lab tests..."
                className="h-10 w-full rounded-xl border border-[#E7E5DF] bg-white pl-10 pr-8 text-xs font-medium text-[#101828] outline-none transition focus:border-[#FDEC00] focus:ring-2 focus:ring-[#FDEC00]/30"
              />
              {searchQuery ? (
                <button
                  type="button"
                  aria-label="Clear test search"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#101828]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
              <p className="text-xs font-semibold text-[#475467]">
                Showing <strong className="text-[#101828]">{filtered.length}</strong>{' '}
                {filtered.length === 1 ? 'Test' : 'Tests'}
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
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  aria-label="Sort lab tests"
                  className="h-10 rounded-xl border border-[#E7E5DF] bg-white px-3 text-xs font-bold text-[#101828] outline-none focus:border-[#FDEC00]"
                >
                  <option value="relevance">Sort: Relevance</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                </select>
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-[240px_1fr]">
            <aside className="hidden h-fit rounded-2xl border border-[#E4E7EC] bg-white p-4 lg:block lg:sticky lg:top-28 lg:self-start lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto">
              {filterPanel}
            </aside>

            <div>
              {isLoading ? (
                <LoadingSkeleton count={6} className="lg:grid-cols-3" />
              ) : filtered.length === 0 ? (
                <EmptyState
                  title="No matching tests found"
                  description="Try clearing your search, category, or fasting filters to explore all available diagnostic tests."
                  action={
                    <YellowButton
                      onClick={() => {
                        setSelectedCategories([]);
                        setSearchQuery('');
                        setFastingFilter('all');
                      }}
                    >
                      Reset Filters
                    </YellowButton>
                  }
                />
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {filtered.map((test) => (
                    <TestCard key={test.id} test={test} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <Modal open={mobileFilterOpen} onClose={() => setMobileFilterOpen(false)} title="Filter Lab Tests">
        {filterPanel}
        <YellowButton className="mt-6 w-full" onClick={() => setMobileFilterOpen(false)}>
          Apply Filters
        </YellowButton>
      </Modal>
    </MainLayout>
  );
};
