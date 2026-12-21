import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  FileText,
  HelpCircle,
  PhoneCall,
  Printer,
  Search,
  Snowflake,
  Sun,
  X,
} from 'lucide-react';
import { EnterpriseBadge } from '@pathline/shared-ui';
import type { AgentDocumentsDto, AgentFaqDto, SopManualDto } from '../../types/agent';

export const SopDocumentsView: React.FC<{ documents: AgentDocumentsDto }> = ({ documents }) => {
  const [seasonFilter, setSeasonFilter] = useState<'ALL' | 'SUMMER' | 'WINTER'>('ALL');
  const [activeManual, setActiveManual] = useState<SopManualDto | null>(null);

  const visibleGuides = useMemo(() => {
    if (seasonFilter === 'ALL') return documents.guides;
    return documents.guides.filter((g) => g.season === seasonFilter || g.season === 'ALL');
  }, [documents.guides, seasonFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 font-heading text-xl font-extrabold text-[#101828]">
          <FileText className="h-5 w-5 text-[#0F766E]" /> Standard Operating Procedures (SOP) &amp;
          Manuals
        </h2>
        <p className="text-xs text-[#667085]">
          Official phlebotomy protocols, cold-chain preservation manuals, and QC policies.
        </p>
      </div>

      {/* SOP Manuals */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {documents.manuals.map((manual) => (
          <div
            key={manual.id}
            className="flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FEE2E2] text-[#DC2626]">
                <FileText className="h-5 w-5" />
              </span>
              <div>
                <EnterpriseBadge tone="neutral">{manual.category}</EnterpriseBadge>
                <h3 className="mt-1.5 font-heading text-base font-extrabold text-[#101828]">
                  {manual.title}
                </h3>
                <p className="mt-1 text-xs text-[#475467]">{manual.description}</p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#E4E7EC] pt-3">
              <span className="text-[11px] font-medium text-[#667085]">{manual.updatedAt}</span>
              <button
                type="button"
                onClick={() => setActiveManual(manual)}
                className="rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#115E59]"
              >
                Open SOP Manual
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Field Troubleshooting Guide */}
      <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] pb-4">
          <div>
            <h3 className="flex items-center gap-2 font-heading text-base font-extrabold text-[#101828]">
              <BookOpen className="h-4 w-4 text-[#0F766E]" /> Quick Field Troubleshooting Guide
            </h3>
            <p className="text-xs text-[#667085]">
              Filter guidelines by Summer or Winter temperature conditions.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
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
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleGuides.map((g) => (
            <div key={g.id} className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-heading text-sm font-extrabold text-[#101828]">{g.title}</h4>
                  <span className="inline-block mt-1 rounded bg-white px-2 py-0.5 text-[10px] font-bold text-[#667085]">
                    {g.category}
                  </span>
                </div>
                <EnterpriseBadge
                  tone={g.season === 'SUMMER' ? 'warning' : g.season === 'WINTER' ? 'info' : 'neutral'}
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
            </div>
          ))}
        </div>
      </section>

      {activeManual ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activeManual.title}
        >
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#E4E7EC] pb-3">
              <div>
                <EnterpriseBadge tone="info">{activeManual.category}</EnterpriseBadge>
                <h3 className="mt-1 font-heading text-lg font-extrabold text-[#101828]">
                  {activeManual.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveManual(null)}
                aria-label="Close"
                className="rounded-lg p-1 text-[#667085] hover:bg-[#F8FAFC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-3 text-xs text-[#475467]">{activeManual.description}</p>
            <ul className="mt-4 space-y-2 rounded-xl bg-[#F8FAFC] p-4 text-xs text-[#101828]">
              {activeManual.highlights.map((h, i) => (
                <li key={h} className="font-medium">
                  {i + 1}. {h}
                </li>
              ))}
            </ul>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] px-4 py-2 text-xs font-bold text-[#344054]"
              >
                <Printer className="h-3.5 w-3.5" /> Print Sheet
              </button>
              <button
                type="button"
                onClick={() => setActiveManual(null)}
                className="rounded-xl bg-[#101828] px-4 py-2 text-xs font-extrabold text-[#FFCC00]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export const AgentFaqView: React.FC<{
  faqData: AgentFaqDto;
  onNavigateSection: (section: string) => void;
}> = ({ faqData, onNavigateSection }) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All Questions');
  const [openId, setOpenId] = useState<string>(faqData.faqs[0]?.id ?? '');

  const categories = useMemo(
    () => ['All Questions', ...Array.from(new Set(faqData.faqs.map((f) => f.category)))],
    [faqData.faqs],
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return faqData.faqs.filter((f) => {
      if (category !== 'All Questions' && f.category !== category) return false;
      if (!q) return true;
      return `${f.question} ${f.answer} ${f.category}`.toLowerCase().includes(q);
    });
  }, [faqData.faqs, category, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-heading text-xl font-extrabold text-[#101828]">
            <HelpCircle className="h-5 w-5 text-[#0F766E]" /> Phlebotomist Field Guide &amp; FAQs
          </h2>
          <p className="text-xs text-[#667085]">
            Vacuum tube color codes, payout cycles, cold-chain protocols, and emergency guidance.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateSection('support')}
          className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-extrabold text-[#101828] hover:border-[#FFCC00]"
        >
          Open Live Support Desk →
        </button>
      </div>

      {/* Search & Category Pills */}
      <div className="space-y-3 rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#98A2B3]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Type keywords e.g. payment, sample, fasting, barcode, cancellation..."
            className="w-full rounded-xl border border-[#D0D5DD] py-2.5 pl-9 pr-3 text-xs text-[#101828]"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                category === cat
                  ? 'bg-[#101828] text-[#FFCC00]'
                  : 'border border-[#E4E7EC] bg-[#F8FAFC] text-[#475467]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          {visible.map((faq) => {
            const open = openId === faq.id;
            return (
              <div
                key={faq.id}
                className="rounded-2xl border border-[#E4E7EC] bg-white shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setOpenId(open ? '' : faq.id)}
                  className="flex w-full items-center justify-between gap-3 p-4 text-left"
                >
                  <span className="text-sm font-extrabold text-[#101828]">{faq.question}</span>
                  {open ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-[#667085]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-[#667085]" />
                  )}
                </button>
                {open ? (
                  <div className="border-t border-[#E4E7EC] px-4 pb-4 pt-3 text-xs leading-relaxed text-[#475467]">
                    {faq.answer}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl bg-gradient-to-br from-[#0F766E] to-[#115E59] p-5 text-white shadow-sm">
            <h3 className="flex items-center gap-2 font-heading text-base font-extrabold">
              <PhoneCall className="h-4 w-4 text-[#FFCC00]" /> Need Urgent Assistance?
            </h3>
            <p className="mt-1 text-xs text-white/85">{faqData.helplineLabel}</p>
            <a
              href={`tel:${faqData.helplinePhone.replace(/\s+/g, '')}`}
              className="mt-4 block rounded-xl bg-white py-2.5 text-center text-xs font-extrabold text-[#101828]"
            >
              Call: {faqData.helplinePhone}
            </a>
            <button
              type="button"
              onClick={() => onNavigateSection('support')}
              className="mt-2 block w-full rounded-xl bg-[#22C55E] py-2.5 text-center text-xs font-extrabold text-white"
            >
              Submit Priority Desk Message
            </button>
          </div>

          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm text-xs">
            <h4 className="font-heading text-sm font-extrabold text-[#101828]">
              Important Resources
            </h4>
            <div className="mt-3 space-y-2 font-semibold text-[#344054]">
              <button
                type="button"
                onClick={() => onNavigateSection('documents')}
                className="flex w-full items-center justify-between rounded-lg p-2 hover:bg-[#F8FAFC]"
              >
                <span>Clinical SOP Manuals</span>
                <span>→</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection('awards')}
                className="flex w-full items-center justify-between rounded-lg p-2 hover:bg-[#F8FAFC]"
              >
                <span>3-Tier Milestone Targets</span>
                <span>→</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection('earnings')}
                className="flex w-full items-center justify-between rounded-lg p-2 hover:bg-[#F8FAFC]"
              >
                <span>Request Wallet Payout</span>
                <span>→</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection('profile')}
                className="flex w-full items-center justify-between rounded-lg p-2 hover:bg-[#F8FAFC]"
              >
                <span>Serviceable Pincodes</span>
                <span>→</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
