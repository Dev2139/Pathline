import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileText,
  Globe,
  Save,
  Search,
  Send,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { RichTextEditor, sanitizeRichHtml } from '../../components/catalog/RichTextEditor.js';

interface PolicyItem {
  slug: string;
  title: string;
  category: string;
  audience: string;
  scope: string;
  version: string;
  status: 'PUBLISHED' | 'DRAFT';
  effectiveDate: string;
  html: string;
}

const DEFAULT_POLICIES: PolicyItem[] = [
  { slug: 'privacy-policy', title: 'Privacy Policy', category: 'Legal', audience: 'All Users', scope: 'GLOBAL', version: 'v2.0', status: 'PUBLISHED', effectiveDate: '2026-01-01', html: '<h2>Privacy Policy</h2><p>Pathline Diagnostic protects patient and partner data strictly in accordance with applicable Indian healthcare and data protection regulations.</p>' },
  { slug: 'terms-and-conditions', title: 'Terms & Conditions', category: 'Legal', audience: 'Customers', scope: 'GLOBAL', version: 'v2.0', status: 'PUBLISHED', effectiveDate: '2026-01-01', html: '<h2>Terms &amp; Conditions</h2><p>Diagnostic bookings, doorstep sample collection, and digital report access are governed by these terms.</p>' },
  { slug: 'refund-policy', title: 'Refund Policy', category: 'Commercial', audience: 'Customers', scope: 'GLOBAL', version: 'v1.4', status: 'PUBLISHED', effectiveDate: '2026-01-01', html: '<h2>Refund Policy</h2><p>Eligible refunds for cancelled bookings are processed to the original payment method as per policy timelines.</p>' },
  { slug: 'cancellation-policy', title: 'Cancellation Policy', category: 'Operations', audience: 'Customers', scope: 'GLOBAL', version: 'v1.2', status: 'PUBLISHED', effectiveDate: '2026-01-01', html: '<h2>Cancellation Policy</h2><p>Appointments may be cancelled or rescheduled prior to sample collection.</p>' },
  { slug: 'cookie-policy', title: 'Cookie Policy', category: 'Legal', audience: 'All Users', scope: 'GLOBAL', version: 'v1.0', status: 'PUBLISHED', effectiveDate: '2026-01-01', html: '<h2>Cookie Policy</h2><p>Essential cookies maintain secure authentication sessions and user location preferences.</p>' },
  { slug: 'phlebo-portal-policy', title: 'Phlebotomist & Rewards Policy', category: 'Partner', audience: 'Collection Partners', scope: 'GLOBAL', version: 'v1.1', status: 'PUBLISHED', effectiveDate: '2026-01-01', html: '<h2>Collection Partner &amp; Rewards Policy</h2><p>Sample custody, pickup/drop OTP verification, and payout milestones for certified phlebotomists.</p>' },
  { slug: 'sample-collection-policy', title: 'Sample Collection Policy', category: 'Clinical', audience: 'All Users', scope: 'GLOBAL', version: 'v1.0', status: 'DRAFT', effectiveDate: '2026-01-01', html: '<h2>Sample Collection Policy</h2><p>Cold-chain integrity, barcoded vial custody, and patient verification protocols.</p>' },
  { slug: 'grievance-redressal-policy', title: 'Grievance Redressal Policy', category: 'Compliance', audience: 'All Users', scope: 'GLOBAL', version: 'v1.0', status: 'PUBLISHED', effectiveDate: '2026-01-01', html: '<h2>Grievance Redressal</h2><p>Contact our Grievance Officer for formal complaints regarding diagnostic services or data handling.</p>' },
];

const LOCAL_CMS_KEY = 'pathline_policy_cms_drafts_v1';

function loadPolicies(): PolicyItem[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_CMS_KEY);
    if (!raw) return DEFAULT_POLICIES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_POLICIES;
  } catch {
    return DEFAULT_POLICIES;
  }
}

