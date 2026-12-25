import {
  SearchableCategorySelect,
  SelectionActions,
  useCatalogueCoverage,
} from '../../components/catalog/CatalogueFields.js';
import { useUnsavedChanges } from '../../components/catalog/useUnsavedChanges.js';
import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, FlaskConical, Plus, Search, Star, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@pathline/shared-ui';
import { useAdminPortal } from '../../context/AdminPortalContext.js';
import type { AdminTestParameter } from '../../services/adminApi.js';
import { FranchiseCoverageFields } from '../../components/catalog/FranchiseCoverageFields.js';
import { PerformingFranchiseSelector } from '../../components/catalog/PerformingFranchiseSelector.js';
import { RichTextEditor, sanitizeRichHtml } from '../../components/catalog/RichTextEditor.js';
import { formatInr } from '../../utils/formatters.js';
const SPECIMEN_OPTIONS = [
  'Blood',
  'Blood (EDTA Whole Blood)',
  'Serum',
  'Plasma',
  'Urine',
  'Stool',
  'Swab',
  'Whole Blood / Serum',
];
export const TestEditorPage: React.FC<{
  mode: 'new' | 'edit' | 'view';
  testId?: string;
}> = ({ mode, testId }) => {
  const { user, adminApi, onNavigate } = useAdminPortal();
  const qc = useQueryClient();
  const isView = mode === 'view';
  const [dirty, setDirty] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [paramSearch, setParamSearch] = useState('');
  const [customParamInput, setCustomParamInput] = useState('');
  const [tatUnit, setTatUnit] = useState<'HOURS' | 'DAYS'>('HOURS');
  const [tatValue, setTatValue] = useState(0);
  const [form, setForm] = useState({
    name: '',
    code: '',
    diagnosticBrand: '',
    performingLaboratoryIds: [] as string[],
    categorySlug: '',
    parameterCount: 1,
    sampleType: '',
    fastingRequired: false,
    fastingHours: 0,
    preparation: '',
    aboutTest: '',
    mrpRupees: 0,
    priceRupees: 0,
    specialDiscountPercent: 0,
    isRecommended: false,
    isActive: true,
    coveredPincodes: [] as string[],
  });
  const [parametersChanged, markParametersChanged] = useState(false);
  const paramKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();
  const [selectedParams, setSelectedParams] = useState<AdminTestParameter[]>([]);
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
    data: paramLibrary = [],
    isLoading: paramsLoading,
    isError: paramsError,
    refetch: retryParams,
  } = useQuery({
    queryKey: ['admin', 'clinical-parameters', user.id, user.assignedStates],
    queryFn: () => adminApi.getClinicalParameters(),
  });
  const {
    data: existingTest,
    error: detailError,
    isLoading: loadingTest,
  } = useQuery({
    queryKey: ['admin', 'test', user.id, user.assignedStates, testId],
    queryFn: () => adminApi.getTestById(testId!),
    enabled: Boolean(testId && mode !== 'new'),
  });
  useEffect(() => {
    if (dirty || !existingTest || mode === 'new') return;
    const hrs = existingTest.reportTurnaroundHours ?? 0;
    if (hrs >= 48 && hrs % 24 === 0) {
      setTatUnit('DAYS');
      setTatValue(hrs / 24);
    } else {
      setTatUnit('HOURS');
      setTatValue(hrs);
    }
    const flatGroupParams = (existingTest.parameterGroups ?? []).flatMap((g) => g.parameters ?? []);
    const initialParams = flatGroupParams.length
      ? flatGroupParams
      : (existingTest.parameters ?? []);
    setSelectedParams([...new Map(initialParams.map((p) => [paramKey(p.name), p])).values()]);
    setForm({
      name: existingTest.name,
      code: existingTest.code,
      diagnosticBrand: existingTest.diagnosticBrand || 'PATHLINE Diagnostics',
      performingLaboratoryIds: existingTest.performingLaboratoryIds ?? [],
      categorySlug: existingTest.categorySlug,
      parameterCount: Math.max(1, initialParams.length || existingTest.parameterCount || 1),
      sampleType: existingTest.sampleType || '',
      fastingRequired: Boolean(existingTest.fastingRequired),
      fastingHours: existingTest.fastingHours ?? 0,
      preparation: existingTest.preparation ?? '',
      aboutTest: existingTest.aboutTest || existingTest.shortDescription || '',
      mrpRupees:
        (existingTest.mrpPaise ?? existingTest.prePromoPricePaise ?? existingTest.pricePaise ?? 0) /
        100,
      priceRupees: (existingTest.prePromoPricePaise ?? existingTest.pricePaise ?? 0) / 100,
      specialDiscountPercent: existingTest.specialDiscountPercent ?? 0,
      isRecommended: Boolean(existingTest.isRecommended),
      isActive: existingTest.isActive !== false,
      coveredPincodes: existingTest.coveredPincodes ?? [],
    });
    setDirty(false);
  }, [existingTest, mode]);
  const markSaved = useUnsavedChanges(dirty && !isView);
  const filteredParamLibrary = useMemo(() => {
    const q = paramSearch.trim().toLowerCase();
    return paramLibrary.filter(
      (p) =>
        !q || p.name.toLowerCase().includes(q) || (p.abbreviation ?? '').toLowerCase().includes(q),
    );
  }, [paramLibrary, paramSearch]);
  const selectedParamKeys = useMemo(
    () => new Set(selectedParams.map((p) => paramKey(p.name))),
    [selectedParams],
  );
  useEffect(() => {
    if (mode !== 'new' || form.code || form.name.trim().length < 2) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void adminApi
        .suggestTestCode(form.name)
        .then((result) => {
          if (active)
            setForm((prev) => (prev.code ? prev : { ...prev, code: result.suggestedCode }));
        })
        .catch(() => {
          if (active) toast.error('Enter a unique code manually or retry Suggest');
        });
    }, 500);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [mode, form.name, form.code, adminApi]);
  const handleSuggestCode = async () => {
    try {
      const res = await adminApi.suggestTestCode(form.name || 'TEST');
      setForm((prev) => ({ ...prev, code: res.suggestedCode }));
      setDirty(true);
    } catch {
      toast.error('Unable to suggest test code right now.');
    }
  };
  const addParameterMutation = useMutation({
    mutationFn: () =>
      adminApi.createClinicalParameters({
        names: customParamInput,
        specimenType: form.sampleType,
      }),
    onSuccess: (res) => {
      const newlyAdded = [...(res.created ?? [])];
      const combinedNames = customParamInput
        .split(/[\n,]+/)
        .map((n) => n.trim().replace(/\s+/g, ' '))
        .filter((n) => n.length >= 2);
      const nextSelected = [...selectedParams];
      const existingKeys = new Set(nextSelected.map((p) => paramKey(p.name)));
      for (const name of combinedNames) {
        const key = name.toLowerCase();
        if (!existingKeys.has(key)) {
          existingKeys.add(key);
          nextSelected.push({
            clinicalParameterId: res.items.find((item) => paramKey(item.name) === key)?._id,
            name,
            specimenType: form.sampleType,
            displayOrder: nextSelected.length + 1,
            isActive: true,
          });
        }
      }
      markParametersChanged(true);
      setSelectedParams(nextSelected);
      setForm((prev) => ({ ...prev, parameterCount: Math.max(1, nextSelected.length) }));
      setCustomParamInput('');
      setDirty(true);
      void qc.invalidateQueries({ queryKey: ['admin', 'clinical-parameters'] });
      toast.success(
        newlyAdded.length > 0
          ? `Added ${newlyAdded.length} parameter(s) to library & test`
          : 'Selected existing matching parameter(s)',
      );
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to add parameter'),
  });
  function changeParams(next: AdminTestParameter[]) {
    markParametersChanged(true);
    setSelectedParams(next);
    setDirty(true);
  }
  function selectParams(all: boolean, items: typeof paramLibrary) {
    const visible = new Set(items.map((p) => paramKey(p.name)));
    const next = all
      ? [
          ...selectedParams,
          ...items
            .filter((p) => !selectedParamKeys.has(paramKey(p.name)))
            .map((p, i) => ({
              name: p.name,
              clinicalParameterId: p._id,
              abbreviation: p.abbreviation,
              specimenType: p.specimenType || form.sampleType,
              unit: p.unit,
              referenceRangeNote: p.referenceRangeNote,
              description: p.description,
              displayOrder: selectedParams.length + i + 1,
              isActive: true,
            })),
        ]
      : selectedParams.filter((p) => !visible.has(paramKey(p.name)));
    changeParams(next);
  }
  const finalCustomerPrice = Math.max(
    0,
    Math.round(form.priceRupees * (1 - (Number(form.specialDiscountPercent) || 0) / 100) * 100) /
      100,
  );
  const effectiveDiscountPct =
    form.mrpRupees > 0 && finalCustomerPrice < form.mrpRupees
      ? Math.round(((form.mrpRupees - finalCustomerPrice) / form.mrpRupees) * 100)
      : 0;
  const coverage = useCatalogueCoverage(
    form.performingLaboratoryIds,
    [],
    existingTest?.catalogueState,
  );
  const { labs, eligibleFranchisePinSet } = coverage;
  const invalidLabs = form.performingLaboratoryIds.some(
    (id) => !labs.some((l) => l._id === id && l.pincodes?.length),
  );
  const invalidPins = form.coveredPincodes.some((pin) => !eligibleFranchisePinSet.has(pin));
  const saveMutation = useMutation({
    mutationFn: async () => {
      const tatHours = tatUnit === 'DAYS' ? Math.max(1, tatValue) * 24 : Math.max(1, tatValue);
      const payload = {
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        diagnosticBrand: form.diagnosticBrand.trim(),
        categoryId: categories.find((c) => c.slug === form.categorySlug)?._id,
        performingLaboratoryIds: form.performingLaboratoryIds,

        categorySlug: form.categorySlug,
        sampleType: form.sampleType.trim(),
        parameterCount: Math.max(1, selectedParams.length || Number(form.parameterCount) || 1),
        ...(mode === 'new' || parametersChanged
          ? {
              parameters: selectedParams.map((p, idx) => ({
                ...p,
                displayOrder: idx + 1,
                isActive: true,
              })),
              ...(parametersChanged && existingTest?.parameterGroups?.length
                ? { parameterGroups: [] }
                : {}),
            }
          : {}),
        reportTurnaroundHours: tatHours,
        fastingRequired: form.fastingRequired,
        fastingHours: form.fastingRequired ? Math.max(1, form.fastingHours) : undefined,
        preparation: form.preparation.trim() || '',
        aboutTest: sanitizeRichHtml(form.aboutTest),
        shortDescription: sanitizeRichHtml(form.aboutTest)
          .replace(/<[^>]+>/g, ' ')
          .trim()
          .slice(0, 180),
        mrpPaise: Math.round(Number(form.mrpRupees || form.priceRupees) * 100),
        pricePaise: Math.round(Number(form.priceRupees) * 100),
        specialDiscountPercent: Math.min(
          100,
          Math.max(0, Number(form.specialDiscountPercent) || 0),
        ),
        isRecommended: form.isRecommended,
        isActive: form.isActive,
        coveredPincodes: form.coveredPincodes,
      };
      if (mode === 'new') {
        return adminApi.createTest(payload);
      }
      return adminApi.updateTest(testId!, payload);
    },
    onSuccess: () => {
      toast.success(mode === 'new' ? 'Pathology test published to catalog' : 'Test changes saved');
      setDirty(false);
      void qc.invalidateQueries({ queryKey: ['admin', 'tests', user.id, user.assignedStates] });
      void qc.invalidateQueries({ queryKey: ['admin', 'categories'] });
      void qc.invalidateQueries({ queryKey: ['admin'] });
      markSaved();
      onNavigate('tests');
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Unable to save pathology test';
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
    if ((mode === 'new' || parametersChanged) && !selectedParams.length)
      return setFormError('Select at least one clinical parameter.');
    if (!Number.isInteger(tatValue) || tatValue < 1) {
      setFormError('Enter the verified turnaround time.');
      return;
    }
    if (form.fastingRequired && form.fastingHours < 1) {
      setFormError('Enter verified fasting hours.');
      return;
    }
    if (form.name.trim().length < 2) {
      setFormError('Test Name is required (minimum 2 characters).');
      return;
    }
    if (form.code.trim().length < 2) {
      setFormError('Test Code is required.');
      return;
    }
    if (!categories.some((c) => c.slug === form.categorySlug && c.isActive !== false)) {
      setFormError('Please select a Medical Category.');
      return;
    }
    if (!form.sampleType.trim()) {
      setFormError('Sample Specimen Type is required.');
      return;
    }
    if (form.specialDiscountPercent > 0 && !form.mrpRupees) {
      setFormError('Enter the original MRP for a discounted listing.');
      return;
    }
    if (form.priceRupees < 1) {
      setFormError('Selling Price must be at least ₹1.');
      return;
    }
    if (form.mrpRupees > 0 && form.priceRupees > form.mrpRupees) {
      setFormError('Selling Price cannot exceed Original MRP.');
      return;
    }
    if (
      parametersChanged &&
      existingTest?.parameterGroups?.length &&
      !confirm('Replace grouped parameters with the selected flat list?')
    )
      return;
    if (form.specialDiscountPercent < 0 || form.specialDiscountPercent > 100) {
      setFormError('Special Promo Discount % must be between 0 and 100.');
      return;
    }
    saveMutation.mutate();
  };
  const handleBack = () => {
    onNavigate('tests');
  };
  if (detailError) return <p role="alert">{detailError.message}</p>;
  if (mode !== 'new' && loadingTest) {
    return (
      <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center text-xs text-[#667085]">
        Loading pathology test configuration...
      </div>
    );
  }
  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <FlaskConical className="h-6 w-6 text-[#0284C7]" />
            {mode === 'new'
              ? 'Create New Pathology Test'
              : mode === 'view'
                ? `Pathology Test Details — ${form.name}`
                : `Edit Pathology Test — ${form.code}`}
          </h1>
          <p className="mt-1 text-xs text-[#667085]">
            Define clinical parameters, centralized pricing, turnaround time and franchise service
            availability.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleBack}>
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back to Tests List
          </Button>
          {isView && testId ? (
            <Button
              type="button"
              size="sm"
              className="bg-[#FFCC00] font-bold text-[#101828]"
              onClick={() => onNavigate(`catalog/tests/${testId}/edit`)}
            >
              Edit Test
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
          {/* Section 1 — Basic Test Details */}
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm space-y-4">
            <h2 className="border-b border-[#F1F5F9] pb-2.5 font-heading text-base font-bold text-[#101828]">
              1. Basic Test Details
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#344054]">
                  Test Name <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  disabled={isView}
                  value={form.name}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, name: e.target.value }));
                    setDirty(true);
                  }}
                  placeholder="e.g. Complete Blood Count (CBC)"
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 text-xs font-medium focus:border-[#FFCC00] focus:outline-none disabled:bg-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#344054]">
                  Test Code <span className="text-[#DC2626]">*</span>
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    disabled={isView}
                    value={form.code}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, code: e.target.value.toUpperCase() }));
                      setDirty(true);
                    }}
                    placeholder="e.g. FR-T-038"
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
                  Turnaround Time (TAT) <span className="text-[#DC2626]">*</span>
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
                    className="h-10 w-28 rounded-xl border border-[#E4E7EC] px-3 text-xs font-bold disabled:bg-[#F8FAFC]"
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
                    <option value="DAYS">Days (24 hrs/day)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
          {/* Section 2 — Included Tests & Clinical Parameters */}
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm space-y-4">
            <h2 className="border-b border-[#F1F5F9] pb-2.5 font-heading text-base font-bold text-[#101828]">
              2. Included Tests &amp; Clinical Parameters
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-[#344054]">
                  Included Tests Count
                </label>
                <input
                  readOnly
                  aria-label="Included Tests Count"
                  value={
                    selectedParams.length ||
                    (!parametersChanged && existingTest?.parameterCount) ||
                    0
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-bold disabled:bg-[#F8FAFC]"
                />
                <p className="mt-1 text-[10px] text-[#667085]">
                  {selectedParams.length} parameter(s) selected below
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#344054]">
                  Sample Specimen Type <span className="text-[#DC2626]">*</span>
                </label>
                <select
                  disabled={isView}
                  value={SPECIMEN_OPTIONS.includes(form.sampleType) ? form.sampleType : 'CUSTOM'}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v !== 'CUSTOM') {
                      setForm((prev) => ({ ...prev, sampleType: v }));
                      setDirty(true);
                    }
                  }}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold disabled:bg-[#F8FAFC]"
                >
                  {SPECIMEN_OPTIONS.map((sp) => (
                    <option key={sp} value={sp}>
                      {sp}
                    </option>
                  ))}
                  {!SPECIMEN_OPTIONS.includes(form.sampleType) ? (
                    <option value="CUSTOM">{form.sampleType}</option>
                  ) : null}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#344054]">
                  Fasting Required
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
                        setForm((prev) => ({ ...prev, fastingHours: Number(e.target.value) || 8 }))
                      }
                      className="ml-auto h-7 w-16 rounded-lg border border-[#E4E7EC] bg-white px-2 text-center font-bold"
                    />
                  ) : null}
                </div>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#344054]">
                Fasting / Patient Preparation Instructions
              </label>
              <input
                disabled={isView}
                value={form.preparation}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, preparation: e.target.value }));
                  setDirty(true);
                }}
                placeholder="e.g. 10–12 hours overnight fasting required. Water permitted."
                className="mt-1.5 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 text-xs disabled:bg-[#F8FAFC]"
              />
            </div>
            {/* Reusable Sub-Tests Library */}
            <div className="rounded-xl border border-[#E4E7EC] bg-[#FAFAFA] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-[#101828]">
                    Reusable Sub-Tests &amp; Clinical Parameters Library ({paramLibrary.length})
                  </h3>
                  <p className="text-[11px] text-[#667085]">
                    Select existing clinical parameters or add new custom sub-tests (comma or
                    newline separated).
                  </p>
                </div>
              </div>
              {!isView ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="relative flex items-center gap-1.5">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
                      <input
                        type="text"
                        value={paramSearch}
                        onChange={(e) => setParamSearch(e.target.value)}
                        placeholder="Search saved parameters..."
                        className="h-9 w-full rounded-lg border border-[#E4E7EC] bg-white pl-8 pr-3 text-xs focus:border-[#FFCC00] focus:outline-none"
                      />
                    </div>
                    {paramSearch ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setParamSearch('')}
                      >
                        Clear
                      </Button>
                    ) : null}
                  </div>
                  <div className="flex gap-1.5">
                    <textarea
                      rows={1}
                      value={customParamInput}
                      onChange={(e) => setCustomParamInput(e.target.value)}
                      placeholder="Add custom sub-tests (comma or newline separated)"
                      className="min-h-[36px] flex-1 resize-y rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs focus:border-[#FFCC00] focus:outline-none"
                    />
                    <Button
                      type="button"
                      size="sm"
                      className="bg-[#101828] font-bold text-white hover:bg-[#1D2939]"
                      disabled={!customParamInput.trim() || addParameterMutation.isPending}
                      onClick={() => addParameterMutation.mutate()}
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" /> Add
                    </Button>
                  </div>
                </div>
              ) : null}
              {/* Scrollable Selectable Parameter Chips */}
              {!isView ? (
                <div className="max-h-40 overflow-y-auto rounded-xl border border-[#E4E7EC] bg-white p-2.5">
                  {paramsError ? (
                    <p role="alert">
                      Unable to load parameters.{' '}
                      <button type="button" onClick={() => void retryParams()}>
                        Retry
                      </button>
                    </p>
                  ) : paramsLoading ? (
                    <p className="text-center text-[11px] text-[#667085]">
                      Loading parameter library...
                    </p>
                  ) : filteredParamLibrary.length === 0 ? (
                    <p className="text-center text-[11px] text-[#667085]">
                      No saved clinical parameters match your search.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      <SelectionActions
                        total={paramLibrary.length}
                        selected={selectedParams.length}
                        filtered={!!paramSearch.trim()}
                        visible={filteredParamLibrary.length}
                        checked={
                          filteredParamLibrary.filter((p) =>
                            selectedParamKeys.has(paramKey(p.name)),
                          ).length
                        }
                        onToggle={(all) => selectParams(all, filteredParamLibrary)}
                        onClear={() => changeParams([])}
                      />
                      {filteredParamLibrary.map((param) => {
                        const checked = selectedParamKeys.has(paramKey(param.name));
                        return (
                          <label
                            key={param._id}
                            className={
                              'flex cursor-pointer items-center gap-2 rounded-lg p-2 text-xs ' +
                              (checked ? 'bg-[#FFF4C2] font-semibold' : 'hover:bg-[#F8FAFC]')
                            }
                          >
                            <input
                              className="accent-[#101828]"
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => selectParams(e.target.checked, [param])}
                            />
                            <span className="break-words">{param.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : null}
              {/* Selected Parameters List */}
              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                  Selected Parameters ({selectedParams.length})
                </p>
                {selectedParams.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-[#E4E7EC] bg-white p-3 text-center text-[11px] text-[#667085]">
                    No sub-tests selected yet. Pick parameters from the library above or add custom
                    ones.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedParams.map((p, idx) => (
                      <span
                        key={`${p.name}-${idx}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E7EC] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#101828]"
                      >
                        <span>{p.name}</span>
                        {!isView ? (
                          <button
                            type="button"
                            aria-label={`Remove ${p.name}`}
                            onClick={() => {
                              changeParams(selectedParams.filter((_, i) => i !== idx));
                            }}
                            className="text-[#667085] hover:text-[#DC2626]"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        ) : null}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
          {/* Section 3 — Clinical Description (Rich Text Editor) */}
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm space-y-3">
            <h2 className="border-b border-[#F1F5F9] pb-2.5 font-heading text-base font-bold text-[#101828]">
              Clinical Description
            </h2>
            {isView ? (
              <div
                className="prose prose-sm max-w-none rounded-xl border border-[#E4E7EC] bg-[#FAFAFA] p-4 text-xs text-[#101828]"
                dangerouslySetInnerHTML={{
                  __html:
                    sanitizeRichHtml(form.aboutTest) || '<p>No clinical description recorded.</p>',
                }}
              />
            ) : (
              <RichTextEditor
                value={form.aboutTest}
                onChange={(html) => {
                  setForm((prev) => ({ ...prev, aboutTest: html }));
                  setDirty(true);
                }}
              />
            )}
          </div>
        </div>
        {/* RIGHT COLUMN (~35%) */}
        <div className="space-y-5 lg:col-span-4">
          {/* Pricing & Strikethrough */}
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm space-y-4">
            <h2 className="border-b border-[#F1F5F9] pb-2.5 font-heading text-base font-bold text-[#101828]">
              3. Pricing &amp; Strikethrough
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#344054]">
                  Original MRP (₹)
                </label>
                <input
                  type="number"
                  min={0}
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
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#344054]">
                Special Promo Discount % (0–100)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={isView}
                step="0.01"
                value={form.specialDiscountPercent}
                onChange={(e) => {
                  const val = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                  setForm((prev) => ({ ...prev, specialDiscountPercent: val }));
                  setDirty(true);
                }}
                className="mt-1.5 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-bold disabled:bg-[#F8FAFC]"
              />
            </div>
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFCF2] p-3.5 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[#667085]">Calculated Customer Price</span>
                <span className="font-heading text-base font-extrabold text-[#101828]">
                  {formatInr(Math.round(finalCustomerPrice * 100))}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#667085]">Effective Discount vs MRP</span>
                <span className="font-bold text-[#047857]">
                  {effectiveDiscountPct > 0 ? `${effectiveDiscountPct}% OFF` : 'No Discount'}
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
          {/* Section 4 — Serviceable PIN Codes */}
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
          {/* Publish Button */}
          {!isView ? (
            <Button
              type="submit"
              disabled={
                saveMutation.isPending ||
                coverage.unavailable ||
                loadingCategories ||
                addParameterMutation.isPending
              }
              className="h-11 w-full bg-[#FFCC00] text-sm font-extrabold text-[#101828] shadow-sm hover:bg-[#F5B800]"
            >
              {saveMutation.isPending
                ? 'Saving...'
                : mode === 'new'
                  ? 'Publish Test to Catalog'
                  : 'Save Changes'}
            </Button>
          ) : null}
        </div>
      </div>
    </form>
  );
};
