import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight, FlaskConical, Home, Package, Search, Star, X } from 'lucide-react';
import type { DiagnosticTest, HealthPackage } from '../../types/marketplace';
import { useCategories } from '../../hooks/useMarketplace';
import { formatInr, formatTurnaround } from '../../utils/format';
import { PackageCard } from '../packages/PackageCard';

function recommend<T extends { name: string; shortName?: string }>(rows: T[], patterns: RegExp[]) {
  const names = (row: T) => row.name + ' ' + (row.shortName ?? '');
  const preferred = patterns.map((pattern) => rows.find((row) => pattern.test(names(row))));
  return Array.from(new Set([...preferred.filter((row): row is T => !!row), ...rows])).slice(0, 2);
}

function TestOffer({ test }: { test: DiagnosticTest }) {
  return (
    <article className="relative overflow-hidden rounded-2xl border border-[#EDDFB8] bg-white p-4 text-xs shadow-sm">
      <span aria-hidden className="absolute -right-6 top-2 h-3 w-20 rotate-45 bg-[#FDEC00]" />
      {test.parameterCount > 0 && (
        <strong className="text-[#946200]">
          {test.parameterCount} {test.parameterCount === 1 ? 'parameter' : 'parameters'}
        </strong>
      )}
      <h4 className="mt-1 text-base font-bold">{test.name}</h4>
      <p className="my-1 line-clamp-2 leading-4 text-slate-500">{test.catalogueDescription}</p>
      <div className="flex flex-wrap gap-2 py-1 text-[11px] text-slate-600">
        {test.collectionOffered && (
          <span className="flex items-center gap-1 text-green-700">
            <Home size={12} /> Home Collection
          </span>
        )}
        <span>{test.sampleType}</span>
        {!!test.reportTurnaroundHours && (
          <span>Reports in {formatTurnaround(test.reportTurnaroundHours)}</span>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t pt-2 font-bold">
        <strong className="text-lg">{formatInr(test.pricePaise)}</strong>
        <Link className="text-[#946200] hover:underline" to={'/tests/' + test.slug}>
          Know More
        </Link>
        <Link
          className="rounded-lg bg-[#F97316] px-3 py-2 text-white transition hover:bg-[#EA580C]"
          to={'/booking?testId=' + test.id + '&memberCount=1'}
        >
          Book Now
        </Link>
      </div>
    </article>
  );
}

export function CatalogueMenu({
  kind,
  tests,
  packages,
  loading,
}: {
  kind: 'tests' | 'packages';
  tests: DiagnosticTest[];
  packages: HealthPackage[];
  loading: boolean;
}) {
  const lab = kind === 'tests';
  const rows = lab ? tests : packages;
  const Icon = lab ? FlaskConical : Package;
  const { data: allCategories = [] } = useCategories();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');

  useEffect(() => {
    setSearchQuery('');
    setSelectedCategory('ALL');
  }, [kind]);

  const categoryOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of rows) {
      if (item.categorySlug) {
        counts.set(item.categorySlug, (counts.get(item.categorySlug) ?? 0) + 1);
      }
    }
    const merged = new Map<string, { slug: string; name: string; count: number }>();
    for (const cat of allCategories) {
      if (!merged.has(cat.slug)) {
        merged.set(cat.slug, {
          slug: cat.slug,
          name: cat.name,
          count: counts.get(cat.slug) ?? 0,
        });
      }
    }
    for (const [slug, count] of counts.entries()) {
      if (!merged.has(slug)) {
        merged.set(slug, {
          slug,
          name: slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
          count,
        });
      }
    }
    return Array.from(merged.values()).sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name),
    );
  }, [allCategories, rows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((item) => {
      if (selectedCategory !== 'ALL' && item.categorySlug !== selectedCategory) {
        return false;
      }
      if (q) {
        const extra = lab
          ? [
              (item as DiagnosticTest).shortName,
              (item as DiagnosticTest).code,
              (item as DiagnosticTest).sampleType,
            ]
          : (item as HealthPackage).includedTests ?? [];
        const hay = [item.name, item.categorySlug, ...extra]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, selectedCategory, searchQuery, lab]);

  return (
    <div className="absolute inset-x-10 top-full z-40 mx-auto max-w-[1280px]">
      <section className="max-h-[calc(100dvh-150px)] overflow-y-auto overscroll-contain rounded-2xl border border-[#E8E3D7] bg-white text-[#101828] shadow-2xl">
        {/* Top bar: title + RECOMMENDED badge + Search input + View All link */}
        <div className="flex flex-wrap items-center gap-3 border-b px-6 py-3.5 text-sm font-bold tracking-wide">
          <span>{lab ? 'POPULAR TESTS' : 'HEALTH PACKAGES'}</span>
          <span className="rounded-full bg-[#FFF2BC] px-2.5 py-1 text-[10px] text-[#865700]">
            RECOMMENDED
          </span>

          <div className="relative min-w-[220px] max-w-md flex-1">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lab ? 'Search tests...' : 'Search health packages...'}
              className="h-9 w-full rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] pl-9 pr-8 text-xs font-medium normal-case tracking-normal text-[#101828] outline-none transition focus:border-[#FDEC00] focus:ring-2 focus:ring-[#FDEC00]/30"
            />
            {searchQuery ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X size={13} />
              </button>
            ) : null}
          </div>

          <Link
            className="ml-auto flex shrink-0 items-center gap-1 text-xs normal-case tracking-normal text-[#946200] hover:underline"
            to={'/' + kind}
          >
            View All {lab ? 'Lab Tests' : 'Health Packages'} <ArrowRight size={15} />
          </Link>
        </div>

        {!rows.length ? (
          <p className="p-6 text-sm">{loading ? 'Loading catalogue...' : 'No items available.'}</p>
        ) : (
          <div className={lab ? 'grid grid-cols-[20%_52%_28%]' : 'grid grid-cols-[22%_28%_50%]'}>
            {/* Column 1: Vertical Categories sidebar (matches /tests and /packages) */}
            <div className="min-w-0 border-r bg-[#FFFCF2]/60 p-4">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#101828]">
                  {lab ? 'Health Category' : 'Package Category'}
                </h3>
                {selectedCategory !== 'ALL' ? (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('ALL')}
                    className="text-[11px] font-bold text-[#F97316] hover:underline"
                  >
                    Clear
                  </button>
                ) : null}
              </div>
              <div className="max-h-[min(420px,54dvh)] space-y-1 overflow-y-auto overscroll-contain pr-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('ALL')}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition ${
                    selectedCategory === 'ALL'
                      ? 'bg-[#FFF4C2] font-bold text-[#101828]'
                      : 'font-medium text-[#344054] hover:bg-white'
                  }`}
                >
                  <span className="truncate">All {lab ? 'Categories' : 'Packages'}</span>
                  <span className="ml-2 shrink-0 text-[11px] tabular-nums text-[#667085]">
                    {rows.length}
                  </span>
                </button>
                {categoryOptions.map((cat) => {
                  const active = selectedCategory === cat.slug;
                  return (
                    <button
                      key={cat.slug}
                      type="button"
                      onClick={() => setSelectedCategory(cat.slug)}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition ${
                        active
                          ? 'bg-[#FFF4C2] font-bold text-[#101828]'
                          : 'font-medium text-[#344054] hover:bg-white'
                      }`}
                    >
                      <span className="truncate">{cat.name}</span>
                      <span className="ml-2 shrink-0 text-[11px] tabular-nums text-[#667085]">
                        {cat.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Column 2: Filtered Tests / Packages list */}
            <div className="min-w-0 p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#101828]">
                  {selectedCategory === 'ALL'
                    ? `All ${lab ? 'Popular Tests' : 'Health Packages'}`
                    : categoryOptions.find((c) => c.slug === selectedCategory)?.name ?? 'Filtered'}{' '}
                  ({filteredRows.length})
                </h3>
                {(selectedCategory !== 'ALL' || searchQuery) ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('ALL');
                      setSearchQuery('');
                    }}
                    className="text-[11px] font-bold text-[#F97316] hover:underline"
                  >
                    Reset
                  </button>
                ) : null}
              </div>

              {filteredRows.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E4E7EC] bg-[#FFFCF2] p-6 text-center text-xs text-slate-500">
                  No {lab ? 'tests' : 'packages'} matched your search or category.
                </div>
              ) : (
                <div
                  className={
                    'grid max-h-[min(420px,54dvh)] gap-2 overflow-y-auto overscroll-contain p-0.5 ' +
                    (lab ? 'grid-cols-2' : '')
                  }
                >
                  {filteredRows.map((item) => (
                    <Link
                      key={item.id}
                      to={(lab ? '/tests/' : '/health-packages/') + item.slug}
                      className="flex min-w-0 items-center gap-2 rounded-xl border border-[#EBE8DF] p-3 text-xs font-semibold transition hover:border-amber-300 hover:bg-[#FFF8DA] focus-visible:bg-[#FFF8DA] focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      <Icon size={16} className="shrink-0 text-[#946200]" />
                      <span className="min-w-0 break-words">{item.name}</span>
                      <ChevronRight size={14} className="ml-auto shrink-0 text-slate-400" />
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Column 3: Recommended cards */}
            <aside className="border-l bg-[#FFFCF5] p-4">
              <h3 className="mb-3 flex items-center gap-2 text-xs font-bold tracking-wide">
                <Star size={16} fill="#FDEC00" color="#D49E00" />{' '}
                {lab ? 'RECOMMENDED FOR YOU' : 'FEATURED RECOMMENDED PACKAGES'}
              </h3>
              <div className={lab ? 'grid gap-3' : 'grid grid-cols-2 gap-3'}>
                {lab
                  ? recommend(
                      tests.filter((t) => t.availableInLocation !== false),
                      [
                        /\bcbc\b|complete blood count/i,
                        /\bfbs\b|fasting.*glucose|glucose.*fasting/i,
                      ],
                    ).map((test) => <TestOffer key={test.id} test={test} />)
                  : recommend(
                      [...packages].sort((a, b) => Number(!!b.featured) - Number(!!a.featured)),
                      [/health profile 2\.0/i, /comprehensive full body checkup/i],
                    ).map((pkg) => <PackageCard key={pkg.id} variant="menu" pkg={pkg} />)}
              </div>
            </aside>
          </div>
        )}
      </section>
    </div>
  );
}