export const PolicyPagesCmsPage: React.FC = () => {
  const [policies, setPolicies] = useState<PolicyItem[]>(loadPolicies);
  const [selectedSlug, setSelectedSlug] = useState(DEFAULT_POLICIES[0]!.slug);
  const [search, setSearch] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);

  const selected = policies.find((p) => p.slug === selectedSlug) ?? policies[0]!;
  const [draftTitle, setDraftTitle] = useState(selected.title);
  const [draftScope, setDraftScope] = useState(selected.scope);
  const [draftDate, setDraftDate] = useState(selected.effectiveDate);
  const [draftHtml, setDraftHtml] = useState(selected.html);

  const selectPolicy = (item: PolicyItem) => {
    setSelectedSlug(item.slug);
    setDraftTitle(item.title);
    setDraftScope(item.scope);
    setDraftDate(item.effectiveDate);
    setDraftHtml(item.html);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return policies;
    return policies.filter(
      (p) => p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q),
    );
  }, [policies, search]);

  const persist = (status: 'DRAFT' | 'PUBLISHED') => {
    const sanitized = sanitizeRichHtml(draftHtml);
    const next = policies.map((p) =>
      p.slug === selected.slug
        ? {
            ...p,
            title: draftTitle.trim() || p.title,
            scope: draftScope,
            effectiveDate: draftDate,
            html: sanitized,
            status,
            version:
              status === 'PUBLISHED'
                ? `v${(Number.parseFloat(p.version.replace('v', '')) + 0.1).toFixed(1)}`
                : p.version,
          }
        : p,
    );
    setPolicies(next);
    try {
      window.localStorage.setItem(LOCAL_CMS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    toast.success(status === 'PUBLISHED' ? 'Policy published cleanly.' : 'Policy draft saved.');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#101828]">
          Policy Pages &amp; Compliance CMS
        </h1>
        <p className="text-xs text-[#667085]">
          Create, manage, format and publish official Pathline policies across customer and collection partner territories.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Policy Navigation Sidebar */}
        <aside className="space-y-3 rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm lg:col-span-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search policies..."
              className="h-9 w-full rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] pl-8 pr-2.5 text-xs"
            />
          </div>
          <div className="max-h-[540px] space-y-1.5 overflow-y-auto">
            {filtered.map((item) => {
              const active = item.slug === selected.slug;
              return (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => selectPolicy(item)}
                  className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                    active
                      ? 'border-[#059669] bg-[#ECFDF5] shadow-xs'
                      : 'border-[#F1F5F9] bg-white hover:border-[#FDE68A] hover:bg-[#FFFDF5]'
                  }`}
                >
                  <FileText className={`mt-0.5 h-4 w-4 shrink-0 ${active ? 'text-[#047857]' : 'text-[#A16207]'}`} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-[#101828]">{item.title}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10.5px] text-[#667085]">
                      <span>{item.version}</span>
                      <span>•</span>
                      <span>{item.scope}</span>
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-bold ${
                      item.status === 'PUBLISHED'
                        ? 'bg-[#DCFCE7] text-[#047857]'
                        : 'bg-[#FEF3C7] text-[#B45309]'
                    }`}
                  >
                    {item.status}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Rich-Text Policy Editor */}
        <section className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-8">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-xs font-semibold text-[#344054] sm:col-span-2">
              Policy Title
              <input
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-sm font-bold text-[#101828]"
              />
            </label>
            <label className="block text-xs font-semibold text-[#344054]">
              Geographic Scope
              <select
                value={draftScope}
                onChange={(e) => setDraftScope(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#E4E7EC] bg-white px-2.5 text-xs"
              >
                <option value="GLOBAL">Global Default</option>
                <option value="Gujarat">Gujarat</option>
                <option value="Uttarakhand">Uttarakhand</option>
                <option value="Maharashtra">Maharashtra</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#667085]">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 font-bold text-[#1D4ED8]">
              <Globe className="h-3 w-3" /> /{selected.slug}
            </span>
            <span>Version: <strong>{selected.version}</strong></span>
            <label className="inline-flex items-center gap-1.5">
              Effective:
              <input
                type="date"
                value={draftDate}
                onChange={(e) => setDraftDate(e.target.value)}
                className="rounded-md border border-[#E4E7EC] px-2 py-0.5 text-[11px]"
              />
            </label>
          </div>

          <RichTextEditor
            key={selected.slug}
            value={draftHtml}
            onChange={setDraftHtml}
            placeholder="Write or format official Pathline policy content..."
          />

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E4E7EC] pt-4">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-4 text-xs font-bold text-[#344054] hover:bg-[#F8FAFC]"
            >
              <Eye className="h-3.5 w-3.5" /> Preview
            </button>
            <button
              type="button"
              onClick={() => persist('DRAFT')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 text-xs font-bold text-[#946200] hover:bg-[#FFF4C2]"
            >
              <Save className="h-3.5 w-3.5" /> Save Draft
            </button>
            <button
              type="button"
              onClick={() => persist('PUBLISHED')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#047857] px-5 text-xs font-bold text-white shadow-sm hover:bg-[#065F46]"
            >
              <Send className="h-3.5 w-3.5" /> Publish Policy
            </button>
          </div>
        </section>
      </div>

      {previewOpen ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-3">
              <div>
                <h2 className="font-heading text-lg font-extrabold text-[#101828]">{draftTitle}</h2>
                <p className="text-[11px] text-[#667085]">
                  Scope: {draftScope} • Effective: {draftDate} • {selected.version}
                </p>
              </div>
              <button type="button" onClick={() => setPreviewOpen(false)} className="rounded-lg p-1.5 hover:bg-[#F2F4F7]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div
              className="prose prose-sm mt-4 max-w-none text-[#344054]"
              dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(draftHtml) }}
            />
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#047857] px-4 text-xs font-bold text-white"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Close Preview
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
