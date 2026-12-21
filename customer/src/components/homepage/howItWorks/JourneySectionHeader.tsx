import { Sparkles } from 'lucide-react';

interface JourneySectionHeaderProps {
  headingId?: string;
  heading?: string;
  description?: string;
  pillText?: string;
}

export function JourneySectionHeader({
  headingId = 'how-pathline-works-heading',
  heading = 'How Pathline Works',
  description = 'From booking your test to receiving your digital report, every step is coordinated in one place.',
  pillText = '4-Step Health Journey',
}: JourneySectionHeaderProps) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <h2
        id={headingId}
        className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]"
      >
        {heading}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-[#475467] sm:text-[15px]">
        {description}
      </p>
      <div className="mt-3.5 inline-flex items-center gap-1.5 rounded-full border border-[#F3DC9A] bg-[#FFF0C2] px-3.5 py-1 text-[11px] font-semibold tracking-wide text-[#9A6B12] shadow-[0_2px_8px_rgba(213,164,66,0.12)]">
        <Sparkles className="h-3.5 w-3.5 text-[#C88A16]" aria-hidden="true" />
        <span>{pillText}</span>
      </div>
    </div>
  );
}
