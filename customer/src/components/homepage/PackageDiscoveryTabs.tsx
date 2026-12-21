import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MapPin,
  ShoppingCart,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { usePackageDiscovery } from '../../hooks/useMarketplace';
import { useLocationStore } from '../../stores/locationStore';
import type { HealthCategory, HealthPackage, PackageSortOption } from '../../types/marketplace';
import { PackageCard } from '../packages/PackageCard';

interface PackageDiscoveryTabsProps {
  packages?: HealthPackage[];
  categories?: HealthCategory[];
  isLoading?: boolean;
}

const SORT_OPTIONS: Array<{ value: PackageSortOption; label: string }> = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'most_booked', label: 'Most Booked' },
  { value: 'best_value', label: 'Best Value' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'most_parameters', label: 'Most Parameters Included' },
  { value: 'highest_savings', label: 'Highest Savings' },
  { value: 'newly_added', label: 'Newly Added' },
];

export function PackageDiscoveryTabs({
  packages: fallbackPackages = [],
  categories: fallbackCategories = [],
  isLoading: fallbackLoading = false,
}: PackageDiscoveryTabsProps) {
  const navigate = useNavigate();
  const [activeSlug, setActiveSlug] = useState('ALL');
  const [sortBy, setSortBy] = useState<PackageSortOption>('recommended');
  const [cartConfirmation, setCartConfirmation] = useState<{
    name: string;
    memberCount: number;
  } | null>(null);
  const carouselRef = useRef<HTMLDivElement>(null);
  const selectedLocation = useLocationStore((state) => state.selectedLocation);

  const cityName = selectedLocation?.cityName?.trim();
  const localityName = selectedLocation?.locality?.trim();
  const pincode = selectedLocation?.pincode?.trim();

  const { data: discovery, isLoading: queryLoading } = usePackageDiscovery({
    category: activeSlug,
    sort: sortBy,
    city: cityName,
    pincode,
  });

  const isLoading = discovery ? false : queryLoading || fallbackLoading;
  const packages = discovery?.packages ?? fallbackPackages;
  const filterTabs = discovery?.filterTabs ?? [
    { slug: 'ALL', label: 'All Packages', count: fallbackPackages.length },
    ...fallbackCategories
      .filter((c) => fallbackPackages.some((p) => p.categorySlug === c.slug))
      .map((c) => ({
        slug: c.slug,
        label: c.name,
        count: fallbackPackages.filter((p) => p.categorySlug === c.slug).length,
      })),
  ];
  const totalCount = discovery?.totalCount ?? packages.length;

  const scrollCarousel = (direction: -1 | 1) => {
    const element = carouselRef.current;
    if (!element) return;
    const card = element.querySelector<HTMLElement>('[data-package-card]');
    element.scrollBy({ left: direction * ((card?.offsetWidth ?? 340) + 20), behavior: 'smooth' });
  };

  const selectCategory = (slug: string) => {
    setActiveSlug(slug);
    carouselRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
  };

  const openLocationSelector = () => {
    window.dispatchEvent(new CustomEvent('pathline-open-location'));
  };

  return (
    <div className="bg-white">
      {/* Header + Location & View All */}
      <div className="flex flex-col items-center text-center">
        <div className="max-w-3xl">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#A16207]">
            Health Checkups
          </p>
          <h2 className="mt-1 font-heading text-[24px] font-extrabold leading-tight tracking-tight text-[#101828] sm:text-[32px]">
            Popular Health Checkup Packages
          </h2>
          <p className="mt-1.5 text-sm text-[#667085]">
            Explore health checkup packages available in your area.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-[#344054]">
            <MapPin className="h-3.5 w-3.5 text-[#B8860B]" />
            <span>
              {cityName
                ? `${localityName ? `${localityName}, ` : ''}${cityName}${pincode ? ` • ${pincode}` : ''}`
                : 'All Serviceable Cities'}
            </span>
            <span className="text-[#D0D5DD]">—</span>
            <button
              type="button"
              onClick={openLocationSelector}
              className="font-bold text-[#B8860B] underline decoration-[#FFC700] underline-offset-2 hover:text-[#101828]"
            >
              Change Location
            </button>
          </div>
        </div>

      </div>

      {/* Category Filter Pills + Count & Sort Bar */}
      <div className="mt-5 flex flex-col gap-3">
        {filterTabs.length > 0 ? (
          <div
            role="tablist"
            aria-label="Filter health packages by category"
            className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] sm:justify-center [&::-webkit-scrollbar]:hidden"
          >
            {filterTabs.map((tab) => {
              const active = activeSlug === tab.slug;
              return (
                <button
                  key={tab.slug}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => selectCategory(tab.slug)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                    active
                      ? 'border border-[#E6B800] bg-[#FFC700] text-[#101828] shadow-xs'
                      : 'border border-[#E7E5DF] bg-white text-[#344054] hover:border-[#FFC700] hover:bg-[#FFF9E5]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      active ? 'bg-[#101828]/10 text-[#101828]' : 'bg-[#F2F4F7] text-[#667085]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#E7E5DF] py-2.5 text-xs">
          <p className="font-semibold text-[#344054]">
            Showing <strong className="text-[#101828]">{totalCount}</strong>{' '}
            {totalCount === 1 ? 'Package' : 'Packages'}
          </p>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#B8860B]" />
            <label htmlFor="homepage-package-sort" className="font-semibold text-[#667085]">
              Sort by:
            </label>
            <select
              id="homepage-package-sort"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as PackageSortOption);
                carouselRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
              }}
              className="h-9 rounded-lg border border-[#E7E5DF] bg-white px-2.5 text-xs font-bold text-[#101828] outline-none focus:border-[#FFC700]"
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

      {/* Add-to-Cart Compact Confirmation Banner */}
      {cartConfirmation ? (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#15803D]/30 bg-emerald-50 px-4 py-3 text-xs text-[#101828]"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D]" />
            <span>
              <strong>{cartConfirmation.name}</strong> ({cartConfirmation.memberCount}{' '}
              {cartConfirmation.memberCount === 1 ? 'Member' : 'Members'}) added to cart.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCartConfirmation(null)}
              className="rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 font-semibold text-[#344054] hover:bg-[#F8FAFC]"
            >
              Continue Exploring
            </button>
            <button
              type="button"
              onClick={() => navigate('/cart')}
              className="inline-flex items-center gap-1 rounded-lg bg-[#FFD000] px-3 py-1.5 font-bold text-[#101828] hover:bg-[#FFC700]"
            >
              <ShoppingCart className="h-3.5 w-3.5" /> View Cart
            </button>
            <button
              type="button"
              aria-label="Close confirmation"
              onClick={() => setCartConfirmation(null)}
              className="p-1 text-[#667085] hover:text-[#101828]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Package Carousel Grid */}
      {isLoading ? (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <div
              key={key}
              className="min-h-[430px] animate-pulse rounded-[14px] border border-[#E7E5DF] bg-white p-5"
            >
              <div className="h-5 w-2/3 rounded bg-[#F2F4F7]" />
              <div className="mt-5 h-16 rounded bg-[#FFF1C2]/60" />
              <div className="mt-5 space-y-3">
                <div className="h-3 w-full rounded bg-[#F2F4F7]" />
                <div className="h-3 w-4/5 rounded bg-[#F2F4F7]" />
              </div>
            </div>
          ))}
        </div>
      ) : packages.length === 0 ? (
        <div className="mt-6 rounded-[14px] border border-[#E7E5DF] bg-white px-5 py-10 text-center">
          <MapPin className="mx-auto h-8 w-8 text-[#B8860B]" />
          <h3 className="mt-3 text-lg font-bold text-[#101828]">
            No health packages matched in this selection.
          </h3>
          <p className="mt-1 text-xs text-[#667085]">
            Try resetting the category filter or switching your service location.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            {activeSlug !== 'ALL' ? (
              <button
                type="button"
                onClick={() => selectCategory('ALL')}
                className="min-h-10 rounded-[10px] bg-[#FFD000] px-5 text-xs font-bold text-[#101828]"
              >
                Show All Packages
              </button>
            ) : null}
            <button
              type="button"
              onClick={openLocationSelector}
              className="min-h-10 rounded-[10px] border border-[#E7E5DF] bg-white px-5 text-xs font-semibold text-[#101828]"
            >
              Change Location
            </button>
          </div>
        </div>
      ) : (
        <div className="relative mt-6">
          {packages.length > 3 ? (
            <>
              <button
                type="button"
                aria-label="Previous packages"
                onClick={() => scrollCarousel(-1)}
                className="absolute -left-5 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#E7E5DF] bg-white text-[#101828] shadow-sm transition hover:border-[#FFC700] lg:flex"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next packages"
                onClick={() => scrollCarousel(1)}
                className="absolute -right-5 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#E7E5DF] bg-white text-[#101828] shadow-sm transition hover:border-[#FFC700] lg:flex"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </>
          ) : null}

          <div
            ref={carouselRef}
            className="flex snap-x snap-mandatory gap-5 overflow-x-auto px-0.5 pb-5 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {packages.map((pkg) => (
              <PackageCard
                key={pkg.id}
                pkg={pkg}
                variant="carousel"
                onAddedToCart={(added, count) =>
                  setCartConfirmation({ name: added.name, memberCount: count })
                }
              />
            ))}
          </div>
        </div>
      )}

      <div className="mt-4 flex justify-center">
        <Link
          to="/packages"
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#101828] px-6 text-sm font-bold text-white transition hover:bg-[#1D2939]"
        >
          View All Health Packages <ArrowRight className="h-4 w-4 text-[#FFC700]" />
        </Link>
      </div>
    </div>
  );
}
