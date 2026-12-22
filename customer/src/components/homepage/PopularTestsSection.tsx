import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Check,
  Clock,
  Droplets,
  FlaskConical,
  HeartPulse,
  Home,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTests } from '../../hooks/useMarketplace';
import { useCartStore } from '../../stores/cartStore';
import type { DiagnosticTest } from '../../types/marketplace';
import { formatInr, formatTurnaround } from '../../utils/format';

const POPULAR_PRIORITY_PATTERNS: RegExp[] = [
  /\bcbc\b|complete blood count/i,
  /\bhba1c\b/i,
  /\btft\b|thyroid function/i,
  /\blft\b|liver function/i,
  /\bkft\b|kidney function/i,
  /lipid profile(?!\s+extended)/i,
  /glucose fasting|fasting glucose/i,
  /vitamin d\s*25|25\s*hydroxy/i,
];

function getDiagnosticIcon(test: DiagnosticTest) {
  const text = `${test.name} ${test.categorySlug}`.toLowerCase();
  if (text.includes('heart') || text.includes('lipid') || text.includes('cholesterol')) {
    return HeartPulse;
  }
  if (text.includes('thyroid') || text.includes('tsh') || text.includes('hormone')) {
    return ShieldCheck;
  }
  if (text.includes('glucose') || text.includes('hba1c') || text.includes('sugar') || text.includes('urine')) {
    return Droplets;
  }
  if (text.includes('cbc') || text.includes('hemoglobin') || text.includes('esr')) {
    return Activity;
  }
  return FlaskConical;
}

function selectPopularTests(tests: DiagnosticTest[], limit = 8): DiagnosticTest[] {
  const picked: DiagnosticTest[] = [];
  const usedIds = new Set<string>();

  for (const pattern of POPULAR_PRIORITY_PATTERNS) {
    const match = tests.find((t) => !usedIds.has(t.id) && pattern.test(`${t.name} ${t.shortName}`));
    if (match) {
      picked.push(match);
      usedIds.add(match.id);
    }
    if (picked.length >= limit) return picked;
  }

  for (const test of tests) {
    if (!usedIds.has(test.id)) {
      picked.push(test);
      usedIds.add(test.id);
    }
    if (picked.length >= limit) break;
  }

  return picked;
}

export const PopularTestsSection: React.FC = () => {
  const { data: tests = [], isLoading, isError, refetch } = useTests();
  const { items, addItem } = useCartStore();

  const popularTests = useMemo(() => selectPopularTests(tests, 8), [tests]);

  const handleAddToCart = (test: DiagnosticTest) => {
    addItem({
      id: test.id,
      kind: 'test',
      slug: test.slug,
      name: test.name,
      labId: test.labId,
      labName: test.labName,
      pricePaise: test.pricePaise,
      mrpPaise: test.mrpPaise,
      fastingRequired: test.fastingRequired,
      preparation: test.preparation,
    });
    toast.success(`${test.shortName || test.name} added to cart`);
  };

  return (
    <section className="bg-[#FFFCF2] py-8 lg:py-10">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#A16207]">
              Standardized Diagnostics
            </p>
            <h2 className="mt-1 font-heading text-2xl font-extrabold tracking-tight text-[#101828] sm:text-3xl">
              Popular Diagnostic Tests
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-[#475467]">
              Book individual diagnostic tests at standardized PATHLINE prices with convenient home
              sample collection where available.
            </p>
          </div>
          <Link
            to="/tests"
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#101828] px-5 text-xs font-bold text-white transition hover:bg-[#1D2939] sm:text-sm"
          >
            <span>View All Tests</span>
            <ArrowRight className="h-4 w-4 text-[#FFC700]" />
          </Link>
        </div>

        {isLoading ? (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-56 animate-pulse rounded-2xl border border-[#EFE6CC] bg-white p-5"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="mt-6 rounded-2xl border border-[#E4E7EC] bg-white p-6 text-center">
            <p className="text-sm font-semibold text-[#101828]">
              Unable to load diagnostic tests right now.
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 rounded-xl bg-[#FFC700] px-4 py-2 text-xs font-bold text-[#101828]"
            >
              Retry
            </button>
          </div>
        ) : popularTests.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-[#E4E7EC] bg-white p-6 text-center text-sm text-[#667085]">
            No diagnostic tests available right now.
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {popularTests.map((test) => {
              const Icon = getDiagnosticIcon(test);
              const inCart = items.some((i) => i.id === test.id);
              const hasSampleInfo =
                Boolean(test.sampleType) && test.sampleType !== 'Requires Lab Review';

              return (
                <article
                  key={test.id}
                  className="flex h-full flex-col justify-between rounded-2xl border border-[#EFE6CC] bg-white p-4 shadow-[0_2px_10px_rgba(16,24,40,0.04)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#FFC700]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
                        <Icon className="h-5 w-5" />
                      </span>
                      {test.homeCollection ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF3] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
                          <Home className="h-3 w-3" />
                          Home Collection
                        </span>
                      ) : null}
                    </div>

                    <Link to={`/tests/${test.slug}`} className="mt-3 block group">
                      <h3 className="font-heading text-[15px] font-bold leading-snug text-[#101828] group-hover:text-[#A16207] line-clamp-2">
                        {test.name}
                      </h3>
                    </Link>

                    <div className="mt-2.5 space-y-1 text-xs text-[#475467]">
                      {hasSampleInfo ? (
                        <p className="flex items-center gap-1.5">
                          <Droplets className="h-3.5 w-3.5 shrink-0 text-[#A16207]" />
                          <span className="truncate">{test.sampleType}</span>
                        </p>
                      ) : null}
                      <p className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-[#A16207]" />
                        <span>
                          {test.fastingRequired
                            ? `Fasting ${test.fastingHours ?? 8}h`
                            : 'No fasting required'}
                          {test.reportTurnaroundHours
                            ? ` • ${formatTurnaround(test.reportTurnaroundHours)}`
                            : ''}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 border-t border-[#E4E7EC] pt-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-heading text-lg font-extrabold text-[#101828]">
                          {formatInr(test.pricePaise)}
                        </span>
                        {test.mrpPaise > test.pricePaise ? (
                          <span className="text-xs text-[#667085] line-through">
                            {formatInr(test.mrpPaise)}
                          </span>
                        ) : null}
                      </div>
                      <Link
                        to={`/tests/${test.slug}`}
                        className="text-xs font-bold text-[#A16207] hover:underline"
                      >
                        Know More
                      </Link>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddToCart(test)}
                      disabled={inCart}
                      className={`mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
                        inCart
                          ? 'border border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                          : 'bg-[#FFC700] text-[#101828] hover:bg-[#F5B800]'
                      }`}
                    >
                      {inCart ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Added to Cart
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          Add to Cart
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
