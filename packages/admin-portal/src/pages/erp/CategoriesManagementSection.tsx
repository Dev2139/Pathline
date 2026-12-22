import { useUnsavedChanges } from '../../components/catalog/useUnsavedChanges.js';
import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Archive, Edit3, Eye, Layers, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button, SideDrawer } from '@pathline/shared-ui';
import { useAdminPortal } from '../../context/AdminPortalContext.js';

import type { AdminApi } from '../../services/adminApi.js';
type CategoryItem = Awaited<ReturnType<AdminApi['getCategories']>>[number];

export const CategoriesErpPage: React.FC = () => {
  const { adminApi } = useAdminPortal();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [drawerMode, setDrawerMode] = useState<'NONE' | 'NEW' | 'EDIT' | 'VIEW'>('NONE');
  const [selected, setSelected] = useState<CategoryItem | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<CategoryItem | null>(null);
  const [reassignSlug, setReassignSlug] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    displayOrder: 0,
    description: '',
    isActive: true,
  });

  const {
    data: categories = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: adminApi.getCategories,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...categories]
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name))
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.slug.toLowerCase().includes(q) ||
          (c.description ?? '').toLowerCase().includes(q),
      );
  }, [categories, search]);

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'categories'] });
    void qc.invalidateQueries({ queryKey: ['admin', 'tests'] });
    void qc.invalidateQueries({ queryKey: ['admin', 'packages'] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      adminApi.createCategory({
        name: form.name.trim(),
        displayOrder: Number(form.displayOrder) || 0,
        description: form.description.trim(),
        shortDescription: form.description.trim().slice(0, 120),
        isActive: form.isActive,
      }),
    onSuccess: () => {
      toast.success('Diagnostic category created');
      setDrawerMode('NONE');
      setFormError(null);
      invalidateAll();
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Unable to create category';
      setFormError(msg);
      toast.error(msg);
    },
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      adminApi.updateCategory(selected!._id, {
        name: form.name.trim(),
        displayOrder: Number(form.displayOrder) || 0,
        description: form.description.trim(),
        shortDescription: form.description.trim().slice(0, 120),
        isActive: form.isActive,
      }),
    onSuccess: () => {
      toast.success('Category updated');
      setDrawerMode('NONE');
      setFormError(null);
      invalidateAll();
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Unable to update category';
      setFormError(msg);
      toast.error(msg);
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (opts: {
      id: string;
      mode?: 'auto' | 'archive' | 'delete';
      reassignToSlug?: string;
    }) =>
      adminApi.archiveCategory(opts.id, { mode: opts.mode, reassignToSlug: opts.reassignToSlug }),
    onSuccess: () => {
      toast.success('Category archived safely');
      setArchiveTarget(null);
      setReassignSlug('');
      invalidateAll();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Unable to archive category');
    },
  });

  const openNew = () => {
    setSelected(null);
    setFormError(null);
    setForm({
      name: '',
      displayOrder: 0,
      description: '',
      isActive: true,
    });
    setDrawerMode('NEW');
  };

  const openDrawer = (cat: CategoryItem, mode: 'VIEW' | 'EDIT') => {
    setSelected(cat);
    setFormError(null);
    setForm({
      name: cat.name,
      displayOrder: cat.displayOrder ?? 0,
      description: cat.description ?? cat.shortDescription ?? '',
      isActive: cat.isActive !== false,
    });
    setDrawerMode(mode);
  };

  const dirty =
    form.name !== (selected?.name ?? '') ||
    form.displayOrder !== (selected?.displayOrder ?? 0) ||
    form.description !== (selected?.description ?? selected?.shortDescription ?? '') ||
    form.isActive !== (selected?.isActive !== false);
  useUnsavedChanges(dirty && (drawerMode === 'NEW' || drawerMode === 'EDIT'));
  const closeDrawer = () => {
    if (createMutation.isPending || updateMutation.isPending) return;
    if (!dirty || window.confirm('Discard unsaved category changes?')) setDrawerMode('NONE');
  };
  const handleSave = () => {
    setFormError(null);
    const trimmedName = form.name.trim();
    if (trimmedName.length < 2) {
      setFormError('Category Name must be at least 2 characters.');
      return;
    }
    const duplicate = categories.find(
      (c) =>
        c.name.trim().toLowerCase() === trimmedName.toLowerCase() &&
        (drawerMode === 'NEW' || c._id !== selected?._id),
    );
    if (duplicate) {
      setFormError(`Category "${duplicate.name}" already exists.`);
      return;
    }
    if (drawerMode === 'NEW') createMutation.mutate();
    else if (drawerMode === 'EDIT') updateMutation.mutate();
  };

  const activeCategoryChoices = categories.filter(
    (c) => c.isActive !== false && c._id !== archiveTarget?._id,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <Layers className="h-6 w-6 text-[#A16207]" />
            Test &amp; Package Categories
          </h1>
          <p className="text-xs text-[#667085]">
            Organize diagnostic tests and health packages across standardized PATHLINE categories.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-xl border border-[#E4E7EC] bg-white px-3 py-2 text-xs font-bold text-[#344054]">
            {categories.length} Categories
          </span>
          <Button
            size="sm"
            className="bg-[#FFCC00] font-bold text-[#101828] hover:bg-[#F5B800]"
            onClick={openNew}
          >
            <Plus className="mr-1 h-4 w-4" /> Add Diagnostic Category
          </Button>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by category name, slug, or description..."
          className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white pl-9 pr-3 text-xs focus:border-[#FFCC00] focus:outline-none"
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="p-3.5">Category Name &amp; Slug</th>
              <th className="p-3.5">Description</th>
              <th className="p-3.5">Tests &amp; Packages Count</th>
              <th className="p-3.5 text-center">Sort Order</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-[#667085]">
                  Loading categories...
                </td>
              </tr>
            ) : isError ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-[#DC2626]">
                  Unable to load categories.{' '}
                  <button
                    type="button"
                    onClick={() => void refetch()}
                    className="font-bold underline"
                  >
                    Retry
                  </button>
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-[#667085]">
                  No diagnostic categories match your search.
                </td>
              </tr>
            ) : (
              filtered.map((c) => (
                <tr key={c._id} className="hover:bg-[#FFF9E5]/40">
                  <td className="p-3.5">
                    <p className="font-semibold text-[#101828]">{c.name}</p>
                    <p className="font-mono text-[11px] text-[#667085]">{c.slug}</p>
                  </td>
                  <td className="max-w-xs p-3.5 text-[#475467]">
                    <p className="line-clamp-2">{c.description || c.shortDescription || '—'}</p>
                  </td>
                  <td className="p-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8] ring-1 ring-[#BFDBFE]">
                        {c.testsCount ?? 0} Tests
                      </span>
                      <span className="inline-flex items-center rounded-full bg-[#FEF9C3] px-2.5 py-0.5 text-[11px] font-bold text-[#A16207] ring-1 ring-[#FDE047]">
                        {c.packagesCount ?? 0} Packages
                      </span>
                    </div>
                  </td>
                  <td className="p-3.5 text-center font-mono font-semibold text-[#344054]">
                    {c.displayOrder ?? 0}
                  </td>
                  <td className="p-3.5">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        c.isActive !== false
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : 'bg-[#FEE2E2] text-[#B91C1C]'
                      }`}
                    >
                      {c.isActive !== false ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openDrawer(c, 'VIEW')}
                        title="View Category"
                        aria-label={`View ${c.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E7EC] text-[#475467] transition hover:bg-[#F8FAFC] hover:text-[#101828]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openDrawer(c, 'EDIT')}
                        title="Edit Category"
                        aria-label={`Edit ${c.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E7EC] text-[#101828] transition hover:border-[#FFCC00] hover:bg-[#FFF9E5]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setArchiveTarget(c);
                          setReassignSlug('');
                        }}
                        title="Archive / Remove Category"
                        aria-label={`Archive ${c.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#FECACA] text-[#DC2626] transition hover:bg-[#FEF2F2]"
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

      {/* Add / Edit / View Diagnostic Category Right-Side Drawer */}
      <SideDrawer
        open={drawerMode !== 'NONE'}
        onClose={closeDrawer}
        title={
          drawerMode === 'NEW'
            ? 'Add Diagnostic Category'
            : drawerMode === 'VIEW'
              ? `Category Details — ${selected?.name ?? ''}`
              : `Edit Diagnostic Category — ${selected?.name ?? ''}`
        }
      >
        <div className="space-y-4 text-xs">
          {formError ? (
            <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-medium text-[#DC2626]">
              {formError}
            </div>
          ) : null}

          <div>
            <label className="block font-semibold text-[#344054]">
              Category Name <span className="text-[#DC2626]">*</span>
            </label>
            <input
              disabled={drawerMode === 'VIEW'}
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Cardiac & Lipid Care"
              className="mt-1.5 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 focus:border-[#FFCC00] focus:outline-none disabled:bg-[#F8FAFC]"
            />
            {selected?.slug ? (
              <p className="mt-1 font-mono text-[11px] text-[#667085]">Slug: {selected.slug}</p>
            ) : (
              <p className="mt-1 text-[11px] text-[#667085]">
                Unique URL slug will be generated automatically.
              </p>
            )}
          </div>

          <div>
            <label className="block font-semibold text-[#344054]">Sort Order</label>
            <input
              type="number"
              disabled={drawerMode === 'VIEW'}
              value={form.displayOrder}
              onChange={(e) => setForm((f) => ({ ...f, displayOrder: Number(e.target.value) }))}
              className="mt-1.5 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 focus:border-[#FFCC00] focus:outline-none disabled:bg-[#F8FAFC]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#344054]">Description</label>
            <textarea
              rows={4}
              disabled={drawerMode === 'VIEW'}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Describe the diagnostic scope covered by this category..."
              className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] p-3 focus:border-[#FFCC00] focus:outline-none disabled:bg-[#F8FAFC]"
            />
          </div>

          <label className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 font-semibold text-[#101828]">
            <span>Active in Catalog</span>
            <input
              type="checkbox"
              disabled={drawerMode === 'VIEW'}
              checked={form.isActive}
              onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
              className="h-4 w-4 rounded accent-[#101828]"
            />
          </label>

          {drawerMode === 'VIEW' && selected ? (
            <div className="rounded-xl border border-[#E4E7EC] bg-[#FFFBEB] p-3 text-[11px] text-[#475467]">
              Associated items: <strong>{selected.testsCount ?? 0} Tests</strong> and{' '}
              <strong>{selected.packagesCount ?? 0} Packages</strong>.
            </div>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-[#E4E7EC] pt-4">
            <Button variant="outline" size="sm" onClick={closeDrawer}>
              {drawerMode === 'VIEW' ? 'Close' : 'Cancel'}
            </Button>
            {drawerMode !== 'VIEW' ? (
              <Button
                size="sm"
                className="bg-[#FFCC00] font-bold text-[#101828] hover:bg-[#F5B800]"
                disabled={!form.name.trim() || createMutation.isPending || updateMutation.isPending}
                onClick={handleSave}
              >
                {createMutation.isPending || updateMutation.isPending
                  ? 'Saving...'
                  : 'Save Category'}
              </Button>
            ) : (
              <Button
                size="sm"
                className="bg-[#FFCC00] font-bold text-[#101828]"
                onClick={() => setDrawerMode('EDIT')}
              >
                Edit Category
              </Button>
            )}
          </div>
        </div>
      </SideDrawer>

      {/* Safe Archive / Reassignment Drawer */}
      <SideDrawer
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        title={`Archive Category — ${archiveTarget?.name ?? ''}`}
      >
        {archiveTarget ? (
          <div className="space-y-4 text-xs">
            {(archiveTarget.testsCount ?? 0) > 0 || (archiveTarget.packagesCount ?? 0) > 0 ? (
              <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-[#92400E]">
                <p className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Protected Category Has Active Associations
                </p>
                <p className="mt-1">
                  This category is currently linked to{' '}
                  <strong>{archiveTarget.testsCount ?? 0} active test(s)</strong> and{' '}
                  <strong>{archiveTarget.packagesCount ?? 0} active package(s)</strong>. Destructive
                  deletion is blocked. You can reassign items or archive it safely.
                </p>
              </div>
            ) : (
              <p className="text-[#475467]">
                Archiving marks <strong>{archiveTarget.name}</strong> inactive in the customer and
                booking catalog while preserving historical order records.
              </p>
            )}

            {activeCategoryChoices.length > 0 &&
            ((archiveTarget.testsCount ?? 0) > 0 || (archiveTarget.packagesCount ?? 0) > 0) ? (
              <div>
                <label className="block font-semibold text-[#344054]">
                  Optional: Reassign associated tests &amp; packages to another category first
                </label>
                <select
                  value={reassignSlug}
                  onChange={(e) => setReassignSlug(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                >
                  <option value="">-- Keep existing mappings &amp; archive only --</option>
                  {activeCategoryChoices.map((cat) => (
                    <option key={cat._id} value={cat.slug}>
                      {cat.name} ({cat.slug})
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="flex justify-end gap-2 border-t border-[#E4E7EC] pt-4">
              <Button variant="outline" size="sm" onClick={() => setArchiveTarget(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                className="bg-[#DC2626] font-bold text-white hover:bg-[#B91C1C]"
                disabled={archiveMutation.isPending}
                onClick={() =>
                  archiveMutation.mutate({
                    id: archiveTarget._id,
                    mode: 'archive',
                    reassignToSlug: reassignSlug || undefined,
                  })
                }
              >
                <Archive className="mr-1.5 h-3.5 w-3.5" />
                {archiveMutation.isPending ? 'Archiving...' : 'Archive Category'}
              </Button>
            </div>
          </div>
        ) : null}
      </SideDrawer>
    </div>
  );
};
