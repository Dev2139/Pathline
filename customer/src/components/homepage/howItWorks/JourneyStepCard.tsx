import {
  CalendarCheck,
  FileCheck2,
  FlaskConical,
  MapPin,
  Navigation,
  PackageCheck,
} from 'lucide-react';
import type { JourneyStepConfig, JourneyIconKey } from './journeyConfig';

const STEP_FEATURE_ICONS: Record<JourneyIconKey, typeof CalendarCheck> = {
  book: CalendarCheck,
  track: Navigation,
  collect: MapPin,
  handover: PackageCheck,
  test: FlaskConical,
  report: FileCheck2,
};

interface JourneyStepCardProps {
  step: JourneyStepConfig;
  variant: 'desktop' | 'timeline';
}

export function JourneyStepCard({ step, variant }: JourneyStepCardProps) {
  const FeatureIcon = STEP_FEATURE_ICONS[step.iconKey];

  if (variant === 'timeline') {
    return (
      <article className="group flex flex-row items-stretch overflow-hidden rounded-[14px] border border-[#E7DCC1] bg-white shadow-[0_3px_14px_rgba(17,24,39,0.04)] transition-all duration-300 hover:border-[#D5A442]/70 hover:shadow-[0_8px_22px_rgba(213,164,66,0.12)]">
        <div className="relative w-[36%] min-w-[104px] max-w-[190px] shrink-0 overflow-hidden bg-[#FFFBEB] sm:w-[38%]">
          <img
            src={step.imageSrc}
            alt={step.imageAlt}
            loading="lazy"
            className="h-full min-h-[112px] w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03] sm:min-h-[132px]"
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between p-3 text-left sm:p-4">
          <div>
            <h3 className="font-heading text-[14px] font-bold leading-snug text-[#101828] sm:text-[15.5px]">
              {step.title}
            </h3>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[#475467] sm:text-[13px]">
              {step.description}
            </p>
          </div>

          <div className="mt-2.5 flex items-center gap-1.5 border-t border-[#F2ECE1] pt-2">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FFF0C2] text-[#A16207]">
              <FeatureIcon className="h-3 w-3" aria-hidden="true" />
            </span>
            <span className="truncate text-[11px] font-semibold text-[#9A6B12]">
              {step.featureLabel}
            </span>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[16px] border border-[#E7DCC1] bg-white text-center shadow-[0_4px_18px_rgba(17,24,39,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#D5A442]/80 hover:shadow-[0_12px_28px_rgba(213,164,66,0.14)]">
      <div className="h-[118px] w-full overflow-hidden bg-[#FFFBEB]">
        <img
          src={step.imageSrc}
          alt={step.imageAlt}
          loading="lazy"
          className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.04]"
        />
      </div>

      <div className="flex flex-1 flex-col justify-between p-3.5">
        <div>
          <h3 className="font-heading text-[14.5px] font-bold leading-snug text-[#101828]">
            {step.title}
          </h3>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#475467]">
            {step.description}
          </p>
        </div>

        <div className="mt-3 flex items-center justify-center gap-1.5 border-t border-[#F2ECE1] pt-2.5">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FFF0C2] text-[#A16207]">
            <FeatureIcon className="h-3 w-3" aria-hidden="true" />
          </span>
          <span className="text-[11px] font-semibold text-[#9A6B12]">{step.featureLabel}</span>
        </div>
      </div>
    </article>
  );
}
