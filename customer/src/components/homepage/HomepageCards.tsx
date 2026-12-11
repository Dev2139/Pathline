import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Building2,
  Clock,
  Droplets,
  FileCheck2,
  FlaskConical,
  HeartPulse,
  Microscope,
  Navigation,
  ShoppingCart,
  Sparkles,
  Thermometer,
  Truck,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import type { DiagnosticTest, HealthCategory, HealthPackage } from '../../types/marketplace';
import { useCartStore } from '../../stores/cartStore';
import { formatInr, formatTurnaround } from '../../utils/format';
import packageShieldImg from '../../assets/illustrations/packages/package-shield.jpg';
import organHeartImg from '../../assets/illustrations/organs/organ-heart.jpg';
import organLiverImg from '../../assets/illustrations/organs/organ-liver.jpg';
import organKidneyImg from '../../assets/illustrations/organs/organ-kidney.jpg';
import organThyroidImg from '../../assets/illustrations/organs/organ-thyroid.jpg';
import concernDiabetesImg from '../../assets/illustrations/health-concerns/concern-diabetes.jpg';
import concernThyroidImg from '../../assets/illustrations/health-concerns/concern-thyroid.jpg';
import concernVitaminsImg from '../../assets/illustrations/health-concerns/concern-vitamins.jpg';
import concernFeverImg from '../../assets/illustrations/health-concerns/concern-fever.jpg';
import concernAllergySvg from '../../assets/illustrations/health-concerns/concern-allergy.svg';
import lifestageWellnessImg from '../../assets/illustrations/life-stages/lifestage-wellness.jpg';
import lifestageWomenImg from '../../assets/illustrations/life-stages/lifestage-women.jpg';
import lifestageMenImg from '../../assets/illustrations/life-stages/lifestage-men.jpg';
import lifestageSeniorsSvg from '../../assets/illustrations/life-stages/lifestage-seniors.svg';
import wellnessImg from '../../assets/images/health-package-wellness.jpg';

const ILLUSTRATION_MAP: Record<string, string> = {
  // Organs
  heart: organHeartImg,
  'organ-heart': organHeartImg,
  liver: organLiverImg,
  kidney: organKidneyImg,
  'thyroid-organ': organThyroidImg,
  // Health concerns
  diabetes: concernDiabetesImg,
  'concern-diabetes': concernDiabetesImg,
  thyroid: concernThyroidImg,
  vitamins: concernVitaminsImg,
  fever: concernFeverImg,
  allergy: concernAllergySvg,
  // Life stages
  adults: lifestageWellnessImg,
  'lifestage-wellness': lifestageWellnessImg,
  women: lifestageWomenImg,
  men: lifestageMenImg,
  seniors: lifestageSeniorsSvg,
  // Packages
  'package-shield': packageShieldImg,
  wellness: wellnessImg,
};

function resolveIllustration(key?: string, fallback: string = packageShieldImg): string {
  if (!key) return fallback;
  return ILLUSTRATION_MAP[key] ?? fallback;
}

interface QuickServiceCardProps {
  title: string;
  href: string;
  icon: 'prescription' | 'compare' | 'track' | 'reports';
}

