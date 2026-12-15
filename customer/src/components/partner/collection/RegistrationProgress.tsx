import { CheckCircle2 } from 'lucide-react';
import type { OnboardingProgressSummary } from './types';

interface RegistrationProgressProps {
  progress: OnboardingProgressSummary;
}

export function RegistrationProgress({ progress }: RegistrationProgressProps) {
  return (
    <div
      aria-label="Form completion progress"
      className="rounded-[16px] border border-[#F3DC9A] bg-[#FFFCF2] p-4 shadow-[0_2px_8px_rgba(16,24,40,0.03)] sm:px-6 sm:py-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold tracking-wide text-[#101828] sm:text-sm">
            Application Completion
          </span>
          <span className="rounded-full bg-[#FFF4CC] px-2.5 py-0.5 text-[11px] font-bold text-[#9A6B12]">
            {progress.completedSections} of {progress.totalSections} Sections Complete
          </span>
        </div>
        <span className="text-xs font-bold tabular-nums text-[#475467]">
          {progress.percentage}%
        </span>
      </div>

      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percentage}
        className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#F2F4F7]"
      >
        <div
          style={{ width: `${progress.percentage}%` }}
          className="h-full rounded-full bg-gradient-to-r from-[#FACC15] to-[#EAB308] transition-all duration-300"
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {progress.sections.map((section) => (
          <a
            key={section.step}
            href={`#onboarding-step-${section.step}`}
            className={`flex items-center gap-1.5 rounded-[10px] border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
              section.isComplete
                ? 'border-[#15803D]/30 bg-[#F0FDF4] text-[#15803D]'
                : 'border-[#E5E7EB] bg-[#F8FAFC] text-[#667085] hover:border-[#FACC15]'
            }`}
          >
            {section.isComplete ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#15803D]" aria-hidden="true" />
            ) : (
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#FFF4CC] text-[10px] font-bold text-[#9A6B12]">
                {section.step}
              </span>
            )}
            <span className="truncate">{section.title}</span>
          </a>
        ))}
      </div>
    </div>
  );
}
