import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { useDiseaseCategories, usePackages } from '../../hooks/useMarketplace';
import { getDiseaseCategoryIcon } from '../health/diseaseCategoryIcons';

export const ExplorePackagesSection: React.FC = () => {
  const {
    data: categories = [],
    isLoading,
    isError,
    refetch,
  } = useDiseaseCategories();
  const { data: packages = [] } = usePackages();
  const [desktopPage, setDesktopPage] = useState(0);
  const [mobilePage, setMobilePage] = useState(0);

  const hasFeaturedMerchandising = packages.some((pkg) => pkg.featured);

  // Desktop: 8 items per page (4 cols x 2 rows) -> 1-8 of 15, 9-15 of 15
  const desktopPageSize = 8;
  const totalDesktopPages = Math.max(1, Math.ceil(categories.length / desktopPageSize));
  const safeDesktopPage = Math.min(desktopPage, totalDesktopPages - 1);
  const desktopStart = safeDesktopPage * desktopPageSize;
  const desktopItems = categories.slice(desktopStart, desktopStart + desktopPageSize);
  const desktopEnd = desktopStart + desktopItems.length;

  // Mobile: 4 items per page (2 cols x 2 rows) -> 1-4, 5-8, 9-12, 13-15 of 15
  const mobilePageSize = 4;
  const totalMobilePages = Math.max(1, Math.ceil(categories.length / mobilePageSize));
  const safeMobilePage = Math.min(mobilePage, totalMobilePages - 1);
  const mobileStart = safeMobilePage * mobilePageSize;
  const mobileItems = categories.slice(mobileStart, mobileStart + mobilePageSize);
  const mobileEnd = mobileStart + mobileItems.length;

  useEffect(() => {
    setDesktopPage(0);
    setMobilePage(0);
  }, [categories.length]);

  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0]?.clientX ?? null);
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX;
    const diff = touchStartX - endX;
    if (diff > 40 && safeMobilePage < totalMobilePages - 1) {
      setMobilePage((p) => p + 1);
    } else if (diff < -40 && safeMobilePage > 0) {
      setMobilePage((p) => p - 1);
    }
    setTouchStartX(null);
  };

  return (
    <section className="bg-[#FFFCF0] py-8 sm:py-10">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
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
            {/* Desktop Controls Bar */}
            <div className="mb-3 hidden items-center justify-between lg:flex">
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

            {/* Mobile Controls Bar */}
            <div className="mb-3 flex items-center justify-between lg:hidden">
              <span className="text-xs font-semibold text-[#475467]">
                {categories.length > 0
                  ? `${mobileStart + 1}–${mobileEnd} of ${categories.length}`
                  : 'Disease Categories'}
              </span>
              {totalMobilePages > 1 ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Previous categories page"
                    disabled={safeMobilePage === 0}
                    onClick={() => setMobilePage((p) => Math.max(0, p - 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7E5DC] bg-white text-[#101828] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next categories page"
                    disabled={safeMobilePage >= totalMobilePages - 1}
                    onClick={() => setMobilePage((p) => Math.min(totalMobilePages - 1, p + 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7E5DC] bg-white text-[#101828] disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              ) : null}
            </div>

            {isLoading ? (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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
              <>
                {/* Desktop 4x2 Grid */}
                <div className="hidden gap-3 lg:grid lg:grid-cols-4 lg:grid-rows-2">
                  {desktopItems.map((cat) => {
                    const Icon = getDiseaseCategoryIcon(cat.illustrationKey, cat.slug);
                    return (
                      <Link
                        key={cat.id}
                        to={`/health-categories/${cat.slug}`}
                        className="group flex min-h-[112px] flex-col justify-between rounded-2xl border border-[#E7E5DC] bg-white p-4 transition hover:-translate-y-0.5 hover:border-[#FFC700] hover:bg-[#FFFBEB]/60 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-[#FFC700]"
                      >
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207] transition group-hover:bg-[#FFC700] group-hover:text-[#101828]">
                          <Icon className="h-4 w-4" />
                        </div>
                        <p className="mt-3 text-[13px] font-bold leading-snug text-[#101828]">
                          {cat.name}
                        </p>
                      </Link>
                    );
                  })}
                </div>

                {/* Mobile 2x2 Swipeable Grid */}
                <div
                  className="lg:hidden"
                  onTouchStart={handleTouchStart}
                  onTouchEnd={handleTouchEnd}
                >
                  <div className="grid grid-cols-2 gap-3">
                    {mobileItems.map((cat) => {
                      const Icon = getDiseaseCategoryIcon(cat.illustrationKey, cat.slug);
                      return (
                        <Link
                          key={cat.id}
                          to={`/health-categories/${cat.slug}`}
                          className="group flex min-h-[116px] flex-col justify-between rounded-2xl border border-[#E7E5DC] bg-white p-3.5 transition active:scale-[0.99] hover:border-[#FFC700] hover:bg-[#FFFBEB]/60"
                        >
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207] group-hover:bg-[#FFC700] group-hover:text-[#101828]">
                            <Icon className="h-4 w-4" />
                          </div>
                          <p className="mt-3 text-xs font-bold leading-snug text-[#101828]">
                            {cat.name}
                          </p>
                        </Link>
                      );
                    })}
                  </div>
                  {totalMobilePages > 1 ? (
                    <div className="mt-3 flex items-center justify-center gap-1.5">
                      {Array.from({ length: totalMobilePages }).map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          aria-label={`Category page ${idx + 1}`}
                          onClick={() => setMobilePage(idx)}
                          className={`h-2 rounded-full transition-all ${
                            idx === safeMobilePage ? 'w-5 bg-[#FFC700]' : 'w-2 bg-[#E7E5DC]'
                          }`}
                        />
                      ))}
                    </div>
                  ) : null}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
