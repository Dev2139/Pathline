import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { HeroSlideConfig } from './heroSlidesConfig';

export function CarouselIndicators({
  slides,
  activeIndex,
  onSelect,
  onPrev,
  onNext,
}: {
  slides: readonly HeroSlideConfig[];
  activeIndex: number;
  onSelect: (index: number) => void;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-1.5" role="tablist" aria-label="Hero slides">
        {slides.map((slide, index) => {
          const isCurrent = index === activeIndex;
          return (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              aria-current={isCurrent ? 'true' : undefined}
              aria-label={`View slide ${index + 1}: ${slide.headingLines.join(' ')}`}
              onClick={() => onSelect(index)}
              className="inline-flex h-7 items-center justify-center rounded-full px-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]"
            >
              <span
                className={`block h-2.5 rounded-full transition-all duration-300 ${
                  isCurrent
                    ? 'w-7 bg-[#111827]'
                    : 'w-2.5 bg-[#111827]/25 hover:bg-[#111827]/50'
                }`}
              />
            </button>
          );
        })}
      </div>

      <div className="hidden items-center gap-1 sm:flex">
        <button
          type="button"
          onClick={onPrev}
          aria-label="Previous hero banner"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#111827]/15 bg-white/80 text-[#111827] transition-colors hover:border-[#FFC400] hover:bg-[#FFF1B8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onNext}
          aria-label="Next hero banner"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#111827]/15 bg-white/80 text-[#111827] transition-colors hover:border-[#FFC400] hover:bg-[#FFF1B8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
