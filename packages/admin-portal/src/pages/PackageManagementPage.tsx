import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  CheckCircle2,
  Edit3,
  Eye,
  Filter,
  FlaskConical,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { Button } from '@pathline/shared-ui';
import { useAdminPortal } from '../context/AdminPortalContext.js';
import type { PackageRecord } from '../services/adminApi.js';
import { formatInr } from '../utils/formatters.js';

const PAGE_SIZE = 20;

export const PackageManagementPage: React.FC<{ initialOpenNew?: boolean }> = ({
  initialOpenNew,
}) => {
  const { user, adminApi, onNavigate } = useAdminPortal();
  const qc = useQueryClient();
  const didOpenNewRef = useRef(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [pinFilter, setPinFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (initialOpenNew && !didOpenNewRef.current) {
      didOpenNewRef.current = true;
      onNavigate('catalog/packages/new');
    }
  }, [initialOpenNew, onNavigate]);

  const { data: packages = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'packages', user.id, user.assignedStates],
    queryFn: adminApi.getPackages,
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });
  const { data: categories = [] } = useQuery({
    queryKey: ['admin', 'categories', user.id, user.assignedStates],
    queryFn: adminApi.getCategories,
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });

  const uniquePins = useMemo(() => {
    const s = new Set<string>();
    packages.forEach((p) => (p.coveredPincodes ?? []).forEach((pin) => s.add(pin)));
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [packages]);

  const toggleRecommendedMutation = useMutation({
    mutationFn: ({ id, isRecommended }: { id: string; isRecommended: boolean }) =>
      adminApi.togglePackageRecommended(id, isRecommended),
    onSuccess: (updated) => {
      toast.success(
        `${updated.name} ${updated.isRecommended ? 'marked Recommended' : 'removed from Recommended'}`,
      );
      void qc.invalidateQueries({ queryKey: ['admin', 'packages'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to toggle recommendation'),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => adminApi.archivePackage(id),
    onSuccess: () => {
      toast.success('Health package archived');
      void qc.invalidateQueries({ queryKey: ['admin', 'packages'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Archive failed'),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return packages
      .filter((p) => {
        const isLive = p.isActive !== false && p.publicationStatus !== 'ARCHIVED';
        if (statusFilter === 'ACTIVE' && !isLive) return false;
        if (statusFilter === 'INACTIVE' && isLive) return false;
        if (categoryFilter !== 'ALL' && p.categorySlug !== categoryFilter) return false;
        if (pinFilter !== 'ALL' && !(p.coveredPincodes ?? []).includes(pinFilter)) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.packageCode ?? '').toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q) ||
          (p.coveredPincodes ?? []).some((pin) => pin.includes(q))
        );
      })
      .sort((a, b) => (a.displayOrder ?? 100) - (b.displayOrder ?? 100) || a.name.localeCompare(b.name));
  }, [packages, search, statusFilter, categoryFilter, pinFilter]);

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

  const handleArchive = (pkg: PackageRecord) => {
    if (!window.confirm(`Archive health package "${pkg.name}"?`)) return;
    archiveMutation.mutate(pkg._id);
  };

  return (
    <div className="space-y-5">
      {/* Header matching Reference Image 5 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101828]">
            Health Packages &amp; Combos ({filtered.length})
          </h1>
          <p className="mt-0.5 text-xs text-[#667085]">
            Bundle multiple individual pathology tests at attractive bundle savings
          </p>
        </div>
        <Button
          size="sm"
          className="bg-[#FFCC00] font-bold text-[#101828] hover:bg-[#F5B800]"
          onClick={() => onNavigate('catalog/packages/new')}
        >
          <Plus className="mr-1 h-4 w-4" /> Create New Health Package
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
              placeholder="Filter packages..."
              className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white pl-9 pr-3 text-xs text-[#101828] focus:border-[#FFCC00] focus:outline-none"
            />
          </div>
          <select
            aria-label="Filter packages by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold text-[#101828] lg:col-span-2"
          >
            <option value="ALL">All Categories</option>
            {categories.map((c) => (
              <option key={c._id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter packages by PIN"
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
            aria-label="Filter packages by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE');
              setPage(1);
            }}
            className="h-10 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold text-[#101828] lg:col-span-2"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive / Archived</option>
          </select>
          <div className="flex items-center gap-2 lg:col-span-2 lg:justify-end">
            <Button
              size="sm"
              type="button"
              onClick={() => setPage(1)}
              className="h-10 flex-1 bg-[#101828] px-3 text-xs font-bold text-[#FFCC00] hover:bg-[#1F2937]"
            >
              <Filter className="mr-1 h-3.5 w-3.5" /> Filter
            </Button>
            <Button
              size="sm"
              type="button"
              variant="outline"
              onClick={handleResetFilters}
              className="h-10 px-3 text-xs font-semibold"
            >
              Reset
            </Button>
          </div>
        </div>
      </div>

      {/* 9-Column Table matching Reference Image 5 */}
      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[1060px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] font-bold text-[#344054]">
            <tr>
              <th className="p-3.5">Package Title &amp; Code</th>
              <th className="p-3.5">Brand &amp; Lab</th>
              <th className="p-3.5">Tests Included</th>
              <th className="p-3.5">Bundle Price vs MRP</th>
              <th className="p-3.5">Total Parameters</th>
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
                  Loading health packages...
                </td>
              </tr>
            ) : isError ? (
              <tr>
                <td colSpan={9} className="p-8 text-center text-[#DC2626]">
                  Unable to load health packages.{' '}
                  <button type="button" onClick={() => void refetch()} className="font-bold underline">
                    Retry
                  </button>
                </td>
              </tr>
            ) : pagedRows.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-8 text-center text-[#667085]">
                  No health packages match your filters.
                </td>
              </tr>
            ) : (
              pagedRows.map((p) => {
                const isLive = p.isActive !== false && p.publicationStatus !== 'ARCHIVED';
                const testsCount =
                  p.testCount ?? p.includedTestIds?.length ?? p.includedTestNames?.length ?? 0;
                const hasMrpDiscount = Number(p.mrpPaise) > Number(p.pricePaise);
                const pins = p.coveredPincodes ?? [];
                const pinPreview =
                  pins.length > 0
                    ? `${pins.slice(0, 3).join(', ')}${pins.length > 3 ? ` +${pins.length - 3}` : ''}`
                    : p.inheritedPinCount
                      ? `${p.inheritedPinCount} PINs`
                      : 'All PINs';

                return (
                  <tr key={p._id} className="hover:bg-[#FFF9E5]/40">
                    <td className="max-w-[240px] p-3.5">
                      <p className="font-bold text-[#101828]">{p.name}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#667085]">
                        {p.packageCode || p.slug}
                      </p>
                    </td>
                    <td className="p-3.5">
                      <p className="font-bold text-[#101828]">
                        {p.diagnosticBrand || p.laboratoryName || 'Pathline Diagnostics'}
                      </p>
                      <p className="text-[11px] text-[#667085]">
                        {p.laboratoryName || `${p.eligibleFranchiseCount ?? 0} Active Franchise(s)`}
                      </p>
                    </td>
                    <td className="p-3.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-bold text-[#1D4ED8]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {testsCount} Tests
                      </span>
                    </td>
                    <td className="p-3.5 tabular-nums">
                      <p className="text-sm font-extrabold text-[#101828]">{formatInr(p.pricePaise)}</p>
                      {hasMrpDiscount ? (
                        <p className="text-[11px] text-[#98A2B3] line-through">
                          MRP {formatInr(p.mrpPaise)}
                        </p>
                      ) : null}
                      {typeof p.b2bCostPaise === 'number' && p.b2bCostPaise > 0 ? (
                        <p className="text-[10px] font-semibold text-[#0F766E]">
                          B2B: {formatInr(p.b2bCostPaise)}
                        </p>
                      ) : null}
                    </td>
                    <td className="p-3.5">
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#E4E7EC] bg-[#F8FAFC] px-2 py-1 text-[11px] font-bold text-[#344054]">
                        <FlaskConical className="h-3.5 w-3.5 text-[#0284C7]" />
                        {p.parameterCount} Tests
                      </span>
                    </td>
                    <td className="max-w-[140px] p-3.5 font-mono text-[11px] text-[#475467]">
                      {pinPreview}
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
                        title={p.isRecommended ? 'Remove recommendation' : 'Mark as Recommended'}
                        aria-label={`Toggle recommended for ${p.name}`}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                          p.isRecommended
                            ? 'border-[#F59E0B] bg-[#FEF3C7] text-[#B45309]'
                            : 'border-[#E4E7EC] bg-white text-[#667085] hover:border-[#F59E0B] hover:text-[#B45309]'
                        }`}
                      >
                        <Star className={`h-3 w-3 ${p.isRecommended ? 'fill-[#F59E0B]' : ''}`} />
                        {p.isRecommended ? 'Recommended' : 'Standard'}
                      </button>
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold ${
                          isLive
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'bg-[#FEE2E2] text-[#B91C1C]'
                        }`}
                      >
                        {isLive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onNavigate(`catalog/packages/${p._id}`)}
                          title="View Package"
                          aria-label={`View ${p.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E7EC] text-[#475467] hover:bg-[#F8FAFC] hover:text-[#101828]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate(`catalog/packages/${p._id}/edit`)}
                          title="Edit Package"
                          aria-label={`Edit ${p.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E7EC] text-[#101828] hover:border-[#FFCC00] hover:bg-[#FFF9E5]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleArchive(p)}
                          title="Archive Package"
                          aria-label={`Archive ${p.name}`}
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

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-[#667085]">
          <span>
            Showing {(currentPage - 1) * PAGE_SIZE + 1}–
            {Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length} packages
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