export function QuickServiceCard({ title, href, icon }: QuickServiceCardProps) {
  const IconComp =
    icon === 'prescription'
      ? Upload
      : icon === 'compare'
        ? Microscope
        : icon === 'track'
          ? Navigation
          : FileCheck2;

  return (
    <Link
      to={href}
      className="group flex h-[78px] items-center justify-between gap-3 rounded-[14px] border border-[#E5E7EB] bg-white px-4 shadow-[0_1px_2px_rgba(17,24,39,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#FACC15] hover:bg-[#FFFBEB]"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#A16207] transition-colors group-hover:bg-[#FACC15] group-hover:text-[#111827]">
          <IconComp className="h-5 w-5" />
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
  const IconComp =
    category.slug.includes('heart')
      ? HeartPulse
      : category.slug.includes('fever')
        ? Thermometer
        : category.slug.includes('vitamin')
          ? Sparkles
          : Activity;

  return (
    <Link
      to={`/packages?category=${encodeURIComponent(category.slug)}`}
      className="group flex h-[82px] w-[184px] shrink-0 items-center gap-3 rounded-[14px] border border-[#E5E7EB] bg-white px-3.5 shadow-[0_1px_2px_rgba(17,24,39,0.03)] transition-all hover:border-[#FACC15] hover:bg-[#FFFBEB]"
    >
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFFBEB] text-[#A16207] ring-1 ring-[#FEF3C7] transition-colors group-hover:bg-[#FACC15] group-hover:text-[#111827]">
        <IconComp className="h-5 w-5" />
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
    <article className="flex h-full flex-col justify-between rounded-[16px] border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_3px_rgba(17,24,39,0.04)] transition-all hover:border-[#FACC15] hover:shadow-[0_8px_20px_rgba(17,24,39,0.06)]">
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

const LIFESTAGE_TONES = [
  'bg-[#FFFBEB]',
  'bg-[#FEF3C7]/70',
  'bg-[#FFF7ED]',
  'bg-[#F0FDF4]',
];

export function LifeStageBannerCard({
  category,
  index,
  startingPricePaise,
}: {
  category: HealthCategory;
  index: number;
  startingPricePaise?: number;
}) {
  const illustration = resolveIllustration(category.illustrationKey, lifestageWellnessImg);
  const bgTone = LIFESTAGE_TONES[index % LIFESTAGE_TONES.length] ?? 'bg-[#FFFBEB]';

  return (
    <Link
      to={`/packages?category=${encodeURIComponent(category.slug)}`}
      className={`group flex h-[172px] items-center justify-between gap-3 overflow-hidden rounded-[16px] border border-[#E5E7EB] p-4 transition-all hover:-translate-y-0.5 hover:border-[#FACC15] hover:shadow-md ${bgTone}`}
    >
      <div className="flex h-full flex-col justify-between">
        <div>
          {category.ageRangeLabel ? (
            <span className="inline-block rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-bold text-[#A16207]">
              {category.ageRangeLabel}
            </span>
          ) : null}
          <h3 className="mt-1.5 font-heading text-[17px] font-bold leading-snug text-[#111827]">
            {category.name}
          </h3>
          {startingPricePaise ? (
            <p className="mt-1 text-xs font-medium text-[#344054]">
              From <strong className="text-[#111827]">{formatInr(startingPricePaise)}</strong>
            </p>
          ) : null}
        </div>

        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#111827] group-hover:text-[#A16207]">
          <span>Explore Packages</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>

      <img
        src={illustration}
        alt={category.name}
        loading="lazy"
        className="h-[132px] w-[112px] shrink-0 rounded-xl object-cover transition-transform duration-300 group-hover:scale-105"
      />
    </Link>
  );
}

export function HealthConcernCard({ category }: { category: HealthCategory }) {
  const illustration = resolveIllustration(category.illustrationKey, concernDiabetesImg);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[16px] border border-[#E5E7EB] bg-white shadow-[0_1px_3px_rgba(17,24,39,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#FACC15] hover:shadow-[0_8px_20px_rgba(17,24,39,0.06)]">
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
  const illustration = resolveIllustration(category.illustrationKey, organHeartImg);
  const topTests = relatedTests.slice(0, 2);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[16px] border border-[#E5E7EB] bg-white shadow-[0_1px_3px_rgba(17,24,39,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#FACC15] hover:shadow-[0_8px_20px_rgba(17,24,39,0.06)]">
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
    <article className="flex h-full flex-col justify-between rounded-[16px] border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_3px_rgba(17,24,39,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#FACC15] hover:shadow-[0_8px_20px_rgba(17,24,39,0.06)]">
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
  const Icon = type === 'lab' ? Building2 : Truck;

  return (
    <div className="flex flex-col justify-between rounded-[16px] border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_4px_rgba(17,24,39,0.04)] sm:flex-row sm:items-center sm:gap-6">
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#A16207]">
          <Icon className="h-6 w-6" />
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
