import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  FlaskConical,
  Plus,
  Search,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import { Button, EnterpriseBadge } from '@pathline/shared-ui';
import { useAdminPortal } from '../context/AdminPortalContext.js';
import type {
  PackageContentBlockRecord,
  PackageFaqRecord,
  PackageLocationOfferingRecord,
  PackageRecord,
  PackageReferenceRangeRecord,
} from '../services/adminApi.js';

const TABS = [
  'Basic Info',
  'Audience & Categories',
  'Included Tests',
  'Medical Overview',
  'Parameters',
  'Pricing & Locations',
  'FAQs',
  'Reference Info',
  'Medical Review',
  'SEO',
  'Preview',
] as const;

const AUDIENCE_PRESETS = [
  'Everyone',
  'Adults 18+',
  'Active Adults',
  'Male',
  'Female',
  'Senior Citizens',
  'Couples',
  'Women-specific screening',
  'Men-specific screening',
  'Family Health',
];

type EditorTab = (typeof TABS)[number];

function formatInr(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(paise / 100));
}

function emptyDraftPackage(): Partial<PackageRecord> {
  return {
    packageCode: '',
    name: '',
    slug: '',
    shortName: '',
    aliases: [],
    categorySlug: 'full-body-checkup',
    businessModel: 'FRANCHISE',
    laboratoryName: 'Pathline Franchise Network',
    mrpPaise: 299900,
    pricePaise: 149900,
    b2bCostPaise: 75000,
    isRecommended: false,
    twoMemberPricePaise: 279900,
    collectionChargesPaise: 0,
    fastingRequired: false,
    fastingHours: 8,
    preparation: 'No special preparation details provided.',
    recommendedPatientGroup: 'Adults undergoing clinical health screening',
    recommendedAudiences: ['Everyone', 'Adults 18+'],
    displayCategories: ['full-body-checkup'],
    sexApplicability: 'ALL',
    clinicalEligibilityNotes: '',
    contraindications: '',
    maxMembers: 4,
    memberPricingTiers: [],
    recommendationPriority: 50,
    reportTurnaroundHours: 24,
    homeCollection: true,
    labVisitAvailable: true,
    includedTestIds: [],
    featured: false,
    displayOrder: 10,
    shortDescription: '',
    description: '',
    medicalContentBlocks: [],
    faqs: [],
    referenceRanges: [],
    locationOfferings: [],
    referenceSources: [],
    seo: { indexable: true },
    publicationStatus: 'DRAFT',
    medicalReviewStatus: 'PENDING',
    isActive: true,
  };
}

