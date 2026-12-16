import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Droplets,
  FlaskConical,
  Package,
  ShoppingCart,
} from 'lucide-react';
import { toast } from 'sonner';
import type { DiagnosticTest, HealthCategory, HealthPackage } from '../../types/marketplace';
import { useCartStore } from '../../stores/cartStore';
import { formatInr, formatTurnaround } from '../../utils/format';
import {
  ALL_ILLUSTRATIONS_BY_KEY,
  lifeStageImages,
  partnerImages,
  quickServiceImages,
} from '../../config/illustrationRegistry';

function resolveIllustration(key?: string, fallback?: string): string {
  const defaultImg = fallback ?? quickServiceImages.reports;
  if (!key) return defaultImg;
  return ALL_ILLUSTRATIONS_BY_KEY[key] ?? defaultImg;
}

function resolveLifeStageIllustration(category: HealthCategory): string {
  const key = category.illustrationKey?.toLowerCase();
  const slug = category.slug.toLowerCase();
  if (key && lifeStageImages[key]) return lifeStageImages[key]!;
  if (lifeStageImages[slug]) return lifeStageImages[slug]!;

  const text = `${slug} ${category.name.toLowerCase()}`;
  if (text.includes('senior') || text.includes('elder') || text.includes('geriatric')) {
    return lifeStageImages.seniors!;
  }
  if (text.includes('kid') || text.includes('child') || text.includes('pediatric')) {
    return lifeStageImages.kids!;
  }
  if (text.includes('women') || text.includes('woman') || text.includes('female')) {
    return lifeStageImages.women!;
  }
  if (text.includes('men') || text.includes('male')) {
    return lifeStageImages.men!;
  }
  return resolveIllustration(category.illustrationKey ?? category.slug, lifeStageImages.adults);
}

interface QuickServiceCardProps {
  title: string;
  href: string;
  icon: 'prescription' | 'compare' | 'track' | 'reports';
}

