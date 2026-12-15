interface JourneyStepIndicatorProps {
  stepNumber: string;
  label: string;
  compact?: boolean;
}

export function JourneyStepIndicator({
  stepNumber,
  label,
  compact = false,
}: JourneyStepIndicatorProps) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div
        className={`relative flex items-center justify-center rounded-full bg-gradient-to-br from-[#F7C948] via-[#E5A922] to-[#C88A16] font-heading font-extrabold text-white ring-4 ring-[#FFF0C2]/80 shadow-[0_6px_16px_rgba(213,164,66,0.28)] ${
          compact ? 'h-10 w-10 text-sm' : 'h-11 w-11 text-[15px]'
        }`}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-[2px] rounded-full border border-white/45"
        />
        <span className="relative z-10 tracking-tight">{stepNumber}</span>
      </div>
      <span className="inline-block rounded-full border border-[#F3DC9A] bg-[#FFF0C2] px-2.5 py-0.5 text-[9.5px] font-extrabold tracking-[0.14em] text-[#9A6B12] uppercase">
        {label}
      </span>
    </div>
  );
}
