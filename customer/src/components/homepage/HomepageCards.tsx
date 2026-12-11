import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Clock,
  Droplets,
  FileCheck2,
  FlaskConical,
  HeartPulse,
  Microscope,
  ShieldCheck,
  TestTube2,
  Truck,
  Upload,
} from 'lucide-react';
import type { DiagnosticTest, HealthCategory, HealthPackage } from '../../types/marketplace';
import { formatInr, formatTurnaround } from '../../utils/format';
import packageShieldImg from '../../assets/illustrations/packages/package-shield.jpg';
import organHeartImg from '../../assets/illustrations/organs/organ-heart.jpg';
import concernDiabetesImg from '../../assets/illustrations/health-concerns/concern-diabetes.jpg';
import lifestageWellnessImg from '../../assets/illustrations/life-stages/lifestage-wellness.jpg';
import wellnessImg from '../../assets/images/health-package-wellness.jpg';

const ILLUSTRATION_MAP: Record<string, string> = {
  'package-shield': packageShieldImg,
  'organ-heart': organHeartImg,
  'concern-diabetes': concernDiabetesImg,
  'lifestage-wellness': lifestageWellnessImg,
  wellness: wellnessImg,
};

function resolveIllustration(key?: string, fallback: string = packageShieldImg): string {
  if (!key) return fallback;
  return ILLUSTRATION_MAP[key] ?? fallback;
}

interface QuickServiceCardProps {
  title: string;
  subtitle: string;
  href: string;
  icon: 'collection' | 'prescription' | 'compare' | 'reports';
  tone?: 'cream' | 'white';
}

export function QuickServiceCard({
  title,
  subtitle,
  href,
  icon,
  tone = 'white',
}: QuickServiceCardProps) {
  const IconComp =
    icon === 'collection'
      ? TestTube2
      : icon === 'prescription'
        ? Upload
        : icon === 'compare'
          ? Microscope
          : FileCheck2;

  return (
    <Link
      to={href}
      className={`group flex min-h-[88px] items-center justify-between gap-3.5 rounded-[14px] border border-[#E4E7EC] px-4 py-3.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#FFCC00] hover:shadow-[0_8px_20px_rgba(16,24,40,0.06)] ${
        tone === 'cream' ? 'bg-[#FFF9E5]' : 'bg-white'
      }`}
    >
      <div className="flex items-center gap-3.5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207] transition-colors group-hover:bg-[#FFCC00] group-hover:text-[#101828]">
          <IconComp className="h-6 w-6" />
        </div>
        <div>
          <h3 className="font-heading text-[15px] font-bold leading-snug text-[#101828]">
            {title}
          </h3>
          <p className="mt-0.5 text-xs text-[#667085]">{subtitle}</p>
        </div>
      </div>
      <ArrowRight className="h-4 w-4 shrink-0 text-[#667085] transition-transform group-hover:translate-x-0.5 group-hover:text-[#101828]" />
    </Link>
  );
}

