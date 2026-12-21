import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BadgeCheck, Star } from 'lucide-react';
import { usePublicReviews } from '../../hooks/useMarketplace';
import type { PublicCustomerReview } from '../../types/marketplace';

const AVATAR_TONES = [
  'bg-[#FEF3C7] text-[#A16207]',
  'bg-[#FFFBEB] text-[#92400E] ring-1 ring-[#FDE68A]',
  'bg-[#E0F2FE] text-[#0369A1]',
  'bg-[#DCFCE7] text-[#15803D]',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
}

function ReviewCard({
  review,
  index,
  isDuplicate = false,
}: {
  review: PublicCustomerReview;
  index: number;
  isDuplicate?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const isLong = review.comment.length > 165;
  const displayComment =
    isLong && !expanded ? `${review.comment.slice(0, 162).trim()}...` : review.comment;
  const avatarTone = AVATAR_TONES[index % AVATAR_TONES.length] ?? AVATAR_TONES[0]!;

  return (
    <article
      aria-hidden={isDuplicate || undefined}
      className="flex h-[248px] w-[290px] shrink-0 flex-col justify-between rounded-[22px] border border-[#EFE6CC] bg-white p-5 shadow-[0_4px_18px_rgba(17,24,39,0.05)] transition-all duration-300 hover:-translate-y-1 hover:border-[#FFC700] hover:shadow-[0_16px_36px_rgba(17,24,39,0.10)] sm:h-[260px] sm:w-[390px] sm:p-6 lg:w-[420px]"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1" aria-label={`${review.rating} out of 5 stars`}>
            {Array.from({ length: 5 }).map((_, starIdx) => (
              <Star
                key={starIdx}
                className={`h-4 w-4 ${
                  starIdx < review.rating
                    ? 'fill-[#FACC15] text-[#F59E0B]'
                    : 'fill-[#E5E7EB] text-[#E5E7EB]'
                }`}
              />
            ))}
          </div>
          {review.verifiedBooking ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F0FDF4] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
              <BadgeCheck className="h-3.5 w-3.5" />
              Verified Booking
            </span>
          ) : null}
        </div>

        <blockquote className="mt-3.5 text-[15px] leading-[1.65] text-[#111827] sm:text-[16px]">
          &ldquo;{displayComment}&rdquo;
          {isLong && !isDuplicate ? (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="ml-1.5 text-xs font-bold text-[#A16207] underline hover:text-[#111827]"
            >
              {expanded ? 'Show less' : 'Read more'}
            </button>
          ) : null}
        </blockquote>
      </div>

      <div className="flex items-center gap-3 pt-2">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-heading text-xs font-bold ${avatarTone}`}
        >
          {getInitials(review.displayName)}
        </div>
        <div className="min-w-0">
          <p className="truncate font-heading text-[15px] font-semibold text-[#111827]">
            {review.displayName}
          </p>
          <p className="truncate text-xs text-[#64748B]">
            {review.city}, {review.state}
          </p>
        </div>
      </div>
    </article>
  );
}

const AUTO_SCROLL_PX_PER_SECOND = 40;

export function CustomerReviewsSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const { data, isLoading } = usePublicReviews();
  const [inViewport, setInViewport] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const holdUntil = useRef(0);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  const reviews = data?.reviews ?? [];
  const loops = reviews.length >= 4;

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInViewport(entry.isIntersecting);
      },
      { threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [reviews.length]);

  // Width of one full copy of the reviews (distance between a card and its duplicate).
  const period = () => {
    const el = trackRef.current;
    const first = el?.children[0] as HTMLElement | undefined;
    const twin = el?.children[reviews.length] as HTMLElement | undefined;
    return first && twin ? twin.offsetLeft - first.offsetLeft : 0;
  };

  // Jump by one copy when an edge is reached, so the row never runs out.
  const wrap = () => {
    const el = trackRef.current;
    const p = period();
    if (!el || p <= 0) return;
    const shift = el.scrollLeft >= p ? -p : el.scrollLeft <= 0 ? p : 0;
    if (!shift) return;
    el.scrollLeft += shift;
    if (drag.current) drag.current.left += shift;
  };

  useEffect(() => {
    if (!loops || !inViewport || hovered || focused) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    let last = performance.now();
    let pending = 0;
    const tick = (now: number) => {
      const el = trackRef.current;
      const dt = Math.min(now - last, 64);
      last = now;
      if (el && !drag.current && !document.hidden && now > holdUntil.current) {
        pending += (AUTO_SCROLL_PX_PER_SECOND * dt) / 1000;
        if (pending >= 1) {
          const step = Math.floor(pending);
          el.scrollLeft += step;
          pending -= step;
          wrap();
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [loops, inViewport, hovered, focused]);

  const nudge = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>('article');
    const step = (card?.offsetWidth ?? 400) + 24;
    const p = period();
    holdUntil.current = performance.now() + 1500;
    // Pre-wrap so the smooth scroll never crosses an edge mid-animation.
    if (p > 0 && direction === 1 && el.scrollLeft + step >= p) el.scrollLeft -= p;
    if (p > 0 && direction === -1 && el.scrollLeft - step <= 0) el.scrollLeft += p;
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  if (isLoading || reviews.length === 0) {
    return null;
  }

  return (
    <section
      ref={sectionRef}
      aria-label="Customer Reviews"
      className="overflow-hidden border-y border-[#F3DC9A]/60 bg-gradient-to-b from-white to-[#FFFCF2] py-10 sm:py-14"
    >
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-end justify-between gap-4 px-4 sm:px-6 lg:px-10">
        <div className="max-w-2xl">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#A16207]">
            Testimonials
          </p>
          <h2 className="mt-1 font-heading text-[26px] font-extrabold tracking-tight text-[#111827] sm:text-[32px]">
            What Our Customers Say
          </h2>
          <p className="mt-2 text-[15px] text-[#344054]">
            Real experiences from customers who have booked diagnostic tests through Pathline.
          </p>
        </div>
        {loops ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous reviews"
              onClick={() => nudge(-1)}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[#E7E5DF] bg-white text-[#101828] shadow-sm transition hover:border-[#FFC700] hover:bg-[#FFF6D6]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Next reviews"
              onClick={() => nudge(1)}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#101828] text-white shadow-sm transition hover:bg-[#1D2939]"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : null}
      </div>

      {!loops ? (
        <div className="mx-auto mt-8 grid max-w-[1360px] grid-cols-1 gap-5 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-3 lg:px-10">
          {reviews.map((rev, idx) => (
            <ReviewCard key={rev._id} review={rev} index={idx} />
          ))}
        </div>
      ) : (
        <div
          className="relative mt-8"
          onPointerEnter={(event) => {
            if (event.pointerType === 'mouse') setHovered(true);
          }}
          onPointerLeave={(event) => {
            if (event.pointerType === 'mouse') setHovered(false);
          }}
          onFocusCapture={() => setFocused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-[#FFFDF6] to-transparent sm:w-24"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-[#FFFDF6] to-transparent sm:w-24"
          />
          <div
            ref={trackRef}
            onScroll={wrap}
            onTouchStart={() => {
              holdUntil.current = performance.now() + 60_000;
            }}
            onTouchEnd={() => {
              holdUntil.current = performance.now() + 2000;
            }}
            onPointerDown={(event) => {
              if (event.pointerType !== 'mouse' || event.button !== 0) return;
              drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft, moved: false };
            }}
            onPointerMove={(event) => {
              const state = drag.current;
              if (!state) return;
              const dx = event.clientX - state.x;
              if (Math.abs(dx) > 4) state.moved = true;
              event.currentTarget.scrollLeft = state.left - dx;
            }}
            onPointerUp={() => {
              suppressClick.current = Boolean(drag.current?.moved);
              drag.current = null;
            }}
            onPointerLeave={() => {
              drag.current = null;
            }}
            onClickCapture={(event) => {
              if (!suppressClick.current) return;
              suppressClick.current = false;
              event.preventDefault();
              event.stopPropagation();
            }}
            className="flex cursor-grab select-none gap-6 overflow-x-auto px-4 py-2 [scrollbar-width:none] active:cursor-grabbing sm:px-6 lg:px-10 [&::-webkit-scrollbar]:hidden"
          >
            {[0, 1].map((copy) =>
              reviews.map((rev, idx) => (
                <ReviewCard
                  key={`${copy}-${rev._id}`}
                  review={rev}
                  index={idx}
                  isDuplicate={copy === 1}
                />
              )),
            )}
          </div>
        </div>
      )}
    </section>
  );
}
