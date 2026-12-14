import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { useDiseaseCategories, usePackages } from '../../hooks/useMarketplace';
import { getDiseaseCategoryIcon } from '../health/diseaseCategoryIcons';
import { paginateCategories, sortCategoriesByDisplayOrder } from './categoryPagination';

export const ExplorePackagesSection: React.FC = () => {
  const {
    data: rawCategories = [],
    isLoading,
    isError,
    refetch,
  } = useDiseaseCategories();
  const { data: packages = [] } = usePackages();

  const categories = useMemo(() => sortCategoriesByDisplayOrder(rawCategories), [rawCategories]);

  const [desktopPage, setDesktopPage] = useState(0);
  const [mobilePage, setMobilePage] = useState(0);
  const [mobileTransitioning, setMobileTransitioning] = useState(false);

  const hasFeaturedMerchandising = packages.some((pkg) => pkg.featured);

  // Desktop: 8 items per page (4 cols x 2 rows) -> 1-8 of 15, 9-15 of 15
  const desktopSlice = paginateCategories(categories, desktopPage, 8);
  const totalDesktopPages = desktopSlice.totalPages;
  const safeDesktopPage = desktopSlice.page;
  const desktopStart = desktopSlice.startIndex;
  const desktopItems = desktopSlice.items;
  const desktopEnd = desktopSlice.endIndex;

  // Mobile: 8 items per page (2 cols x 4 rows) -> 1-8 of 15, 9-15 of 15 (dynamic for any N)
  const mobileSlice = paginateCategories(categories, mobilePage, 8);
  const totalMobilePages = mobileSlice.totalPages;
  const safeMobilePage = mobileSlice.page;
  const mobileStart = mobileSlice.startIndex;
  const mobileItems = mobileSlice.items;
  const mobileEnd = mobileSlice.endIndex;
  const mobileEmptySlots = mobileSlice.emptySlots;

  useEffect(() => {
    setDesktopPage(0);
    setMobilePage(0);
  }, [categories.length]);

  const changeMobilePage = (nextPage: number) => {
    const clamped = Math.max(0, Math.min(totalMobilePages - 1, nextPage));
    if (clamped === safeMobilePage) return;
    setMobileTransitioning(true);
    setMobilePage(clamped);
    window.setTimeout(() => setMobileTransitioning(false), 180);
  };

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const touch = e.changedTouches[0];
    if (!touch) {
      touchStartRef.current = null;
      return;
    }
    const dx = touchStartRef.current.x - touch.clientX;
    const dy = touchStartRef.current.y - touch.clientY;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx > 0 && safeMobilePage < totalMobilePages - 1) {
        changeMobilePage(safeMobilePage + 1);
      } else if (dx < 0 && safeMobilePage > 0) {
        changeMobilePage(safeMobilePage - 1);
      }
    }
    touchStartRef.current = null;
  };

  return (
    <section className="bg-[#FFFCF2] py-6 lg:bg-[#FFFCF0] lg:py-10">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
        {/* ==================== MOBILE & TABLET LAYOUT (< lg) ==================== */}
        <div className="lg:hidden">
          {/* 1. Heading + Top Pagination Controls */}
          <div className="flex items-center justify-between gap-2">
            <h2 className="min-w-0 flex-1 text-[17px] font-bold leading-[1.22] tracking-[-0.01em] text-[#101828] min-[360px]:text-[18px] sm:text-xl">
              Explore Health Checkup Packages
            </h2>

            {!isLoading && !isError && categories.length > 0 ? (
              <div className="flex shrink-0 items-center gap-1 min-[360px]:gap-1.5">
                <span
                  data-testid="mobile-category-range"
                  className="mr-0.5 whitespace-nowrap text-[11px] font-semibold tabular-nums text-[#667085] sm:text-xs"
                >
                  {mobileStart + 1}–{mobileEnd} of {categories.length}
                </span>
                <button
                  type="button"
                  aria-label="Previous categories page"
                  disabled={safeMobilePage === 0}
                  onClick={() => changeMobilePage(safeMobilePage - 1)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E7E5DF] bg-white text-[#101828] shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition hover:border-[#FFC700] disabled:cursor-not-allowed disabled:opacity-35 min-[360px]:h-8 min-[360px]:w-8"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next categories page"
                  disabled={safeMobilePage >= totalMobilePages - 1}
                  onClick={() => changeMobilePage(safeMobilePage + 1)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E7E5DF] bg-white text-[#101828] shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition hover:border-[#FFC700] disabled:cursor-not-allowed disabled:opacity-35 min-[360px]:h-8 min-[360px]:w-8"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : null}
          </div>

          {/* 2. Fixed Full Body Checkups Featured Card */}
          <Link
            to="/packages?category=full-body-checkup"
            className="group mt-3.5 block rounded-[12px] border border-[#E7E5DF] bg-white p-4 shadow-[0_1px_3px_rgba(16,24,40,0.04)] transition hover:border-[#FFC700] active:scale-[0.995] focus:outline-none focus:ring-2 focus:ring-[#FFC700]"
          >
            <span className="inline-block rounded-[6px] bg-[#FFC700] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#101828]">
              MOST POPULAR
            </span>
            <h3 className="mt-2.5 text-[16px] font-bold leading-snug text-[#101828]">
              Full Body Checkups
            </h3>
            <p className="mt-1 text-[12.5px] leading-[1.45] text-[#667085]">
              Explore comprehensive health checkup packages designed to assess key aspects of your
              overall health.
            </p>
            <div className="mt-3.5">
              <span className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FFD000] px-3.5 text-[12px] font-bold text-[#101828] shadow-[0_1px_2px_rgba(16,24,40,0.06)] transition group-hover:bg-[#FFC700]">
                Explore Packages <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </Link>

          {/* 3. Two-Column Disease Category Grid & Bottom Pagination */}
          {isLoading ? (
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:gap-3" aria-label="Loading disease categories">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="min-h-[104px] animate-pulse rounded-[10px] border border-[#E7E5DF] bg-white p-3"
                >
                  <div className="h-9 w-9 rounded-lg bg-[#FFF1C2]/70" />
                  <div className="mt-3 h-3 w-4/5 rounded bg-[#F2F4F7]" />
                  <div className="mt-1.5 h-3 w-1/2 rounded bg-[#F2F4F7]" />
                </div>
              ))}
            </div>
          ) : isError ? (
            <div className="mt-3 flex flex-col items-center justify-center rounded-[12px] border border-[#E7E5DF] bg-white p-5 text-center">
              <p className="text-[13px] font-semibold text-[#101828]">
                Unable to load disease categories right now.
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FFD000] px-4 text-xs font-bold text-[#101828] hover:bg-[#FFC700]"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Retry
              </button>
            </div>
          ) : categories.length > 0 ? (
            <>
              <div
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                className={`mt-3 transition-opacity duration-200 ${
                  mobileTransitioning ? 'opacity-65' : 'opacity-100'
                }`}
              >
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                  {mobileItems.map((cat) => {
                    const Icon = getDiseaseCategoryIcon(cat.illustrationKey, cat.slug);
                    return (
                      <Link
                        key={cat.id}
                        to={`/health-categories/${cat.slug}`}
                        className="group flex min-h-[104px] flex-col items-start justify-start rounded-[10px] border border-[#E7E5DF] bg-white p-3 shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition duration-200 hover:border-[#FFC700] hover:bg-[#FFFDF5] active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-[#FFC700]"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FFF1C2] text-[#C99612] transition group-hover:bg-[#FFC700] group-hover:text-[#101828]">
                          <Icon className="h-[21px] w-[21px]" />
                        </div>
                        <p className="mt-2.5 break-words text-left text-[12.5px] font-semibold leading-[1.3] text-[#101828] sm:text-[13px]">
                          {cat.name}
                        </p>
                      </Link>
                    );
                  })}
                  {Array.from({ length: mobileEmptySlots }).map((_, emptyIdx) => (
                    <div
                      key={`empty-slot-${emptyIdx}`}
                      aria-hidden="true"
                      className="pointer-events-none min-h-[104px] rounded-[10px] border border-[#E7E5DF]/45 bg-white/40"
                    />
                  ))}
                </div>
              </div>

              {/* 4. Bottom Pagination Controls */}
              {totalMobilePages > 1 ? (
                <div className="mt-3.5 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    aria-label="Previous disease categories page"
                    disabled={safeMobilePage === 0}
                    onClick={() => changeMobilePage(safeMobilePage - 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7E5DF] bg-white text-[#101828] shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition hover:border-[#FFC700] disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  <div className="flex items-center gap-1.5" role="tablist" aria-label="Category pages">
                    {Array.from({ length: totalMobilePages }).map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        role="tab"
                        aria-selected={idx === safeMobilePage}
                        aria-label={`Category page ${idx + 1}`}
                        onClick={() => changeMobilePage(idx)}
                        className={`h-2 rounded-full transition-all duration-200 ${
                          idx === safeMobilePage ? 'w-5 bg-[#FFC700]' : 'w-2 bg-[#D6D3CB]'
                        }`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    aria-label="Next disease categories page"
                    disabled={safeMobilePage >= totalMobilePages - 1}
                    onClick={() => changeMobilePage(safeMobilePage + 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7E5DF] bg-white text-[#101828] shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition hover:border-[#FFC700] disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              ) : null}
            </>
          ) : null}
        </div>

        {/* ==================== DESKTOP LAYOUT (lg+, PRESERVED) ==================== */}
        <div className="hidden lg:block">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-[#101828] sm:text-2xl">
                Explore Health Checkup Packages
              </h2>
              <p className="mt-0.5 text-xs text-[#475467] sm:text-sm">
                Browse preventive full-body screenings and disease-wise laboratory tests.
              </p>
            </div>
            <Link
              to="/packages"
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#E7E5DC] bg-white px-3.5 py-2 text-xs font-bold text-[#101828] transition hover:border-[#FFC700] hover:bg-[#FFFBEB]"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-12">
            {/* Left Side — Fixed Featured Full Body Checkups Card */}
            <Link
              to="/packages?category=full-body-checkup"
              className="group flex flex-col justify-between rounded-2xl border border-[#FFC700] bg-gradient-to-br from-[#FFFBEB] via-[#FFF9DC] to-[#FFF4C2]/80 p-6 transition hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#FFC700] lg:col-span-4"
            >
              <div>
                {hasFeaturedMerchandising ? (
                  <span className="inline-block rounded-full bg-[#FFC700] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#101828]">
                    MOST POPULAR
                  </span>
                ) : null}
                <h3 className="mt-3 text-xl font-extrabold text-[#101828]">Full Body Checkups</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#475467]">
                  Explore comprehensive health checkup packages designed to assess key aspects of
                  your overall health across verified partner laboratories.
                </p>
              </div>
              <div className="mt-6">
                <span className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#FFC700] px-4 text-xs font-bold text-[#101828] transition group-hover:bg-[#FFD000]">
                  Explore Packages <ArrowRight className="h-4 w-4" />
                </span>
              </div>
            </Link>

            {/* Right Side — 15 Disease-Wise Categories Carousel */}
            <div className="flex flex-col justify-between lg:col-span-8">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#475467]">
                  {categories.length > 0
                    ? `${desktopStart + 1}–${desktopEnd} of ${categories.length}`
                    : 'Disease Categories'}
                </span>
                {totalDesktopPages > 1 ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Previous disease categories"
                      disabled={safeDesktopPage === 0}
                      onClick={() => setDesktopPage((p) => Math.max(0, p - 1))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7E5DC] bg-white text-[#101828] transition hover:border-[#FFC700] hover:bg-[#FFFBEB] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next disease categories"
                      disabled={safeDesktopPage >= totalDesktopPages - 1}
                      onClick={() => setDesktopPage((p) => Math.min(totalDesktopPages - 1, p + 1))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7E5DC] bg-white text-[#101828] transition hover:border-[#FFC700] hover:bg-[#FFFBEB] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                ) : null}
              </div>

              {isLoading ? (
                <div className="grid grid-cols-4 gap-3">
                  {Array.from({ length: 8 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="h-28 animate-pulse rounded-2xl border border-[#E7E5DC] bg-white p-4"
                    />
                  ))}
                </div>
              ) : isError ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E7E5DC] bg-white p-6 text-center">
                  <p className="text-sm font-semibold text-[#101828]">
                    Unable to load disease categories right now.
                  </p>
                  <button
                    type="button"
                    onClick={() => void refetch()}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#FFC700] px-4 py-2 text-xs font-bold text-[#101828] hover:bg-[#FFD000]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Retry
                  </button>
                </div>
              ) : categories.length === 0 ? (
                <div className="rounded-2xl border border-[#E7E5DC] bg-white p-6 text-center text-sm text-[#475467]">
                  No disease categories available at the moment.
                </div>
              ) : (
                <div className="grid grid-cols-4 grid-rows-2 gap-3">
                  {desktopItems.map((cat) => {
                    const Icon = getDiseaseCategoryIcon(cat.illustrationKey, cat.slug);
                    return (
                      <Link
                        key={cat.id}
                        to={`/health-categories/${cat.slug}`}
                        className="group flex min-h-[112px] flex-col justify-between rounded-2xl border border-[#E7E5DC] bg-white p-4 transition hover:-translate-y-0.5 hover:border-[#FFC700] hover:bg-[#FFFBEB]/60 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-[#FFC700]"
                      >
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207] transition group-hover:bg-[#FFC700] group-hover:text-[#101828]">
                          <Icon className="h-5 w-5" />
                        </div>
                        <p className="mt-3 text-[13px] font-bold leading-snug text-[#101828]">
                          {cat.name}
                        </p>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