export const PackageManagementPage: React.FC<{ initialOpenNew?: boolean }> = ({
  initialOpenNew,
}) => {
  const { adminApi } = useAdminPortal();
  const qc = useQueryClient();
  const didOpenNewRef = useRef(false);
  const { data: packages = [], isLoading } = useQuery({
    queryKey: ['admin', 'packages'],
    queryFn: adminApi.getPackages,
  });
  const { data: allTests = [] } = useQuery({
    queryKey: ['admin', 'tests'],
    queryFn: adminApi.getTests,
  });
  const { data: categories = [] } = useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: adminApi.getCategories,
  });

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedPkgId, setSelectedPkgId] = useState<string | 'NEW' | null>(null);
  const [activeTab, setActiveTab] = useState<EditorTab>('Basic Info');
  const [draft, setDraft] = useState<Partial<PackageRecord>>(emptyDraftPackage());
  const [aliasInput, setAliasInput] = useState('');
  const [testSearch, setTestSearch] = useState('');
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [reviewNote, setReviewNote] = useState('');

  const filteredPackages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return packages.filter((p) => {
      if (statusFilter !== 'ALL' && p.publicationStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.packageCode ?? '').toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q)
      );
    });
  }, [packages, search, statusFilter]);

  const selectedTestsList = useMemo(() => {
    const ids = new Set(draft.includedTestIds ?? []);
    return (draft.includedTestIds ?? [])
      .map((id) => allTests.find((t) => t._id === id))
      .filter((t): t is NonNullable<typeof t> => Boolean(t && ids.has(t._id)));
  }, [draft.includedTestIds, allTests]);

  const calculatedParameterTotal = useMemo(
    () => selectedTestsList.reduce((sum, t) => sum + (t.parameterCount || 1), 0),
    [selectedTestsList],
  );

  const openEditorForPackage = async (pkg: PackageRecord) => {
    try {
      const full = await adminApi.getPackageById(pkg._id);
      setDraft(full);
      setAliasInput((full.aliases ?? []).join(', '));
      setReviewNote(full.reviewNotes ?? '');
      setSelectedPkgId(pkg._id);
      setActiveTab('Basic Info');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load package details');
    }
  };

  const openNewPackage = () => {
    setDraft(emptyDraftPackage());
    setAliasInput('');
    setReviewNote('');
    setSelectedPkgId('NEW');
    setActiveTab('Basic Info');
  };

  useEffect(() => {
    if (initialOpenNew && !didOpenNewRef.current) {
      didOpenNewRef.current = true;
      openNewPackage();
    }
  }, [initialOpenNew]);

  const toggleRecommendedMutation = useMutation({
    mutationFn: ({ id, isRecommended }: { id: string; isRecommended: boolean }) =>
      adminApi.togglePackageRecommended(id, isRecommended),
    onSuccess: (updated) => {
      toast.success(
        `${updated.name} ${updated.isRecommended ? 'marked Recommended' : 'removed from Recommended'}`,
      );
      void qc.invalidateQueries({ queryKey: ['admin', 'packages'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to toggle status'),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => adminApi.archivePackage(id),
    onSuccess: () => {
      toast.success('Package archived');
      void qc.invalidateQueries({ queryKey: ['admin', 'packages'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Archive failed'),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: Partial<PackageRecord> = {
        ...draft,
        aliases: aliasInput
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean),
      };
      if (selectedPkgId === 'NEW') {
        return adminApi.createPackage({
          ...payload,
          name: payload.name || 'Untitled Package',
          mrpPaise: payload.mrpPaise ?? 199900,
          pricePaise: payload.pricePaise ?? 99900,
        });
      }
      return adminApi.updatePackage(selectedPkgId!, payload);
    },
    onSuccess: (saved) => {
      toast.success(`Saved ${saved.name} (${saved.testCount ?? 0} tests, ${saved.parameterCount} params)`);
      setDraft(saved);
      setSelectedPkgId(saved._id);
      void qc.invalidateQueries({ queryKey: ['admin', 'packages'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to save package'),
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => adminApi.duplicatePackage(id),
    onSuccess: (dup) => {
      toast.success(`Duplicated as draft: ${dup.name}`);
      void qc.invalidateQueries({ queryKey: ['admin', 'packages'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Duplicate failed'),
  });

  const reviewMutation = useMutation({
    mutationFn: ({
      id,
      decision,
    }: {
      id: string;
      decision: 'APPROVED' | 'CHANGES_REQUESTED' | 'PENDING';
    }) =>
      adminApi.reviewPackage(id, {
        medicalReviewStatus: decision,
        reviewNotes: reviewNote,
        approveBlocksAndFaqs: true,
      }),
    onSuccess: (updated) => {
      toast.success(`Medical review set to ${updated.medicalReviewStatus}`);
      setDraft(updated);
      void qc.invalidateQueries({ queryKey: ['admin', 'packages'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Medical review action denied'),
  });

  const publishMutation = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: 'DRAFT' | 'PENDING_REVIEW' | 'PUBLISHED' | 'ARCHIVED';
    }) => adminApi.publishPackage(id, status),
    onSuccess: (updated) => {
      toast.success(`Publication status updated to ${updated.publicationStatus}`);
      setDraft(updated);
      void qc.invalidateQueries({ queryKey: ['admin', 'packages'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Publication failed'),
  });

  if (selectedPkgId !== null) {
    const blocks = draft.medicalContentBlocks ?? [];
    const faqs = draft.faqs ?? [];
    const ranges = draft.referenceRanges ?? [];
    const offerings = draft.locationOfferings ?? [];

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={() => setSelectedPkgId(null)}
              className="text-xs font-bold text-[#A16207] hover:underline"
            >
              ← Back to All Health Packages
            </button>
            <h1 className="mt-1 font-heading text-2xl font-extrabold text-[#101828]">
              {selectedPkgId === 'NEW' ? 'Create Health Package' : `Edit: ${draft.name}`}
            </h1>
            <p className="text-xs text-[#667085]">
              Config v{draft.configurationVersion ?? 1} • {selectedTestsList.length} Tests •{' '}
              {calculatedParameterTotal} Calculated Parameters
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedPkgId !== 'NEW' ? (
              <Button
                size="sm"
                variant="outline"
                disabled={publishMutation.isPending}
                onClick={() =>
                  publishMutation.mutate({
                    id: selectedPkgId,
                    status: draft.publicationStatus === 'PUBLISHED' ? 'ARCHIVED' : 'PUBLISHED',
                  })
                }
              >
                <Send className="mr-1.5 h-3.5 w-3.5" />
                {draft.publicationStatus === 'PUBLISHED' ? 'Archive' : 'Publish Live'}
              </Button>
            ) : null}
            <Button
              size="sm"
              className="bg-[#FFCC00] font-bold text-[#101828] hover:bg-[#F5B800]"
              disabled={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
            >
              {saveMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </div>

        {/* 10-Tab Strip */}
        <div className="flex gap-1.5 overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-1.5">
          {TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`shrink-0 rounded-lg px-3 py-2 text-xs font-bold transition ${
                activeTab === tab
                  ? 'bg-[#FFCC00] text-[#101828]'
                  : 'text-[#667085] hover:bg-[#FFF9E5]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 text-xs shadow-sm">
          {/* Tab 1 — Basic Information */}
          {activeTab === 'Basic Info' ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-semibold text-[#344054]">Package Name</label>
                <input
                  value={draft.name ?? ''}
                  onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#344054]">URL Slug</label>
                <input
                  value={draft.slug ?? ''}
                  onChange={(e) => setDraft((d) => ({ ...d, slug: e.target.value }))}
                  placeholder="auto-generated-from-name"
                  className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#344054]">Package Code</label>
                <input
                  value={draft.packageCode ?? ''}
                  onChange={(e) => setDraft((d) => ({ ...d, packageCode: e.target.value.toUpperCase() }))}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#344054]">Category</label>
                <select
                  value={draft.categorySlug ?? 'full-body-checkup'}
                  onChange={(e) => setDraft((d) => ({ ...d, categorySlug: e.target.value }))}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                >
                  {categories.map((c) => (
                    <option key={c._id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#344054]">
                  Alternative Names / Aliases (comma-separated)
                </label>
                <input
                  value={aliasInput}
                  onChange={(e) => setAliasInput(e.target.value)}
                  placeholder="e.g. Advance Health Checkup, Full Body Checkup"
                  className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#344054]">Short Description</label>
                <textarea
                  rows={3}
                  value={draft.shortDescription ?? ''}
                  onChange={(e) => setDraft((d) => ({ ...d, shortDescription: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-[#E4E7EC] p-3"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#344054]">Business Model</label>
                <select
                  value={draft.businessModel ?? 'FRANCHISE'}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      businessModel: e.target.value as 'COLLABORATION' | 'FRANCHISE',
                    }))
                  }
                  className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                >
                  <option value="FRANCHISE">Pathline Franchise Network</option>
                  <option value="COLLABORATION">Partner Collaboration Lab</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#344054]">Display Order</label>
                <input
                  type="number"
                  value={draft.displayOrder ?? 0}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, displayOrder: Number(e.target.value) }))
                  }
                  className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                />
              </div>
              <label className="flex items-center gap-2 font-semibold text-[#344054]">
                <input
                  type="checkbox"
                  checked={Boolean(draft.featured)}
                  onChange={(e) => setDraft((d) => ({ ...d, featured: e.target.checked }))}
                />
                Featured Package (Shows Featured badge)
              </label>
              <label className="flex items-center gap-2 font-semibold text-[#344054]">
                <input
                  type="checkbox"
                  checked={Boolean(draft.isRecommended)}
                  onChange={(e) => setDraft((d) => ({ ...d, isRecommended: e.target.checked }))}
                />
                Recommended Package (Homepage &amp; Partner Priority)
              </label>
              <label className="flex items-center gap-2 font-semibold text-[#344054]">
                <input
                  type="checkbox"
                  checked={draft.isActive !== false}
                  onChange={(e) => setDraft((d) => ({ ...d, isActive: e.target.checked }))}
                />
                Active Record
              </label>
            </div>
          ) : null}

          {/* Tab 1.5 — Recommended Audience, Categories & Eligibility */}
          {activeTab === 'Audience & Categories' ? (
            <div className="space-y-5">
              <div>
                <p className="font-semibold text-[#344054]">Recommended Audience Tags</p>
                <p className="text-[11px] text-[#667085]">
                  Used for customer discovery cards and transparent recommendation ranking.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {AUDIENCE_PRESETS.map((tag) => {
                    const selected = (draft.recommendedAudiences ?? []).includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          const current = draft.recommendedAudiences ?? [];
                          setDraft((d) => ({
                            ...d,
                            recommendedAudiences: selected
                              ? current.filter((x) => x !== tag)
                              : [...current, tag],
                          }));
                        }}
                        className={`rounded-full px-3 py-1.5 font-semibold transition ${
                          selected
                            ? 'bg-[#FFCC00] text-[#101828]'
                            : 'border border-[#E4E7EC] bg-white text-[#667085]'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="font-semibold text-[#344054]">Additional Discovery Category Filter Pills</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {categories.map((cat) => {
                    const selected = (draft.displayCategories ?? []).includes(cat.slug);
                    return (
                      <button
                        key={cat._id}
                        type="button"
                        onClick={() => {
                          const current = draft.displayCategories ?? [];
                          setDraft((d) => ({
                            ...d,
                            displayCategories: selected
                              ? current.filter((x) => x !== cat.slug)
                              : [...current, cat.slug],
                          }));
                        }}
                        className={`rounded-lg px-2.5 py-1.5 font-semibold ${
                          selected
                            ? 'border border-[#FFCC00] bg-[#FFF4C2] text-[#101828]'
                            : 'border border-[#E4E7EC] bg-[#F8FAFC] text-[#667085]'
                        }`}
                      >
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block font-semibold text-[#344054]">Sex Applicability</label>
                  <select
                    value={draft.sexApplicability ?? 'ALL'}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        sexApplicability: e.target.value as 'ALL' | 'MALE' | 'FEMALE',
                      }))
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                  >
                    <option value="ALL">Everyone (All Sexes)</option>
                    <option value="MALE">Male Specific</option>
                    <option value="FEMALE">Female Specific</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">
                    Admin Recommendation Priority (0–100)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={draft.recommendationPriority ?? 50}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, recommendationPriority: Number(e.target.value) }))
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">Max Members (1–4)</label>
                  <select
                    value={draft.maxMembers ?? 4}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, maxMembers: Number(e.target.value) }))
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                  >
                    <option value={1}>1 Member</option>
                    <option value={2}>Up to 2 Members</option>
                    <option value={3}>Up to 3 Members</option>
                    <option value={4}>Up to 4 Members</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-[#344054]">
                    Clinical Eligibility Notes
                  </label>
                  <textarea
                    rows={2}
                    value={draft.clinicalEligibilityNotes ?? ''}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, clinicalEligibilityNotes: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-[#E4E7EC] p-3"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">
                    Contraindications / Restrictions
                  </label>
                  <textarea
                    rows={2}
                    value={draft.contraindications ?? ''}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, contraindications: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-[#E4E7EC] p-3"
                  />
                </div>
              </div>
            </div>
          ) : null}

          {/* Tab 2 — Included Tests */}
          {activeTab === 'Included Tests' ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div>
                <h2 className="text-sm font-bold text-[#101828]">
                  Selected Tests ({selectedTestsList.length}) • {calculatedParameterTotal}{' '}
                  Parameters
                </h2>
                <div className="mt-3 space-y-2">
                  {selectedTestsList.map((test, idx) => (
                    <div
                      key={test._id}
                      className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] px-3 py-2.5"
                    >
                      <div>
                        <p className="font-bold text-[#101828]">
                          {idx + 1}. {test.name}
                        </p>
                        <p className="text-[11px] text-[#667085]">
                          {test.code} • {test.parameterCount} params • {test.sampleType}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({
                            ...d,
                            includedTestIds: (d.includedTestIds ?? []).filter(
                              (id) => id !== test._id,
                            ),
                          }))
                        }
                        className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="text-sm font-bold text-[#101828]">Master Laboratory Test Selector</h2>
                <input
                  type="search"
                  value={testSearch}
                  onChange={(e) => setTestSearch(e.target.value)}
                  placeholder="Search master tests (CBC, LFT, TSH, Vitamin D...)"
                  className="mt-2 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                />
                <div className="mt-3 max-h-80 space-y-1.5 overflow-y-auto pr-1">
                  {allTests
                    .filter((t) => {
                      const already = (draft.includedTestIds ?? []).includes(t._id);
                      if (already) return false;
                      const q = testSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        t.name.toLowerCase().includes(q) || t.code.toLowerCase().includes(q)
                      );
                    })
                    .map((t) => (
                      <div
                        key={t._id}
                        className="flex items-center justify-between rounded-xl border border-[#E4E7EC] px-3 py-2"
                      >
                        <div>
                          <p className="font-semibold text-[#101828]">{t.name}</p>
                          <p className="text-[11px] text-[#667085]">
                            {t.code} • {t.parameterCount} params
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((d) => ({
                              ...d,
                              includedTestIds: [...(d.includedTestIds ?? []), t._id],
                            }))
                          }
                          className="rounded-lg bg-[#FFF6D8] px-2.5 py-1 text-xs font-bold text-[#A16207] hover:bg-[#FFCC00] hover:text-[#101828]"
                        >
                          + Add
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* Tab 3 — Medical Overview Content Blocks */}
          {activeTab === 'Medical Overview' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-[#101828]">
                  Structured Medical Content Blocks ({blocks.length})
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const nextBlock: PackageContentBlockRecord = {
                      blockId: `blk-${Date.now()}`,
                      sectionKey: `custom_${blocks.length + 1}`,
                      heading: 'New Medical Section',
                      contentType: 'PARAGRAPH',
                      content: '',
                      listItems: [],
                      displayOrder: blocks.length + 1,
                      visibility: true,
                      reviewStatus: 'PENDING_REVIEW',
                      version: 1,
                    };
                    setDraft((d) => ({
                      ...d,
                      medicalContentBlocks: [...(d.medicalContentBlocks ?? []), nextBlock],
                    }));
                  }}
                >
                  <Plus className="mr-1 h-3.5 w-3.5" /> Add Section
                </Button>
              </div>
              {blocks.map((blk, idx) => (
                <div
                  key={blk.blockId}
                  className="space-y-2.5 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4"
                >
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input
                      value={blk.heading}
                      onChange={(e) => {
                        const next = [...blocks];
                        next[idx] = { ...blk, heading: e.target.value };
                        setDraft((d) => ({ ...d, medicalContentBlocks: next }));
                      }}
                      className="h-9 rounded-lg border border-[#E4E7EC] bg-white px-2.5 font-bold"
                    />
                    <select
                      value={blk.contentType}
                      onChange={(e) => {
                        const next = [...blocks];
                        next[idx] = {
                          ...blk,
                          contentType: e.target.value as PackageContentBlockRecord['contentType'],
                        };
                        setDraft((d) => ({ ...d, medicalContentBlocks: next }));
                      }}
                      className="h-9 rounded-lg border border-[#E4E7EC] bg-white px-2.5"
                    >
                      <option value="PARAGRAPH">Paragraph</option>
                      <option value="BULLET_LIST">Bullet List</option>
                      <option value="NUMBERED_LIST">Numbered List</option>
                      <option value="INFO_NOTE">Info Note</option>
                      <option value="WARNING_NOTE">Warning Note</option>
                    </select>
                    <div className="flex items-center justify-between gap-2">
                      <EnterpriseBadge
                        tone={blk.reviewStatus === 'PUBLISHED' ? 'success' : 'warning'}
                      >
                        {blk.reviewStatus}
                      </EnterpriseBadge>
                      <label className="flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={blk.visibility}
                          onChange={(e) => {
                            const next = [...blocks];
                            next[idx] = { ...blk, visibility: e.target.checked };
                            setDraft((d) => ({ ...d, medicalContentBlocks: next }));
                          }}
                        />
                        Visible
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({
                            ...d,
                            medicalContentBlocks: blocks.filter((_, i) => i !== idx),
                          }))
                        }
                        className="text-red-600"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={blk.content}
                    onChange={(e) => {
                      const next = [...blocks];
                      next[idx] = { ...blk, content: e.target.value };
                      setDraft((d) => ({ ...d, medicalContentBlocks: next }));
                    }}
                    placeholder="Section paragraph / introduction..."
                    className="w-full rounded-lg border border-[#E4E7EC] bg-white p-2.5"
                  />
                  {['BULLET_LIST', 'NUMBERED_LIST'].includes(blk.contentType) ? (
                    <textarea
                      rows={3}
                      value={(blk.listItems ?? []).join('\n')}
                      onChange={(e) => {
                        const next = [...blocks];
                        next[idx] = {
                          ...blk,
                          listItems: e.target.value.split('\n').filter(Boolean),
                        };
                        setDraft((d) => ({ ...d, medicalContentBlocks: next }));
                      }}
                      placeholder="List items (one per line)"
                      className="w-full rounded-lg border border-[#E4E7EC] bg-white p-2.5"
                    />
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}

          {/* Tab 4 — Inherited Parameters Hierarchy */}
          {activeTab === 'Parameters' ? (
            <div className="space-y-4">
              <p className="text-sm font-bold text-[#101828]">
                Inherited Test Parameter Hierarchy ({calculatedParameterTotal} Total Parameters)
              </p>
              {selectedTestsList.length === 0 ? (
                <p className="text-[#667085]">Add tests in Tab 2 to inspect inherited parameters.</p>
              ) : (
                <div className="space-y-3">
                  {selectedTestsList.map((test) => {
                    const params = (test.parameterGroups ?? []).flatMap((g) => g.parameters);
                    const flat = params.length > 0 ? params : test.parameters ?? [];
                    return (
                      <div key={test._id} className="rounded-xl border border-[#E4E7EC] p-4">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-2 font-bold text-[#101828]">
                            <FlaskConical className="h-4 w-4 text-[#A16207]" />
                            {test.name}
                          </span>
                          <EnterpriseBadge tone="warning">
                            {test.parameterCount} parameters
                          </EnterpriseBadge>
                        </div>
                        <p className="mt-2 text-[#667085]">
                          {flat.length > 0
                            ? flat.map((p) => p.name).join(', ')
                            : 'Configure parameters inside Pathology Tests view.'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}

          {/* Tab 5 — Pricing & Location Offerings */}
          {activeTab === 'Pricing & Locations' ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block font-semibold text-[#344054]">Default MRP (Paise)</label>
                  <input
                    type="number"
                    value={draft.mrpPaise ?? 0}
                    onChange={(e) => setDraft((d) => ({ ...d, mrpPaise: Number(e.target.value) }))}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">Selling Price (Paise)</label>
                  <input
                    type="number"
                    value={draft.pricePaise ?? 0}
                    onChange={(e) => setDraft((d) => ({ ...d, pricePaise: Number(e.target.value) }))}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">B2B Lab Cost (Paise)</label>
                  <input
                    type="number"
                    value={draft.b2bCostPaise ?? ''}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        b2bCostPaise: e.target.value ? Number(e.target.value) : undefined,
                      }))
                    }
                    placeholder="Lab procurement / settlement rate"
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">2-Member Bundle Price (Paise)</label>
                  <input
                    type="number"
                    value={draft.twoMemberPricePaise ?? ''}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        twoMemberPricePaise: e.target.value ? Number(e.target.value) : undefined,
                      }))
                    }
                    placeholder="Optional discounted 2-member price"
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">Report TAT (Hours)</label>
                  <input
                    type="number"
                    value={draft.reportTurnaroundHours ?? 24}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, reportTurnaroundHours: Number(e.target.value) }))
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">Preparation</label>
                  <input
                    value={draft.preparation ?? ''}
                    onChange={(e) => setDraft((d) => ({ ...d, preparation: e.target.value }))}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 sm:col-span-2"
                  />
                </div>
              </div>

              <div className="border-t border-[#E4E7EC] pt-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-[#101828]">
                    Location-Specific Pricing Overrides ({offerings.length})
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const nextOffer: PackageLocationOfferingRecord = {
                        city: 'Haldwani',
                        state: 'Uttarakhand',
                        sellingPricePaise: draft.pricePaise ?? 149900,
                        originalPricePaise: draft.mrpPaise ?? 299900,
                        homeCollectionAvailable: true,
                        labVisitAvailable: true,
                        availabilityStatus: 'AVAILABLE',
                        isActive: true,
                      };
                      setDraft((d) => ({
                        ...d,
                        locationOfferings: [...(d.locationOfferings ?? []), nextOffer],
                      }));
                    }}
                  >
                    + Add Location Override
                  </Button>
                </div>
                <div className="mt-3 space-y-2">
                  {offerings.map((offer, idx) => (
                    <div
                      key={`${offer.city}-${idx}`}
                      className="grid grid-cols-1 gap-2 rounded-xl border border-[#E4E7EC] p-3 sm:grid-cols-5"
                    >
                      <input
                        value={offer.city}
                        onChange={(e) => {
                          const next = [...offerings];
                          next[idx] = { ...offer, city: e.target.value };
                          setDraft((d) => ({ ...d, locationOfferings: next }));
                        }}
                        placeholder="City"
                        className="h-9 rounded-lg border border-[#E4E7EC] px-2.5"
                      />
                      <input
                        type="number"
                        value={offer.sellingPricePaise}
                        onChange={(e) => {
                          const next = [...offerings];
                          next[idx] = { ...offer, sellingPricePaise: Number(e.target.value) };
                          setDraft((d) => ({ ...d, locationOfferings: next }));
                        }}
                        placeholder="Price Paise"
                        className="h-9 rounded-lg border border-[#E4E7EC] px-2.5"
                      />
                      <select
                        value={offer.availabilityStatus}
                        onChange={(e) => {
                          const next = [...offerings];
                          next[idx] = {
                            ...offer,
                            availabilityStatus: e.target.value as 'AVAILABLE' | 'UNAVAILABLE',
                          };
                          setDraft((d) => ({ ...d, locationOfferings: next }));
                        }}
                        className="h-9 rounded-lg border border-[#E4E7EC] px-2.5"
                      >
                        <option value="AVAILABLE">AVAILABLE</option>
                        <option value="UNAVAILABLE">UNAVAILABLE</option>
                      </select>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={offer.isActive}
                          onChange={(e) => {
                            const next = [...offerings];
                            next[idx] = { ...offer, isActive: e.target.checked };
                            setDraft((d) => ({ ...d, locationOfferings: next }));
                          }}
                        />
                        Active
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({
                            ...d,
                            locationOfferings: offerings.filter((_, i) => i !== idx),
                          }))
                        }
                        className="text-left text-red-600"
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* Tab 6 — FAQs */}
          {activeTab === 'FAQs' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#101828]">Package FAQs ({faqs.length})</p>
                  <p className="text-[11px] text-[#667085]">
                    Supported dynamic variables: {'{{packageName}}'}, {'{{cityName}}'},{' '}
                    {'{{currentPrice}}'}, {'{{parameterCount}}'}, {'{{fastingDuration}}'},{' '}
                    {'{{reportTurnaroundTime}}'}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const nextFaq: PackageFaqRecord = {
                      faqId: `faq-${Date.now()}`,
                      question: 'What is the price of {{packageName}} in {{cityName}}?',
                      answer: 'The configured price is {{currentPrice}}.',
                      displayOrder: faqs.length + 1,
                      reviewStatus: 'PENDING_REVIEW',
                      isActive: true,
                    };
                    setDraft((d) => ({ ...d, faqs: [...(d.faqs ?? []), nextFaq] }));
                  }}
                >
                  + Add FAQ
                </Button>
              </div>
              {faqs.map((faq, idx) => (
                <div key={faq.faqId} className="space-y-2 rounded-xl border border-[#E4E7EC] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      value={faq.question}
                      onChange={(e) => {
                        const next = [...faqs];
                        next[idx] = { ...faq, question: e.target.value };
                        setDraft((d) => ({ ...d, faqs: next }));
                      }}
                      className="h-9 flex-1 rounded-lg border border-[#E4E7EC] px-2.5 font-bold"
                    />
                    <EnterpriseBadge
                      tone={faq.reviewStatus === 'PUBLISHED' ? 'success' : 'warning'}
                    >
                      {faq.reviewStatus}
                    </EnterpriseBadge>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((d) => ({ ...d, faqs: faqs.filter((_, i) => i !== idx) }))
                      }
                      className="text-red-600"
                    >
                      Remove
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={faq.answer}
                    onChange={(e) => {
                      const next = [...faqs];
                      next[idx] = { ...faq, answer: e.target.value };
                      setDraft((d) => ({ ...d, faqs: next }));
                    }}
                    className="w-full rounded-lg border border-[#E4E7EC] p-2.5"
                  />
                </div>
              ))}
            </div>
          ) : null}

          {/* Tab 7 — Reference Information */}
          {activeTab === 'Reference Info' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-[#101828]">
                  Laboratory-Verified Reference Ranges ({ranges.length})
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const row: PackageReferenceRangeRecord = {
                      parameterName: '',
                      unit: '',
                      lowerLimit: '',
                      upperLimit: '',
                      ageRange: 'Adults',
                      applicableSex: 'All',
                      approvalStatus: 'PENDING',
                    };
                    setDraft((d) => ({ ...d, referenceRanges: [...ranges, row] }));
                  }}
                >
                  + Add Reference Entry
                </Button>
              </div>
              {ranges.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-2 gap-2 rounded-xl border border-[#E4E7EC] p-3 sm:grid-cols-6"
                >
                  <input
                    value={row.parameterName}
                    onChange={(e) => {
                      const next = [...ranges];
                      next[idx] = { ...row, parameterName: e.target.value };
                      setDraft((d) => ({ ...d, referenceRanges: next }));
                    }}
                    placeholder="Parameter"
                    className="h-9 rounded-lg border border-[#E4E7EC] px-2"
                  />
                  <input
                    value={row.lowerLimit ?? ''}
                    onChange={(e) => {
                      const next = [...ranges];
                      next[idx] = { ...row, lowerLimit: e.target.value };
                      setDraft((d) => ({ ...d, referenceRanges: next }));
                    }}
                    placeholder="Lower"
                    className="h-9 rounded-lg border border-[#E4E7EC] px-2"
                  />
                  <input
                    value={row.upperLimit ?? ''}
                    onChange={(e) => {
                      const next = [...ranges];
                      next[idx] = { ...row, upperLimit: e.target.value };
                      setDraft((d) => ({ ...d, referenceRanges: next }));
                    }}
                    placeholder="Upper"
                    className="h-9 rounded-lg border border-[#E4E7EC] px-2"
                  />
                  <input
                    value={row.unit ?? ''}
                    onChange={(e) => {
                      const next = [...ranges];
                      next[idx] = { ...row, unit: e.target.value };
                      setDraft((d) => ({ ...d, referenceRanges: next }));
                    }}
                    placeholder="Unit"
                    className="h-9 rounded-lg border border-[#E4E7EC] px-2"
                  />
                  <span className="flex items-center font-semibold text-[#667085]">
                    {row.approvalStatus}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        referenceRanges: ranges.filter((_, i) => i !== idx),
                      }))
                    }
                    className="text-red-600"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {/* Tab 8 — Medical Review Workflow */}
          {activeTab === 'Medical Review' ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] p-4">
                <p className="text-sm font-bold text-[#101828]">
                  Clinical Review Status: {draft.medicalReviewStatus ?? 'PENDING'}
                </p>
                {draft.reviewedBy ? (
                  <p className="mt-1 text-xs text-[#667085]">
                    Last reviewed by {draft.reviewedBy} on{' '}
                    {draft.reviewedAt ? new Date(draft.reviewedAt).toLocaleString() : ''}
                  </p>
                ) : null}
              </div>
              <div>
                <label className="block font-semibold text-[#344054]">Reviewer Notes</label>
                <textarea
                  rows={3}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E4E7EC] p-3"
                />
              </div>
              {selectedPkgId !== 'NEW' ? (
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    className="bg-[#16A36A] text-white hover:bg-[#15803D]"
                    disabled={reviewMutation.isPending}
                    onClick={() =>
                      reviewMutation.mutate({ id: selectedPkgId, decision: 'APPROVED' })
                    }
                  >
                    <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                    Approve Medical Content & FAQs
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={reviewMutation.isPending}
                    onClick={() =>
                      reviewMutation.mutate({ id: selectedPkgId, decision: 'CHANGES_REQUESTED' })
                    }
                  >
                    Request Changes
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Tab 9 — SEO Metadata */}
          {activeTab === 'SEO' ? (
            <div className="space-y-4">
              <div>
                <label className="block font-semibold text-[#344054]">Meta Title</label>
                <input
                  value={draft.seo?.metaTitle ?? ''}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      seo: { ...(d.seo ?? { indexable: true }), metaTitle: e.target.value },
                    }))
                  }
                  className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#344054]">Meta Description</label>
                <textarea
                  rows={2}
                  value={draft.seo?.metaDescription ?? ''}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      seo: { ...(d.seo ?? { indexable: true }), metaDescription: e.target.value },
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#E4E7EC] p-2.5"
                />
              </div>
              <label className="flex items-center gap-2 font-semibold text-[#344054]">
                <input
                  type="checkbox"
                  checked={draft.seo?.indexable !== false}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      seo: { ...(d.seo ?? { indexable: true }), indexable: e.target.checked },
                    }))
                  }
                />
                Allow Search Engine Indexing (Unchecked adds noindex)
              </label>
            </div>
          ) : null}

          {/* Tab 10 — Protected Draft Preview */}
          {activeTab === 'Preview' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-sm font-bold text-[#101828]">
                  <Eye className="h-4 w-4 text-[#A16207]" /> Protected Admin Preview
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('desktop')}
                    className={`rounded-lg px-3 py-1.5 font-bold ${
                      previewMode === 'desktop' ? 'bg-[#FFCC00]' : 'bg-[#F8FAFC]'
                    }`}
                  >
                    Desktop
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('mobile')}
                    className={`rounded-lg px-3 py-1.5 font-bold ${
                      previewMode === 'mobile' ? 'bg-[#FFCC00]' : 'bg-[#F8FAFC]'
                    }`}
                  >
                    Mobile (390px)
                  </button>
                </div>
              </div>
              <div
                className={`mx-auto rounded-2xl border border-[#E9E5D8] bg-[#FFFCF2] p-5 ${
                  previewMode === 'mobile' ? 'max-w-[390px]' : 'w-full'
                }`}
              >
                <div className="rounded-xl border border-[#FFC700]/60 bg-[#FFF6D8] p-4">
                  <h3 className="text-lg font-extrabold text-[#101828]">{draft.name}</h3>
                  <p className="mt-1 text-xs text-[#344054]">{draft.shortDescription}</p>
                  <p className="mt-2 font-bold text-[#101828]">
                    {formatInr(draft.pricePaise ?? 0)} • {selectedTestsList.length} Tests •{' '}
                    {calculatedParameterTotal} Parameters
                  </p>
                </div>
                <div className="mt-3 space-y-2 rounded-xl border border-[#E9E5D8] bg-white p-4">
                  <p className="font-bold text-[#101828]">Published / Draft Content Blocks:</p>
                  {blocks.map((b) => (
                    <div key={b.blockId} className="border-t border-[#E9E5D8] pt-2">
                      <p className="font-bold text-[#101828]">{b.heading}</p>
                      <p className="text-[#475467]">{b.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101828]">
            Health Checkup Packages
          </h1>
          <p className="text-sm text-[#667085]">
            Manage comprehensive packages, included tests, parameter hierarchies, medical content, and location pricing.
          </p>
        </div>
        <Button
          size="sm"
          className="bg-[#FFCC00] font-bold text-[#101828] hover:bg-[#F5B800]"
          onClick={openNewPackage}
        >
          <Plus className="mr-1.5 h-4 w-4" /> Create Health Package
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by package name, code, or slug..."
            className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white pl-9 pr-3 text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold text-[#101828]"
        >
          <option value="ALL">All Statuses</option>
          <option value="PUBLISHED">Published</option>
          <option value="DRAFT">Draft</option>
          <option value="PENDING_REVIEW">Pending Review</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="p-3.5">Package</th>
              <th className="p-3.5">Tests &amp; Params</th>
              <th className="p-3.5">Priority</th>
              <th className="p-3.5">Publication</th>
              <th className="p-3.5">Medical Review</th>
              <th className="p-3.5 text-right">Selling / B2B</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-[#667085]">
                  Loading health packages...
                </td>
              </tr>
            ) : (
              filteredPackages.map((p) => (
                <tr key={p._id}>
                  <td className="p-3.5">
                    <p className="font-bold text-[#101828]">{p.name}</p>
                    <p className="text-[11px] text-[#667085]">
                      {p.packageCode || p.slug} • {p.businessModel ?? 'FRANCHISE'}
                    </p>
                  </td>
                  <td className="p-3.5 font-semibold text-[#344054]">
                    {p.testCount ?? p.includedTestNames.length} Tests • {p.parameterCount} Params
                  </td>
                  <td className="p-3.5">
                    <button
                      type="button"
                      disabled={toggleRecommendedMutation.isPending}
                      onClick={() =>
                        toggleRecommendedMutation.mutate({
                          id: p._id,
                          isRecommended: !p.isRecommended,
                        })
                      }
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition ${
                        p.isRecommended
                          ? 'bg-[#FEF3C7] text-[#B45309] ring-1 ring-[#F59E0B]/40'
                          : 'bg-[#F1F5F9] text-[#64748B] hover:bg-[#FFF9E5]'
                      }`}
                    >
                      <Star className="h-3 w-3" />
                      {p.isRecommended ? 'Recommended' : 'Standard'}
                    </button>
                  </td>
                  <td className="p-3.5">
                    <EnterpriseBadge
                      tone={
                        ['PUBLISHED', 'APPROVED'].includes(p.publicationStatus)
                          ? 'success'
                          : 'warning'
                      }
                    >
                      {p.publicationStatus}
                    </EnterpriseBadge>
                  </td>
                  <td className="p-3.5">
                    <EnterpriseBadge
                      tone={p.medicalReviewStatus === 'APPROVED' ? 'success' : 'warning'}
                    >
                      {p.medicalReviewStatus}
                    </EnterpriseBadge>
                  </td>
                  <td className="p-3.5 text-right tabular-nums">
                    <p className="font-bold text-[#101828]">{formatInr(p.pricePaise)}</p>
                    <p className="text-[10px] text-[#667085]">
                      B2B {formatInr(p.b2bCostPaise ?? Math.round(p.pricePaise * 0.55))}
                    </p>
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void openEditorForPackage(p)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EC] px-2.5 py-1 text-xs font-semibold text-[#101828] hover:border-[#FFCC00] hover:bg-[#FFF9E5]"
                      >
                        <Edit3 className="h-3 w-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateMutation.mutate(p._id)}
                        title="Duplicate as draft"
                        className="rounded-lg border border-[#E4E7EC] p-1 text-[#667085] hover:border-[#FFCC00] hover:text-[#101828]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => archiveMutation.mutate(p._id)}
                        title="Archive package"
                        className="rounded-lg border border-[#FECACA] p-1 text-[#DC2626] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};