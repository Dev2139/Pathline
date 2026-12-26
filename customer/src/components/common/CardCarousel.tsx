import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';

interface CardCarouselProps {
  title: string;
  description?: string;
  viewAllLabel?: string;
  viewAllHref?: string;
  children: ReactNode[];
  itemClassName?: string;
  ariaLabel?: string;
}

/**
 * Responsive horizontal card carousel: 4 cards per desktop viewport, 2 on tablet,
 * snap-scrolling cards on mobile, with accessible prev/next controls.
 */
export function CardCarousel({
  title,
  description,
  viewAllLabel = 'View All',
  viewAllHref,
  children,
  itemClassName = 'w-[82%] shrink-0 snap-start sm:w-[calc(50%-10px)] lg:w-[calc(25%-15px)]',
  ariaLabel,
}: CardCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const updateScrollButtons = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener('resize', updateScrollButtons);
    return () => window.removeEventListener('resize', updateScrollButtons);
  }, [updateScrollButtons, children.length]);

  const scrollByPage = (direction: 'prev' | 'next') => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(el.clientWidth * 0.78, 280);
    el.scrollBy({
      left: direction === 'next' ? step : -step,
      behavior: 'smooth',
    });
  };

  const showDesktopArrows = children.length > 3;
  const isThreeOrFewer = children.length > 0 && children.length <= 3;

  return (
    <div aria-label={ariaLabel ?? title}>
      <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
            {title}
          </h2>
          {description ? (
            <p className="mt-2 text-[15px] leading-relaxed text-[#667085]">{description}</p>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-3 self-stretch sm:self-end">
          {viewAllHref ? (
            <Link
              to={viewAllHref}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#22C55E] px-5 text-xs font-bold text-white shadow-sm transition hover:bg-[#16A34A] active:bg-[#15803D] sm:text-sm flex-1 sm:flex-none"
            >
              <span>{viewAllLabel}</span>
              <ArrowRight className="h-4 w-4 text-white" />
            </Link>
          ) : null}

          {showDesktopArrows ? (
            <div className="order-first hidden items-center gap-2 sm:flex">
              <button
                type="button"
                onClick={() => scrollByPage('prev')}
                disabled={!canPrev}
                aria-label={`Previous ${title}`}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E4E7EC] bg-white text-[#101828] shadow-sm transition-colors hover:border-[#FDEC00] hover:bg-[#FFF9E5] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollByPage('next')}
                disabled={!canNext}
                aria-label={`Next ${title}`}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E4E7EC] bg-white text-[#101828] shadow-sm transition-colors hover:border-[#FDEC00] hover:bg-[#FFF9E5] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {isThreeOrFewer ? (
        <div
          className={`mx-auto grid gap-5 pb-2 ${
            children.length === 1
              ? 'max-w-[360px] grid-cols-1'
              : children.length === 2
                ? 'max-w-[720px] grid-cols-1 sm:grid-cols-2'
                : 'max-w-[1080px] grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {children.map((child, idx) => (
            <div key={idx}>{child}</div>
          ))}
        </div>
      ) : (
        <div
          ref={trackRef}
          onScroll={updateScrollButtons}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              scrollByPage('next');
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              scrollByPage('prev');
            }
          }}
          className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2 focus:outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {children.map((child, idx) => (
            <div key={idx} className={itemClassName}>
              {child}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