export function QuickServiceCard({ title, href, icon }: QuickServiceCardProps) {
  const thumb = quickServiceImages[icon];

  return (
    <Link
      to={href}
      className="group flex h-[82px] items-center justify-between gap-3 rounded-[16px] border border-[#F3DC9A] bg-[#FFFCF2] px-4 shadow-[0_1px_2px_rgba(17,24,39,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#FACC15] hover:bg-[#FFF9E5]"
    >
      <div className="flex items-center gap-3.5">
        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#FFFBEB] ring-1 ring-[#FEF3C7]">
          <img
            src={thumb}
            alt={title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </div>
        <span className="font-heading text-[14px] font-bold leading-snug text-[#111827] sm:text-[15px]">
          {title}
        </span>
      </div>
      <ArrowRight className="h-4 w-4 shrink-0 text-[#64748B] transition-transform group-hover:translate-x-0.5 group-hover:text-[#111827]" />
    </Link>
  );
}

export function CompactPackageCategoryCard({ category }: { category: HealthCategory }) {
  const thumb = resolveIllustration(category.illustrationKey ?? category.slug);

  return (
    <Link
      to={`/packages?category=${encodeURIComponent(category.slug)}`}
      className="group flex h-[84px] w-[196px] shrink-0 items-center gap-3 rounded-[16px] border border-[#F3DC9A] bg-[#FFFCF2] px-3.5 shadow-[0_1px_2px_rgba(17,24,39,0.03)] transition-all hover:border-[#FACC15] hover:bg-[#FFF9E5]"
    >
      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#FFFBEB] ring-1 ring-[#FEF3C7]">
        <img
          src={thumb}
          alt={category.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>
      <span className="line-clamp-2 font-heading text-[13px] font-bold leading-snug text-[#111827]">
        {category.name}
      </span>
    </Link>
  );
}

export function CommercialPackageCard({ pkg }: { pkg: HealthPackage }) {
  const addItem = useCartStore((s) => s.addItem);
  const topTests = pkg.includedTests.slice(0, 3);
  const remainingTests = Math.max(0, pkg.includedTests.length - topTests.length);

  const handleAddToCart = () => {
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
    <article className="flex h-full flex-col justify-between rounded-[16px] border border-[#F3DC9A] bg-[#FFFCF2] p-5 shadow-[0_1px_3px_rgba(17,24,39,0.04)] transition-all hover:border-[#FACC15]">
      <div>
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-semibold text-[#A16207]">{pkg.labName}</p>
          <Link
            to={`/packages/${pkg.slug}`}
            className="shrink-0 text-xs font-semibold text-[#111827] underline decoration-[#E5E7EB] underline-offset-4 hover:decoration-[#FACC15]"
          >
            View Details
          </Link>
        </div>

        <h3 className="mt-1.5 line-clamp-2 font-heading text-[17px] font-bold leading-snug text-[#111827]">
          {pkg.name}
        </h3>

        <div className="mt-3 grid grid-cols-2 divide-x divide-[#E5E7EB] rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] py-2 text-xs">
          <div className="px-3">
            <span className="block text-[10px] font-medium uppercase tracking-wide text-[#64748B]">
              Reports in
            </span>
            <span className="font-semibold text-[#111827]">
              {formatTurnaround(pkg.reportTurnaroundHours)}
            </span>
          </div>
          <div className="px-3">
            <span className="block text-[10px] font-medium uppercase tracking-wide text-[#64748B]">
              Parameters
            </span>
            <span className="font-semibold text-[#111827]">{pkg.parameterCount} Included</span>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {topTests.map((t) => (
            <span
              key={t}
              className="rounded-md bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-medium text-[#344054] ring-1 ring-[#FEF3C7]"
            >
              {t}
            </span>
          ))}
          {remainingTests > 0 ? (
            <span className="rounded-md bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-semibold text-[#A16207]">
              +{remainingTests} more
            </span>
          ) : null}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#E5E7EB] pt-3.5">
        <div>
          <div className="flex items-baseline gap-2">
            <span className="font-heading text-xl font-bold text-[#111827]">
              {formatInr(pkg.pricePaise)}
            </span>
            {pkg.mrpPaise > pkg.pricePaise ? (
              <span className="text-xs text-[#64748B] line-through">
                {formatInr(pkg.mrpPaise)}
              </span>
            ) : null}
          </div>
          <span className="block text-[11px] text-[#64748B]">
            {pkg.fastingRequired ? 'Fasting required' : 'No fasting required'}
          </span>
        </div>

        <button
          type="button"
          onClick={handleAddToCart}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] bg-[#FACC15] px-4 text-sm font-bold text-[#111827] transition-colors hover:bg-[#EAB308]"
        >
          <ShoppingCart className="h-4 w-4" />
          <span>Add to Cart</span>
        </button>
      </div>
    </article>
  );
}

export function LifeStageBannerCard({
  category,
  matchingPackagesCount,
  startingPricePaise,
}: {
  category: HealthCategory;
  index?: number;
  matchingPackagesCount?: number;
  startingPricePaise?: number;
}) {
  const illustration = resolveLifeStageIllustration(category);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[18px] border border-[#F3DC9A] bg-[#FFFCF2] shadow-[0_2px_10px_rgba(17,24,39,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#FACC15]">
      {/* Top pale-yellow illustration area with subtle dotted studio backdrop */}
      <div className="relative flex h-[176px] items-end justify-center overflow-hidden bg-[#FEF3C7]/75 px-4 pt-3">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(#F59E0B_1px,transparent_1px)] [background-size:14px_14px] opacity-15"
        />
        <img
          src={illustration}
          alt={category.name}
          loading="lazy"
          className="relative h-full w-auto max-w-[78%] object-contain object-bottom transition-transform duration-300 group-hover:scale-105"
        />
      </div>

      {/* White content area */}
      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          {category.ageRangeLabel ? (
            <span className="inline-block rounded-full bg-[#FEF3C7] px-3 py-0.5 text-[11px] font-bold text-[#A16207]">
              {category.ageRangeLabel}
            </span>
          ) : null}

          <h3 className="mt-2.5 font-heading text-[18px] font-bold leading-snug text-[#111827]">
            {category.name}
          </h3>
          <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[#64748B]">
            {category.description}
          </p>
        </div>

        <div>
          <div className="my-4 grid grid-cols-2 divide-x divide-[#E5E7EB] border-t border-[#E5E7EB] pt-3.5 text-xs">
            <div className="flex items-center gap-2 pr-3">
              <Package className="h-4 w-4 shrink-0 text-[#A16207]" />
              <div>
                <span className="block font-bold text-[#111827]">
                  {matchingPackagesCount && matchingPackagesCount > 0 ? matchingPackagesCount : 'Curated'}
                </span>
                <span className="block text-[11px] text-[#64748B]">
                  {matchingPackagesCount && matchingPackagesCount > 0
                    ? matchingPackagesCount === 1
                      ? 'Package'
                      : 'Packages'
                    : 'Panels'}
                </span>
              </div>
            </div>
            <div className="pl-3">
              <span className="block text-[11px] text-[#64748B]">From</span>
              <span className="block text-sm font-bold text-[#111827]">
                {startingPricePaise ? formatInr(startingPricePaise) : 'View Pricing'}
              </span>
            </div>
          </div>

          <Link
            to={`/packages?category=${encodeURIComponent(category.slug)}`}
            className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[10px] bg-[#111827] text-sm font-bold text-white transition-colors hover:bg-[#FACC15] hover:text-[#111827]"
          >
            <span>Explore Packages</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function HealthConcernCard({ category }: { category: HealthCategory }) {
  const illustration = resolveIllustration(category.illustrationKey ?? category.slug);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[16px] border border-[#F3DC9A] bg-[#FFFCF2] shadow-[0_1px_3px_rgba(17,24,39,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#FACC15]">
      <div className="flex h-[136px] items-center justify-center overflow-hidden bg-[#F8FAFC] p-3">
        <img
          src={illustration}
          alt={category.name}
          loading="lazy"
          className="h-full w-auto max-w-[68%] rounded-xl object-contain transition-transform duration-300 group-hover:scale-105"
        />
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <h3 className="font-heading text-[16px] font-bold text-[#111827]">{category.name}</h3>
          <p className="mt-1 text-xs font-medium text-[#A16207]">
            {category.featuredTestName ?? 'Diagnostic Screening'}
          </p>
        </div>

        <Link
          to={`/tests?category=${encodeURIComponent(category.slug)}`}
          className="mt-3.5 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[10px] bg-[#FACC15] text-xs font-bold text-[#111827] transition-colors hover:bg-[#EAB308]"
        >
          <span>Explore Tests</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}

export function OrganCategoryCard({
  category,
  relatedTests,
}: {
  category: HealthCategory;
  relatedTests: DiagnosticTest[];
}) {
  const illustration = resolveIllustration(category.illustrationKey ?? category.slug);
  const topTests = relatedTests.slice(0, 2);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[16px] border border-[#F3DC9A] bg-[#FFFCF2] shadow-[0_1px_3px_rgba(17,24,39,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#FACC15]">
      <div className="relative flex h-[164px] items-center justify-center overflow-hidden bg-[#FFFBEB] p-3">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(#FDE68A_1px,transparent_1px)] [background-size:14px_14px] opacity-45"
        />
        <img
          src={illustration}
          alt={`${category.name} anatomical illustration`}
          loading="lazy"
          className="relative h-full w-auto max-w-[74%] rounded-xl object-contain transition-transform duration-300 group-hover:scale-105"
        />
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <h3 className="font-heading text-[17px] font-bold text-[#111827]">{category.name}</h3>
          <p className="mt-1 line-clamp-1 text-xs text-[#64748B]">{category.description}</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {topTests.length > 0 ? (
              topTests.map((t) => (
                <span
                  key={t.id}
                  className="rounded-md bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-[#344054] ring-1 ring-[#E5E7EB]"
                >
                  {t.shortName}
                </span>
              ))
            ) : (
              <span className="rounded-md bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-[#344054] ring-1 ring-[#E5E7EB]">
                {category.featuredTestName ?? category.name}
              </span>
            )}
          </div>
        </div>

        <Link
          to={`/tests?category=${encodeURIComponent(category.slug)}`}
          className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[10px] border border-[#111827] bg-white text-xs font-bold text-[#111827] transition-colors hover:bg-[#111827] hover:text-white"
        >
          <span>Explore Tests</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}

export function LabTestCard({ test }: { test: DiagnosticTest }) {
  return (
    <article className="flex h-full flex-col justify-between rounded-[16px] border border-[#F3DC9A] bg-[#FFFCF2] p-5 shadow-[0_1px_3px_rgba(17,24,39,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#FACC15]">
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-[#A16207]">
            <FlaskConical className="h-3 w-3" />
            {test.parameterCount} {test.parameterCount === 1 ? 'Parameter' : 'Parameters'}
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
            <Clock className="h-3 w-3" />
            {formatTurnaround(test.reportTurnaroundHours)}
          </span>
        </div>

        <h3 className="mt-3 line-clamp-2 font-heading text-[16px] font-bold leading-snug text-[#111827]">
          {test.name}
        </h3>
        <p className="mt-1 text-xs font-medium text-[#344054]">{test.labName}</p>

        <div className="mt-3 flex flex-wrap gap-2 text-xs text-[#64748B]">
          <span className="inline-flex items-center gap-1 rounded-md bg-[#F8FAFC] px-2 py-1 ring-1 ring-[#E5E7EB]">
            <Droplets className="h-3 w-3 text-[#A16207]" />
            {test.sampleType}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-[#F8FAFC] px-2 py-1 ring-1 ring-[#E5E7EB]">
            {test.fastingRequired ? 'Fasting required' : 'No fasting'}
          </span>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#E5E7EB] pt-3.5">
        <div>
          <span className="block text-[11px] text-[#64748B]">Starting at</span>
          <span className="font-heading text-lg font-bold text-[#111827]">
            {formatInr(test.pricePaise)}
          </span>
        </div>

        <Link
          to={`/tests/${test.slug}`}
          className="inline-flex h-10 items-center justify-center rounded-[10px] bg-[#FACC15] px-4 text-sm font-bold text-[#111827] transition-colors hover:bg-[#EAB308]"
        >
          View Labs
        </Link>
      </div>
    </article>
  );
}

interface PartnerOpportunityCardProps {
  type: 'lab' | 'agent';
  title: string;
  description: string;
  ctaLabel: string;
  href: string;
}

export function PartnerOpportunityCard({
  type,
  title,
  description,
  ctaLabel,
  href,
}: PartnerOpportunityCardProps) {
  const thumb = type === 'lab' ? partnerImages.laboratoryPartner : partnerImages.collectionPartner;

  return (
    <div className="flex flex-col justify-between rounded-[16px] border border-[#F3DC9A] bg-[#FFFCF2] p-6 shadow-[0_1px_4px_rgba(17,24,39,0.04)] transition-all hover:border-[#FACC15] sm:flex-row sm:items-center sm:gap-6">
      <div className="flex items-start gap-4">
        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-[#FFFBEB] ring-1 ring-[#FEF3C7]">
          <img src={thumb} alt={title} loading="lazy" className="h-full w-full object-cover" />
        </div>
        <div>
          <h3 className="font-heading text-lg font-bold text-[#111827]">{title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-[#64748B]">{description}</p>
        </div>
      </div>

      <Link
        to={href}
        className="mt-4 inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-[10px] bg-[#FACC15] px-5 text-sm font-bold text-[#111827] transition-colors hover:bg-[#EAB308] sm:mt-0"
      >
        <span>{ctaLabel}</span>
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
