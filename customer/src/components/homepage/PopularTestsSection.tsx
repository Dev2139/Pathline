import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
  ShieldCheck,
  ShoppingCart,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTests } from '../../hooks/useMarketplace';
import { useCartStore } from '../../stores/cartStore';
import { useAuthStore } from '../../stores/authStore';
import { marketplaceService } from '../../services/marketplaceService';
import type { DiagnosticTest } from '../../types/marketplace';
import { formatInr, formatTurnaround } from '../../utils/format';
import { RecommendationRibbon, type RecommendationTier } from '../common/RecommendationRibbon';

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

function selectPopularTests(tests: DiagnosticTest[], limit = 3): DiagnosticTest[] {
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
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { items, addItem, removeItem } = useCartStore();

  const popularTests = useMemo(() => selectPopularTests(tests), [tests]);

  const handleToggleCart = (test: DiagnosticTest, inCart: boolean) => {
    if (inCart) {
      removeItem(test.id);
      if (isAuthenticated) {
        void marketplaceService.removeServerCartItem(`TEST:${test.id}`).catch(() => undefined);
      }
      toast.success(`${test.name} removed from cart`);
      return;
    }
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
    toast.success(`${test.name} added to cart`);
  };

  const handleBookNow = (test: DiagnosticTest) => {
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
    navigate('/checkout');
  };

  return (
    <section className="bg-white py-4 lg:py-5">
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
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#22C55E] px-5 text-xs font-bold text-white shadow-sm transition hover:bg-[#16A34A] active:bg-[#15803D] sm:text-sm"
          >
            <span>View All Tests</span>
            <ArrowRight className="h-4 w-4 text-white" />
          </Link>
        </div>

        {isLoading ? (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, idx) => (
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
              className="mt-3 rounded-xl bg-[#FDEC00] px-4 py-2 text-xs font-bold text-[#101828]"
            >
              Retry
            </button>
          </div>
        ) : popularTests.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-[#E4E7EC] bg-white p-6 text-center text-sm text-[#667085]">
            No diagnostic tests available right now.
          </div>
        ) : (
          <div className="no-scrollbar mt-6 flex snap-x gap-5 overflow-x-auto py-1 lg:grid lg:grid-cols-3 lg:overflow-visible">
            {popularTests.map((test) => {
              const Icon = getDiagnosticIcon(test);
              const hasSampleInfo =
                Boolean(test.sampleType) && test.sampleType !== 'Requires Lab Review';
              const summaryText = test.description?.trim() || test.preparation?.trim();

              const testWithRec = test as DiagnosticTest & {
                isRecommended?: boolean;
                recommendationTier?: RecommendationTier | null;
              };
              const ribbonTier =
                testWithRec.recommendationTier ?? (testWithRec.isRecommended ? 'RECOMMENDED' : null);

              return (
                <article
                  key={test.id}
                  className="group relative flex min-h-[310px] w-[86%] shrink-0 snap-start flex-col overflow-hidden rounded-[20px] border border-[#F3DC9A] bg-[#FFFCF2] shadow-[0_4px_18px_rgba(16,24,40,0.06)] transition-all duration-200 hover:-translate-y-1 hover:border-[#FDEC00] hover:shadow-[0_18px_40px_rgba(16,24,40,0.12)] sm:min-h-[325px] sm:w-[48%] lg:w-auto"
                >
                  {ribbonTier ? (
                    <RecommendationRibbon
                      tier={ribbonTier}
                      className="absolute right-0 top-0 z-10"
                    />
                  ) : null}

                  {/* Header: icon + title + corner parameter count badge */}
                  <div className="flex items-stretch">
                    <div className={`flex min-w-0 flex-1 items-start gap-3 px-5 pb-4 ${ribbonTier ? 'pt-7' : 'pt-5'}`}>
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <Link to={`/tests/${test.slug}`} className="block">
                          <h3 className="font-heading text-[17px] font-bold leading-[1.3] text-[#101828] transition-colors group-hover:text-[#A16207] line-clamp-2">
                            {test.name}
                          </h3>
                        </Link>
                        {test.homeCollection ? (
                          <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#ECFDF3] px-2 py-0.5 text-[10.5px] font-semibold text-[#15803D]">
                            <Home className="h-3 w-3" />
                            Home Collection
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex w-[86px] shrink-0 flex-col items-center justify-center rounded-bl-[20px] bg-gradient-to-b from-[#FFE380] via-[#FFF1C2] to-[#FFFCF2] px-2 text-center">
                      <strong className="font-heading text-[26px] font-extrabold leading-none text-[#101828]">
                        {Math.max(1, test.parameterCount ?? 1)}
                      </strong>
                      <span className="mt-1 text-[11px] font-bold text-[#8A5A00]">
                        {(test.parameterCount ?? 1) === 1 ? 'Test' : 'Params'}
                      </span>
                    </div>
                  </div>

                  {/* Body: dashed divider + summary + inline Know More + quick facts */}
                  <div className="flex flex-1 flex-col px-5">
                    <div className="border-t border-dashed border-[#E4D9B8] pt-4">
                      <p className="min-h-[42px] text-[12.5px] leading-[1.55] text-[#475467] line-clamp-3">
                        {summaryText ? `${summaryText} ` : 'Individual diagnostic laboratory test with verified digital report. '}
                        <Link
                          to={`/tests/${test.slug}`}
                          className="inline whitespace-nowrap font-bold text-[#F97316] hover:text-[#EA580C] hover:underline"
                        >
                          + Know More
                        </Link>
                      </p>
                    </div>

                    <div className="mt-auto space-y-1.5 py-4 text-[11.5px] leading-tight text-[#475467]">
                      {hasSampleInfo ? (
                        <span className="flex items-center gap-1.5">
                          <Droplets className="h-3.5 w-3.5 shrink-0 text-[#A16207]" />
                          <span className="truncate">Sample: {test.sampleType}</span>
                        </span>
                      ) : null}
                      <span className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-[#A16207]" />
                        <span className="truncate">
                          {test.fastingRequired
                            ? `Fasting ${test.fastingHours ?? 8} hrs Required`
                            : 'No Fasting Required'}
                          {test.reportTurnaroundHours
                            ? ` • Reports within ${formatTurnaround(test.reportTurnaroundHours)}`
                            : ''}
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Bottom price bar matching PackageCard carousel design */}
                  <div className="flex items-center justify-between gap-3 border-t border-[#F3DC9A] bg-[#FFF8E1] px-5 py-4">
                    <div className="min-w-0">
                      <p className="leading-tight">
                        <strong className="text-[19px] font-extrabold text-[#101828]">
                          {formatInr(test.pricePaise)}
                        </strong>{' '}
                        {test.mrpPaise > test.pricePaise ? (
                          <del className="text-[13px] text-[#98A2B3]">
                            {formatInr(test.mrpPaise)}
                          </del>
                        ) : null}
                      </p>
                      {test.mrpPaise > test.pricePaise ? (
                        <p className="text-[12px] font-bold text-[#15803D]">
                          {Math.round(((test.mrpPaise - test.pricePaise) / test.mrpPaise) * 100)}% OFF
                        </p>
                      ) : (
                        <p className="text-[11px] font-medium text-[#8A5A00]">
                          Standardized Price
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {(() => {
                        const inCart = items.some((i) => i.id === test.id || i.itemKey === `TEST:${test.id}`);
                        return (
                          <button
                            type="button"
                            onClick={() => handleToggleCart(test, inCart)}
                            aria-label={inCart ? `Remove ${test.name} from cart` : `Add ${test.name} to cart`}
                            title={inCart ? 'Click to remove from cart' : 'Add to cart'}
                            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition ${
                              inCart
                                ? 'border-[#16A34A] bg-[#F0FDF4] text-[#15803D] hover:border-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#DC2626]'
                                : 'border-[#E4D9B8] bg-white text-[#101828] hover:border-[#FDEC00] hover:bg-[#FFF9E5]'
                            }`}
                          >
                            {inCart ? (
                              <Check className="h-4 w-4 stroke-[2.75]" />
                            ) : (
                              <ShoppingCart className="h-4 w-4" />
                            )}
                          </button>
                        );
                      })()}
                      <button
                        type="button"
                        onClick={() => handleBookNow(test)}
                        className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#F97316] px-4 text-[14px] font-extrabold text-white shadow-[0_6px_16px_rgba(249,115,22,0.35)] transition hover:bg-[#EA580C] active:bg-[#C2410C]"
                      >
                        <span className="text-white">Book Now</span>
                        <ArrowRight className="h-4 w-4 text-white" />
                      </button>
                    </div>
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
