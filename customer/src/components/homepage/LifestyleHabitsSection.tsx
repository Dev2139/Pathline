import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ShoppingCart } from 'lucide-react';
import { toast } from 'sonner';
import type { HealthPackage } from '../../types/marketplace';
import { useCartStore } from '../../stores/cartStore';
import {
  ALL_ILLUSTRATIONS_BY_KEY,
  healthConcernImages,
  organImages,
  packageImages,
} from '../../config/illustrationRegistry';
import { discountPercent, formatInr, formatTurnaround } from '../../utils/format';

interface HabitTab {
  id: string;
  label: string;
  thumb: string;
  matcher: (pkg: HealthPackage) => boolean;
}

function matchesKeywords(pkg: HealthPackage, pattern: RegExp): boolean {
  const haystack = `${pkg.name} ${pkg.categorySlug} ${pkg.shortDescription} ${pkg.includedTests.join(' ')}`.toLowerCase();
  return pattern.test(haystack);
}

const DEFAULT_PKG_IMG = packageImages['package-shield']!;

const HABIT_TABS: HabitTab[] = [
  { id: 'all', label: 'All', thumb: DEFAULT_PKG_IMG, matcher: () => true },
  {
    id: 'junk-food',
    label: 'Junk Food',
    thumb: healthConcernImages.diabetes!,
    matcher: (p) => matchesKeywords(p, /lipid|liver|cholesterol|diabetes|full-body/),
  },
  {
    id: 'sedentary',
    label: 'Sedentary Lifestyle',
    thumb: organImages.heart!,
    matcher: (p) => matchesKeywords(p, /heart|diabetes|full-body|vitamin|vital/),
  },
  {
    id: 'smoking',
    label: 'Smoking',
    thumb: healthConcernImages.fever!,
    matcher: (p) => matchesKeywords(p, /heart|cbc|full-body|vital/),
  },
  {
    id: 'alcohol',
    label: 'Alcohol',
    thumb: organImages.liver!,
    matcher: (p) => matchesKeywords(p, /liver|kidney|full-body|senior/),
  },
  {
    id: 'stress',
    label: 'Stress',
    thumb: healthConcernImages.thyroid!,
    matcher: (p) => matchesKeywords(p, /thyroid|vitamin|women|full-body/),
  },
  {
    id: 'sleeplessness',
    label: 'Sleeplessness',
    thumb: healthConcernImages.vitamins!,
    matcher: (p) => matchesKeywords(p, /thyroid|vitamin|wellness|full-body/),
  },
];

