import { Check, CheckCircle2 } from 'lucide-react';
import type { HeroContentSlide } from './heroSlidesConfig';

function YellowCurvedUnderline() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 220 14"
      preserveAspectRatio="none"
      className="pointer-events-none absolute -bottom-1.5 left-0 h-[10px] w-full overflow-visible select-none"
    >
      <path
        d="M3 10.5C58 2.5 152 1.5 217 7.5"
        fill="none"
        stroke="#FFC400"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function renderHeadingLine(line: string, highlightedText: string) {
  const matchIdx = line.indexOf(highlightedText);
  if (matchIdx === -1) return line;
  const before = line.slice(0, matchIdx);
  const after = line.slice(matchIdx + highlightedText.length);
  return (
    <>
      {before}
      <span className="relative inline-block whitespace-nowrap">
        {highlightedText}
        <YellowCurvedUnderline />
      </span>
      {after}
    </>
  );
}

export function HeroHeadingBlock({ slide }: { slide: HeroContentSlide }) {
  return (
    <div>
      <h1 className="font-heading text-[28px] lg:text-[clamp(1.35rem,1.75vw,1.85rem)] font-extrabold leading-[1.12] tracking-tight text-[#111827]">
        {slide.headingLines.map((line) => (
          <span key={line} className="block">
            {renderHeadingLine(line, slide.highlightedText)}
          </span>
        ))}
      </h1>
      <p className="mt-3 lg:hidden xl:block text-[14px] leading-[1.5] text-[#475569]">
        {slide.description}
      </p>
    </div>
  );
}

export function HeroDetailsBlock({ slide }: { slide: HeroContentSlide }) {
  return (
    <div className="space-y-3.5">
      {/* Banner 1: Two-column essential preventive test checklist */}
      {slide.layoutVariant === 'preventive-checklist' && slide.checklistTests ? (
        <div className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-1">
          {slide.checklistTests.map((testName) => (
            <div
              key={testName}
              className="flex items-center gap-2 text-[13px] font-medium text-[#111827]"
            >
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-[#B88000]"
                strokeWidth={2.1}
                aria-hidden="true"
              />
              <span>{testName}</span>
            </div>
          ))}
        </div>
      ) : null}

      {/* Feature highlights */}
      {slide.layoutVariant === 'progress-icons' ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {slide.features.map((feat) => (
            <div
              key={feat.label}
              className="flex items-center gap-1.5 text-[13px] font-semibold text-[#111827]"
            >
              <Check className="h-4 w-4 shrink-0 text-[#B88000]" strokeWidth={2.4} aria-hidden="true" />
              <span>{feat.label}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-y-2 border-t border-[#111827]/10 pt-3 lg:flex-col lg:items-start">
          {slide.features.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.label}
                className={`flex items-center gap-1.5 text-[13px] font-semibold text-[#111827] ${
                  idx > 0
                    ? 'mr-3 border-l border-[#111827]/15 pl-3 sm:mr-3.5 sm:pl-3.5 lg:mr-0 lg:border-l-0 lg:pl-0'
                    : 'mr-3 sm:mr-3.5'
                }`}
              >
                <Icon
                  className="h-4 w-4 shrink-0 text-[#B88000]"
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
                <span>{feat.label}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Banner 3: Horizontal test categories with golden outline icons & thin separators */}
      {slide.layoutVariant === 'progress-icons' && slide.testCategories ? (
        <div className="flex flex-wrap items-center gap-y-2 border-t border-[#111827]/10 pt-3">
          {slide.testCategories.map((cat, idx) => {
            const Icon = cat.icon;
            return (
              <div
                key={cat.label}
                className={`flex items-center gap-1.5 text-[13px] font-semibold text-[#475569] ${
                  idx > 0 ? 'mr-3 border-l border-[#111827]/15 pl-3 lg:border-l-0 lg:pl-0' : 'mr-3'
                }`}
              >
                <Icon
                  className="h-4 w-4 shrink-0 text-[#B88000]"
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
                <span>{cat.label}</span>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Banner 2 & Banner 4: Test information strip */}
      {slide.testInfo ? (
        <p className="border-t border-[#111827]/10 pt-2.5 text-[13px] font-medium leading-relaxed text-[#475569]">
          {slide.testInfo}
        </p>
      ) : null}
    </div>
  );
}
