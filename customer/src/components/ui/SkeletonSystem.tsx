import React from 'react';
import { cn } from '@pathline/shared-ui';

const SHIMMER =
  'animate-pulse motion-reduce:animate-none bg-gradient-to-r from-[#EEF2F6] via-[#F8FAFC] to-[#EEF2F6] rounded-lg';

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className }) => (
  <div aria-hidden="true" className={cn(SHIMMER, className)} />
);

export const SkeletonCardGrid: React.FC<{
  count?: number;
  cols?: string;
  cardHeight?: string;
  label?: string;
}> = ({
  count = 4,
  cols = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
  cardHeight = 'h-48',
  label = 'Loading content',
}) => (
  <div role="status" aria-busy="true" aria-label={label} className={cn('grid gap-4', cols)}>
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        className={cn(
          'flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-white p-5',
          cardHeight,
        )}
      >
        <div className="space-y-2.5">
          <SkeletonBlock className="h-9 w-9 rounded-xl" />
          <SkeletonBlock className="h-4 w-3/4" />
          <SkeletonBlock className="h-3 w-full" />
          <SkeletonBlock className="h-3 w-2/3" />
        </div>
        <div className="flex items-center justify-between pt-3">
          <SkeletonBlock className="h-5 w-20" />
          <SkeletonBlock className="h-8 w-24 rounded-xl" />
        </div>
      </div>
    ))}
    <span className="sr-only">{label}...</span>
  </div>
);

export const SkeletonCalculatorCarousel: React.FC = () => (
  <div role="status" aria-busy="true" aria-label="Loading health calculators" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
    {Array.from({ length: 4 }).map((_, i) => (
      <div key={i} className="h-52 rounded-2xl border border-[#E4E7EC] bg-white p-5">
        <SkeletonBlock className="h-11 w-11 rounded-2xl" />
        <SkeletonBlock className="mt-4 h-5 w-2/3" />
        <SkeletonBlock className="mt-2 h-3 w-full" />
        <SkeletonBlock className="mt-1.5 h-3 w-4/5" />
        <SkeletonBlock className="mt-5 h-4 w-24" />
      </div>
    ))}
  </div>
);

export const SkeletonJobCards: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div role="status" aria-busy="true" aria-label="Loading job openings" className="grid gap-4 md:grid-cols-2">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
        <div className="flex items-center justify-between gap-2">
          <SkeletonBlock className="h-5 w-36 rounded-full" />
          <SkeletonBlock className="h-4 w-20" />
        </div>
        <SkeletonBlock className="mt-3 h-6 w-3/4" />
        <SkeletonBlock className="mt-2 h-3.5 w-1/2" />
        <SkeletonBlock className="mt-3 h-3 w-full" />
        <SkeletonBlock className="mt-1.5 h-3 w-5/6" />
        <div className="mt-4 flex gap-2">
          <SkeletonBlock className="h-10 w-28 rounded-xl" />
          <SkeletonBlock className="h-10 w-28 rounded-xl" />
        </div>
      </div>
    ))}
  </div>
);

export const SkeletonPageShell: React.FC<{ label?: string }> = ({ label = 'Loading page' }) => (
  <div
    role="status"
    aria-busy="true"
    aria-label={label}
    className="mx-auto max-w-[1320px] space-y-6 px-4 py-10 sm:px-6 lg:px-10"
  >
    <div className="space-y-3">
      <SkeletonBlock className="h-4 w-32 rounded-full" />
      <SkeletonBlock className="h-9 w-2/3 max-w-xl" />
      <SkeletonBlock className="h-4 w-1/2 max-w-md" />
    </div>
    <SkeletonCardGrid count={4} cols="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" cardHeight="h-44" />
    <span className="sr-only">{label}...</span>
  </div>
);

export const SkeletonKpiRow: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div role="status" aria-busy="true" aria-label="Loading metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
        <SkeletonBlock className="h-3 w-24" />
        <SkeletonBlock className="mt-3 h-8 w-20" />
        <SkeletonBlock className="mt-2 h-3 w-32" />
      </div>
    ))}
  </div>
);

export const SkeletonTable: React.FC<{ rows?: number; cols?: number }> = ({ rows = 5, cols = 5 }) => (
  <div role="status" aria-busy="true" aria-label="Loading table" className="overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white">
    <div className="grid gap-3 border-b border-[#E4E7EC] bg-[#F8FAFC] p-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {Array.from({ length: cols }).map((_, i) => (
        <SkeletonBlock key={i} className="h-3.5 w-3/4" />
      ))}
    </div>
    <div className="divide-y divide-[#F2F4F7]">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="grid gap-3 p-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }).map((_, c) => (
            <SkeletonBlock key={c} className="h-4 w-full" />
          ))}
        </div>
      ))}
    </div>
  </div>
);
