import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Loader2,
  Save,
  Search,
  Send,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { RichTextEditor, sanitizeRichHtml } from '../../components/catalog/RichTextEditor.js';

interface PolicyItem {
  id?: string;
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

const getApiBase = () => {
  const configured = (
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL ??
    ''
  ).trim();
  if (configured) return configured;
  if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    return 'http://localhost:5000/api/v1';
  }
  return 'https://pathline-five.vercel.app/api/v1';
};

async function policyRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const token =
    typeof window !== 'undefined'
      ? window.localStorage.getItem('pathline_customer_access_token') ||
        window.sessionStorage.getItem('pathline_customer_access_token')
      : null;
  const resp = await fetch(`${getApiBase()}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const json = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(json?.error?.message || json?.message || `Request failed (${resp.status})`);
  }
  return (json?.data ?? json) as T;
}

const FALLBACK_POLICIES: PolicyItem[] = [
  {
    slug: 'privacy-policy',
    title: 'Privacy Policy',
    category: 'Legal',
    audience: 'All Users',
    scope: 'GLOBAL',
    version: 'v1.0',
    status: 'PUBLISHED',
    effectiveDate: '2026-01-01',
    html: '<h2>Privacy Policy</h2><p>Loading official Privacy Policy from database...</p>',
  },
];

export const PolicyPagesCmsPage: React.FC = () => {
  const qc = useQueryClient();
  const policiesQ = useQuery({
    queryKey: ['admin', 'policies'],
    queryFn: () => policyRequest<PolicyItem[]>('/admin/policies'),
    staleTime: 5 * 60_000,
    placeholderData: (prev) => prev,
  });
  const [policies, setPolicies] = useState<PolicyItem[]>(() => policiesQ.data ?? []);
  const [loading, setLoading] = useState(() => !policiesQ.data);
  const [saving, setSaving] = useState<'DRAFT' | 'PUBLISHED' | null>(null);
  const [selectedSlug, setSelectedSlug] = useState('privacy-policy');
  const [search, setSearch] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const hydratedOnceRef = useRef(false);

  const selected = useMemo(
    () => policies.find((p) => p.slug === selectedSlug) ?? policies[0] ?? FALLBACK_POLICIES[0]!,
    [policies, selectedSlug],
  );

  const [draftTitle, setDraftTitle] = useState('');
  const [draftScope, setDraftScope] = useState('GLOBAL');
  const [draftDate, setDraftDate] = useState('2026-01-01');
  const [draftHtml, setDraftHtml] = useState('');

  const hydrateDraft = (item: PolicyItem) => {
    setSelectedSlug(item.slug);
    setDraftTitle(item.title);
    setDraftScope(item.scope || 'GLOBAL');
    setDraftDate(item.effectiveDate || '2026-01-01');
    setDraftHtml(item.html || '');
  };

  useEffect(() => {
    if (policiesQ.data && policiesQ.data.length > 0 && !hydratedOnceRef.current) {
      hydratedOnceRef.current = true;
      setPolicies(policiesQ.data);
      hydrateDraft(policiesQ.data.find((p) => p.slug === 'privacy-policy') ?? policiesQ.data[0]!);
      setLoading(false);
    } else if (policiesQ.isError && !hydratedOnceRef.current) {
      hydratedOnceRef.current = true;
      toast.error(
        policiesQ.error instanceof Error
          ? policiesQ.error.message
          : 'Failed to load policies from server.',
      );
      setPolicies(FALLBACK_POLICIES);
      hydrateDraft(FALLBACK_POLICIES[0]!);
      setLoading(false);
    } else if (!policiesQ.isLoading && !policiesQ.data && !hydratedOnceRef.current) {
      setLoading(false);
    }
    void qc;
  }, [policiesQ.data, policiesQ.isError, policiesQ.isLoading, policiesQ.error, qc]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return policies;
    return policies.filter(
      (p) => p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q),
    );
  }, [policies, search]);

  const persist = async (status: 'DRAFT' | 'PUBLISHED') => {
    if (!selected?.slug) return;
    setSaving(status);
    try {
      const sanitized = sanitizeRichHtml(draftHtml);
      const updated = await policyRequest<PolicyItem>(`/admin/policies/${selected.slug}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: draftTitle.trim() || selected.title,
          scope: draftScope,
          category: selected.category,
          audience: selected.audience,
          effectiveDate: draftDate,
          html: sanitized,
          status,
        }),
      });
      setPolicies((prev) =>
        prev.map((p) => (p.slug === selected.slug ? { ...p, ...updated } : p)),
      );
      setDraftTitle(updated.title);
      setDraftScope(updated.scope);
      setDraftDate(updated.effectiveDate);
      setDraftHtml(updated.html);
      toast.success(
        status === 'PUBLISHED'
          ? `Policy "${updated.title}" published (${updated.version}) to MongoDB.`
          : `Policy draft saved (${updated.version}).`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save policy.');
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#101828]">
          Policy Pages &amp; Compliance CMS
        </h1>
        <p className="text-xs text-[#667085]">
          Create, manage, format and publish official Pathline policies synced directly with MongoDB across customer and collection partner pages.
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

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-[#667085]">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading official policies...
            </div>
          ) : (
            <div className="max-h-[560px] space-y-1.5 overflow-y-auto">
              {filtered.map((item) => {
                const active = item.slug === selected.slug;
                return (
                  <button
                    key={item.slug}
                    type="button"
                    onClick={() => hydrateDraft(item)}
                    className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-[#059669] bg-[#ECFDF5] shadow-xs'
                        : 'border-[#F1F5F9] bg-white hover:border-[#FDE68A] hover:bg-[#FFFDF5]'
                    }`}
                  >
                    <FileText
                      className={`mt-0.5 h-4 w-4 shrink-0 ${active ? 'text-[#047857]' : 'text-[#A16207]'}`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-[#101828]">{item.title}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10.5px] text-[#667085]">
                        <span>{item.version}</span>
                        <span>•</span>
                        <span>{item.scope}</span>
                        <span>•</span>
                        <span>{item.category}</span>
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
          )}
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
                <option value="Delhi">Delhi</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#667085]">
            <a
              href={`/${selected.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 font-bold text-[#1D4ED8] hover:bg-[#DBEAFE]"
            >
              <Globe className="h-3 w-3" /> /{selected.slug}
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
            <span>
              Version: <strong>{selected.version}</strong>
            </span>
            <label className="inline-flex items-center gap-1.5">
              Effective:
              <input
                type="date"
                value={draftDate}
                onChange={(e) => setDraftDate(e.target.value)}
                className="rounded-md border border-[#E4E7EC] px-2 py-0.5 text-[11px]"
              />
            </label>
            <span className="ml-auto text-[10.5px] text-[#98A2B3]">
              {draftHtml.length.toLocaleString()} chars
            </span>
          </div>

          <RichTextEditor
            key={`${selected.slug}-${selected.version}`}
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
              disabled={saving !== null || loading}
              onClick={() => persist('DRAFT')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 text-xs font-bold text-[#946200] hover:bg-[#FFF4C2] disabled:opacity-60"
            >
              {saving === 'DRAFT' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Draft
            </button>
            <button
              type="button"
              disabled={saving !== null || loading}
              onClick={() => persist('PUBLISHED')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#047857] px-5 text-xs font-bold text-white shadow-sm hover:bg-[#065F46] disabled:opacity-60"
            >
              {saving === 'PUBLISHED' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Publish Policy
            </button>
          </div>
        </section>
      </div>

      {previewOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-3">
              <div>
                <h2 className="font-heading text-lg font-extrabold text-[#101828]">{draftTitle}</h2>
                <p className="text-[11px] text-[#667085]">
                  Scope: {draftScope} • Effective: {draftDate} • {selected.version}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="rounded-lg p-1.5 hover:bg-[#F2F4F7]"
              >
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
