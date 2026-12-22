import { CheckCircle2 } from 'lucide-react';
import type { OnboardingProgressSummary } from './types';

interface RegistrationProgressProps {
  progress: OnboardingProgressSummary;
  activeStep?: 1 | 2 | 3 | 4 | 5;
  onSelectStep?: (step: 1 | 2 | 3 | 4 | 5) => void;
}

export function RegistrationProgress({
  progress,
  activeStep = 1,
  onSelectStep,
}: RegistrationProgressProps) {
  return (
    <div
      aria-label="Form completion progress"
      className="rounded-[16px] border border-[#F3DC9A] bg-[#FFFCF2] p-3.5 shadow-[0_4px_14px_rgba(16,24,40,0.05)] sm:px-6 sm:py-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold tracking-wide text-[#101828] sm:text-sm">
            Application Completion
          </span>
          <span className="rounded-full bg-[#FFF4CC] px-2.5 py-0.5 text-[11px] font-bold text-[#9A6B12]">
            {progress.completedSections} of {progress.totalSections} Sections Complete
          </span>
          <span className="hidden rounded-full bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#475467] ring-1 ring-[#EFE6CC] sm:inline-block">
            Step {activeStep} of {progress.totalSections}
          </span>
        </div>
        <span className="text-xs font-bold tabular-nums text-[#101828]">
          {progress.percentage}%
        </span>
      </div>

      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percentage}
        className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#F2F4F7]"
      >
        <div
          style={{ width: `${progress.percentage}%` }}
          className="h-full rounded-full bg-gradient-to-r from-[#F97316] via-[#FACC15] to-[#16A34A] transition-all duration-300"
        />
      </div>

      <div className="mt-2.5 flex gap-2 overflow-x-auto pb-0.5 sm:grid sm:grid-cols-5 sm:overflow-visible sm:pb-0">
        {progress.sections.map((section) => {
          const isCurrent = section.step === activeStep;
          return (
            <a
              key={section.step}
              href={`#onboarding-step-${section.step}`}
              aria-current={isCurrent ? 'step' : undefined}
              onClick={(e) => {
                if (!onSelectStep) return;
                e.preventDefault();
                onSelectStep(section.step);
              }}
              className={`flex shrink-0 items-center gap-1.5 rounded-[10px] border px-2.5 py-1.5 text-[11px] font-semibold transition-all ${
                section.isComplete
                  ? `border-[#15803D]/35 bg-[#F0FDF4] text-[#15803D] ${
                      isCurrent ? 'ring-2 ring-[#F97316]/70' : ''
                    }`
                  : isCurrent
                    ? 'border-[#F97316] bg-[#FFF4CC] font-bold text-[#101828] shadow-xs'
                    : 'border-[#E5E7EB] bg-white text-[#667085] hover:border-[#FACC15]'
              }`}
            >
              {section.isComplete ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#15803D]" aria-hidden="true" />
              ) : (
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                    isCurrent
                      ? 'bg-[#F97316] text-white'
                      : 'bg-[#FFF4CC] text-[#9A6B12]'
                  }`}
                >
                  {section.step}
                </span>
              )}
              <span className="truncate">{section.title}</span>
            </a>
          );
        })}
      </div>
    </div>
  );
}
