import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Building2 } from 'lucide-react';
import { Button, EnterpriseBadge } from '@pathline/shared-ui';
import { useAdminPortal } from '../../context/AdminPortalContext.js';

function formatInr(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(paise / 100));
}

export const LabPerformanceTable: React.FC<{ onManageCatalogue?: () => void }> = ({
  onManageCatalogue,
}) => {
  const { adminApi } = useAdminPortal();
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['admin', 'lab-performance'],
    queryFn: () => adminApi.getLabPerformance(),
  });

  return (
    <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[#101828]">
            <Building2 className="h-4 w-4 text-[#A16207]" />
            Partner Laboratory Sales & Performance
          </h2>
          <p className="text-xs text-[#667085]">
            Monitor diagnostic test sales, revenue contribution and turnaround across partner labs.
          </p>
        </div>
        {onManageCatalogue ? (
          <Button size="sm" variant="outline" onClick={onManageCatalogue}>
            Manage Laboratory Catalogue
          </Button>
        ) : null}
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[780px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="p-3">Laboratory & Location</th>
              <th className="p-3">Tests Sold</th>
              <th className="p-3">Bookings</th>
              <th className="p-3 text-right">Gross Sales</th>
              <th className="p-3 text-right">Commission</th>
              <th className="p-3 text-right">Lab Payable</th>
              <th className="p-3">Revenue Contribution</th>
              <th className="p-3">Turnaround</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="p-6 text-center text-[#667085]">
                  Loading laboratory performance...
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r._id} className="hover:bg-[#FFF9E5]/40">
                  <td className="p-3">
                    <p className="font-bold text-[#101828]">{r.name}</p>
                    <p className="text-[11px] text-[#667085]">
                      {r.branchArea}, {r.city} ({r.state})
                    </p>
                  </td>
                  <td className="p-3">
                    <EnterpriseBadge tone="info">{r.testsSold} units</EnterpriseBadge>
                  </td>
                  <td className="p-3 font-semibold tabular-nums">{r.bookings}</td>
                  <td className="p-3 text-right font-bold tabular-nums text-[#101828]">
                    {formatInr(r.grossPaise)}
                  </td>
                  <td className="p-3 text-right tabular-nums text-[#15803D]">
                    {formatInr(r.commissionPaise)}
                  </td>
                  <td className="p-3 text-right tabular-nums text-[#344054]">
                    {formatInr(r.labPayablePaise)}
                  </td>
                  <td className="p-3 w-40">
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E4E7EC]">
                        <div
                          className="h-full rounded-full bg-[#FFCC00]"
                          style={{ width: `${r.contributionPct}%` }}
                        />
                      </div>
                      <span className="w-9 text-right font-semibold tabular-nums">
                        {r.contributionPct}%
                      </span>
                    </div>
                  </td>
                  <td className="p-3">{r.reportTurnaroundHours}h</td>
                  <td className="p-3">
                    <EnterpriseBadge tone={r.verificationStatus === 'APPROVED' ? 'success' : 'warning'}>
                      {r.verificationStatus}
                    </EnterpriseBadge>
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
