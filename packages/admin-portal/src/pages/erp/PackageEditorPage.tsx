import {
  SearchableCategorySelect,
  SelectionActions,
  useCatalogueCoverage,
} from '../../components/catalog/CatalogueFields.js';
import { useUnsavedChanges } from '../../components/catalog/useUnsavedChanges.js';
import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Package, Search, Star, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@pathline/shared-ui';
import { useAdminPortal } from '../../context/AdminPortalContext.js';
import { FranchiseCoverageFields } from '../../components/catalog/FranchiseCoverageFields.js';
import { PerformingFranchiseSelector } from '../../components/catalog/PerformingFranchiseSelector.js';
import { RichTextEditor, sanitizeRichHtml } from '../../components/catalog/RichTextEditor.js';
import { formatInr } from '../../utils/formatters.js';
export const PackageEditorPage: React.FC<{
  mode: 'new' | 'edit' | 'view';
  packageId?: string;
}> = ({ mode, packageId }) => {
  const { user, adminApi, onNavigate, hasPermission } = useAdminPortal();
  const qc = useQueryClient();
  const isView = mode === 'view';
  const [reviewed, confirmReview] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [testSearch, setTestSearch] = useState('');
  const [tatUnit, setTatUnit] = useState<'HOURS' | 'DAYS'>('HOURS');
  const [tatValue, setTatValue] = useState(0);
  const [form, setForm] = useState({
    name: '',
    packageCode: '',
    diagnosticBrand: '',
    performingLaboratoryIds: [] as string[],
    categorySlug: '',
    description: '',
    fastingRequired: false,
    fastingHours: 0,
    preparation: '',
    includedTestIds: [] as string[],
    mrpRupees: 0,
    priceRupees: 0,
    specialDiscountPercent: 0,
    b2bCostRupees: '',
    isRecommended: false,
    isActive: true,
    coveredPincodes: [] as string[],
  });
  const {
    data: categories = [],
    isLoading: loadingCategories,
    isError: categoryError,
    refetch: retryCategories,
  } = useQuery({
    queryKey: ['admin', 'categories', user.id, user.assignedStates],
    queryFn: adminApi.getCategories,
  });
  const {
    data: allTests = [],
    isLoading: loadingTests,
    isError: testsError,
    refetch: retryTests,
  } = useQuery({
    queryKey: ['admin', 'tests', 'composition', user.id, user.assignedStates],
    queryFn: adminApi.getCompositionTests,
  });
  const {
    data: existingPkg,
    error: detailError,
    isLoading: loadingPkg,
  } = useQuery({
    queryKey: ['admin', 'package', user.id, user.assignedStates, packageId],
    queryFn: () => adminApi.getPackageById(packageId!),
    enabled: Boolean(packageId && mode !== 'new'),
  });
  useEffect(() => {
    if (dirty || !existingPkg || mode === 'new') return;
    const hrs = existingPkg.reportTurnaroundHours ?? 0;
    if (hrs >= 48 && hrs % 24 === 0) {
      setTatUnit('DAYS');
      setTatValue(hrs / 24);
    } else {
      setTatUnit('HOURS');
      setTatValue(hrs);
    }
    setForm({
      name: existingPkg.name,
      packageCode: existingPkg.packageCode ?? '',
      diagnosticBrand: existingPkg.diagnosticBrand || 'PATHLINE Diagnostics',
      performingLaboratoryIds: existingPkg.performingLaboratoryIds ?? [],
      categorySlug: existingPkg.categorySlug || '',
      description: existingPkg.description || existingPkg.shortDescription || '',
      fastingRequired: Boolean(existingPkg.fastingRequired),
      fastingHours: existingPkg.fastingHours ?? 0,
      preparation: existingPkg.preparation ?? '',
      includedTestIds: Array.from(new Set(existingPkg.includedTestIds ?? [])),
      mrpRupees: (existingPkg.mrpPaise || 0) / 100,
      priceRupees: (existingPkg.prePromoPricePaise ?? existingPkg.pricePaise) / 100,
      specialDiscountPercent: existingPkg.specialDiscountPercent ?? 0,
      b2bCostRupees: existingPkg.b2bCostPaise == null ? '' : String(existingPkg.b2bCostPaise / 100),
      isRecommended: Boolean(existingPkg.isRecommended || existingPkg.featured),
      isActive:
        existingPkg.publicationStatus === 'PENDING_REVIEW' ||
        (existingPkg.isActive !== false && existingPkg.publicationStatus !== 'ARCHIVED'),
      coveredPincodes: existingPkg.coveredPincodes ?? [],
    });
    setDirty(false);
  }, [existingPkg, mode]);
  const markSaved = useUnsavedChanges(dirty && !isView);
  const activeTests = useMemo(
    () => allTests.filter((t) => t.isActive || form.includedTestIds.includes(t._id)),
    [allTests, form.includedTestIds],
  );
  const selectedTestsList = useMemo(() => {
    const map = new Map(allTests.map((t) => [t._id, t]));
    return form.includedTestIds
      .map((id) => map.get(id))
      .filter((t): t is NonNullable<typeof t> => Boolean(t));
  }, [allTests, form.includedTestIds]);
  const sumIndividualPaise = useMemo(
    () => selectedTestsList.reduce((sum, t) => sum + (t.pricePaise || 0), 0),
    [selectedTestsList],
  );
  // Deduplicate clinically equivalent analyte measurements across selected tests
  const uniqueClinicalParameterCount = useMemo(() => {
    const seenKeys = new Set<string>();
    let fallbackSum = 0;
    for (const t of selectedTestsList) {
      const groupParams = (t.parameterGroups ?? [])
        .filter((g) => g.isActive)
        .flatMap((g) => g.parameters.filter((p) => p.isActive));
      const activeParams =
        groupParams.length > 0 ? groupParams : (t.parameters ?? []).filter((p) => p.isActive);
      if (activeParams.length > 0) {
        for (const p of activeParams) {
          const spec = (p.specimenType || t.sampleType || t._id).toLowerCase().trim();
          const key =
            p.clinicalParameterId ??
            `${(p.parameterCode || p.name).toLowerCase().trim()}::${spec}::${p.methodology?.trim().toLowerCase() ?? ''}`;
          seenKeys.add(key);
        }
      } else {
        fallbackSum += Math.max(1, t.parameterCount || 1);
      }
    }
    return seenKeys.size + fallbackSum;
  }, [selectedTestsList]);
  const filteredTests = useMemo(() => {
    const q = testSearch.trim().toLowerCase();
    return activeTests.filter(
      (t) =>
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        t.categorySlug.toLowerCase().includes(q) ||
        categories.some((c) => c.slug === t.categorySlug && c.name.toLowerCase().includes(q)) ||
        (t.diagnosticBrand ?? '').toLowerCase().includes(q),
    );
  }, [activeTests, testSearch, categories]);
  useEffect(() => {
    if (mode !== 'new' || form.packageCode || form.name.trim().length < 2) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void adminApi
        .suggestPackageCode(form.name)
        .then((result) => {
          if (active)
            setForm((prev) =>
              prev.packageCode ? prev : { ...prev, packageCode: result.suggestedCode },
            );
        })
        .catch(() => {
          if (active) toast.error('Enter a unique code manually or retry Suggest');
        });
    }, 500);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [mode, form.name, form.packageCode, adminApi]);
  const handleSuggestCode = async () => {
    try {
      const res = await adminApi.suggestPackageCode(form.name || 'PKG');
      setForm((prev) => ({ ...prev, packageCode: res.suggestedCode }));
      setDirty(true);
    } catch {
      toast.error('Unable to suggest package code.');
    }
  };
  const toggleIncludedTest = (testId: string) => {
    if (isView) return;
    setForm((prev) => {
      const exists = prev.includedTestIds.includes(testId);
      const next = exists
        ? prev.includedTestIds.filter((id) => id !== testId)
        : [...prev.includedTestIds, testId];
      return { ...prev, includedTestIds: next };
    });
    setDirty(true);
  };
  const mrpPaise = Math.round(Number(form.mrpRupees || 0) * 100);
  const pricePaise = Math.round(Number(form.priceRupees || 0) * 100);
  const finalPrice = Math.round(
    (pricePaise * (10000 - Math.round(form.specialDiscountPercent * 100))) / 10000,
  );
  const discountPaise = Math.max(0, mrpPaise - finalPrice);
  const discountPct =
    mrpPaise > 0 && discountPaise > 0 ? Math.round((discountPaise / mrpPaise) * 10000) / 100 : 0;
  const approved =
    reviewed ||
    existingPkg?.medicalReviewStatus === 'APPROVED' ||
    existingPkg?.medicalReviewStatus === 'NOT_REQUIRED';
  const pending = form.isActive && (!hasPermission('catalogue.publish') || !approved);
  const coverage = useCatalogueCoverage(
    form.performingLaboratoryIds,
    selectedTestsList,
    existingPkg?.catalogueState,
  );
  const { labs, eligibleFranchisePinSet } = coverage;
  const invalidLabs = form.performingLaboratoryIds.some(
    (id) => !labs.some((l) => l._id === id && l.pincodes?.length),
  );
  const invalidPins = form.coveredPincodes.some((pin) => !eligibleFranchisePinSet.has(pin));
  const saveMutation = useMutation({
    mutationFn: async () => {
      const tatHours = tatUnit === 'DAYS' ? Math.max(1, tatValue) * 24 : Math.max(1, tatValue);
      const cleanDesc = sanitizeRichHtml(form.description);
      const payload = {
        name: form.name.trim(),
        packageCode: form.packageCode.trim().toUpperCase() || undefined,
        diagnosticBrand: form.diagnosticBrand.trim(),
        categoryId: categories.find((c) => c.slug === form.categorySlug)?._id,
        performingLaboratoryIds: form.performingLaboratoryIds,

        businessModel: 'FRANCHISE' as const,
        categorySlug: form.categorySlug,
        reportTurnaroundHours: tatHours,
        description: cleanDesc,
        shortDescription: cleanDesc
          .replace(/<[^>]+>/g, ' ')
          .trim()
          .slice(0, 180),
        fastingRequired: form.fastingRequired,
        fastingHours: form.fastingRequired ? Math.max(1, form.fastingHours) : undefined,
        preparation: form.preparation.trim() || '',
        includedTestIds: Array.from(new Set(form.includedTestIds)),
        mrpPaise,
        pricePaise,
        specialDiscountPercent: form.specialDiscountPercent,
        b2bCostPaise:
          hasPermission('finance.view') && form.b2bCostRupees !== ''
            ? Math.round(Number(form.b2bCostRupees) * 100)
            : undefined,
        isRecommended: form.isRecommended,
        featured: form.isRecommended,
        coveredPincodes: form.coveredPincodes,
        isActive: form.isActive && !pending,
        ...(reviewed ? { medicalReviewStatus: 'APPROVED' as const } : {}),
        publicationStatus: (pending
          ? 'PENDING_REVIEW'
          : form.isActive
            ? 'PUBLISHED'
            : 'ARCHIVED') as 'PUBLISHED' | 'PENDING_REVIEW' | 'ARCHIVED',
      };
      if (mode === 'new') {
        return adminApi.createPackage(payload);
      }
      return adminApi.updatePackage(packageId!, payload);
    },
    onSuccess: () => {
      toast.success(
        pending
          ? 'Package submitted for review'
          : form.isActive
            ? 'Package saved to catalog'
            : 'Inactive package saved',
      );
      setDirty(false);
      void qc.invalidateQueries({ queryKey: ['admin', 'packages'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'categories'] });
      void qc.invalidateQueries({ queryKey: ['admin'] });
      markSaved();
      onNavigate('packages');
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Unable to save health package';
      setFormError(msg);
      toast.error(msg);
    },
  });
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (saveMutation.isPending) return;
    setFormError(null);
    if (!form.diagnosticBrand.trim()) return setFormError('Enter a diagnostic brand name.');
    if (coverage.unavailable || categoryError || loadingCategories)
      return setFormError('Wait for categories and coverage to load or retry.');
    if (invalidLabs || invalidPins)
      return setFormError('Clear or replace unavailable branches or PINs before saving.');
    if (testsError || loadingTests || selectedTestsList.length !== form.includedTestIds.length)
      return setFormError('Review unavailable included tests.');
    if (
      !Number.isFinite(finalPrice) ||
      finalPrice < 100 ||
      form.specialDiscountPercent < 0 ||
      form.specialDiscountPercent > 100
    )
      return setFormError('Enter a valid promo with a final price of at least \u20b91.');
    if (!Number.isInteger(tatValue) || tatValue < 1) {
      setFormError('Enter the verified turnaround time.');
      return;
    }
    if (form.fastingRequired && form.fastingHours < 1) {
      setFormError('Enter verified fasting hours.');
      return;
    }
    if (form.name.trim().length < 2) {
      setFormError('Package Title is required.');
      return;
    }
    if (
      pending &&
      existingPkg?.isActive &&
      ['PUBLISHED', 'APPROVED'].includes(existingPkg.publicationStatus)
    ) {
      setFormError(
        'Editing this published package requires publishing permission and medical approval.',
      );
      return;
    }
    if (!form.packageCode.trim()) {
      setFormError('Package Code is required.');
      return;
    }
    if (!categories.some((c) => c.slug === form.categorySlug && c.isActive !== false)) {
      setFormError('Please select a Category.');
      return;
    }
    if (form.includedTestIds.length === 0) {
      setFormError('Select at least one pathology test to include in this package.');
      return;
    }
    if (mrpPaise < 100) {
      setFormError('Enter a valid package MRP.');
      return;
    }
    if (pricePaise < 100) {
      setFormError('Package Bundle Selling Price must be at least ₹1.');
      return;
    }
    if (mrpPaise > 0 && pricePaise > mrpPaise) {
      setFormError('Package Bundle Selling Price cannot exceed Original MRP.');
      return;
    }
    saveMutation.mutate();
  };
  const handleBack = () => {
    onNavigate('packages');
  };
  if (detailError) return <p role="alert">{detailError.message}</p>;
  if (mode !== 'new' && loadingPkg) {
    return (
      <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center text-xs text-[#667085]">
        Loading health package configuration...
      </div>
    );
  }
  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <Package className="h-6 w-6 text-[#A16207]" />
            {mode === 'new'
              ? 'Create New Health Package'
              : mode === 'view'
                ? `Health Package Details — ${form.name}`
                : `Edit Health Package — ${form.packageCode || form.name}`}
          </h1>
          <p className="mt-1 text-xs text-[#667085]">
            Bundle multiple diagnostic tests into a centrally managed PATHLINE health package.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleBack}>
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back to Packages List
          </Button>
          {isView && packageId ? (
            <Button
              type="button"
              size="sm"
              className="bg-[#FFCC00] font-bold text-[#101828]"
              onClick={() => onNavigate(`catalog/packages/${packageId}/edit`)}
            >
              Edit Package
            </Button>
          ) : null}
        </div>
      </div>
      {formError ? (
        <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-semibold text-[#DC2626]">
          {formError}
        </div>
      ) : null}
      {/* Two-Column 65% / 35% Desktop Layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT COLUMN (~65%) */}
        <div className="space-y-5 lg:col-span-8">
          {/* Section 1 — Package Master */}
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm space-y-4">
            <h2 className="border-b border-[#F1F5F9] pb-2.5 font-heading text-base font-bold text-[#101828]">
              1. Package Master
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#344054]">
                  Package Title <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  disabled={isView}
                  value={form.name}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, name: e.target.value }));
                    setDirty(true);
                  }}
                  placeholder="e.g. Complete Health Profile"
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 text-xs font-medium focus:border-[#FFCC00] focus:outline-none disabled:bg-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#344054]">
                  Package Code <span className="text-[#DC2626]">*</span>
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    disabled={isView}
                    value={form.packageCode}
                    onChange={(e) => {
                      setForm((prev) => ({
                        ...prev,
                        packageCode: e.target.value.toUpperCase(),
                      }));
                      setDirty(true);
                    }}
                    placeholder="e.g. PL-PKG-ADV"
                    className="h-10 flex-1 rounded-xl border border-[#E4E7EC] px-3 font-mono text-xs font-bold focus:border-[#FFCC00] focus:outline-none disabled:bg-[#F8FAFC]"
                  />
                  {!isView ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleSuggestCode()}
                    >
                      Suggest
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
            <PerformingFranchiseSelector
              brandName={form.diagnosticBrand}
              onChangeBrand={(brand) => {
                setForm((prev) => ({ ...prev, diagnosticBrand: brand }));
                setDirty(true);
              }}
              labs={labs}
              states={coverage.states}
              status={coverage.status('franchise laboratories')}
              selectedLabIds={form.performingLaboratoryIds}
              onChangeLabs={(nextIds) => {
                setForm((prev) => ({ ...prev, performingLaboratoryIds: nextIds }));
                setDirty(true);
              }}
              disabled={isView}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {categoryError ? (
                <p role="alert">
                  Unable to load medical categories.{' '}
                  <button type="button" onClick={() => void retryCategories()}>
                    Retry
                  </button>
                </p>
              ) : (
                <SearchableCategorySelect
                  options={categories}
                  value={form.categorySlug}
                  disabled={isView || loadingCategories}
                  onChange={(categorySlug) => {
                    setForm((prev) => ({ ...prev, categorySlug }));
                    setDirty(true);
                  }}
                />
              )}
              <div>
                <label className="block text-xs font-semibold text-[#344054]">
                  Turnaround Time (TAT)
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="number"
                    min={1}
                    disabled={isView}
                    value={tatValue}
                    onChange={(e) => {
                      setTatValue(Math.max(1, Number(e.target.value) || 1));
                      setDirty(true);
                    }}
                    className="h-10 w-24 rounded-xl border border-[#E4E7EC] px-3 text-xs font-bold disabled:bg-[#F8FAFC]"
                  />
                  <select
                    disabled={isView}
                    value={tatUnit}
                    onChange={(e) => {
                      setTatUnit(e.target.value as 'HOURS' | 'DAYS');
                      setDirty(true);
                    }}
                    className="h-10 flex-1 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold disabled:bg-[#F8FAFC]"
                  >
                    <option value="HOURS">Hours</option>
                    <option value="DAYS">Days</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <label className="block text-xs font-semibold text-[#344054]">
                  Fasting Requirement
                </label>
                <div className="mt-1.5 flex h-10 items-center gap-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 text-xs">
                  <input
                    type="checkbox"
                    disabled={isView}
                    checked={form.fastingRequired}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, fastingRequired: e.target.checked }));
                      setDirty(true);
                    }}
                    className="h-4 w-4 rounded accent-[#101828]"
                  />
                  <span className="font-semibold text-[#101828]">Fasting</span>
                  {form.fastingRequired ? (
                    <input
                      type="number"
                      min={1}
                      max={24}
                      disabled={isView}
                      value={form.fastingHours}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, fastingHours: Number(e.target.value) || 10 }))
                      }
                      className="ml-auto h-7 w-14 rounded-lg border border-[#E4E7EC] bg-white px-1.5 text-center font-bold"
                    />
                  ) : null}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#344054]">
                  Patient Preparation Notes
                </label>
                <input
                  disabled={isView}
                  value={form.preparation}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, preparation: e.target.value }));
                    setDirty(true);
                  }}
                  placeholder="e.g. 10 hours overnight fasting required. Drink water normally."
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 text-xs disabled:bg-[#F8FAFC]"
                />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#344054]">
                Package Description
              </label>
              {isView ? (
                <div
                  className="prose prose-sm max-w-none rounded-xl border border-[#E4E7EC] bg-[#FAFAFA] p-4 text-xs text-[#101828]"
                  dangerouslySetInnerHTML={{
                    __html: sanitizeRichHtml(form.description) || '<p>No description recorded.</p>',
                  }}
                />
              ) : (
                <RichTextEditor
                  value={form.description}
                  onChange={(html) => {
                    setForm((prev) => ({ ...prev, description: html }));
                    setDirty(true);
                  }}
                  minHeightClass="min-h-[160px]"
                  placeholder="Describe clinical benefits, organs screened, and diagnostic overview..."
                />
              )}
            </div>
          </div>
          {/* Section 2 — Select Included Pathology Tests */}
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-2.5">
              <div>
                <h2 className="font-heading text-base font-bold text-[#101828]">
                  2. Select Included Pathology Tests
                </h2>
                <p className="text-[11px] text-[#667085]">
                  Choose centralized tests and official package components to bundle into this
                  package.
                </p>
              </div>
              <span className="rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-bold text-[#1D4ED8]">
                {selectedTestsList.length} Tests Selected
              </span>
            </div>
            {!isView ? (
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                  <input
                    type="text"
                    value={testSearch}
                    onChange={(e) => setTestSearch(e.target.value)}
                    placeholder="Search by test name, code, brand or category..."
                    className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] pl-9 pr-3 text-xs focus:border-[#FFCC00] focus:bg-white focus:outline-none"
                  />
                </div>
                {testSearch ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setTestSearch('')}
                  >
                    Clear
                  </Button>
                ) : null}
              </div>
            ) : null}
            {/* Selected Tests Removable Chips */}
            {selectedTestsList.length > 0 ? (
              <div className="rounded-xl border border-[#FDE68A] bg-[#FFFCF2] p-3 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#946200]">
                  Included in Package ({selectedTestsList.length} Tests •{' '}
                  {uniqueClinicalParameterCount} Unique Parameters)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedTestsList.map((t) => (
                    <span
                      key={t._id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7DCC1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#101828]"
                    >
                      <span>{t.name}</span>
                      <span className="font-mono text-[10px] text-[#667085]">
                        ({t.parameterCount}p · {formatInr(t.pricePaise)})
                      </span>
                      {!isView ? (
                        <button
                          type="button"
                          aria-label={`Remove ${t.name}`}
                          onClick={() => toggleIncludedTest(t._id)}
                          className="text-[#667085] hover:text-[#DC2626]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      ) : null}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            {testsError ? (
              <p role="alert">
                Unable to load pathology tests.{' '}
                <button type="button" onClick={() => void retryTests()}>
                  Retry
                </button>
              </p>
            ) : loadingTests ? (
              <p>Loading pathology tests...</p>
            ) : (
              !isView && (
                <SelectionActions
                  total={activeTests.length}
                  selected={form.includedTestIds.length}
                  filtered={!!testSearch.trim()}
                  visible={filteredTests.length}
                  checked={filteredTests.filter((t) => form.includedTestIds.includes(t._id)).length}
                  onClear={() => {
                    setForm((prev) => ({ ...prev, includedTestIds: [] }));
                    setDirty(true);
                  }}
                  onToggle={(all) => {
                    const visible = new Set(filteredTests.map((t) => t._id));
                    setForm((prev) => ({
                      ...prev,
                      includedTestIds: all
                        ? [...new Set([...prev.includedTestIds, ...visible])]
                        : prev.includedTestIds.filter((id) => !visible.has(id)),
                    }));
                    setDirty(true);
                  }}
                />
              )
            )}
            <div className="max-h-72 divide-y divide-[#F1F5F9] overflow-y-auto rounded-xl border border-[#E4E7EC]">
              {loadingTests || testsError ? null : filteredTests.length === 0 ? (
                <p className="p-4 text-center text-xs text-[#667085]">
                  No centralized pathology tests match your search.
                </p>
              ) : (
                filteredTests.map((test) => {
                  const checked = form.includedTestIds.includes(test._id);
                  return (
                    <label
                      key={test._id}
                      className={`flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-xs transition ${
                        checked ? 'bg-[#FFFBEB]' : 'hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          disabled={isView}
                          checked={checked}
                          onChange={() => toggleIncludedTest(test._id)}
                          className="h-4 w-4 rounded accent-[#101828]"
                        />
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-[#101828]">
                            {test.name}
                          </span>
                          <span className="block font-mono text-[10px] text-[#667085]">
                            {test.code} • {test.diagnosticBrand || 'PATHLINE Diagnostics'}
                            {(test as unknown as { isStandaloneBookable?: boolean })
                              .isStandaloneBookable === false
                              ? ' • Package Component'
                              : ''}
                          </span>
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-3 tabular-nums">
                        <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-bold text-[#344054]">
                          {test.parameterCount} params
                        </span>
                        <span className="font-bold text-[#101828]">
                          {formatInr(test.pricePaise)}
                        </span>
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          </div>
        </div>
        {/* RIGHT COLUMN (~35%) */}
        <div className="space-y-5 lg:col-span-4">
          {/* Section 3 — Bundle Pricing & Tests Included */}
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm space-y-4">
            <h2 className="border-b border-[#F1F5F9] pb-2.5 font-heading text-base font-bold text-[#101828]">
              3. Bundle Pricing &amp; Tests Included
            </h2>
            <div className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-xs">
              <span className="text-[#475467]">Individual test value (information only)</span>
              <span className="font-mono font-bold text-[#101828]">
                {formatInr(sumIndividualPaise)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#344054]">
                  Original MRP (₹)
                </label>
                <input
                  type="number"
                  min={1}
                  disabled={isView}
                  step="0.01"
                  value={form.mrpRupees}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, mrpRupees: Number(e.target.value) || 0 }));
                    setDirty(true);
                  }}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-bold disabled:bg-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#344054]">
                  Selling Price (₹) <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="number"
                  min={1}
                  disabled={isView}
                  step="0.01"
                  value={form.priceRupees}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, priceRupees: Number(e.target.value) || 0 }));
                    setDirty(true);
                  }}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-bold disabled:bg-[#F8FAFC]"
                />
              </div>
              <label className="col-span-2 text-xs font-semibold text-[#344054]">
                Special Promo Discount (%)
                <input
                  type="number"
                  required
                  min={0}
                  max={100}
                  step="0.01"
                  disabled={isView}
                  value={form.specialDiscountPercent}
                  onChange={(e) => {
                    setForm((prev) => ({
                      ...prev,
                      specialDiscountPercent: Number(e.target.value),
                    }));
                    setDirty(true);
                  }}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-bold disabled:bg-[#F8FAFC]"
                />
              </label>
            </div>
            {hasPermission('finance.view') && (
              <div>
                <label className="block text-xs font-semibold text-[#344054]">
                  Net B2B Rate Paid to Lab (₹){' '}
                  <span className="text-[10px] text-[#667085]">(Admin-only)</span>
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={isView}
                  step="0.01"
                  value={form.b2bCostRupees}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, b2bCostRupees: e.target.value }));
                    setDirty(true);
                  }}
                  placeholder="Internal settlement cost in INR"
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-bold disabled:bg-[#F8FAFC]"
                />
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3">
                <p className="text-[10px] font-bold uppercase text-[#667085]">
                  Total Included Tests
                </p>
                <p className="mt-0.5 font-heading text-xl font-extrabold text-[#101828]">
                  {selectedTestsList.length}
                </p>
              </div>
              <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3">
                <p className="text-[10px] font-bold uppercase text-[#667085]">
                  Clinical Parameters
                </p>
                <p className="mt-0.5 font-heading text-xl font-extrabold text-[#1D4ED8]">
                  {uniqueClinicalParameterCount}
                </p>
              </div>
            </div>
            {/* Live Pricing Preview */}
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFCF2] p-3.5 text-xs space-y-1.5">
              <p className="flex items-center gap-1.5 font-bold text-[#946200]">
                <CheckCircle2 className="h-3.5 w-3.5" /> Live Customer Pricing Preview
              </p>
              <div className="flex justify-between">
                <span className="text-[#475467]">Declared MRP</span>
                <span className="font-mono text-[#667085] line-through">{formatInr(mrpPaise)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#475467]">Final Customer Price</span>
                <span className="font-heading text-base font-extrabold text-[#101828]">
                  {formatInr(finalPrice)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#475467]">Savings vs MRP</span>
                <span className="font-bold text-[#047857]">
                  {formatInr(discountPaise)} ({discountPct}% OFF)
                </span>
              </div>
            </div>
            <label className="flex items-center justify-between rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs font-bold text-[#946200]">
              <span className="flex items-center gap-1.5">
                <Star className="h-3.5 w-3.5 text-[#D97706]" />
                Mark as Admin Recommended
              </span>
              <input
                type="checkbox"
                disabled={isView}
                checked={form.isRecommended}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, isRecommended: e.target.checked }));
                  setDirty(true);
                }}
                className="h-4 w-4 rounded accent-[#101828]"
              />
            </label>
            <div>
              <label className="block text-xs font-semibold text-[#344054]">Catalog Status</label>
              <select
                disabled={isView}
                value={form.isActive ? 'ACTIVE' : 'INACTIVE'}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, isActive: e.target.value === 'ACTIVE' }));
                  setDirty(true);
                }}
                className="mt-1.5 h-10 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold text-[#101828] disabled:bg-[#F8FAFC]"
              >
                <option value="ACTIVE">Active — Visible &amp; Bookable</option>
                <option value="INACTIVE">Inactive — Hidden &amp; Not Bookable</option>
              </select>
            </div>
          </div>
          {/* Section 4 — Serviceable PIN Zones */}
          {!coverage.unavailable && invalidLabs && (
            <p role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#DC2626]">
              One or more selected laboratories are inactive, unavailable, or outside your authorized territory.
            </p>
          )}
          {!coverage.unavailable && !invalidLabs && invalidPins && (
            <p role="status" className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
              Some selected PIN codes require laboratory coverage mapping in Partner Labs before customers can book in those areas.
            </p>
          )}
          <FranchiseCoverageFields
            areas={coverage.areas}
            status={coverage.status('serviceable PIN codes')}
            selectedPincodes={form.coveredPincodes}
            eligibleFranchisePinSet={eligibleFranchisePinSet}
            onChange={(nextPins) => {
              setForm((prev) => ({ ...prev, coveredPincodes: nextPins }));
              setDirty(true);
            }}
            disabled={isView}
          />
          {!isView &&
            hasPermission('medical.review') &&
            existingPkg?.medicalReviewStatus !== 'APPROVED' && (
              <label className="block text-sm">
                <input
                  type="checkbox"
                  checked={reviewed}
                  onChange={(e) => {
                    confirmReview(e.target.checked);
                    setDirty(true);
                  }}
                />{' '}
                I have reviewed and approve the medical content.
              </label>
            )}
          {!isView && pending && (
            <p className="text-sm">
              Publication requires medical approval and catalogue publishing permission. This
              submission will remain hidden until approved.
            </p>
          )}
          {!isView ? (
            <Button
              type="submit"
              disabled={
                saveMutation.isPending ||
                coverage.unavailable ||
                loadingCategories ||
                loadingTests ||
                testsError
              }
              className="h-11 w-full bg-[#FFCC00] text-sm font-extrabold text-[#101828] shadow-sm hover:bg-[#F5B800]"
            >
              {saveMutation.isPending
                ? 'Saving...'
                : pending
                  ? 'Submit for Review'
                  : mode === 'new' && form.isActive
                    ? 'Publish Health Package'
                    : 'Save Changes'}
            </Button>
          ) : null}
        </div>
      </div>
    </form>
  );
};
