import type { HeroSlideConfig } from './heroSlidesConfig';

export function CarouselIndicators({
  slides,
  activeIndex,
  onSelect,
}: {
  slides: readonly HeroSlideConfig[];
  activeIndex: number;
  onSelect: (index: number) => void;
}) {
  return (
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
            aria-label={`View slide ${index + 1}: ${'headingLines' in slide ? slide.headingLines.join(' ') : slide.image.alt}`}
            onClick={() => onSelect(index)}
            className="inline-flex h-7 min-w-6 items-center justify-center rounded-full px-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]"
          >
            <span
              className={`block h-2.5 rounded-full motion-safe:transition-all motion-safe:duration-300 ${
                isCurrent
                  ? 'w-7 bg-[#111827]'
                  : 'w-2.5 bg-[#111827]/25 hover:bg-[#111827]/50'
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}
