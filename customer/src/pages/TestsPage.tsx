import { ORGAN_CATEGORIES } from '../components/navigation/SearchAutocomplete';
import React, { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Filter, Search, SlidersHorizontal, X } from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { EmptyState, LoadingSkeleton, Modal, YellowButton } from '../components/ui/Primitives';
import { TestCard } from '../components/tests/TestCard';
import { useCategories, useTests } from '../hooks/useMarketplace';

export const TestsPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const organ = ORGAN_CATEGORIES.find(item => item.query === params.get('q'))?.query;
  const { slug: categoryParam } = useParams<{ slug?: string }>();
  const [selectedCategory, setSelectedCategory] = useState<string>(categoryParam ?? '');
  const [searchQuery, setSearchQuery] = useState('');
  const [fastingFilter, setFastingFilter] = useState<'all' | 'fasting' | 'no-fasting'>('all');
  const [sortBy, setSortBy] = useState<'relevance' | 'price-asc' | 'price-desc'>('relevance');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const { data: categories = [] } = useCategories();
  const { data: tests = [], isLoading } = useTests({
    category: selectedCategory || undefined,
  });

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = tests.filter((t) => {
      if (organ && !organ.toLowerCase().split(' ').some(word =>
        [t.name, t.shortName, t.categorySlug, ...(t.aliases ?? [])].join(' ').toLowerCase().includes(word))) return false;
      if (fastingFilter === 'fasting' && !t.fastingRequired) return false;
      if (fastingFilter === 'no-fasting' && t.fastingRequired) return false;
      if (q) {
        const hay = [t.name, t.shortName, t.code, t.labName, t.sampleType, t.categorySlug, ...(t.aliases ?? [])]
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
  }, [tests, fastingFilter, sortBy, organ, searchQuery]);

  const filterPanel = (
    <div className="space-y-6">
      {(params.get('browse') === 'organ' || organ) && (
        <label className="block text-sm font-bold">Organ Wise
          <select className="mt-2 w-full rounded-lg border p-2 text-xs" value={organ ?? ''}
            onChange={event => setParams({ browse: 'organ', q: event.target.value })}>
            <option value="">All organs</option>
            {ORGAN_CATEGORIES.map(item => <option key={item.query} value={item.query}>{item.label}</option>)}
          </select>
        </label>
      )}
      <div>
        <h3 className="text-sm font-bold text-[#101828]">Health Category</h3>
        <div className="mt-2.5 max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('')}
            className={`block w-full rounded-lg px-3 py-1.5 text-left text-xs font-medium ${
              selectedCategory === '' ? 'bg-[#FFF4C2] font-bold text-[#101828]' : 'text-[#344054] hover:bg-[#F8FAFC]'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.slug)}
              className={`block w-full rounded-lg px-3 py-1.5 text-left text-xs font-medium ${
                selectedCategory === cat.slug
                  ? 'bg-[#FFF4C2] font-bold text-[#101828]'
                  : 'text-[#344054] hover:bg-[#F8FAFC]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-bold text-[#101828]">Fasting Requirement</h3>
        <div className="mt-2 space-y-1.5 text-xs">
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
        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 lg:px-16">
          <nav aria-label="Breadcrumb" className="text-xs text-[#667085]">
            <Link to="/" className="hover:text-[#101828]">Home</Link> /{' '}
            <span className="font-semibold text-[#101828]">Lab Tests</span>
          </nav>

          <div className="mt-3 rounded-[20px] border border-[#F0D98A] bg-white px-5 py-4 shadow-xs sm:px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h1 className="text-2xl font-extrabold text-[#101828] sm:text-3xl">Diagnostic Lab Tests</h1>
                <p className="mt-1 text-sm text-[#667085]">
                  {filtered.length} tests available with home sample collection and verified digital reports.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search lab tests..."
                    className="h-10 w-full rounded-xl border border-[#E7E5DF] bg-[#FFFCF2] pl-10 pr-8 text-xs font-medium text-[#101828] outline-none transition focus:border-[#FDEC00] focus:ring-2 focus:ring-[#FDEC00]/30"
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
          </div>

          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[260px_1fr]">
            <aside className="hidden rounded-2xl border border-[#E4E7EC] bg-white p-5 h-fit lg:block">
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
                        setSelectedCategory('');
                        setSearchQuery('');
                        setFastingFilter('all');
                      }}
                    >
                      Reset Filters
                    </YellowButton>
                  }
                />
              ) : (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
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
