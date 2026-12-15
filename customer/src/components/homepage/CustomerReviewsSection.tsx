import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { BadgeCheck, Pause, Play, Star } from 'lucide-react';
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
      className="flex h-[248px] w-[290px] shrink-0 flex-col justify-between rounded-[22px] border border-[#F3DC9A] bg-[#FFFCF2] p-5 shadow-[0_2px_10px_rgba(17,24,39,0.04)] transition-all hover:border-[#FACC15] sm:h-[260px] sm:w-[390px] sm:p-6 lg:w-[420px]"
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

export function CustomerReviewsSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const { data, isLoading } = usePublicReviews();
  const [userPaused, setUserPaused] = useState(false);
  const [inViewport, setInViewport] = useState(true);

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
  }, []);

  const reviews = data?.reviews ?? [];
  const aggregate = data?.aggregate;

  const { topRow, bottomRow } = useMemo(() => {
    const half = Math.ceil(reviews.length / 2);
    return {
      topRow: reviews.slice(0, half),
      bottomRow: reviews.slice(half),
    };
  }, [reviews]);

  if (isLoading || reviews.length === 0) {
    return null;
  }

  const isPaused = userPaused || !inViewport;
  const topDuration = `${Math.max(topRow.length * 16, 45)}s`;
  const bottomDuration = `${Math.max(bottomRow.length * 17, 48)}s`;

  return (
    <section
      ref={sectionRef}
      aria-label="Customer Reviews"
      className="overflow-hidden border-y border-[#F3DC9A]/60 bg-white py-7 sm:py-8"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#111827] sm:text-[32px]">
              What Our Customers Say
            </h2>
            <p className="mt-2 text-[15px] text-[#344054]">
              Real experiences from customers who have booked diagnostic tests through Pathline.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {aggregate && aggregate.totalCount > 0 ? (
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111827]">
                <Star className="h-4 w-4 fill-[#FACC15] text-[#F59E0B]" />
                <span>
                  {aggregate.averageRating} / 5 ({aggregate.totalCount} verified reviews)
                </span>
              </div>
            ) : null}

            {reviews.length >= 4 ? (
              <button
                type="button"
                onClick={() => setUserPaused((v) => !v)}
                aria-pressed={userPaused}
                aria-label={userPaused ? 'Play customer reviews scroll' : 'Pause customer reviews scroll'}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3.5 text-xs font-semibold text-[#111827] transition-colors hover:border-[#FACC15] hover:bg-[#FEF3C7]"
              >
                {userPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                <span>{userPaused ? 'Resume' : 'Pause'}</span>
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Insufficient reviews (<4): clean static grid */}
      {reviews.length < 4 ? (
        <div className="mx-auto mt-8 grid max-w-[1360px] grid-cols-1 gap-5 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-3 lg:px-10">
          {reviews.map((rev, idx) => (
            <ReviewCard key={rev._id} review={rev} index={idx} />
          ))}
        </div>
      ) : (
        <div
          className={`pathline-marquee-wrapper relative mt-8 space-y-5 ${
            isPaused ? 'pathline-marquee-paused' : ''
          }`}
          onTouchStart={() => setUserPaused(true)}
        >
          {/* Soft left & right edge-fade overlays matching #FFFBEB background */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-[#FFFBEB] to-transparent sm:w-20 lg:w-28"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-[#FFFBEB] to-transparent sm:w-20 lg:w-28"
          />

          {/* Top Row: Right to Left */}
          <div className="overflow-hidden">
            <div
              className="pathline-track-rtl flex w-max gap-5 sm:gap-6"
              style={{ '--marquee-duration': topDuration } as CSSProperties}
            >
              {topRow.map((rev, idx) => (
                <ReviewCard key={`top-a-${rev._id}`} review={rev} index={idx} />
              ))}
              {topRow.map((rev, idx) => (
                <ReviewCard key={`top-b-${rev._id}`} review={rev} index={idx} isDuplicate />
              ))}
            </div>
          </div>

          {/* Bottom Row (>=8 distinct reviews): Left to Right */}
          {reviews.length >= 8 && bottomRow.length > 0 ? (
            <div className="hidden overflow-hidden sm:block">
              <div
                className="pathline-track-ltr flex w-max gap-5 sm:gap-6"
                style={{ '--marquee-duration': bottomDuration } as CSSProperties}
              >
                {bottomRow.map((rev, idx) => (
                  <ReviewCard key={`bot-a-${rev._id}`} review={rev} index={idx + 3} />
                ))}
                {bottomRow.map((rev, idx) => (
                  <ReviewCard key={`bot-b-${rev._id}`} review={rev} index={idx + 3} isDuplicate />
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