export function RecommendedPackageCard({ pkg }: { pkg: HealthPackage }) {
  const illustration = resolveIllustration(pkg.imageUrl, packageShieldImg);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[16px] border border-[#E4E7EC] bg-white shadow-[0_1px_3px_rgba(16,24,40,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#FFCC00] hover:shadow-[0_10px_24px_rgba(16,24,40,0.07)]">
      <div className="relative flex h-[178px] items-center justify-center overflow-hidden bg-[#FFF9E5] p-4">
        <img
          src={illustration}
          alt={pkg.name}
          loading="lazy"
          className="h-full w-auto max-w-[72%] rounded-xl object-contain transition-transform duration-300 group-hover:scale-105"
        />
        <span className="absolute left-3.5 top-3.5 inline-flex items-center rounded-full bg-[#FFCC00] px-2.5 py-1 text-[11px] font-bold text-[#101828]">
          {pkg.parameterCount} Parameters
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex-1">
          <p className="text-xs font-semibold text-[#A16207]">{pkg.labName}</p>
          <h3 className="mt-1 line-clamp-1 font-heading text-[17px] font-bold text-[#101828]">
            {pkg.name}
          </h3>
          <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[#667085]">
            {pkg.shortDescription}
          </p>
        </div>

        <div className="mt-4 flex items-center gap-3 border-t border-[#E4E7EC] pt-3.5 text-xs text-[#344054]">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-[#A16207]" />
            Reports in {formatTurnaround(pkg.reportTurnaroundHours)}
          </span>
          {pkg.homeCollection ? (
            <span className="inline-flex items-center gap-1 text-[#15803D]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Home Collection
            </span>
          ) : null}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <div>
            <span className="block text-[11px] font-medium text-[#667085]">Package Price</span>
            <div className="flex items-baseline gap-2">
              <span className="font-heading text-xl font-bold text-[#101828]">
                {formatInr(pkg.pricePaise)}
              </span>
              {pkg.mrpPaise > pkg.pricePaise ? (
                <span className="text-xs text-[#667085] line-through">
                  {formatInr(pkg.mrpPaise)}
                </span>
              ) : null}
            </div>
          </div>
          <Link
            to={`/packages/${pkg.slug}`}
            className="inline-flex h-10 items-center justify-center rounded-[10px] bg-[#FFCC00] px-4 text-sm font-bold text-[#101828] transition-colors hover:bg-[#F5B800]"
          >
            View Details
          </Link>
        </div>
      </div>
    </article>
  );
}

export function LifeStageCard({
  category,
  matchingPackagesCount,
  startingPricePaise,
}: {
  category: HealthCategory;
  matchingPackagesCount: number;
  startingPricePaise?: number;
}) {
  const illustration = resolveIllustration(category.illustrationKey, lifestageWellnessImg);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[16px] border border-[#E4E7EC] bg-white shadow-[0_1px_3px_rgba(16,24,40,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#FFCC00] hover:shadow-[0_10px_24px_rgba(16,24,40,0.07)]">
      <div className="flex h-[176px] items-center justify-center overflow-hidden bg-[#FFF4C2]/65 p-3">
        <img
          src={illustration}
          alt={category.name}
          loading="lazy"
          className="h-full w-auto max-w-[74%] rounded-xl object-contain transition-transform duration-300 group-hover:scale-105"
        />
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading text-[18px] font-bold text-[#101828]">{category.name}</h3>
            {category.ageRangeLabel ? (
              <span className="shrink-0 rounded-full bg-[#FFF9E5] px-2.5 py-0.5 text-[11px] font-semibold text-[#A16207]">
                {category.ageRangeLabel}
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[#667085]">
            {category.description}
          </p>
        </div>

        <div className="my-4 grid grid-cols-2 divide-x divide-[#E4E7EC] border-y border-[#E4E7EC] py-2.5">
          <div className="pr-3">
            <span className="block text-[11px] text-[#667085]">Health Profiles</span>
            <span className="mt-0.5 block text-sm font-bold text-[#101828]">
              {matchingPackagesCount > 0 ? `${matchingPackagesCount} Available` : 'Curated Panels'}
            </span>
          </div>
          <div className="pl-3">
            <span className="block text-[11px] text-[#667085]">Starting From</span>
            <span className="mt-0.5 block text-sm font-bold text-[#101828]">
              {startingPricePaise ? formatInr(startingPricePaise) : 'View Pricing'}
            </span>
          </div>
        </div>

        <Link
          to={`/packages?category=${encodeURIComponent(category.slug)}`}
          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[10px] border border-[#E4E7EC] bg-[#FFF9E5] text-sm font-bold text-[#101828] transition-colors hover:border-[#FFCC00] hover:bg-[#FFCC00]"
        >
          <span>Explore Packages</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </article>
  );
}

export function HealthConcernCard({ category }: { category: HealthCategory }) {
  const illustration = resolveIllustration(category.illustrationKey, concernDiabetesImg);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[16px] border border-[#E4E7EC] bg-white shadow-[0_1px_3px_rgba(16,24,40,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#FFCC00] hover:shadow-[0_10px_24px_rgba(16,24,40,0.07)]">
      <div className="flex h-[170px] items-center justify-center overflow-hidden bg-[#F8FAFC] p-4">
        <img
          src={illustration}
          alt={category.name}
          loading="lazy"
          className="h-full w-auto max-w-[70%] rounded-xl object-contain transition-transform duration-300 group-hover:scale-105"
        />
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex-1">
          <h3 className="font-heading text-[18px] font-bold text-[#101828]">{category.name}</h3>
          <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[#667085]">
            {category.description}
          </p>
        </div>

        <div className="my-4 grid grid-cols-2 divide-x divide-[#E4E7EC] border-y border-[#E4E7EC] py-2.5">
          <div className="pr-3">
            <span className="block text-[11px] text-[#667085]">Focus Area</span>
            <span className="mt-0.5 block truncate text-xs font-bold text-[#101828]">
              Diagnostic Screening
            </span>
          </div>
          <div className="pl-3">
            <span className="block text-[11px] text-[#667085]">Featured Test</span>
            <span className="mt-0.5 block truncate text-xs font-bold text-[#A16207]">
              {category.featuredTestName ?? category.name}
            </span>
          </div>
        </div>

        <Link
          to={`/tests?category=${encodeURIComponent(category.slug)}`}
          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[10px] bg-[#FFCC00] text-sm font-bold text-[#101828] transition-colors hover:bg-[#F5B800]"
        >
          <span>View Tests</span>
          <ArrowRight className="h-4 w-4" />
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
  const illustration = resolveIllustration(category.illustrationKey, organHeartImg);
  const topTests = relatedTests.slice(0, 2);
  const extraCount = Math.max(0, relatedTests.length - topTests.length);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[16px] border border-[#E4E7EC] bg-white shadow-[0_1px_3px_rgba(16,24,40,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#FFCC00] hover:shadow-[0_10px_24px_rgba(16,24,40,0.07)]">
      <div className="flex h-[170px] items-center justify-center overflow-hidden bg-[#FFF9E5] p-4">
        <img
          src={illustration}
          alt={category.name}
          loading="lazy"
          className="h-full w-auto max-w-[70%] rounded-xl object-contain transition-transform duration-300 group-hover:scale-105"
        />
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <HeartPulse className="h-4 w-4 shrink-0 text-[#A16207]" />
            <h3 className="font-heading text-[18px] font-bold text-[#101828]">{category.name}</h3>
          </div>
          <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[#667085]">
            {category.description}
          </p>

          <div className="mt-3.5">
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#667085]">
              Popular Tests
            </span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {topTests.length > 0 ? (
                topTests.map((t) => (
                  <span
                    key={t.id}
                    className="rounded-md bg-[#F8FAFC] px-2 py-1 text-[11px] font-medium text-[#344054] ring-1 ring-[#E4E7EC]"
                  >
                    {t.shortName}
                  </span>
                ))
              ) : (
                <span className="rounded-md bg-[#F8FAFC] px-2 py-1 text-[11px] font-medium text-[#344054] ring-1 ring-[#E4E7EC]">
                  {category.featuredTestName ?? category.name}
                </span>
              )}
              {extraCount > 0 ? (
                <span className="rounded-md bg-[#FFF4C2] px-2 py-1 text-[11px] font-semibold text-[#A16207]">
                  +{extraCount} more
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <Link
          to={`/tests?category=${encodeURIComponent(category.slug)}`}
          className="mt-4 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[10px] border border-[#101828] bg-white text-sm font-bold text-[#101828] transition-colors hover:bg-[#101828] hover:text-white"
        >
          <span>Explore Organ Tests</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </article>
  );
}

export function LabTestCard({ test }: { test: DiagnosticTest }) {
  return (
    <article className="flex h-full flex-col justify-between rounded-[16px] border border-[#E4E7EC] bg-white p-5 shadow-[0_1px_3px_rgba(16,24,40,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#FFCC00] hover:shadow-[0_10px_24px_rgba(16,24,40,0.07)]">
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF4C2] px-2.5 py-0.5 text-[11px] font-bold text-[#A16207]">
            <FlaskConical className="h-3 w-3" />
            {test.parameterCount} {test.parameterCount === 1 ? 'Parameter' : 'Parameters'}
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#667085]">
            <Clock className="h-3 w-3" />
            {formatTurnaround(test.reportTurnaroundHours)}
          </span>
        </div>

        <h3 className="mt-3 line-clamp-2 font-heading text-[16px] font-bold leading-snug text-[#101828]">
          {test.name}
        </h3>

        <p className="mt-1 text-xs font-medium text-[#344054]">{test.labName}</p>

        <div className="mt-3 flex flex-wrap gap-2 text-xs text-[#667085]">
          <span className="inline-flex items-center gap-1 rounded-md bg-[#F8FAFC] px-2 py-1 ring-1 ring-[#E4E7EC]">
            <Droplets className="h-3 w-3 text-[#A16207]" />
            {test.sampleType}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-[#F8FAFC] px-2 py-1 ring-1 ring-[#E4E7EC]">
            {test.fastingRequired ? 'Fasting required' : 'No fasting'}
          </span>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#E4E7EC] pt-3.5">
        <div>
          <span className="block text-[11px] text-[#667085]">Starting at</span>
          <span className="font-heading text-lg font-bold text-[#101828]">
            {formatInr(test.pricePaise)}
          </span>
        </div>

        <Link
          to={`/tests/${test.slug}`}
          className="inline-flex h-10 items-center justify-center rounded-[10px] bg-[#FFCC00] px-4 text-sm font-bold text-[#101828] transition-colors hover:bg-[#F5B800]"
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
  highlights: string[];
  ctaLabel: string;
  href: string;
}

export function PartnerOpportunityCard({
  type,
  title,
  description,
  highlights,
  ctaLabel,
  href,
}: PartnerOpportunityCardProps) {
  const Icon = type === 'lab' ? Building2 : Truck;

  return (
    <div className="flex flex-col justify-between rounded-[18px] border border-[#E4E7EC] bg-white p-6 shadow-[0_2px_8px_rgba(16,24,40,0.04)] sm:p-7">
      <div>
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
            <Icon className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-heading text-xl font-bold text-[#101828]">{title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#344054]">{description}</p>
          </div>
        </div>

        <ul className="mt-5 space-y-2 border-t border-[#E4E7EC] pt-4 text-sm text-[#344054]">
          {highlights.map((item) => (
            <li key={item} className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#15803D]" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6">
        <Link
          to={href}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#FFCC00] px-5 text-sm font-bold text-[#101828] transition-colors hover:bg-[#F5B800]"
        >
          <span>{ctaLabel}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
