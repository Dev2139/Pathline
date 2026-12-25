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
    border: 'border-[#D4AF37]/70',
    text: 'text-[#FFE082]',
    glow: 'shadow-[0_2px_10px_rgba(212,175,55,0.28)]',
  },
  MOST_BOOKED: {
    label: 'Most Booked',
    icon: Flame,
    bg: 'bg-gradient-to-r from-[#064E3B] via-[#047857] to-[#064E3B]',
    border: 'border-[#34D399]/60',
    text: 'text-[#ECFDF5]',
    glow: 'shadow-[0_2px_10px_rgba(52,211,153,0.25)]',
  },
  BEST_CHOICE: {
    label: 'Best Choice',
    icon: Award,
    bg: 'bg-gradient-to-r from-[#926B00] via-[#C99A06] to-[#926B00]',
    border: 'border-[#FFE082]/80',
    text: 'text-[#FFFBEB]',
    glow: 'shadow-[0_2px_10px_rgba(201,154,6,0.32)]',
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
    <span
      className={`relative inline-flex items-center gap-1 overflow-hidden rounded-bl-xl rounded-tr-2xl border-b border-l px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${cfg.bg} ${cfg.border} ${cfg.text} ${cfg.glow} ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent motion-safe:animate-[shimmer_3.2s_infinite]"
      />
      <Icon className="relative z-10 h-3 w-3 shrink-0" />
      <span className="relative z-10">{cfg.label}</span>
    </span>
  );
};
