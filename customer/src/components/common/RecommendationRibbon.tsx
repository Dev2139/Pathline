import React from 'react';
import { Award, Flame, Sparkles } from 'lucide-react';

export type RecommendationTier = 'RECOMMENDED' | 'MOST_BOOKED' | 'BEST_CHOICE';

const TIER_CONFIG: Record<
  RecommendationTier,
  {
    label: string;
    icon: typeof Sparkles;
    bg: string;
    border: string;
    text: string;
    glow: string;
  }
> = {
  RECOMMENDED: {
    label: 'Recommended',
    icon: Sparkles,
    bg: 'bg-gradient-to-r from-[#111827] via-[#303030] to-[#111827]',
    border: 'border-[#D4AF37]',
    text: 'text-[#FFE082]',
    glow: 'shadow-[0_4px_14px_rgba(212,175,55,0.35)]',
  },
  MOST_BOOKED: {
    label: 'Most Booked',
    icon: Flame,
    bg: 'bg-gradient-to-r from-[#064E3B] via-[#047857] to-[#064E3B]',
    border: 'border-[#34D399]',
    text: 'text-[#ECFDF5]',
    glow: 'shadow-[0_4px_14px_rgba(52,211,153,0.32)]',
  },
  BEST_CHOICE: {
    label: 'Best Choice',
    icon: Award,
    bg: 'bg-gradient-to-r from-[#926B00] via-[#C99A06] to-[#926B00]',
    border: 'border-[#FFE082]',
    text: 'text-[#FFFBEB]',
    glow: 'shadow-[0_4px_14px_rgba(201,154,6,0.38)]',
  },
};

export const RecommendationRibbon: React.FC<{
  tier?: RecommendationTier | null;
  className?: string;
}> = ({ tier, className = '' }) => {
  if (!tier) return null;
  const cfg = TIER_CONFIG[tier];
  const Icon = cfg.icon;
  return (
    <div
      className={`pointer-events-none absolute left-0 top-0 z-20 h-[92px] w-[92px] overflow-hidden ${className}`}
      aria-label={cfg.label}
    >
      <div
        className={`absolute -left-[34px] top-[19px] flex w-[134px] -rotate-45 items-center justify-center gap-1 border-y py-[3px] text-[8.5px] font-extrabold uppercase tracking-[0.06em] ${cfg.bg} ${cfg.border} ${cfg.text} ${cfg.glow}`}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent motion-safe:animate-[shimmer_3.2s_infinite]"
        />
        <Icon className="relative z-10 h-2.5 w-2.5 shrink-0" />
        <span className="relative z-10 truncate">{cfg.label}</span>
      </div>
    </div>
  );
};
