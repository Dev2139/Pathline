import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Building2, FlaskConical, Package } from 'lucide-react';
import { Button, EnterpriseBadge } from '@pathline/shared-ui';
import { useAdminPortal } from '../../context/AdminPortalContext.js';
import { formatInr } from '../../utils/formatters.js';

export const LabPerformanceTable: React.FC<{ onManageCatalogue?: () => void }> = ({
  onManageCatalogue,
}) => {
  const { adminApi } = useAdminPortal();
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['admin', 'lab-performance'],
    queryFn: () => adminApi.getLabPerformance(),
  });

  return (
    <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[#101828]">
            <Building2 className="h-4 w-4 text-[#0F766E]" />
            Partner Laboratory Sales &amp; Performance Breakdown
          </h2>
          <p className="text-xs text-[#667085]">
            Breakdown of tests, health packages, revenue share and clinical TAT across partner labs.
          </p>
        </div>
        {onManageCatalogue ? (
          <Button size="sm" variant="outline" onClick={onManageCatalogue}>
            Manage Labs Catalog
          </Button>
        ) : null}
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[840px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="p-3">Laboratory Name &amp; Address</th>
              <th className="p-3">Pathology Tests</th>
              <th className="p-3">Health Packages</th>
              <th className="p-3">Orders / Units</th>
              <th className="p-3 text-right">Gross Sales Revenue</th>
              <th className="p-3 text-right">Commission / Payable</th>
              <th className="p-3">Market Share</th>
              <th className="p-3">TAT &amp; Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="p-6 text-center text-[#667085]">
                  Loading laboratory performance...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-6 text-center text-[#667085]">
                  No partner laboratory sales recorded yet.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r._id} className="hover:bg-[#FFF9E5]/40">
                  <td className="min-w-[210px] p-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="whitespace-nowrap font-bold text-[#101828]">{r.name}</p>
                      {r.brandName ? (
                        <span className="whitespace-nowrap rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-semibold text-[#475467]">
                          {r.brandName}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[11px] text-[#667085]">
                      {r.branchArea}, {r.city} ({r.state})
                    </p>
                  </td>
                  <td className="whitespace-nowrap p-3">
                    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
                      <FlaskConical className="h-3 w-3 shrink-0" />
                      {r.testsSold} Sold • {r.testsCatalogCount ?? 0} Listed
                    </span>
                  </td>
                  <td className="whitespace-nowrap p-3">
                    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D]">
                      <Package className="h-3 w-3 shrink-0" />
                      {r.packagesCatalogCount ?? 0} Packages
                    </span>
                  </td>
                  <td className="p-3 font-bold tabular-nums text-[#101828]">{r.bookings}</td>
                  <td className="p-3 text-right font-bold tabular-nums text-[#101828]">
                    {formatInr(r.grossPaise)}
                  </td>
                  <td className="p-3 text-right tabular-nums">
                    <span className="block font-semibold text-[#15803D]">
                      +{formatInr(r.commissionPaise)}
                    </span>
                    <span className="text-[10px] text-[#667085]">
                      Payable {formatInr(r.labPayablePaise)}
                    </span>
                  </td>
                  <td className="p-3 w-40">
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E4E7EC]">
                        <div
                          className="h-full rounded-full bg-[#0284C7]"
                          style={{ width: `${Math.min(100, Math.max(2, r.contributionPct))}%` }}
                        />
                      </div>
                      <span className="w-10 text-right font-bold tabular-nums text-[#101828]">
                        {r.contributionPct}%
                      </span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap p-3">
                    <div className="flex items-center gap-2 whitespace-nowrap">
                      <span className="shrink-0 whitespace-nowrap font-semibold text-[#344054]">
                        {r.reportTurnaroundHours}h
                      </span>
                      <EnterpriseBadge
                        tone={r.verificationStatus === 'APPROVED' ? 'success' : 'warning'}
                      >
                        {r.verificationStatus}
                      </EnterpriseBadge>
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
