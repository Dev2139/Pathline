import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { HealthCategory, HealthPackage } from '../../types/marketplace';
import { CommercialPackageCard } from './HomepageCards';

interface PackageDiscoveryTabsProps {
  packages: HealthPackage[];
  categories: HealthCategory[];
}

export function PackageDiscoveryTabs({ packages, categories }: PackageDiscoveryTabsProps) {
  const [activeSlug, setActiveSlug] = useState<string>('ALL');

  const availableTabs = useMemo(() => {
    const slugsWithPackages = new Set(packages.map((p) => p.categorySlug));
    const categoryTabs = categories
      .filter((c) => slugsWithPackages.has(c.slug))
      .map((c) => ({ slug: c.slug, label: c.name }));
    return [{ slug: 'ALL', label: 'All Packages' }, ...categoryTabs];
  }, [packages, categories]);

  const filteredPackages = useMemo(() => {
    if (activeSlug === 'ALL') return packages;
    return packages.filter((p) => p.categorySlug === activeSlug);
  }, [packages, activeSlug]);

  if (packages.length === 0) return null;

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#111827] sm:text-[32px]">
            Popular Health Checkup Packages
          </h2>
          <p className="mt-2 text-[15px] text-[#64748B]">
            Explore health packages from diagnostic laboratories available in your area.
          </p>
        </div>
        <Link
          to="/packages"
          className="inline-flex items-center gap-1.5 self-start rounded-[10px] border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-semibold text-[#111827] transition-colors hover:border-[#FACC15] hover:bg-[#FFFBEB] sm:self-end"
        >
          <span>View All Packages</span>
          <ArrowRight className="h-4 w-4 text-[#A16207]" />
        </Link>
      </div>

      {/* Category Tabs */}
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
                onClick={() => setActiveSlug(tab.slug)}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-colors sm:text-sm ${
                  active
                    ? 'bg-[#FACC15] text-[#111827] shadow-xs'
                    : 'border border-[#E5E7EB] bg-white text-[#344054] hover:border-[#FACC15] hover:bg-[#FFFBEB]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Package Grid (4 columns desktop, 2 tablet, horizontal swipe mobile) */}
      <div className="mt-6 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-4">
        {filteredPackages.slice(0, 8).map((pkg) => (
          <div key={pkg.id} className="w-[84%] shrink-0 snap-start sm:w-auto">
            <CommercialPackageCard pkg={pkg} />
          </div>
        ))}
      </div>
    </div>
  );
}