export function LifestyleHabitsSection({ packages }: { packages: HealthPackage[] }) {
  const [activeTabId, setActiveTabId] = useState('all');
  const trackRef = useRef<HTMLDivElement>(null);
  const addItem = useCartStore((s) => s.addItem);

  const availableTabs = useMemo(
    () => HABIT_TABS.filter((tab) => tab.id === 'all' || packages.some(tab.matcher)),
    [packages],
  );

  const activeTab = availableTabs.find((t) => t.id === activeTabId) ?? availableTabs[0]!;
  const filteredPackages = useMemo(
    () => packages.filter(activeTab.matcher),
    [packages, activeTab],
  );

  if (packages.length === 0) return null;

  const scrollTrack = (dir: 'prev' | 'next') => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(el.clientWidth * 0.75, 300);
    el.scrollBy({ left: dir === 'next' ? step : -step, behavior: 'smooth' });
  };

  const handleAdd = (pkg: HealthPackage) => {
    addItem({
      id: pkg.id,
      kind: 'package',
      slug: pkg.slug,
      name: pkg.name,
      labId: pkg.labId,
      labName: pkg.labName,
      pricePaise: pkg.pricePaise,
      mrpPaise: pkg.mrpPaise,
      fastingRequired: pkg.fastingRequired,
      preparation: pkg.preparation,
    });
    toast.success(`${pkg.name} added to cart`);
  };

  return (
    <section className="border-y border-[#E5E7EB] bg-[#FFFDF7] py-7">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        {/* Header + Carousel Controls */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#111827] sm:text-[30px]">
              Lifestyle &amp; Daily Habits
            </h2>
            <p className="mt-1.5 text-sm text-[#64748B] sm:text-[15px]">
              Understand how daily habits may be impacting your health with relevant diagnostic
              panels.
            </p>
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            <button
              type="button"
              onClick={() => scrollTrack('prev')}
              aria-label="Previous habit packages"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#111827] shadow-xs transition-colors hover:border-[#FDEC00] hover:bg-[#FEF3C7]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollTrack('next')}
              aria-label="Next habit packages"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E7EB] bg-[#111827] text-white shadow-xs transition-colors hover:bg-[#FDEC00] hover:text-[#111827]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Filter Habit Pills */}
        <div
          role="tablist"
          aria-label="Filter packages by lifestyle habit"
          className="mt-6 flex gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {availableTabs.map(({ id, label, thumb }) => {
            const isActive = activeTab.id === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTabId(id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full py-1.5 pl-2 pr-4 text-xs font-bold transition-colors sm:text-sm ${
                  isActive
                    ? 'bg-[#111827] text-[#FDEC00] shadow-xs'
                    : 'border border-[#E5E7EB] bg-white text-[#344054] hover:border-[#FDEC00] hover:bg-[#FFFBEB]'
                }`}
              >
                <img
                  src={thumb}
                  alt=""
                  width={24}
                  height={24}
                  loading="lazy"
                  decoding="async"
                  aria-hidden="true"
                  className="h-6 w-6 rounded-full bg-[#FFFBEB] object-cover"
                />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Horizontal Carousel of Package Cards */}
        <div
          ref={trackRef}
          className="mt-6 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {filteredPackages.map((pkg) => {
            const pct = discountPercent(pkg.mrpPaise, pkg.pricePaise);
            const cardThumb = ALL_ILLUSTRATIONS_BY_KEY[pkg.categorySlug] ?? DEFAULT_PKG_IMG;
            return (
              <article
                key={pkg.id}
                className="flex w-[86%] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-[18px] border border-[#E5E7EB] bg-white shadow-[0_2px_10px_rgba(17,24,39,0.04)] transition-all hover:border-[#FDEC00] sm:w-[340px] lg:w-[360px]"
              >
                <div className="p-5 pb-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[#A16207]">{pkg.labName}</p>
                      <h3 className="mt-1 line-clamp-2 font-heading text-[17px] font-bold leading-snug text-[#111827]">
                        {pkg.name}
                      </h3>
                      <Link
                        to={`/packages/${pkg.slug}`}
                        className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#344054] hover:text-[#A16207]"
                      >
                        <span>View Details</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-[#FFFBEB] ring-1 ring-[#FEF3C7]">
                      <img
                        src={cardThumb}
                        alt={pkg.name}
                        width={64}
                        height={64}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-3 text-xs text-[#64748B]">
                    <span>
                      Reports in{' '}
                      <strong className="rounded bg-[#FFFBEB] px-2 py-0.5 font-bold text-[#111827] ring-1 ring-[#FEF3C7]">
                        {formatTurnaround(pkg.reportTurnaroundHours)}
                      </strong>
                    </span>
                    <span className="text-[#E5E7EB]">|</span>
                    <span>
                      Parameters{' '}
                      <strong className="rounded bg-[#FFFBEB] px-2 py-0.5 font-bold text-[#111827] ring-1 ring-[#FEF3C7]">
                        {pkg.parameterCount}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Soft Cream Summary Band */}
                <div className="border-y border-[#FEF3C7] bg-[#FFFBEB]/75 px-5 py-3.5">
                  <p className="line-clamp-2 text-xs leading-relaxed text-[#344054]">
                    {pkg.includedTests.length > 0
                      ? pkg.includedTests.join(', ')
                      : pkg.shortDescription}
                  </p>
                </div>

                {/* Bottom Price & Add to Cart */}
                <div className="flex items-center justify-between gap-3 p-5 pt-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-heading text-xl font-bold text-[#111827]">
                        {formatInr(pkg.pricePaise)}
                      </span>
                      {pkg.mrpPaise > pkg.pricePaise ? (
                        <span className="text-xs text-[#64748B] line-through">
                          {formatInr(pkg.mrpPaise)}
                        </span>
                      ) : null}
                      {pct > 0 ? (
                        <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                          {pct}% Off
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAdd(pkg)}
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[10px] bg-[#FDEC00] px-4 text-sm font-bold text-[#111827] transition-colors hover:bg-[#FDEC00]"
                  >
                    <ShoppingCart className="h-4 w-4" />
                    <span>Add to Cart</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
