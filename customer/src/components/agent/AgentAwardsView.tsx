import React from 'react';
import { Award, CheckCircle2, Gift, Sparkles, TrendingUp } from 'lucide-react';
import { EnterpriseBadge } from '@pathline/shared-ui';
import { formatInr } from '../../services/agentPortalService';
import type { AgentAwardsDto, TroubleshootingGuideDto } from '../../types/agent';
import { AgentTroubleshootingGuide } from './AgentTroubleshootingGuide';

interface AgentAwardsViewProps {
  awards: AgentAwardsDto;
  guides: TroubleshootingGuideDto[];
  onNavigateSection: (section: string) => void;
}

export const TIER_STYLES = {
  GOLD_CHAMPION: {
    card: 'border-[#FDE68A] bg-gradient-to-b from-[#FFFBEB] to-white',
    badgeBg: 'bg-[#FDEC00] text-[#101828]',
    bar: 'bg-[#D97706]',
  },
  SILVER_SPECIALIST: {
    card: 'border-[#CBD5E1] bg-gradient-to-b from-[#F8FAFC] to-white',
    badgeBg: 'bg-[#334155] text-white',
    bar: 'bg-[#0F766E]',
  },
  BUSINESS_CATALYST: {
    card: 'border-[#FED7AA] bg-gradient-to-b from-[#FFF7ED] to-white',
    badgeBg: 'bg-[#9A3412] text-white',
    bar: 'bg-[#EA580C]',
  },
} as const;

export const AgentAwardsView: React.FC<AgentAwardsViewProps> = ({
  awards,
  guides,
  onNavigateSection,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-heading text-xl font-extrabold text-[#101828]">
            <Award className="h-5 w-5 text-[#D97706]" /> Phlebotomist Awards, Insurance &amp;
            Seasonal SOPs
          </h2>
          <p className="text-xs text-[#667085]">
            Track your administrator-configured milestone progress, earned recognition awards, and
            approved seasonal protocols.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateSection('earnings')}
          className="rounded-xl border border-[#BBF7D0] bg-[#ECFDF5] px-4 py-2 text-xs font-extrabold text-[#047857]"
        >
          Wallet: {formatInr(awards.walletBalancePaise)}
        </button>
      </div>

      {/* 3-Tier Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {awards.tiers.map((tier) => {
          const style = TIER_STYLES[tier.key];
          const remaining = tier.remaining ?? Math.max(0, tier.target - tier.current);
          const unlocked = tier.unlocked ?? tier.current >= tier.target;
          return (
            <section
              key={tier.key}
              className={`flex flex-col justify-between rounded-2xl border p-5 shadow-sm ${style.card}`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold ${style.badgeBg}`}
                  >
                    <Sparkles className="h-3 w-3" /> {tier.badge}
                  </span>
                  <EnterpriseBadge tone={unlocked ? 'success' : 'neutral'}>
                    {unlocked ? 'UNLOCKED' : `${tier.progressPercent}%`}
                  </EnterpriseBadge>
                </div>

                <h3 className="mt-3 font-heading text-lg font-extrabold text-[#101828]">
                  {tier.title}
                </h3>
                <p className="text-xs text-[#667085]">{tier.subtitle}</p>

                <div className="mt-4 rounded-xl border border-[#E4E7EC] bg-white p-3">
                  <div className="flex items-center justify-between text-xs font-bold text-[#101828]">
                    <span>{tier.windowLabel}:</span>
                    <span className="tabular-nums text-[#0F766E]">
                      {tier.current} / {tier.target} {tier.unitLabel}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E4E7EC]">
                    <div
                      className={`h-full rounded-full ${style.bar}`}
                      style={{ width: `${Math.max(2, tier.progressPercent)}%` }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-[#667085]">
                    <span>{tier.progressPercent}% complete</span>
                    <span>{remaining === 0 ? 'Target met' : `${remaining} remaining`}</span>
                  </div>
                </div>

                {tier.eligibilitySummary ? (
                  <p className="mt-3 rounded-lg bg-[#F8FAFC] px-2.5 py-2 text-[11px] font-medium text-[#475467]">
                    {tier.eligibilitySummary}
                  </p>
                ) : null}

                <ul className="mt-3 space-y-2 text-xs text-[#344054]">
                  {tier.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="mt-4 border-t border-[#E4E7EC] pt-3 text-center text-xs font-bold text-[#667085]">
                {tier.ctaHint}
              </p>
            </section>
          );
        })}
      </div>

      {/* Personal Recognition Awards */}
      <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        <h3 className="flex items-center gap-2 font-heading text-base font-extrabold text-[#101828]">
          <Gift className="h-4 w-4 text-[#0F766E]" /> Personal Recognition Awards &amp; Bonuses
        </h3>
        {awards.personalRewards.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#667085]">
            No personal awards issued yet. Keep completing qualifying deliveries to unlock bonus
            recognition credits!
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[#E4E7EC]">
            {awards.personalRewards.map((rw) => (
              <div
                key={rw._id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-[#101828]">{rw.entryCode}</span> •{' '}
                  <span className="font-semibold">{rw.reason}</span>
                  <span className="ml-2 text-[11px] text-[#667085]">
                    {new Date(rw.createdAt).toLocaleDateString('en-IN')}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <EnterpriseBadge tone="yellow">{rw.type}</EnterpriseBadge>
                  <EnterpriseBadge tone="success">{rw.status ?? 'ISSUED'}</EnterpriseBadge>
                  <span className="font-extrabold text-[#15803D]">
                    +{formatInr(rw.amountPaise)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Shared Seasonal Troubleshooting Guide */}
      <AgentTroubleshootingGuide
        guides={guides}
        headerAction={
          <button
            type="button"
            onClick={() => onNavigateSection('documents')}
            className="inline-flex items-center gap-1 rounded-xl border border-[#E4E7EC] px-3 py-1.5 text-xs font-extrabold text-[#0F766E] hover:border-[#FDEC00]"
          >
            <TrendingUp className="h-3.5 w-3.5" /> SOP Manuals →
          </button>
        }
      />
    </div>
  );
};
