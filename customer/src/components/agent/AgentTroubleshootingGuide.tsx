import React, { useMemo, useState } from 'react';
import { BookOpen, Snowflake, Sun } from 'lucide-react';
import { EnterpriseBadge } from '@pathline/shared-ui';
import type { TroubleshootingGuideDto } from '../../types/agent';

interface AgentTroubleshootingGuideProps {
  guides: TroubleshootingGuideDto[];
  headerAction?: React.ReactNode;
}

export const AgentTroubleshootingGuide: React.FC<AgentTroubleshootingGuideProps> = ({
  guides,
  headerAction,
}) => {
  const [seasonFilter, setSeasonFilter] = useState<'ALL' | 'SUMMER' | 'WINTER'>('ALL');

  const visibleGuides = useMemo(() => {
    if (seasonFilter === 'ALL') return guides;
    return guides.filter((g) => g.season === seasonFilter || g.season === 'ALL');
  }, [guides, seasonFilter]);

  return (
    <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] pb-4">
        <div>
          <h3 className="flex items-center gap-2 font-heading text-base font-extrabold text-[#101828]">
            <BookOpen className="h-4 w-4 text-[#0F766E]" /> Quick Field Troubleshooting &amp;
            Seasonal Phlebotomy Guide
          </h3>
          <p className="text-xs text-[#667085]">
            Laboratory- and administrator-approved seasonal protocols and field checklists.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSeasonFilter('ALL')}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
              seasonFilter === 'ALL'
                ? 'bg-[#0F766E] text-white'
                : 'border border-[#E4E7EC] text-[#475467]'
            }`}
          >
            All Guidelines
          </button>
          <button
            type="button"
            onClick={() => setSeasonFilter('SUMMER')}
            className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
              seasonFilter === 'SUMMER'
                ? 'bg-[#FEF3C7] text-[#B45309]'
                : 'border border-[#E4E7EC] text-[#475467]'
            }`}
          >
            <Sun className="h-3.5 w-3.5" /> Summer SOPs
          </button>
          <button
            type="button"
            onClick={() => setSeasonFilter('WINTER')}
            className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
              seasonFilter === 'WINTER'
                ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                : 'border border-[#E4E7EC] text-[#475467]'
            }`}
          >
            <Snowflake className="h-3.5 w-3.5" /> Winter SOPs
          </button>
          {headerAction}
        </div>
      </div>

      {visibleGuides.length === 0 ? (
        <p className="py-8 text-center text-xs text-[#667085]">
          No published troubleshooting guides match this seasonal filter.
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleGuides.map((g) => (
            <div key={g.id} className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-heading text-sm font-extrabold text-[#101828]">{g.title}</h4>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-white px-2 py-0.5 text-[10px] font-bold text-[#667085]">
                      {g.category}
                    </span>
                    <EnterpriseBadge tone="success">
                      {g.approvalStatus ?? 'APPROVED'}
                    </EnterpriseBadge>
                  </div>
                </div>
                <EnterpriseBadge
                  tone={
                    g.season === 'SUMMER'
                      ? 'warning'
                      : g.season === 'WINTER'
                        ? 'info'
                        : 'neutral'
                  }
                >
                  {g.season}
                </EnterpriseBadge>
              </div>
              <p className="mt-2 text-xs text-[#475467]">{g.summary}</p>
              {g.steps.length > 0 ? (
                <ul className="mt-2.5 space-y-1 border-t border-[#E4E7EC] pt-2 text-[11px] text-[#344054]">
                  {g.steps.map((s) => (
                    <li key={s}>• {s}</li>
                  ))}
                </ul>
              ) : null}
              {g.updatedAt ? (
                <p className="mt-2 text-[10px] text-[#667085]">
                  Updated: {new Date(g.updatedAt).toLocaleDateString('en-IN')}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
