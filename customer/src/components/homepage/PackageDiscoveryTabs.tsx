import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MapPin,
  ShoppingCart,
  X,
} from 'lucide-react';
import { usePackageDiscovery } from '../../hooks/useMarketplace';
import { useLocationStore } from '../../stores/locationStore';
import type { HealthCategory, HealthPackage } from '../../types/marketplace';
import { PackageCard } from '../packages/PackageCard';

interface PackageDiscoveryTabsProps {
  packages?: HealthPackage[];
  categories?: HealthCategory[];
  isLoading?: boolean;
}

export function PackageDiscoveryTabs({
  packages: fallbackPackages = [],
  isLoading: fallbackLoading = false,
}: PackageDiscoveryTabsProps) {
  const navigate = useNavigate();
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
    category: 'ALL',
    sort: 'recommended',
    city: cityName,
    pincode,
  });

  const packages = discovery?.packages?.length ? discovery.packages : fallbackPackages;
  const isLoading = packages.length === 0 && (queryLoading || fallbackLoading);

  const scrollCarousel = (direction: -1 | 1) => {
    const element = carouselRef.current;
    if (!element) return;
    const card = element.querySelector<HTMLElement>('[data-package-card]');
    element.scrollBy({ left: direction * ((card?.offsetWidth ?? 340) + 20), behavior: 'smooth' });
  };

  const openLocationSelector = () => {
    window.dispatchEvent(new CustomEvent('pathline-open-location'));
  };

  return (
    <div className="bg-white">
      {/* Header + Location */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-3xl">
          <h2 className="font-heading text-[24px] font-extrabold leading-tight tracking-tight text-[#101828] sm:text-[32px]">
            Popular Health Checkup Packages
          </h2>
          <p className="mt-1.5 text-sm text-[#667085]">
            Explore health checkup packages available in your area.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs font-medium text-[#344054]">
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
              className="font-bold text-[#B8860B] underline decoration-[#FDEC00] underline-offset-2 hover:text-[#101828]"
            >
              Change Location
            </button>
          </div>
        </div>
        <Link to="/packages" className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#22C55E] px-5 text-xs font-bold text-white shadow-sm transition hover:bg-[#16A34A] active:bg-[#15803D] sm:text-sm">
          View All Health Packages <ArrowRight className="h-4 w-4 text-white" />
        </Link>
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
              className="inline-flex items-center gap-1 rounded-lg bg-[#FFD000] px-3 py-1.5 font-bold text-[#101828] hover:bg-[#FDEC00]"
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
              className="min-h-[345px] animate-pulse rounded-[14px] border border-[#E7E5DF] bg-white p-5"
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
            Try switching your service location to see available packages.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={openLocationSelector}
              className="min-h-10 rounded-[10px] bg-[#FFD000] px-5 text-xs font-bold text-[#101828]"
            >
              Change Location
            </button>
          </div>
        </div>
      ) : (
        <div className="relative mt-6 lg:px-14">
          {packages.length > 3 ? (
            <>
              <button
                type="button"
                aria-label="Previous packages"
                onClick={() => scrollCarousel(-1)}
                className="absolute left-0 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#E7E5DF] bg-white text-[#101828] shadow-sm transition hover:border-[#FDEC00] hover:bg-[#FFF9E5] lg:flex"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next packages"
                onClick={() => scrollCarousel(1)}
                className="absolute right-0 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#E7E5DF] bg-white text-[#101828] shadow-sm transition hover:border-[#FDEC00] hover:bg-[#FFF9E5] lg:flex"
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

    </div>
  );
}
