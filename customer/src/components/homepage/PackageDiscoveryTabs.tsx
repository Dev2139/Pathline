import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Clock3, Droplet, MapPin, Users } from 'lucide-react';
import { useLocationStore } from '../../stores/locationStore';
import { formatInr, formatTurnaround } from '../../utils/format';
import type { HealthCategory, HealthPackage } from '../../types/marketplace';

function toSlug(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

interface PackageDiscoveryTabsProps {
  packages: HealthPackage[];
  categories: HealthCategory[];
  isLoading?: boolean;
}

export function PackageDiscoveryTabs({
  packages,
  categories,
  isLoading = false,
}: PackageDiscoveryTabsProps) {
  const [activeSlug, setActiveSlug] = useState('ALL');
  const [memberCounts, setMemberCounts] = useState<Record<string, 1 | 2>>({});
  const carouselRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const selectedLocation = useLocationStore((state) => state.selectedLocation);
  const availableTabs = useMemo(() => {
    const slugs = new Set(packages.map((pkg) => pkg.categorySlug));
    const tabs = categories
      .filter((category) => slugs.has(category.slug))
      .map((category) => ({
        slug: category.slug,
        label: category.name,
      }));
    return [{ slug: 'ALL', label: 'All Packages' }, ...tabs];
  }, [packages, categories]);

  const activeCategory = availableTabs.find((tab) => tab.slug === activeSlug);
  const filteredPackages =
    activeSlug === 'ALL' ? packages : packages.filter((pkg) => pkg.categorySlug === activeSlug);
  const cityName = selectedLocation?.cityName?.trim();
  const heading =
    activeSlug !== 'ALL' && activeCategory
      ? `${activeCategory.label} in ${cityName || 'your area'}`
      : cityName
        ? `Popular Health Checkup Packages in ${cityName}`
        : 'Popular Health Checkup Packages';

  const scrollCarousel = (direction: -1 | 1) => {
    const element = carouselRef.current;
    if (!element) return;
    const card = element.querySelector<HTMLElement>('[data-package-card]');
    element.scrollBy({ left: direction * ((card?.offsetWidth ?? 320) + 20), behavior: 'smooth' });
  };

  const selectCategory = (slug: string) => {
    setActiveSlug(slug);
    carouselRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
  };

  const handleBook = (pkg: HealthPackage) => {
    const memberCount = memberCounts[pkg.id] ?? 1;
    navigate(`/booking?packageId=${encodeURIComponent(pkg.id)}&memberCount=${memberCount}`);
  };

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-3xl">
          <h2 className="font-heading text-[26px] font-bold leading-tight text-[#101828] sm:text-[32px]">
            {heading}
          </h2>
          <p className="mt-2 text-[15px] text-[#667085]">
            {selectedLocation
              ? `Available packages and labs for ${selectedLocation.locality ? `${selectedLocation.locality}, ` : ''}${cityName || 'your area'}${selectedLocation.pincode ? ` • ${selectedLocation.pincode}` : ''}`
              : 'Select a location to see packages available in your area.'}
          </p>
        </div>
        <Link
          to="/packages"
          className="inline-flex min-h-10 items-center gap-1.5 self-start rounded-[10px] border border-[#E5E7EB] bg-white px-4 text-sm font-semibold text-[#101828] hover:border-[#FFC700] hover:bg-[#FFF9E5] sm:self-end"
        >
          View All Packages <ArrowRight className="h-4 w-4 text-[#A16207]" />
        </Link>
      </div>

      {availableTabs.length > 1 ? (
        <div
          role="tablist"
          aria-label="Filter health packages by category"
          className="mt-6 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {availableTabs.map((tab) => {
            const active = activeSlug === tab.slug;
            return (
              <button
                key={tab.slug}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectCategory(tab.slug)}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${active ? 'border border-[#E6B800] bg-[#FFF1A8] text-[#101828]' : 'border border-[#E5E7EB] bg-white text-[#344054] hover:border-[#FFC700] hover:bg-[#FFF9E5]'}`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      ) : null}

      {isLoading ? (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <div
              key={key}
              className="min-h-[380px] animate-pulse rounded-[12px] border border-[#E5E7EB] bg-white p-5"
            >
              <div className="h-5 w-2/3 rounded bg-[#F2F4F7]" />
              <div className="mt-5 h-16 rounded bg-[#FFF5CC]" />
              <div className="mt-5 space-y-3">
                <div className="h-3 w-full rounded bg-[#F2F4F7]" />
                <div className="h-3 w-4/5 rounded bg-[#F2F4F7]" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredPackages.length === 0 ? (
        <div className="mt-6 rounded-[12px] border border-[#E5E7EB] bg-white px-5 py-10 text-center">
          <MapPin className="mx-auto h-8 w-8 text-[#A16207]" />
          <h3 className="mt-3 text-lg font-bold text-[#101828]">
            Health packages are currently unavailable in your selected location.
          </h3>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('pathline-open-location'))}
              className="min-h-11 rounded-[8px] bg-[#FFC700] px-5 text-sm font-bold text-[#101828]"
            >
              Change Location
            </button>
            <Link
              to="/tests"
              className="inline-flex min-h-11 items-center rounded-[8px] border border-[#E5E7EB] px-5 text-sm font-semibold text-[#101828]"
            >
              Explore Diagnostic Tests
            </Link>
          </div>
        </div>
      ) : (
        <div className="relative mt-6">
          {filteredPackages.length > 3 ? (
            <>
              <button
                type="button"
                aria-label="Previous packages"
                onClick={() => scrollCarousel(-1)}
                className="absolute -left-5 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#101828] shadow-sm lg:flex"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next packages"
                onClick={() => scrollCarousel(1)}
                className="absolute -right-5 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#101828] shadow-sm lg:flex"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </>
          ) : null}
          <div
            ref={carouselRef}
            className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {filteredPackages.map((pkg) => {
              const memberCount = memberCounts[pkg.id] ?? 1;
              const totalPaise =
                memberCount === 2
                  ? (pkg.twoMemberPricePaise ?? pkg.pricePaise * 2)
                  : pkg.pricePaise;
              const perPersonPaise =
                memberCount === 2 ? Math.round(totalPaise / 2) : pkg.pricePaise;
              const topTests = pkg.includedTests.slice(0, 4);
              const remaining = Math.max(0, pkg.includedTests.length - topTests.length);
              return (
                <article
                  key={pkg.id}
                  data-package-card
                  className="flex min-h-[380px] w-[88%] shrink-0 snap-start flex-col rounded-[12px] border border-[#E5E7EB] bg-white shadow-[0_2px_10px_rgba(16,24,40,0.05)] sm:w-[58%] md:w-[48%] lg:w-[calc((100%-40px)/3)]"
                >
                  <div className="flex min-h-0 flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="line-clamp-2 min-h-[48px] text-[17px] font-bold leading-[24px] text-[#101828]">
                        <Link
                          to={`/packages/${selectedLocation ? toSlug(selectedLocation.cityName) : 'location'}/${pkg.slug}`}
                        >
                          {pkg.name}
                        </Link>
                      </h3>
                      <div className="flex h-[64px] w-[64px] shrink-0 flex-col items-center justify-center rounded-[8px] border border-[#F8E58A] bg-gradient-to-b from-[#FFF5CC] to-white text-center">
                        <strong className="text-[22px] leading-6 text-[#101828]">
                          {pkg.testCount || pkg.includedTests.length}
                        </strong>
                        <span className="text-[9px] font-bold uppercase text-[#667085]">Tests</span>
                      </div>
                    </div>
                    <div className="mt-3 border-t border-dashed border-[#D0D5DD] pt-3">
                      {pkg.includedTests.length > 0 ? (
                        <p className="text-[12px] leading-5 text-[#344054]">
                          <strong className="text-[#101828]">Tests Included:</strong>{' '}
                          {topTests.join(', ')}
                          {remaining > 0 ? (
                            <Link
                              to={`/packages/${selectedLocation ? toSlug(selectedLocation.cityName) : 'location'}/${pkg.slug}`}
                              className="ml-1 font-bold text-[#A16207]"
                            >
                              ...more
                            </Link>
                          ) : null}
                        </p>
                      ) : (
                        <p className="text-[12px] leading-5 text-[#667085]">
                          Test list pending laboratory review.
                        </p>
                      )}
                      <Link
                        to={`/packages/${selectedLocation ? toSlug(selectedLocation.cityName) : 'location'}/${pkg.slug}`}
                        className="mt-2 inline-flex text-[12px] font-bold text-[#A16207]"
                      >
                        + Know More
                      </Link>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-3 border-t border-[#F2F4F7] pt-3">
                      <span className="text-[11px] font-semibold text-[#667085]">
                        Select members
                      </span>
                      <select
                        aria-label={`Members for ${pkg.name}`}
                        value={memberCount}
                        onChange={(event) =>
                          setMemberCounts((current) => ({
                            ...current,
                            [pkg.id]: event.target.value === '2' ? 2 : 1,
                          }))
                        }
                        className="h-9 rounded-full border border-[#F8E58A] bg-[#FFF9E5] px-3 text-xs font-bold text-[#101828]"
                      >
                        <option value="1">1 Member</option>
                        <option value="2">2 Members</option>
                      </select>
                    </div>
                    <div className="mt-3 grid grid-cols-1 gap-2 text-[11px] text-[#475467] sm:grid-cols-3">
                      {pkg.fastingRequired ? (
                        <span className="flex items-center gap-1.5">
                          <Droplet className="h-3.5 w-3.5 text-[#A16207]" />
                          {pkg.fastingHours
                            ? `${pkg.fastingHours} Hours Fasting`
                            : 'Fasting Required'}
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5">
                          <Droplet className="h-3.5 w-3.5 text-[#16835D]" />
                          No Fasting Required
                        </span>
                      )}
                      {pkg.recommendedPatientGroup ? (
                        <span className="flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-[#A16207]" />
                          {pkg.recommendedPatientGroup}
                        </span>
                      ) : null}
                      <span className="flex items-center gap-1.5">
                        <Clock3 className="h-3.5 w-3.5 text-[#A16207]" />
                        Reports within {formatTurnaround(pkg.reportTurnaroundHours)}
                      </span>
                    </div>
                  </div>
                  <div className="flex min-h-[96px] items-center justify-between gap-2 rounded-b-[12px] border-t border-[#F8E58A] bg-[#FFF5CC] px-3 py-3 sm:gap-3 sm:px-5 max-[359px]:flex-col max-[359px]:items-stretch">
                    <div>
                      {memberCount === 2 ? (
                        <>
                          <p className="text-[11px] font-semibold text-[#667085]">
                            {formatInr(perPersonPaise)} per person
                          </p>
                          <p className="text-[20px] font-extrabold leading-6 text-[#101828]">
                            {formatInr(totalPaise)}
                          </p>
                          <p className="text-[10px] text-[#667085]">Total for 2 members</p>
                        </>
                      ) : (
                        <>
                          <p className="text-[20px] font-extrabold leading-6 text-[#101828]">
                            {formatInr(pkg.pricePaise)}
                          </p>
                          {pkg.mrpPaise > pkg.pricePaise ? (
                            <p className="text-xs text-[#667085] line-through">
                              {formatInr(pkg.mrpPaise)}
                            </p>
                          ) : (
                            <p className="text-[10px] text-[#667085]">1 member total</p>
                          )}
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleBook(pkg)}
                      className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1 rounded-[8px] bg-[#FFC700] px-3 text-sm font-bold text-[#101828] hover:bg-[#F5B800] sm:px-4 max-[359px]:w-full"
                    >
                      Book Now <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
