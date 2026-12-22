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
  Layers,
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
  /vitamin\s*b12|cyanocobalamin|iron studies/i,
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

function selectPopularTests(tests: DiagnosticTest[], limit = 9): DiagnosticTest[] {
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

  const popularTests = useMemo(() => selectPopularTests(tests, 9), [tests]);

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
    <section className="bg-[#FFFCF2] py-8 lg:py-11">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-heading text-2xl font-extrabold tracking-tight text-[#101828] sm:text-3xl">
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
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-52 animate-pulse rounded-2xl border border-[#EFE6CC] bg-white p-5"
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
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {popularTests.map((test) => {
              const Icon = getDiagnosticIcon(test);
              const inCart = items.some((i) => i.id === test.id);
              const hasSampleInfo =
                Boolean(test.sampleType) && test.sampleType !== 'Requires Lab Review';
              const summaryText = test.description?.trim() || test.preparation?.trim();

              return (
                <article
                  key={test.id}
                  className="group flex h-full flex-col justify-between rounded-2xl border border-[#EFE6CC] bg-white p-5 shadow-[0_3px_14px_rgba(16,24,40,0.04)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#FFC700] hover:shadow-[0_10px_28px_rgba(184,128,0,0.10)]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
                          <Icon className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <Link to={`/tests/${test.slug}`} className="block">
                            <h3 className="font-heading text-[15.5px] font-bold leading-snug text-[#101828] transition-colors group-hover:text-[#A16207] line-clamp-2">
                              {test.name}
                            </h3>
                          </Link>
                          {test.homeCollection ? (
                            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#ECFDF3] px-2 py-0.5 text-[10.5px] font-semibold text-[#15803D]">
                              <Home className="h-3 w-3" />
                              Home Collection
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="font-heading text-[19px] font-extrabold leading-none text-[#101828]">
                          {formatInr(test.pricePaise)}
                        </p>
                        {test.mrpPaise > test.pricePaise ? (
                          <p className="mt-1 text-[11px] text-[#667085] line-through">
                            {formatInr(test.mrpPaise)}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {summaryText ? (
                      <p className="mt-3 text-[12.5px] leading-relaxed text-[#475467] line-clamp-2">
                        {summaryText}
                      </p>
                    ) : null}

                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[11.5px] font-medium text-[#344054]">
                      {hasSampleInfo ? (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-[#F3DC9A]/70 bg-[#FBF7EE] px-2.5 py-1">
                          <Droplets className="h-3.5 w-3.5 shrink-0 text-[#A16207]" />
                          <span className="truncate max-w-[150px]">{test.sampleType}</span>
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-2.5 py-1">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-[#A16207]" />
                        <span>
                          {test.fastingRequired
                            ? `Fasting ${test.fastingHours ?? 8}h`
                            : 'No fasting'}
                          {test.reportTurnaroundHours
                            ? ` • ${formatTurnaround(test.reportTurnaroundHours)}`
                            : ''}
                        </span>
                      </span>
                      {test.parameterCount > 1 ? (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-2.5 py-1">
                          <Layers className="h-3.5 w-3.5 shrink-0 text-[#A16207]" />
                          <span>{test.parameterCount} Parameters</span>
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[#F2F4F7] pt-3.5">
                    <Link
                      to={`/tests/${test.slug}`}
                      className="inline-flex h-9 items-center justify-center rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-bold text-[#101828] transition hover:border-[#FFC700] hover:bg-[#FFF9E5]"
                    >
                      Know More
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleAddToCart(test)}
                      disabled={inCart}
                      className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition ${
                        inCart
                          ? 'border border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                          : 'bg-[#FFC700] text-[#101828] hover:bg-[#F5B800]'
                      }`}
                    >
                      {inCart ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Added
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
