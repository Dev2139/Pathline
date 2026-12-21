import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  Calculator,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FlaskConical,
  KeyRound,
  Layers,
  MapPin,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, EnterpriseBadge, SideDrawer } from '@pathline/shared-ui';
import { useAdminPortal } from '../../context/AdminPortalContext.js';
import type {
  LabPerformanceRow,
  LabRecord,
  PackageRecord,
  TestRecord,
} from '../../services/adminApi.js';
import { escapeCsvCell, formatInr } from '../../utils/formatters.js';

type CategoryItem = {
  _id: string;
  name: string;
  slug: string;
  categoryType?: string;
  shortDescription?: string;
  description?: string;
  displayOrder?: number;
  isActive?: boolean;
};

/* -------------------------------------------------------------------------- */
/* 1. Diagnostic Categories                                                   */
/* -------------------------------------------------------------------------- */

export const CategoriesErpPage: React.FC = () => {
  const { adminApi } = useAdminPortal();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [drawerMode, setDrawerMode] = useState<'NONE' | 'NEW' | 'EDIT' | 'VIEW'>('NONE');
  const [selected, setSelected] = useState<CategoryItem | null>(null);
  const [form, setForm] = useState({
    name: '',
    slug: '',
    categoryType: 'DISEASE' as 'DISEASE' | 'HEALTH_CONCERN' | 'ORGAN' | 'LIFE_STAGE',
    shortDescription: '',
    description: '',
    displayOrder: 10,
  });

  const { data: categories = [], isLoading } = useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: () => adminApi.getCategories() as Promise<CategoryItem[]>,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      adminApi.createCategory({
        name: form.name.trim(),
        slug: form.slug.trim() || undefined,
        categoryType: form.categoryType,
        shortDescription: form.shortDescription.trim(),
        description: form.description.trim(),
        displayOrder: Number(form.displayOrder) || 0,
      }),
    onSuccess: () => {
      toast.success('Category added to Pathline catalog');
      setDrawerMode('NONE');
      void qc.invalidateQueries({ queryKey: ['admin', 'categories'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to create category'),
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      adminApi.updateCategory(selected!._id, {
        name: form.name.trim(),
        shortDescription: form.shortDescription.trim(),
        description: form.description.trim(),
        displayOrder: Number(form.displayOrder) || 0,
      }),
    onSuccess: () => {
      toast.success('Category updated');
      setDrawerMode('NONE');
      void qc.invalidateQueries({ queryKey: ['admin', 'categories'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to update category'),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      adminApi.updateCategory(id, { isActive }),
    onSuccess: () => {
      toast.success('Category status updated');
      void qc.invalidateQueries({ queryKey: ['admin', 'categories'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Status update failed'),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => adminApi.archiveCategory(id),
    onSuccess: () => {
      toast.success('Category deactivated');
      void qc.invalidateQueries({ queryKey: ['admin', 'categories'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Deactivate failed'),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        (c.categoryType ?? '').toLowerCase().includes(q),
    );
  }, [categories, search]);

  const openNew = () => {
    setSelected(null);
    setForm({
      name: '',
      slug: '',
      categoryType: 'DISEASE',
      shortDescription: '',
      description: '',
      displayOrder: categories.length + 1,
    });
    setDrawerMode('NEW');
  };

  const openEdit = (cat: CategoryItem, viewOnly = false) => {
    setSelected(cat);
    setForm({
      name: cat.name,
      slug: cat.slug,
      categoryType:
        (cat.categoryType as 'DISEASE' | 'HEALTH_CONCERN' | 'ORGAN' | 'LIFE_STAGE') ?? 'DISEASE',
      shortDescription: cat.shortDescription ?? '',
      description: cat.description ?? '',
      displayOrder: cat.displayOrder ?? 10,
    });
    setDrawerMode(viewOnly ? 'VIEW' : 'EDIT');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <Layers className="h-6 w-6 text-[#A16207]" />
            Test &amp; Package Categories
          </h1>
          <p className="text-xs text-[#667085]">
            Organize diagnostic profiles across disease conditions, vital organs, and preventive life stages.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-xl border border-[#E4E7EC] bg-white px-3 py-2 text-xs font-bold text-[#344054]">
            Total {categories.length} Categories
          </span>
          <Button
            size="sm"
            className="bg-[#FFCC00] font-bold text-[#101828] hover:bg-[#F5B800]"
            onClick={openNew}
          >
            <Plus className="mr-1 h-4 w-4" /> Add New Category
          </Button>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by category name, slug, or type..."
          className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white pl-9 pr-3 text-xs"
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="p-3.5">Order</th>
              <th className="p-3.5">Category Name</th>
              <th className="p-3.5">Slug</th>
              <th className="p-3.5">Group Type</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-[#667085]">
                  Loading categories...
                </td>
              </tr>
            ) : (
              filtered.map((c) => (
                <tr key={c._id} className="hover:bg-[#FFF9E5]/40">
                  <td className="p-3.5 font-mono font-bold text-[#667085]">#{c.displayOrder ?? 0}</td>
                  <td className="p-3.5">
                    <p className="font-bold text-[#101828]">{c.name}</p>
                    {c.shortDescription ? (
                      <p className="text-[11px] text-[#667085] line-clamp-1">{c.shortDescription}</p>
                    ) : null}
                  </td>
                  <td className="p-3.5 font-mono text-[11px] text-[#1D4ED8]">{c.slug}</td>
                  <td className="p-3.5">
                    <EnterpriseBadge tone="neutral">{c.categoryType ?? 'DISEASE'}</EnterpriseBadge>
                  </td>
                  <td className="p-3.5">
                    <button
                      type="button"
                      onClick={() =>
                        toggleActiveMutation.mutate({ id: c._id, isActive: c.isActive === false })
                      }
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        c.isActive !== false
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : 'bg-[#F1F5F9] text-[#64748B]'
                      }`}
                    >
                      {c.isActive !== false ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(c, true)}
                        className="rounded-lg border border-[#E4E7EC] p-1.5 text-[#475467] hover:bg-[#F8FAFC]"
                        title="View Category"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(c, false)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EC] px-2.5 py-1 font-semibold text-[#101828] hover:border-[#FFCC00] hover:bg-[#FFF9E5]"
                      >
                        <Edit3 className="h-3 w-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => archiveMutation.mutate(c._id)}
                        className="rounded-lg border border-[#FECACA] p-1.5 text-[#DC2626] hover:bg-[#FEF2F2]"
                        title="Deactivate"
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

      <SideDrawer
        open={drawerMode !== 'NONE'}
        onClose={() => setDrawerMode('NONE')}
        title={
          drawerMode === 'NEW'
            ? 'Add New Diagnostic Category'
            : drawerMode === 'VIEW'
              ? `Category Details — ${selected?.name ?? ''}`
              : `Edit Category — ${selected?.name ?? ''}`
        }
      >
        <div className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#344054]">Category Name</label>
            <input
              disabled={drawerMode === 'VIEW'}
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Cardiac Risk & Lipid Care"
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 disabled:bg-[#F8FAFC]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#344054]">Group Type</label>
              <select
                disabled={drawerMode !== 'NEW'}
                value={form.categoryType}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    categoryType: e.target.value as
                      | 'DISEASE'
                      | 'HEALTH_CONCERN'
                      | 'ORGAN'
                      | 'LIFE_STAGE',
                  }))
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 disabled:bg-[#F8FAFC]"
              >
                <option value="DISEASE">DISEASE</option>
                <option value="HEALTH_CONCERN">HEALTH CONCERN</option>
                <option value="ORGAN">ORGAN</option>
                <option value="LIFE_STAGE">LIFE STAGE</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Display Order</label>
              <input
                type="number"
                disabled={drawerMode === 'VIEW'}
                value={form.displayOrder}
                onChange={(e) => setForm((f) => ({ ...f, displayOrder: Number(e.target.value) }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 disabled:bg-[#F8FAFC]"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Short Tagline</label>
            <input
              disabled={drawerMode === 'VIEW'}
              value={form.shortDescription}
              onChange={(e) => setForm((f) => ({ ...f, shortDescription: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 disabled:bg-[#F8FAFC]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Clinical Description</label>
            <textarea
              rows={3}
              disabled={drawerMode === 'VIEW'}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[#E4E7EC] p-3 disabled:bg-[#F8FAFC]"
            />
          </div>
          {drawerMode !== 'VIEW' ? (
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setDrawerMode('NONE')}>
                Cancel
              </Button>
              <Button
                size="sm"
                className="bg-[#FFCC00] font-bold text-[#101828]"
                disabled={!form.name.trim() || createMutation.isPending || updateMutation.isPending}
                onClick={() =>
                  drawerMode === 'NEW' ? createMutation.mutate() : updateMutation.mutate()
                }
              >
                {drawerMode === 'NEW' ? 'Create Category' : 'Save Category'}
              </Button>
            </div>
          ) : null}
        </div>
      </SideDrawer>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Pathology Tests Master                                                  */
/* -------------------------------------------------------------------------- */

export const TestsErpPage: React.FC<{ initialOpenNew?: boolean }> = ({ initialOpenNew }) => {
  const { adminApi } = useAdminPortal();
  const qc = useQueryClient();
  const didAutoOpen = useRef(false);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [recFilter, setRecFilter] = useState<'ALL' | 'RECOMMENDED' | 'ACTIVE'>('ALL');
  const [inspectTest, setInspectTest] = useState<TestRecord | null>(null);
  const [editing, setEditing] = useState<TestRecord | 'NEW' | null>(null);
  const [form, setForm] = useState({
    code: '',
    name: '',
    categorySlug: 'general-wellness',
    sampleType: 'Blood (EDTA)',
    parameterCount: 1,
    mrpRupees: 499,
    priceRupees: 299,
    b2bRupees: 150,
    laboratoryName: 'Pathline National Reference Lab',
    reportTurnaroundHours: 24,
    fastingRequired: false,
    preparation: 'No special fasting required.',
    coveredPincodesText: '',
    isRecommended: false,
  });

  const { data: tests = [], isLoading } = useQuery({
    queryKey: ['admin', 'tests'],
    queryFn: adminApi.getTests,
  });
  const { data: categories = [] } = useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: adminApi.getCategories,
  });
  const { data: labs = [] } = useQuery({
    queryKey: ['admin', 'labs'],
    queryFn: adminApi.getLabs,
  });

  const openCreateTest = () => {
    setForm({
      code: '',
      name: '',
      categorySlug: categories[0]?.slug ?? 'general-wellness',
      sampleType: 'Blood (Serum)',
      parameterCount: 1,
      mrpRupees: 600,
      priceRupees: 350,
      b2bRupees: 180,
      laboratoryName: labs[0]?.name ?? 'Pathline Reference Lab',
      reportTurnaroundHours: 24,
      fastingRequired: false,
      preparation: 'No fasting required.',
      coveredPincodesText: '',
      isRecommended: false,
    });
    setEditing('NEW');
  };

  useEffect(() => {
    if (initialOpenNew && !didAutoOpen.current) {
      didAutoOpen.current = true;
      openCreateTest();
    }
  }, [initialOpenNew]);

  const openEditTest = (t: TestRecord) => {
    setForm({
      code: t.code,
      name: t.name,
      categorySlug: t.categorySlug || 'general-wellness',
      sampleType: t.sampleType || 'Blood',
      parameterCount: t.parameterCount || 1,
      mrpRupees: Math.round((t.mrpPaise || 0) / 100),
      priceRupees: Math.round((t.pricePaise || 0) / 100),
      b2bRupees: Math.round((t.b2bCostPaise ?? Math.round((t.pricePaise || 0) * 0.5)) / 100),
      laboratoryName: t.laboratoryName || '',
      reportTurnaroundHours: t.reportTurnaroundHours ?? 24,
      fastingRequired: Boolean(t.fastingRequired),
      preparation: t.preparation ?? '',
      coveredPincodesText: (t.coveredPincodes ?? []).join(', '),
      isRecommended: Boolean(t.isRecommended),
    });
    setEditing(t);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const coveredPincodes = form.coveredPincodesText
        .split(/[,\s]+/)
        .map((p) => p.trim())
        .filter((p) => /^[1-9]\d{5}$/.test(p));
      if (editing === 'NEW') {
        return adminApi.createTest({
          code: form.code.trim().toUpperCase(),
          name: form.name.trim(),
          categorySlug: form.categorySlug,
          sampleType: form.sampleType,
          parameterCount: Number(form.parameterCount) || 1,
          mrpPaise: Math.round(Number(form.mrpRupees) * 100),
          pricePaise: Math.round(Number(form.priceRupees) * 100),
          b2bCostPaise: Math.round(Number(form.b2bRupees) * 100),
          isRecommended: form.isRecommended,
          coveredPincodes,
          laboratoryName: form.laboratoryName.trim(),
        });
      }
      return adminApi.updateTest((editing as TestRecord)._id, {
        name: form.name.trim(),
        categorySlug: form.categorySlug,
        sampleType: form.sampleType,
        reportTurnaroundHours: Number(form.reportTurnaroundHours) || 24,
        fastingRequired: form.fastingRequired,
        preparation: form.preparation,
        mrpPaise: Math.round(Number(form.mrpRupees) * 100),
        pricePaise: Math.round(Number(form.priceRupees) * 100),
        b2bCostPaise: Math.round(Number(form.b2bRupees) * 100),
        isRecommended: form.isRecommended,
        coveredPincodes,
      });
    },
    onSuccess: () => {
      toast.success(editing === 'NEW' ? 'Pathology test created' : 'Pathology test updated');
      setEditing(null);
      void qc.invalidateQueries({ queryKey: ['admin', 'tests'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to save test'),
  });

  const toggleRecMutation = useMutation({
    mutationFn: ({ id, isRecommended }: { id: string; isRecommended: boolean }) =>
      adminApi.toggleTestRecommended(id, isRecommended),
    onSuccess: (updated) => {
      toast.success(`${updated.name}: ${updated.isRecommended ? 'Recommended' : 'Standard'}`);
      void qc.invalidateQueries({ queryKey: ['admin', 'tests'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Update failed'),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => adminApi.archiveTest(id),
    onSuccess: () => {
      toast.success('Test archived from active catalog');
      void qc.invalidateQueries({ queryKey: ['admin', 'tests'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Archive failed'),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tests.filter((t) => {
      if (categoryFilter !== 'ALL' && t.categorySlug !== categoryFilter) return false;
      if (recFilter === 'RECOMMENDED' && !t.isRecommended) return false;
      if (recFilter === 'ACTIVE' && !t.isActive) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        (t.laboratoryName ?? '').toLowerCase().includes(q) ||
        (t.coveredPincodes ?? []).some((p) => p.includes(q))
      );
    });
  }, [tests, search, categoryFilter, recFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <FlaskConical className="h-6 w-6 text-[#0284C7]" />
            Individual Pathology Tests
          </h1>
          <p className="text-xs text-[#667085]">
            Manage lab test pricing (MRP vs Selling vs B2B Cost), Covered PIN codes, and Recommended highlights.
          </p>
        </div>
        <Button
          size="sm"
          className="bg-[#FFCC00] font-bold text-[#101828] hover:bg-[#F5B800]"
          onClick={openCreateTest}
        >
          <Plus className="mr-1 h-4 w-4" /> Add Pathology Test
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by test name, code, partner lab, or PIN..."
            className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white pl-9 pr-3 text-xs"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-10 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold text-[#101828]"
        >
          <option value="ALL">All Categories</option>
          {categories.map((c) => (
            <option key={c._id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <div className="inline-flex rounded-xl border border-[#E4E7EC] bg-white p-1 text-xs font-bold">
          {(['ALL', 'RECOMMENDED', 'ACTIVE'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setRecFilter(tab)}
              className={`rounded-lg px-3 py-1.5 ${
                recFilter === tab ? 'bg-[#101828] text-white' : 'text-[#667085]'
              }`}
            >
              {tab === 'ALL' ? 'All' : tab === 'RECOMMENDED' ? 'Recommended' : 'Active'}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[920px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="p-3.5">Test Name &amp; Code</th>
              <th className="p-3.5">Category &amp; Sample</th>
              <th className="p-3.5">Partner Lab</th>
              <th className="p-3.5">Priority</th>
              <th className="p-3.5 text-right">MRP / Selling / B2B</th>
              <th className="p-3.5">Covered PINs</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-[#667085]">
                  Loading pathology tests...
                </td>
              </tr>
            ) : (
              filtered.map((t) => (
                <tr key={t._id} className="hover:bg-[#FFF9E5]/40">
                  <td className="p-3.5">
                    <p className="font-bold text-[#101828]">{t.name}</p>
                    <p className="font-mono text-[11px] text-[#667085]">
                      {t.code} • {t.parameterCount} params
                    </p>
                  </td>
                  <td className="p-3.5">
                    <p className="font-semibold text-[#344054]">{t.categorySlug}</p>
                    <p className="text-[11px] text-[#667085]">{t.sampleType}</p>
                  </td>
                  <td className="p-3.5 font-medium text-[#344054]">{t.laboratoryName}</td>
                  <td className="p-3.5">
                    <button
                      type="button"
                      disabled={toggleRecMutation.isPending}
                      onClick={() =>
                        toggleRecMutation.mutate({
                          id: t._id,
                          isRecommended: !t.isRecommended,
                        })
                      }
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition ${
                        t.isRecommended
                          ? 'bg-[#FEF3C7] text-[#B45309] ring-1 ring-[#F59E0B]/40'
                          : 'bg-[#F1F5F9] text-[#64748B] hover:bg-[#FFF9E5]'
                      }`}
                    >
                      <Star className="h-3 w-3" />
                      {t.isRecommended ? 'Recommended' : 'Standard'}
                    </button>
                  </td>
                  <td className="p-3.5 text-right tabular-nums">
                    <span className="text-[10px] text-[#98A2B3] line-through mr-1.5">
                      {formatInr(t.mrpPaise)}
                    </span>
                    <span className="font-bold text-[#101828]">{formatInr(t.pricePaise)}</span>
                    <p className="text-[10px] text-[#047857]">
                      B2B {formatInr(t.b2bCostPaise ?? Math.round(t.pricePaise * 0.5))}
                    </p>
                  </td>
                  <td className="p-3.5">
                    {(t.coveredPincodes ?? []).length > 0 ? (
                      <span className="rounded-lg bg-[#EFF6FF] px-2 py-0.5 font-mono text-[10px] font-bold text-[#1D4ED8]">
                        {(t.coveredPincodes ?? []).slice(0, 2).join(', ')}
                        {(t.coveredPincodes ?? []).length > 2
                          ? ` +${(t.coveredPincodes ?? []).length - 2}`
                          : ''}
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#98A2B3]">Network Wide</span>
                    )}
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setInspectTest(t)}
                        className="rounded-lg border border-[#E4E7EC] p-1.5 text-[#475467] hover:bg-[#F8FAFC]"
                        title="Inspect Parameters"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditTest(t)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EC] px-2.5 py-1 font-semibold text-[#101828] hover:border-[#FFCC00] hover:bg-[#FFF9E5]"
                      >
                        <Edit3 className="h-3 w-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => archiveMutation.mutate(t._id)}
                        className="rounded-lg border border-[#FECACA] p-1.5 text-[#DC2626] hover:bg-[#FEF2F2]"
                        title="Archive Test"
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

      {/* Create / Edit Test Drawer */}
      <SideDrawer
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'NEW' ? 'Add Pathology Test' : `Edit Test — ${(editing as TestRecord)?.code ?? ''}`}
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#344054]">Test Code</label>
              <input
                disabled={editing !== 'NEW'}
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                placeholder="CBC-01"
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 disabled:bg-[#F8FAFC]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Category</label>
              <select
                value={form.categorySlug}
                onChange={(e) => setForm((f) => ({ ...f, categorySlug: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              >
                {categories.map((c) => (
                  <option key={c._id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Test Name</label>
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Complete Blood Count (CBC)"
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[#344054]">MRP (₹)</label>
              <input
                type="number"
                value={form.mrpRupees}
                onChange={(e) => setForm((f) => ({ ...f, mrpRupees: Number(e.target.value) }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Selling (₹)</label>
              <input
                type="number"
                value={form.priceRupees}
                onChange={(e) => setForm((f) => ({ ...f, priceRupees: Number(e.target.value) }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">B2B Lab Cost (₹)</label>
              <input
                type="number"
                value={form.b2bRupees}
                onChange={(e) => setForm((f) => ({ ...f, b2bRupees: Number(e.target.value) }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[#344054]">Sample Type</label>
              <input
                value={form.sampleType}
                onChange={(e) => setForm((f) => ({ ...f, sampleType: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Parameters</label>
              <input
                type="number"
                min={1}
                disabled={editing !== 'NEW'}
                value={form.parameterCount}
                onChange={(e) => setForm((f) => ({ ...f, parameterCount: Number(e.target.value) }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 disabled:bg-[#F8FAFC]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Report TAT (Hrs)</label>
              <input
                type="number"
                min={1}
                value={form.reportTurnaroundHours}
                onChange={(e) =>
                  setForm((f) => ({ ...f, reportTurnaroundHours: Number(e.target.value) }))
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Processing Partner Lab</label>
            <input
              value={form.laboratoryName}
              onChange={(e) => setForm((f) => ({ ...f, laboratoryName: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">
              Covered PIN Codes (comma-separated, leave blank for network-wide)
            </label>
            <input
              value={form.coveredPincodesText}
              onChange={(e) => setForm((f) => ({ ...f, coveredPincodesText: e.target.value }))}
              placeholder="110059, 110043, 263139"
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <label className="flex items-center gap-2 font-semibold text-[#344054]">
            <input
              type="checkbox"
              checked={form.isRecommended}
              onChange={(e) => setForm((f) => ({ ...f, isRecommended: e.target.checked }))}
            />
            Recommended Highlight (Top Shelf &amp; Order Builder)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              className="bg-[#FFCC00] font-bold text-[#101828]"
              disabled={!form.name.trim() || !form.code.trim() || saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
            >
              {saveMutation.isPending ? 'Saving...' : 'Save Test'}
            </Button>
          </div>
        </div>
      </SideDrawer>

      {/* Parameter Inspector Drawer */}
      <SideDrawer
        open={Boolean(inspectTest)}
        onClose={() => setInspectTest(null)}
        title={`Test Biomarkers — ${inspectTest?.name ?? ''}`}
      >
        {inspectTest ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFF9E5] p-3">
              <p className="font-bold text-[#101828]">
                {inspectTest.code} • {inspectTest.parameterCount} Biomarkers • {inspectTest.sampleType}
              </p>
              <p className="text-[#475467]">
                {inspectTest.preparation || 'Standard clinical sample preparation.'}
              </p>
            </div>
            {(inspectTest.parameters ?? []).length === 0 ? (
              <p className="text-[#667085]">
                Biomarker breakdown uses standard {inspectTest.parameterCount}-parameter panel configuration.
              </p>
            ) : (
              <div className="divide-y divide-[#E4E7EC] rounded-xl border border-[#E4E7EC]">
                {(inspectTest.parameters ?? []).map((p, i) => (
                  <div key={`${p.name}-${i}`} className="flex items-center justify-between p-3">
                    <div>
                      <p className="font-bold text-[#101828]">{p.name}</p>
                      <p className="text-[11px] text-[#667085]">{p.description}</p>
                    </div>
                    <span className="font-mono text-[11px] text-[#0284C7]">
                      {p.referenceRangeNote || p.unit || 'Ref'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </SideDrawer>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Partner Laboratories (with Edit + Rate Card & Credentials Drawer)       */
/* -------------------------------------------------------------------------- */

export const LabsErpPage: React.FC = () => {
  const { adminApi, onNavigate } = useAdminPortal();
  const qc = useQueryClient();

  const [brandFilter, setBrandFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editLab, setEditLab] = useState<LabPerformanceRow | null>(null);
  const [rateCardLab, setRateCardLab] = useState<LabPerformanceRow | null>(null);

  const [newForm, setNewForm] = useState({
    name: '',
    state: 'Delhi',
    city: 'New Delhi',
    branchArea: '',
    pincodes: '',
    accreditations: 'NABL, ISO 15189',
    contactEmail: '',
    contactPhone: '',
    commissionBps: 1500,
  });

  const [editForm, setEditForm] = useState({
    name: '',
    brandName: '',
    laboratoryCode: '',
    branchArea: '',
    primaryPincode: '',
    pincodes: '',
    contactEmail: '',
    contactPhone: '',
    reportTurnaroundHours: 24,
    commissionBps: 1500,
  });

  const { data: labs = [], isLoading } = useQuery({
    queryKey: ['admin', 'labs'],
    queryFn: adminApi.getLabs,
  });
  const { data: labPerf = [] } = useQuery({
    queryKey: ['admin', 'lab-performance'],
    queryFn: adminApi.getLabPerformance,
  });
  const { data: allTests = [] } = useQuery({
    queryKey: ['admin', 'tests'],
    queryFn: adminApi.getTests,
  });
  const { data: allPackages = [] } = useQuery({
    queryKey: ['admin', 'packages'],
    queryFn: adminApi.getPackages,
  });

  const mergedLabs: LabPerformanceRow[] = useMemo(() => {
    const perfMap = new Map(labPerf.map((p) => [p._id, p]));
    return labs.map((lab: LabRecord) => {
      const p = perfMap.get(lab._id);
      return (
        p ?? {
          _id: lab._id,
          name: lab.name,
          state: lab.state,
          city: lab.city,
          branchArea: lab.branchArea,
          accreditations: lab.accreditations,
          verificationStatus: lab.verificationStatus,
          reportTurnaroundHours: lab.reportTurnaroundHours,
          testsSold: 0,
          testsCatalogCount: 0,
          packagesCatalogCount: 0,
          bookings: 0,
          grossPaise: 0,
          commissionPaise: 0,
          labPayablePaise: 0,
          contributionPct: 0,
        }
      );
    });
  }, [labs, labPerf]);

  const brands = useMemo(
    () => Array.from(new Set(mergedLabs.map((l) => l.brandName || l.name))).sort(),
    [mergedLabs],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mergedLabs.filter((l) => {
      const bName = l.brandName || l.name;
      if (brandFilter !== 'ALL' && bName !== brandFilter) return false;
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        l.city.toLowerCase().includes(q) ||
        l.branchArea.toLowerCase().includes(q) ||
        (l.pincodes ?? []).some((p) => p.includes(q))
      );
    });
  }, [mergedLabs, brandFilter, search]);

  const createMutation = useMutation({
    mutationFn: () =>
      adminApi.createLab({
        name: newForm.name.trim(),
        state: newForm.state.trim(),
        city: newForm.city.trim(),
        branchArea: newForm.branchArea.trim() || newForm.city.trim(),
        pincodes: newForm.pincodes
          .split(/[,\s]+/)
          .map((x) => x.trim())
          .filter(Boolean),
        accreditations: newForm.accreditations
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean),
        contactEmail: newForm.contactEmail.trim() || undefined,
        contactPhone: newForm.contactPhone.trim() || undefined,
        commissionBps: Number(newForm.commissionBps) || 1500,
      }),
    onSuccess: () => {
      toast.success('Partner laboratory registered');
      setCreateOpen(false);
      void qc.invalidateQueries({ queryKey: ['admin', 'labs'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'lab-performance'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to register lab'),
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      adminApi.updateLabDetails(editLab!._id, {
        name: editForm.name.trim(),
        brandName: editForm.brandName.trim() || undefined,
        laboratoryCode: editForm.laboratoryCode.trim() || undefined,
        branchArea: editForm.branchArea.trim() || undefined,
        primaryPincode: /^[1-9]\d{5}$/.test(editForm.primaryPincode.trim())
          ? editForm.primaryPincode.trim()
          : undefined,
        pincodes: editForm.pincodes
          .split(/[,\s]+/)
          .map((x) => x.trim())
          .filter((x) => /^[1-9]\d{5}$/.test(x)),
        contactEmail: editForm.contactEmail.trim() || undefined,
        contactPhone: editForm.contactPhone.trim() || undefined,
        reportTurnaroundHours: Number(editForm.reportTurnaroundHours) || 24,
        commissionBps: Number(editForm.commissionBps) || 1500,
      }),
    onSuccess: () => {
      toast.success('Partner laboratory updated');
      setEditLab(null);
      void qc.invalidateQueries({ queryKey: ['admin', 'labs'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'lab-performance'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Update failed'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'APPROVED' | 'SUSPENDED' }) =>
      adminApi.updateLabStatus(id, decision),
    onSuccess: () => {
      toast.success('Laboratory status updated');
      void qc.invalidateQueries({ queryKey: ['admin', 'labs'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'lab-performance'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Action denied'),
  });

  const openEdit = (lab: LabPerformanceRow) => {
    setEditLab(lab);
    setEditForm({
      name: lab.name,
      brandName: lab.brandName ?? '',
      laboratoryCode: lab.laboratoryCode ?? '',
      branchArea: lab.branchArea ?? '',
      primaryPincode: lab.primaryPincode ?? '',
      pincodes: (lab.pincodes ?? []).join(', '),
      contactEmail: '',
      contactPhone: '',
      reportTurnaroundHours: lab.reportTurnaroundHours ?? 24,
      commissionBps: 1500,
    });
  };

  const rateCardTests = useMemo(() => {
    if (!rateCardLab) return [];
    return allTests.filter(
      (t) =>
        t.laboratoryName.toLowerCase().includes(rateCardLab.name.toLowerCase()) ||
        rateCardLab.name.toLowerCase().includes(t.laboratoryName.toLowerCase()),
    );
  }, [allTests, rateCardLab]);

  const rateCardPackages = useMemo(() => {
    if (!rateCardLab) return [];
    return allPackages.filter(
      (p) =>
        p.laboratoryName.toLowerCase().includes(rateCardLab.name.toLowerCase()) ||
        rateCardLab.name.toLowerCase().includes(p.laboratoryName.toLowerCase()),
    );
  }, [allPackages, rateCardLab]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <Building2 className="h-6 w-6 text-[#0F766E]" />
            Partner Diagnostic Laboratories
          </h1>
          <p className="text-xs text-[#667085]">
            Register partner centers, inspect B2B catalog rate cards, accreditations, and serviceable PIN matrices.
          </p>
        </div>
        <Button
          size="sm"
          className="bg-[#FFCC00] font-bold text-[#101828] hover:bg-[#F5B800]"
          onClick={() => setCreateOpen(true)}
        >
          <Plus className="mr-1 h-4 w-4" /> Register Partner Lab
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search labs by name, city, branch or PIN..."
            className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white pl-9 pr-3 text-xs"
          />
        </div>
        <select
          value={brandFilter}
          onChange={(e) => setBrandFilter(e.target.value)}
          className="h-10 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold"
        >
          <option value="ALL">All Brands &amp; Hubs</option>
          {brands.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[920px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="p-3.5">Laboratory &amp; Address</th>
              <th className="p-3.5">Catalog</th>
              <th className="p-3.5">Accreditations</th>
              <th className="p-3.5 text-right">GMV &amp; Orders</th>
              <th className="p-3.5">TAT</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-[#667085]">
                  Loading partner laboratories...
                </td>
              </tr>
            ) : (
              filtered.map((lab) => (
                <tr key={lab._id} className="hover:bg-[#FFF9E5]/40">
                  <td className="p-3.5">
                    <p className="font-bold text-[#101828]">{lab.name}</p>
                    <p className="text-[11px] text-[#667085]">
                      {lab.branchArea}, {lab.city} ({lab.state})
                      {lab.primaryPincode ? ` • PIN ${lab.primaryPincode}` : ''}
                    </p>
                  </td>
                  <td className="p-3.5">
                    <div className="flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
                        {lab.testsCatalogCount ?? 0} Tests
                      </span>
                      <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#047857]">
                        {lab.packagesCatalogCount ?? 0} Pkgs
                      </span>
                    </div>
                  </td>
                  <td className="p-3.5 font-semibold text-[#344054]">
                    {(lab.accreditations ?? []).join(', ') || 'Standard'}
                  </td>
                  <td className="p-3.5 text-right tabular-nums">
                    <p className="font-bold text-[#101828]">{formatInr(lab.grossPaise)}</p>
                    <p className="text-[10px] text-[#667085]">{lab.bookings} bookings</p>
                  </td>
                  <td className="p-3.5 font-semibold">{lab.reportTurnaroundHours}h</td>
                  <td className="p-3.5">
                    <EnterpriseBadge
                      tone={lab.verificationStatus === 'APPROVED' ? 'success' : 'warning'}
                    >
                      {lab.verificationStatus}
                    </EnterpriseBadge>
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(lab)}
                        title="Edit Lab Profile"
                        className="rounded-lg border border-[#E4E7EC] p-1.5 text-[#101828] hover:border-[#FFCC00] hover:bg-[#FFF9E5]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRateCardLab(lab)}
                        title="Catalog / Rate Card & Portal Credentials"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-1 text-[11px] font-bold text-[#047857] hover:bg-[#D1FAE5]"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5" /> Rate Card
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate(`labs/${lab._id}`)}
                        title="Open 9-Tab Lab Detail"
                        className="rounded-lg border border-[#E4E7EC] px-2 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF]"
                      >
                        Detail
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          statusMutation.mutate({
                            id: lab._id,
                            decision:
                              lab.verificationStatus === 'APPROVED' ? 'SUSPENDED' : 'APPROVED',
                          })
                        }
                        className="rounded-lg border border-[#E4E7EC] px-2 py-1 text-[11px] font-bold text-[#344054] hover:bg-[#F8FAFC]"
                      >
                        {lab.verificationStatus === 'APPROVED' ? 'Suspend' : 'Approve'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Register Partner Lab Drawer */}
      <SideDrawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Register New Partner Laboratory"
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[#344054]">Laboratory Name</label>
            <input
              value={newForm.name}
              onChange={(e) => setNewForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Medcom Path Lab - Najafgarh"
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#344054]">State</label>
              <input
                value={newForm.state}
                onChange={(e) => setNewForm((f) => ({ ...f, state: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">City</label>
              <input
                value={newForm.city}
                onChange={(e) => setNewForm((f) => ({ ...f, city: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Branch Area / Street Address</label>
            <input
              value={newForm.branchArea}
              onChange={(e) => setNewForm((f) => ({ ...f, branchArea: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#344054]">PIN Codes Covered</label>
              <input
                value={newForm.pincodes}
                onChange={(e) => setNewForm((f) => ({ ...f, pincodes: e.target.value }))}
                placeholder="110059, 110043"
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Commission (bps, 1500=15%)</label>
              <input
                type="number"
                value={newForm.commissionBps}
                onChange={(e) =>
                  setNewForm((f) => ({ ...f, commissionBps: Number(e.target.value) }))
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Accreditations</label>
            <input
              value={newForm.accreditations}
              onChange={(e) => setNewForm((f) => ({ ...f, accreditations: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <Button variant="outline" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              className="bg-[#FFCC00] font-bold text-[#101828]"
              disabled={!newForm.name.trim() || createMutation.isPending}
              onClick={() => createMutation.mutate()}
            >
              {createMutation.isPending ? 'Registering...' : 'Register Lab'}
            </Button>
          </div>
        </div>
      </SideDrawer>

      {/* Edit Lab Drawer */}
      <SideDrawer
        open={Boolean(editLab)}
        onClose={() => setEditLab(null)}
        title={`Edit Laboratory — ${editLab?.name ?? ''}`}
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[#344054]">Laboratory Name</label>
            <input
              value={editForm.name}
              onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#344054]">Brand / Chain</label>
              <input
                value={editForm.brandName}
                onChange={(e) => setEditForm((f) => ({ ...f, brandName: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Lab Code</label>
              <input
                value={editForm.laboratoryCode}
                onChange={(e) => setEditForm((f) => ({ ...f, laboratoryCode: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Branch Area / Address</label>
            <input
              value={editForm.branchArea}
              onChange={(e) => setEditForm((f) => ({ ...f, branchArea: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#344054]">Primary PIN</label>
              <input
                value={editForm.primaryPincode}
                onChange={(e) => setEditForm((f) => ({ ...f, primaryPincode: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Turnaround (Hours)</label>
              <input
                type="number"
                value={editForm.reportTurnaroundHours}
                onChange={(e) =>
                  setEditForm((f) => ({ ...f, reportTurnaroundHours: Number(e.target.value) }))
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Serviceable PIN Codes</label>
            <input
              value={editForm.pincodes}
              onChange={(e) => setEditForm((f) => ({ ...f, pincodes: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <Button variant="outline" size="sm" onClick={() => setEditLab(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              className="bg-[#FFCC00] font-bold text-[#101828]"
              disabled={!editForm.name.trim() || updateMutation.isPending}
              onClick={() => updateMutation.mutate()}
            >
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </div>
      </SideDrawer>

      {/* Catalog Rate Card & Partner Credentials Drawer */}
      <SideDrawer
        open={Boolean(rateCardLab)}
        onClose={() => setRateCardLab(null)}
        title={`B2B Rate Card & Hub Access — ${rateCardLab?.name ?? ''}`}
      >
        {rateCardLab ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[#99F6E4] bg-[#F0FDFA] p-4 space-y-1.5">
              <p className="flex items-center gap-1.5 font-bold text-[#0F766E]">
                <KeyRound className="h-4 w-4" /> Partner Hub Settlement &amp; Portal Credentials
              </p>
              <p className="text-[#344054]">
                Hub Code:{' '}
                <span className="font-mono font-bold">
                  {rateCardLab.laboratoryCode || `LAB-${rateCardLab._id.slice(-6).toUpperCase()}`}
                </span>
              </p>
              <p className="text-[#344054]">
                Location: {rateCardLab.branchArea}, {rateCardLab.city} ({rateCardLab.state})
              </p>
              <p className="text-[#344054]">
                PIN Zones: {(rateCardLab.pincodes ?? []).join(', ') || 'All City PINs'}
              </p>
            </div>

            <div>
              <h4 className="font-bold text-[#101828]">
                Mapped Health Packages ({rateCardPackages.length})
              </h4>
              <div className="mt-2 divide-y divide-[#E4E7EC] rounded-xl border border-[#E4E7EC]">
                {rateCardPackages.length === 0 ? (
                  <p className="p-3 text-[#667085]">No dedicated packages mapped by name.</p>
                ) : (
                  rateCardPackages.map((p: PackageRecord) => (
                    <div key={p._id} className="flex items-center justify-between p-3">
                      <span className="font-semibold text-[#101828]">{p.name}</span>
                      <span className="tabular-nums">
                        Sell <strong>{formatInr(p.pricePaise)}</strong> • B2B{' '}
                        <strong className="text-[#047857]">
                          {formatInr(p.b2bCostPaise ?? Math.round(p.pricePaise * 0.55))}
                        </strong>
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <h4 className="font-bold text-[#101828]">
                Mapped Pathology Tests ({rateCardTests.length})
              </h4>
              <div className="mt-2 max-h-60 divide-y divide-[#E4E7EC] overflow-y-auto rounded-xl border border-[#E4E7EC]">
                {rateCardTests.length === 0 ? (
                  <p className="p-3 text-[#667085]">No dedicated tests mapped by name.</p>
                ) : (
                  rateCardTests.map((t: TestRecord) => (
                    <div key={t._id} className="flex items-center justify-between p-3">
                      <span>
                        <strong className="text-[#101828]">{t.name}</strong>{' '}
                        <span className="font-mono text-[10px] text-[#667085]">({t.code})</span>
                      </span>
                      <span className="tabular-nums">
                        Sell <strong>{formatInr(t.pricePaise)}</strong> • B2B{' '}
                        <strong className="text-[#047857]">
                          {formatInr(t.b2bCostPaise ?? Math.round(t.pricePaise * 0.5))}
                        </strong>
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : null}
      </SideDrawer>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Service PIN Zones                                                       */
/* -------------------------------------------------------------------------- */

export const ServicePinsErpPage: React.FC = () => {
  const { adminApi, user, selectedStateFilter } = useAdminPortal();
  const qc = useQueryClient();

  const [cityFilter, setCityFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [showAddCity, setShowAddCity] = useState(false);
  const [showAddPin, setShowAddPin] = useState(false);

  const [cityForm, setCityForm] = useState({
    name: '',
    district: '',
    state: user.assignedStates[0] ?? (selectedStateFilter !== 'ALL' ? selectedStateFilter : 'Delhi'),
  });
  const [pinForm, setPinForm] = useState({ cityId: '', pincode: '', locality: '', district: '' });

  const { data: territories, isLoading } = useQuery({
    queryKey: ['admin', 'territories', selectedStateFilter],
    queryFn: adminApi.getTerritories,
  });

  const cities = territories?.cities ?? [];
  const areas = territories?.areas ?? [];

  const filteredAreas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return areas.filter((a) => {
      if (cityFilter !== 'ALL' && a.cityName !== cityFilter) return false;
      if (!q) return true;
      return (
        a.pincode.includes(q) ||
        a.locality.toLowerCase().includes(q) ||
        a.cityName.toLowerCase().includes(q)
      );
    });
  }, [areas, cityFilter, search]);

  const addCityMutation = useMutation({
    mutationFn: () => adminApi.createTerritoryCity(cityForm),
    onSuccess: () => {
      toast.success('Serviceable city added');
      setShowAddCity(false);
      void qc.invalidateQueries({ queryKey: ['admin', 'territories'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to add city'),
  });

  const addPinMutation = useMutation({
    mutationFn: () =>
      adminApi.createTerritoryPincode({
        cityId: pinForm.cityId || cities[0]?._id || '',
        pincode: pinForm.pincode.trim(),
        locality: pinForm.locality.trim(),
        district: pinForm.district.trim(),
      }),
    onSuccess: () => {
      toast.success('Serviceable PIN zone activated');
      setShowAddPin(false);
      setPinForm({ cityId: '', pincode: '', locality: '', district: '' });
      void qc.invalidateQueries({ queryKey: ['admin', 'territories'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to add PIN'),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      adminApi.toggleServicePinStatus(id, isActive),
    onSuccess: () => {
      toast.success('PIN zone serviceability updated');
      void qc.invalidateQueries({ queryKey: ['admin', 'territories'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Update failed'),
  });

  const exportPinsCsv = () => {
    const rows = [
      ['PIN', 'Locality', 'City', 'District', 'State', 'PartnerLabs', 'Phlebos', 'Active']
        .map(escapeCsvCell)
        .join(','),
      ...filteredAreas.map((a) =>
        [
          a.pincode,
          a.locality,
          a.cityName,
          a.district ?? '',
          a.state,
          a.coveringLabsCount,
          a.coveringAgentsCount,
          a.isActive ? 'Yes' : 'No',
        ]
          .map(escapeCsvCell)
          .join(','),
      ),
    ].join('\n');
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pathline-service-pins.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <MapPin className="h-6 w-6 text-[#DC2626]" />
            Service PIN Zones &amp; Territory Density
          </h1>
          <p className="text-xs text-[#667085]">
            Control doorstep phlebotomy PIN availability, covering partner labs, and active collector coverage.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={exportPinsCsv}>
            <Download className="mr-1.5 h-3.5 w-3.5" /> Export PINs CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowAddCity(true)}>
            + Add City
          </Button>
          <Button
            size="sm"
            className="bg-[#FFCC00] font-bold text-[#101828]"
            onClick={() => {
              setPinForm((p) => ({ ...p, cityId: p.cityId || cities[0]?._id || '' }));
              setShowAddPin(true);
            }}
          >
            <Plus className="mr-1 h-4 w-4" /> Add Service PIN
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by 6-digit PIN, locality, or city..."
            className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white pl-9 pr-3 text-xs"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCityFilter('ALL')}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${
              cityFilter === 'ALL' ? 'bg-[#101828] text-white' : 'border border-[#E4E7EC] bg-white text-[#475467]'
            }`}
          >
            All Cities ({areas.length})
          </button>
          {cities.map((c) => (
            <button
              key={c._id}
              type="button"
              onClick={() => setCityFilter(c.name)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                cityFilter === c.name
                  ? 'bg-[#FFCC00] text-[#101828]'
                  : 'border border-[#E4E7EC] bg-white text-[#475467]'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[780px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="p-3.5">PIN Code</th>
              <th className="p-3.5">Locality &amp; District</th>
              <th className="p-3.5">City &amp; State</th>
              <th className="p-3.5">Partner Labs Covering</th>
              <th className="p-3.5">Field Phlebos</th>
              <th className="p-3.5 text-right">Serviceable</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-[#667085]">
                  Loading service PIN matrix...
                </td>
              </tr>
            ) : (
              filteredAreas.map((a) => (
                <tr key={a._id} className="hover:bg-[#FFF9E5]/40">
                  <td className="p-3.5 font-mono text-sm font-extrabold text-[#101828]">
                    {a.pincode}
                  </td>
                  <td className="p-3.5 font-semibold text-[#344054]">
                    {a.locality}
                    {a.district ? ` • ${a.district}` : ''}
                  </td>
                  <td className="p-3.5 text-[#475467]">
                    {a.cityName}, {a.state}
                  </td>
                  <td className="p-3.5">
                    <EnterpriseBadge tone={a.coveringLabsCount > 0 ? 'info' : 'warning'}>
                      {a.coveringLabsCount} Lab(s)
                    </EnterpriseBadge>
                  </td>
                  <td className="p-3.5">
                    <EnterpriseBadge tone={a.coveringAgentsCount > 0 ? 'success' : 'warning'}>
                      {a.coveringAgentsCount} Phlebo(s)
                    </EnterpriseBadge>
                  </td>
                  <td className="p-3.5 text-right">
                    <button
                      type="button"
                      disabled={toggleStatusMutation.isPending}
                      onClick={() =>
                        toggleStatusMutation.mutate({ id: a._id, isActive: !a.isActive })
                      }
                      className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                        a.isActive
                          ? 'bg-[#DCFCE7] text-[#15803D] hover:bg-[#BBF7D0]'
                          : 'bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FECACA]'
                      }`}
                    >
                      {a.isActive ? 'Service Active' : 'Paused'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <SideDrawer open={showAddCity} onClose={() => setShowAddCity(false)} title="Add Serviceable City">
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[#344054]">City Name</label>
            <input
              value={cityForm.name}
              onChange={(e) => setCityForm((f) => ({ ...f, name: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">District</label>
            <input
              value={cityForm.district}
              onChange={(e) => setCityForm((f) => ({ ...f, district: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">State</label>
            <input
              value={cityForm.state}
              onChange={(e) => setCityForm((f) => ({ ...f, state: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <Button
            size="sm"
            className="w-full bg-[#FFCC00] font-bold text-[#101828]"
            disabled={!cityForm.name.trim() || addCityMutation.isPending}
            onClick={() => addCityMutation.mutate()}
          >
            Save City
          </Button>
        </div>
      </SideDrawer>

      <SideDrawer open={showAddPin} onClose={() => setShowAddPin(false)} title="Add Service PIN Zone">
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[#344054]">City</label>
            <select
              value={pinForm.cityId}
              onChange={(e) => setPinForm((f) => ({ ...f, cityId: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            >
              {cities.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.state})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">6-Digit PIN Code</label>
            <input
              maxLength={6}
              value={pinForm.pincode}
              onChange={(e) => setPinForm((f) => ({ ...f, pincode: e.target.value }))}
              placeholder="110059"
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Locality / Sector Name</label>
            <input
              value={pinForm.locality}
              onChange={(e) => setPinForm((f) => ({ ...f, locality: e.target.value }))}
              placeholder="Uttam Nagar West"
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <Button
            size="sm"
            className="w-full bg-[#FFCC00] font-bold text-[#101828]"
            disabled={!pinForm.pincode.trim() || !pinForm.locality.trim() || addPinMutation.isPending}
            onClick={() => addPinMutation.mutate()}
          >
            Activate Service PIN
          </Button>
        </div>
      </SideDrawer>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. Pricing Slabs & Live Profit Margin Calculator                           */
/* -------------------------------------------------------------------------- */

export const PricingProfitMasterPage: React.FC = () => {
  const { adminApi, superAdminApi, user } = useAdminPortal();
  const isSuperAdmin = user.portalScope === 'super-admin';
  const qc = useQueryClient();

  const [presetId, setPresetId] = useState('');
  const [sellPrice, setSellPrice] = useState(1499);
  const [b2bCost, setB2bCost] = useState(750);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [doorstepFee, setDoorstepFee] = useState(0);
  const [phleboCommission, setPhleboCommission] = useState(150);
  const [gatewayMdrPct, setGatewayMdrPct] = useState(2.2);

  const [slabModalOpen, setSlabModalOpen] = useState(false);
  const [slabForm, setSlabForm] = useState({
    name: '',
    scope: 'GLOBAL' as 'GLOBAL' | 'STATE' | 'CITY' | 'LABORATORY',
    regionValue: 'INDIA',
    markupRupees: 0,
    commissionBps: 1500,
    collectionChargeRupees: 0,
    phleboPayoutRupees: 150,
  });

  const { data: slabs = [], isLoading } = useQuery({
    queryKey: ['admin', 'pricing-slabs'],
    queryFn: adminApi.getPricingSlabs,
  });
  const { data: packages = [] } = useQuery({
    queryKey: ['admin', 'packages'],
    queryFn: adminApi.getPackages,
  });
  const { data: settings = [] } = useQuery({
    queryKey: ['super-admin', 'settings', 'pricing'],
    queryFn: superAdminApi.getSettings,
    enabled: isSuperAdmin,
  });

  const configuredMdr = settings.find((s) => s.key === 'gateway_mdr_pct')?.value;

  const createSlabMutation = useMutation({
    mutationFn: () =>
      superAdminApi.createPricingSlab({
        name: slabForm.name.trim(),
        scope: slabForm.scope,
        regionValue: slabForm.regionValue.trim() || 'ALL',
        markupPaise: Math.round(slabForm.markupRupees * 100),
        commissionBps: Number(slabForm.commissionBps),
        collectionChargePaise: Math.round(slabForm.collectionChargeRupees * 100),
        phleboPayoutPaise: Math.round(slabForm.phleboPayoutRupees * 100),
      }),
    onSuccess: () => {
      toast.success('Pricing slab saved');
      setSlabModalOpen(false);
      void qc.invalidateQueries({ queryKey: ['admin', 'pricing-slabs'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to save pricing slab'),
  });

  const deleteSlabMutation = useMutation({
    mutationFn: (id: string) => superAdminApi.deletePricingSlab(id),
    onSuccess: () => {
      toast.success('Pricing slab removed');
      void qc.invalidateQueries({ queryKey: ['admin', 'pricing-slabs'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Delete failed'),
  });

  const saveMdrMutation = useMutation({
    mutationFn: () =>
      superAdminApi.updateSettings([
        {
          key: 'gateway_mdr_pct',
          category: 'FINANCE',
          value: String(gatewayMdrPct),
          description: 'Online payment gateway MDR fee percentage',
        },
      ]),
    onSuccess: () => {
      toast.success('Gateway MDR % updated');
      void qc.invalidateQueries({ queryKey: ['super-admin', 'settings'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to update MDR'),
  });

  const handlePresetChange = (pkgId: string) => {
    setPresetId(pkgId);
    const pkg = packages.find((p) => p._id === pkgId);
    if (!pkg) return;
    const sell = Math.round(pkg.pricePaise / 100);
    const cost = Math.round((pkg.b2bCostPaise ?? Math.round(pkg.pricePaise * 0.55)) / 100);
    setSellPrice(sell);
    setB2bCost(cost);
    setDoorstepFee(Math.round((pkg.collectionChargesPaise ?? 0) / 100));
  };

  const grossCollected = Math.max(0, sellPrice - couponDiscount + doorstepFee);
  const gatewayFee = Math.round((grossCollected * gatewayMdrPct) / 100);
  const netMargin = grossCollected - b2bCost - phleboCommission - gatewayFee;
  const marginPct = grossCollected > 0 ? Math.round((netMargin / grossCollected) * 1000) / 10 : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <Calculator className="h-6 w-6 text-[#A16207]" />
            Pricing Slabs &amp; Live Unit Margin Engine
          </h1>
          <p className="text-xs text-[#667085]">
            Simulate booking unit economics (Selling vs B2B Lab Cost, Phlebo payout &amp; Gateway MDR) and manage collection fee slabs.
          </p>
        </div>
        {isSuperAdmin ? (
          <Button
            size="sm"
            className="bg-[#FFCC00] font-bold text-[#101828]"
            onClick={() => setSlabModalOpen(true)}
          >
            <Plus className="mr-1 h-4 w-4" /> Create Pricing Slab
          </Button>
        ) : null}
      </div>

      {/* Live Unit Economics Calculator */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading text-base font-bold text-[#101828]">
              Order Unit Economics Simulator
            </h2>
            <select
              value={presetId}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="h-9 rounded-xl border border-[#E4E7EC] px-3 text-xs font-semibold"
            >
              <option value="">-- Load Health Package Preset --</option>
              {packages.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({formatInr(p.pricePaise)})
                </option>
              ))}
            </select>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4 text-xs sm:grid-cols-3">
            <div>
              <label className="block font-semibold text-[#344054]">Selling Price (₹)</label>
              <input
                type="number"
                value={sellPrice}
                onChange={(e) => setSellPrice(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">B2B Lab Cost (₹)</label>
              <input
                type="number"
                value={b2bCost}
                onChange={(e) => setB2bCost(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Phlebo Payout (₹)</label>
              <input
                type="number"
                value={phleboCommission}
                onChange={(e) => setPhleboCommission(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Coupon Discount (₹)</label>
              <input
                type="number"
                value={couponDiscount}
                onChange={(e) => setCouponDiscount(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Doorstep Fee Collected (₹)</label>
              <input
                type="number"
                value={doorstepFee}
                onChange={(e) => setDoorstepFee(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">
                Gateway MDR (%) {configuredMdr ? `• Saved ${configuredMdr}%` : ''}
              </label>
              <div className="mt-1 flex gap-1.5">
                <input
                  type="number"
                  step={0.1}
                  value={gatewayMdrPct}
                  onChange={(e) => setGatewayMdrPct(Number(e.target.value))}
                  className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                />
                {isSuperAdmin ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-10"
                    disabled={saveMdrMutation.isPending}
                    onClick={() => saveMdrMutation.mutate()}
                  >
                    Save
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#FDE68A] bg-[#FFFCF2] p-5 shadow-sm lg:col-span-5">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#A16207]">
              Simulated Contribution Summary
            </p>
            <div className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#475467]">Customer Paid Total</span>
                <span className="font-bold text-[#101828]">₹{grossCollected}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#475467]">B2B Lab Settlement Payable</span>
                <span className="font-semibold text-[#B45309]">-₹{b2bCost}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#475467]">Field Phlebotomist Payout</span>
                <span className="font-semibold text-[#B45309]">-₹{phleboCommission}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#475467]">Payment Gateway Fee ({gatewayMdrPct}%)</span>
                <span className="font-semibold text-[#B45309]">-₹{gatewayFee}</span>
              </div>
            </div>
          </div>
          <div className="mt-5 flex items-center justify-between border-t border-[#FDE68A] pt-4">
            <div>
              <p className="text-[11px] font-bold uppercase text-[#667085]">Net Platform Profit</p>
              <p
                className={`font-heading text-3xl font-extrabold ${
                  netMargin >= 0 ? 'text-[#047857]' : 'text-[#DC2626]'
                }`}
              >
                ₹{netMargin}
              </p>
            </div>
            <EnterpriseBadge tone={netMargin >= 0 ? 'success' : 'error'}>
              {marginPct}% Margin
            </EnterpriseBadge>
          </div>
        </div>
      </div>

      {/* Pricing Slabs Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[780px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="p-3.5">Slab Rule Name</th>
              <th className="p-3.5">Scope &amp; Region</th>
              <th className="p-3.5 text-right">Markup</th>
              <th className="p-3.5 text-right">Platform Comm.</th>
              <th className="p-3.5 text-right">Home Collection Fee</th>
              <th className="p-3.5 text-right">Phlebo Base Payout</th>
              {isSuperAdmin ? <th className="p-3.5 text-right">Action</th> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-[#667085]">
                  Loading pricing slabs...
                </td>
              </tr>
            ) : slabs.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-[#667085]">
                  No regional pricing slabs defined yet.
                </td>
              </tr>
            ) : (
              slabs.map((s) => (
                <tr key={s._id} className="hover:bg-[#FFF9E5]/40">
                  <td className="p-3.5 font-bold text-[#101828]">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" />
                      {s.name}
                    </span>
                  </td>
                  <td className="p-3.5">
                    <EnterpriseBadge tone="info">{s.scope}</EnterpriseBadge>{' '}
                    <span className="ml-1 font-semibold text-[#344054]">{s.regionValue}</span>
                  </td>
                  <td className="p-3.5 text-right font-semibold">{formatInr(s.markupPaise)}</td>
                  <td className="p-3.5 text-right font-semibold">
                    {(s.commissionBps / 100).toFixed(1)}%
                  </td>
                  <td className="p-3.5 text-right font-semibold">
                    {formatInr(s.collectionChargePaise)}
                  </td>
                  <td className="p-3.5 text-right font-bold text-[#047857]">
                    {formatInr(s.phleboPayoutPaise)}
                  </td>
                  {isSuperAdmin ? (
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => deleteSlabMutation.mutate(s._id)}
                        className="rounded-lg border border-[#FECACA] p-1.5 text-[#DC2626] hover:bg-[#FEF2F2]"
                        title="Delete Slab"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <SideDrawer
        open={slabModalOpen}
        onClose={() => setSlabModalOpen(false)}
        title="Create Pricing & Payout Slab"
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[#344054]">Slab Name</label>
            <input
              value={slabForm.name}
              onChange={(e) => setSlabForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Metro NCR Standard Collection"
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#344054]">Scope</label>
              <select
                value={slabForm.scope}
                onChange={(e) =>
                  setSlabForm((f) => ({
                    ...f,
                    scope: e.target.value as 'GLOBAL' | 'STATE' | 'CITY' | 'LABORATORY',
                  }))
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              >
                <option value="GLOBAL">GLOBAL</option>
                <option value="STATE">STATE</option>
                <option value="CITY">CITY</option>
                <option value="LABORATORY">LABORATORY</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Region Value</label>
              <input
                value={slabForm.regionValue}
                onChange={(e) => setSlabForm((f) => ({ ...f, regionValue: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#344054]">Doorstep Collection Fee (₹)</label>
              <input
                type="number"
                value={slabForm.collectionChargeRupees}
                onChange={(e) =>
                  setSlabForm((f) => ({ ...f, collectionChargeRupees: Number(e.target.value) }))
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Phlebo Payout (₹)</label>
              <input
                type="number"
                value={slabForm.phleboPayoutRupees}
                onChange={(e) =>
                  setSlabForm((f) => ({ ...f, phleboPayoutRupees: Number(e.target.value) }))
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
          </div>
          <Button
            size="sm"
            className="w-full bg-[#FFCC00] font-bold text-[#101828]"
            disabled={!slabForm.name.trim() || createSlabMutation.isPending}
            onClick={() => createSlabMutation.mutate()}
          >
            Save Pricing Slab
          </Button>
        </div>
      </SideDrawer>
    </div>
  );
};
