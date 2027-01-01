import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Clock,
  Edit3,
  Eye,
  Filter,
  FlaskConical,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@pathline/shared-ui';
import { useAdminPortal } from '../../context/AdminPortalContext.js';
import type { TestRecord } from '../../services/adminApi.js';
import { formatInr } from '../../utils/formatters.js';

const PAGE_SIZE = 20;

export const TestsErpPage: React.FC<{ initialOpenNew?: boolean }> = ({ initialOpenNew }) => {
  const { user, adminApi, onNavigate } = useAdminPortal();
  const qc = useQueryClient();
  const didRedirectNew = useRef(false);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [pinFilter, setPinFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (initialOpenNew && !didRedirectNew.current) {
      didRedirectNew.current = true;
      onNavigate('catalog/tests/new');
    }
  }, [initialOpenNew, onNavigate]);

  const { data: tests = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'tests', user.id, user.assignedStates],
    queryFn: adminApi.getTests,
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });
  const { data: categories = [] } = useQuery({
    queryKey: ['admin', 'categories', user.id, user.assignedStates],
    queryFn: adminApi.getCategories,
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });

  const categoryNameBySlug = useMemo(
    () => new Map(categories.map((c) => [c.slug, c.name])),
    [categories],
  );

  const uniquePins = useMemo(() => {
    const s = new Set<string>();
    tests.forEach((t) => (t.coveredPincodes ?? []).forEach((pin) => s.add(pin)));
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [tests]);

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
    return tests
      .filter((t) => {
        if (t.isStandaloneBookable === false) return false;
        if (categoryFilter !== 'ALL' && t.categorySlug !== categoryFilter) return false;
        if (pinFilter !== 'ALL' && !(t.coveredPincodes ?? []).includes(pinFilter)) return false;
        if (statusFilter === 'ACTIVE' && !t.isActive) return false;
        if (statusFilter === 'INACTIVE' && t.isActive) return false;
        if (!q) return true;
        return (
          t.name.toLowerCase().includes(q) ||
          t.code.toLowerCase().includes(q) ||
          (t.diagnosticBrand ?? t.laboratoryName ?? '').toLowerCase().includes(q) ||
          (t.coveredPincodes ?? []).some((pin) => pin.includes(q))
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [tests, search, categoryFilter, pinFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const handleResetFilters = () => {
    setSearch('');
    setCategoryFilter('ALL');
    setPinFilter('ALL');
    setStatusFilter('ALL');
    setPage(1);
  };

  const handleArchive = (t: TestRecord) => {
    if (!window.confirm(`Archive pathology test "${t.name}" (${t.code})?`)) return;
    archiveMutation.mutate(t._id);
  };

  return (
    <div className="space-y-5">
      {/* Header matching Reference Image 4 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101828]">
            Pathology Tests Catalog ({filtered.length})
          </h1>
          <p className="mt-0.5 text-xs text-[#667085]">
            Manage individual test parameters, cross-pricing, PIN territories &amp; recommendations
          </p>
        </div>
        <Button
          size="sm"
          className="bg-[#FFCC00] font-bold text-[#101828] hover:bg-[#F5B800]"
          onClick={() => onNavigate('catalog/tests/new')}
        >
          <Plus className="mr-1 h-4 w-4" /> Create New Test
        </Button>
      </div>

      {/* Filter Bar Card */}
      <div className="rounded-2xl border border-[#E4E7EC] bg-white p-3.5 shadow-sm">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Filter tests..."
              className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white pl-9 pr-3 text-xs text-[#101828] focus:border-[#FFCC00] focus:outline-none"
            />
          </div>
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold text-[#101828] lg:col-span-3"
          >
            <option value="ALL">All Categories</option>
            {categories.map((c) => (
              <option key={c._id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by PIN"
            value={pinFilter}
            onChange={(e) => {
              setPinFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold text-[#101828] lg:col-span-2"
          >
            <option value="ALL">Filter by PIN</option>
            {uniquePins.map((pin) => (
              <option key={pin} value={pin}>
                {pin}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE');
              setPage(1);
            }}
            className="h-10 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold text-[#101828] lg:col-span-2"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
          <div className="flex items-center gap-2 lg:col-span-1 lg:justify-end">
            <Button
              size="sm"
              type="button"
              onClick={() => setPage(1)}
              className="h-10 w-full bg-[#101828] px-3 text-xs font-bold text-[#FFCC00] hover:bg-[#1F2937]"
              title="Apply filters"
            >
              <Filter className="mr-1 h-3.5 w-3.5" /> Filter
            </Button>
          </div>
        </div>
        {(search || categoryFilter !== 'ALL' || pinFilter !== 'ALL' || statusFilter !== 'ALL') ? (
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-semibold text-[#667085] hover:text-[#101828] hover:underline"
            >
              Reset filters
            </button>
          </div>
        ) : null}
      </div>

      {/* 9-Column Table matching Reference Image 4 */}
      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[1040px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] font-bold text-[#344054]">
            <tr>
              <th className="p-3.5">Test Name &amp; Code</th>
              <th className="p-3.5">Brand / Lab</th>
              <th className="p-3.5">Category</th>
              <th className="p-3.5">MRP vs Selling Price</th>
              <th className="p-3.5">TAT</th>
              <th className="p-3.5">Covered PINs</th>
              <th className="p-3.5">Recommended</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="p-8 text-center text-[#667085]">
                  Loading pathology tests...
                </td>
              </tr>
            ) : isError ? (
              <tr>
                <td colSpan={9} className="p-8 text-center text-[#DC2626]">
                  Unable to load pathology tests.{' '}
                  <button type="button" onClick={() => void refetch()} className="font-bold underline">
                    Retry
                  </button>
                </td>
              </tr>
            ) : pagedRows.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-8 text-center text-[#667085]">
                  No pathology tests match your filters.
                </td>
              </tr>
            ) : (
              pagedRows.map((t) => {
                const hasValidMrp = Number(t.mrpPaise) > Number(t.pricePaise);
                const tatHours = t.reportTurnaroundHours ?? 0;
                const tatDisplay = !tatHours
                  ? '—'
                  : tatHours >= 48 && tatHours % 24 === 0
                    ? `Report in ${tatHours / 24} Days`
                    : tatHours <= 12
                      ? 'Same Day'
                      : `Report in ${tatHours} Hours`;
                const pins = t.coveredPincodes ?? [];
                const pinPreview =
                  pins.length > 0
                    ? `${pins.slice(0, 3).join(', ')}${pins.length > 3 ? ` +${pins.length - 3}` : ''}`
                    : t.inheritedPinCount
                      ? `${t.inheritedPinCount} PINs`
                      : 'All PINs';

                return (
                  <tr key={t._id} className="hover:bg-[#FFF9E5]/40">
                    <td className="max-w-[260px] p-3.5">
                      <p className="font-bold text-[#101828]">{t.name}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] text-[#667085]">{t.code}</span>
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#E4E7EC] bg-[#F8FAFC] px-1.5 py-0.5 text-[10px] font-bold text-[#344054]">
                          <FlaskConical className="h-3 w-3 text-[#0284C7]" />
                          {t.parameterCount || 1} {(t.parameterCount || 1) === 1 ? 'Test' : 'Tests'}
                        </span>
                      </div>
                    </td>
                    <td className="p-3.5">
                      <p className="font-bold text-[#101828]">
                        {t.diagnosticBrand || t.laboratoryName || 'Pathline Diagnostics'}
                      </p>
                      <p className="text-[11px] text-[#667085]">
                        {t.laboratoryName || `${t.eligibleFranchiseCount ?? 0} Active Franchise(s)`}
                      </p>
                    </td>
                    <td className="p-3.5">
                      <span className="inline-flex rounded-full bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8]">
                        {categoryNameBySlug.get(t.categorySlug) ?? t.categorySlug}
                      </span>
                    </td>
                    <td className="p-3.5 tabular-nums">
                      <p className="text-sm font-extrabold text-[#101828]">{formatInr(t.pricePaise)}</p>
                      {hasValidMrp ? (
                        <p className="text-[11px] text-[#98A2B3] line-through">
                          MRP {formatInr(t.mrpPaise)}
                        </p>
                      ) : null}
                    </td>
                    <td className="p-3.5 text-[#344054]">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium">
                        <Clock className="h-3.5 w-3.5 text-[#667085]" />
                        {tatDisplay}
                      </span>
                    </td>
                    <td className="max-w-[140px] p-3.5 font-mono text-[11px] text-[#475467]">
                      {pinPreview}
                    </td>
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
                        title={t.isRecommended ? 'Remove recommendation' : 'Mark as Recommended'}
                        aria-label={`Toggle recommended for ${t.name}`}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                          t.isRecommended
                            ? 'border-[#F59E0B] bg-[#FEF3C7] text-[#B45309]'
                            : 'border-[#E4E7EC] bg-white text-[#667085] hover:border-[#F59E0B] hover:text-[#B45309]'
                        }`}
                      >
                        <Star className={`h-3 w-3 ${t.isRecommended ? 'fill-[#F59E0B]' : ''}`} />
                        {t.isRecommended ? 'Recommended' : 'Standard'}
                      </button>
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold ${
                          t.isActive
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'bg-[#FEE2E2] text-[#B91C1C]'
                        }`}
                      >
                        {t.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onNavigate(`catalog/tests/${t._id}`)}
                          title="View Test"
                          aria-label={`View ${t.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E7EC] text-[#475467] hover:bg-[#F8FAFC] hover:text-[#101828]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate(`catalog/tests/${t._id}/edit`)}
                          title="Edit Test"
                          aria-label={`Edit ${t.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E7EC] text-[#101828] hover:border-[#FFCC00] hover:bg-[#FFF9E5]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleArchive(t)}
                          title="Archive Test"
                          aria-label={`Archive ${t.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#FECACA] text-[#DC2626] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-[#667085]">
          <span>
            Showing {(currentPage - 1) * PAGE_SIZE + 1}–
            {Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length} tests
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <span className="px-2 font-semibold text-[#101828]">
              Page {currentPage} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
};
