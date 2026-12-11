import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, ShieldCheck, Star } from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { StatusBadge, YellowButton } from '../components/ui/Primitives';
import { marketplaceService } from '../services/marketplaceService';
import { formatInr, formatTurnaround } from '../utils/format';
import { useCartStore } from '../stores/cartStore';
import { toast } from 'sonner';

export const ComparePage: React.FC = () => {
  const [selectedSlug, setSelectedSlug] = useState('complete-blood-count-cbc');
  const { addItem } = useCartStore();

  const { data: rows = [] } = useQuery({
    queryKey: ['compare', selectedSlug],
    queryFn: () => marketplaceService.getComparisonRows(),
  });

  return (
    <MainLayout>
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-16">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E4E7EC] pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#A16207]">
              Laboratory Comparison
            </p>
            <h1 className="mt-1 text-3xl font-extrabold text-[#101828]">
              One test. Multiple laboratories. Your choice.
            </h1>
            <p className="mt-1 text-sm text-[#667085]">
              Compare price, included parameters, methodology, and turnaround side-by-side.
            </p>
          </div>
          <select
            value={selectedSlug}
            onChange={(e) => setSelectedSlug(e.target.value)}
            aria-label="Select test to compare"
            className="h-11 rounded-xl border border-[#E4E7EC] bg-white px-4 text-sm font-semibold text-[#101828]"
          >
            <option value="complete-blood-count-cbc">Complete Blood Count (CBC)</option>
            <option value="hba1c-glycated-hemoglobin">HbA1c (Glycated Hemoglobin)</option>
          </select>
        </div>

        <div className="mt-6 overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-[#FFF9E5] text-xs uppercase text-[#667085]">
              <tr>
                <th className="p-4">Partner Laboratory</th>
                <th className="p-4">Parameters & Methodology</th>
                <th className="p-4">Credentials</th>
                <th className="p-4">Turnaround & Next Slot</th>
                <th className="p-4">Rating</th>
                <th className="p-4 text-right">Price & Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {rows.map((row) => (
                <tr key={row.labId} className="hover:bg-[#F8FAFC]">
                  <td className="p-4">
                    <p className="font-bold text-[#101828]">{row.labName}</p>
                    <p className="text-xs text-[#667085]">{row.branchArea}</p>
                  </td>
                  <td className="p-4">
                    <p className="font-semibold text-[#101828]">{row.parameterCount} parameters</p>
                    <p className="text-xs text-[#667085]">{row.methodologyNote}</p>
                    {row.clinicallyEquivalent ? (
                      <StatusBadge tone="success" className="mt-1.5">
                        <CheckCircle2 className="h-3 w-3" /> Clinically Equivalent
                      </StatusBadge>
                    ) : (
                      <StatusBadge tone="yellow" className="mt-1.5">
                        <AlertTriangle className="h-3 w-3" /> Methodology Differs
                      </StatusBadge>
                    )}
                  </td>
                  <td className="p-4">
                    {row.accreditations.map((a) => (
                      <StatusBadge key={a} tone="info">
                        <ShieldCheck className="h-3 w-3" /> {a}
                      </StatusBadge>
                    ))}
                  </td>
                  <td className="p-4">
                    <p className="font-medium text-[#101828]">
                      {formatTurnaround(row.reportTurnaroundHours)}
                    </p>
                    <p className="text-xs text-[#667085]">{row.nextSlotLabel}</p>
                  </td>
                  <td className="p-4">
                    {row.rating !== null ? (
                      <span className="inline-flex items-center gap-1 font-bold text-[#101828]">
                        <Star className="h-4 w-4 fill-[#FFCC00] text-[#FFCC00]" />
                        {row.rating.toFixed(1)}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="p-4 text-right">
                    <p className="text-lg font-extrabold text-[#101828]">
                      {formatInr(row.pricePaise)}
                    </p>
                    <YellowButton
                      size="sm"
                      className="mt-2"
                      onClick={() => {
                        addItem({
                          id: `cmp-${row.labId}-${selectedSlug}`,
                          kind: 'test',
                          slug: selectedSlug,
                          name: `CBC (${row.labName})`,
                          labId: row.labId,
                          labName: row.labName,
                          pricePaise: row.pricePaise,
                          mrpPaise: row.pricePaise,
                          fastingRequired: false,
                          preparation: 'No fasting required.',
                        });
                        toast.success(`Added test from ${row.labName} to cart`);
                      }}
                    >
                      Select & Add
                    </YellowButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </MainLayout>
  );
};
