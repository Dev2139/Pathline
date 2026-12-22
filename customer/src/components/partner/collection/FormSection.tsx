import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { CheckCircle2 } from 'lucide-react';

interface FormSectionProps {
  step: 1 | 2 | 3 | 4 | 5;
  title: string;
  description: string;
  Icon: LucideIcon;
  isComplete?: boolean;
  children: ReactNode;
}

export function FormSection({
  step,
  title,
  description,
  Icon,
  isComplete = false,
  children,
}: FormSectionProps) {
  return (
    <section
      id={`onboarding-step-${step}`}
      aria-labelledby={`onboarding-step-${step}-heading`}
      className="scroll-mt-56 rounded-[18px] border border-[#F3DC9A] bg-[#FFFCF2] p-5 shadow-[0_2px_10px_rgba(16,24,40,0.03)] sm:p-7 sm:scroll-mt-60"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF4CC] text-[#A16207]">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id={`onboarding-step-${step}-heading`}
              className="font-heading text-lg font-bold tracking-tight text-[#101828] sm:text-xl"
            >
              {step}. {title}
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[#667085] sm:text-sm">
              {description}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isComplete ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F0FDF4] px-2.5 py-1 text-[10.5px] font-bold tracking-wider text-[#15803D] uppercase">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Ready
            </span>
          ) : null}
          <span className="rounded-full border border-[#F3DC9A] bg-[#FFF9E5] px-3 py-1 text-[10.5px] font-extrabold tracking-[0.12em] text-[#9A6B12] uppercase">
            STEP {step} OF 5
          </span>
        </div>
      </div>

      <hr className="my-5 border-[#E5E7EB]" />

      {children}
    </section>
  );
}
