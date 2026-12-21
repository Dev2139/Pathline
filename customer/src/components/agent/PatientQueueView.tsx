import React, { useMemo, useState } from 'react';
import { Calendar, PlusCircle, Search, SlidersHorizontal, Truck } from 'lucide-react';
import { EnterpriseBadge } from '@pathline/shared-ui';
import { formatInr } from '../../services/agentPortalService';
import type { AgentAssignmentDto } from '../../types/agent';

interface PatientQueueViewProps {
  assignments: AgentAssignmentDto[];
  onOpenAssignment: (bookingId: string) => void;
  onNavigateRegisterOrder: () => void;
}

export const PatientQueueView: React.FC<PatientQueueViewProps> = ({
  assignments,
  onOpenAssignment,
  onNavigateRegisterOrder,
}) => {
  const [period, setPeriod] = useState<'TODAY' | '7D' | '30D' | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'SELF_COLLECT' | 'POOL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const today = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
    const ms7 = Date.now() - 7 * 86400000;
    const ms30 = Date.now() - 30 * 86400000;
    const q = searchQuery.trim().toLowerCase();

    return assignments.filter((a) => {
      if (period === 'TODAY' && a.appointmentDate !== today) return false;
      if (period === '7D' && new Date(a.appointmentDate).getTime() < ms7) return false;
      if (period === '30D' && new Date(a.appointmentDate).getTime() < ms30) return false;

      if (statusFilter !== 'ALL') {
        if (statusFilter === 'ACTIVE') {
          if (
            ![
              'AGENT_ASSIGNED',
              'AGENT_EN_ROUTE',
              'AGENT_ARRIVED',
              'PATIENT_VERIFIED',
              'SAMPLE_COLLECTED',
              'SAMPLE_IN_TRANSIT',
            ].includes(a.status)
          ) {
            return false;
          }
        } else if (a.status !== statusFilter) {
          return false;
        }
      }

      if (categoryFilter === 'SELF_COLLECT' && a.leadSource !== 'AGENT_SELF_COLLECT') return false;
      if (categoryFilter === 'POOL' && a.leadSource === 'AGENT_SELF_COLLECT') return false;

      if (q) {
        const hay = `${a.bookingNumber} ${a.patientName} ${a.addressSummary} ${a.pincode} ${a.laboratoryName} ${a.testsSummary.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [assignments, period, statusFilter, categoryFilter, searchQuery]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-extrabold text-[#101828]">
            Patient Collection Queue &amp; Status Tracker
          </h2>
          <p className="text-xs text-[#667085]">
            Filter today&apos;s visits, upcoming bookings, self-booked cases, or lab-delivered
            orders.
          </p>
        </div>
        <button
          type="button"
          onClick={onNavigateRegisterOrder}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-[#115E59]"
        >
          <PlusCircle className="h-4 w-4" /> Register New Order
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="mb-1 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#667085]">
            <Calendar className="h-3 w-3" /> Timeframe Period
          </label>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as typeof period)}
            className="w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#101828]"
          >
            <option value="ALL">All Assigned &amp; Pool</option>
            <option value="TODAY">Today Only</option>
            <option value="7D">Last 7 Days &amp; Upcoming</option>
            <option value="30D">Last 30 Days &amp; Upcoming</option>
          </select>
        </div>

        <div>
          <label className="mb-1 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#667085]">
            <SlidersHorizontal className="h-3 w-3" /> Order Status
          </label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#101828]"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">All Active Doorstep</option>
            <option value="AGENT_ASSIGNED">Assigned</option>
            <option value="AGENT_EN_ROUTE">En Route</option>
            <option value="AGENT_ARRIVED">Arrived (Needs PIN)</option>
            <option value="PATIENT_VERIFIED">PIN Verified (Needs Collection)</option>
            <option value="SAMPLE_COLLECTED">Sample Collected</option>
            <option value="SAMPLE_IN_TRANSIT">In Transit to Lab</option>
            <option value="SAMPLE_RECEIVED">Handed Over to Lab</option>
            <option value="COLLECTION_FAILED">Collection Failed</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#667085]">
            Collection Category
          </label>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as typeof categoryFilter)}
            className="w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#101828]"
          >
            <option value="ALL">All Categories</option>
            <option value="SELF_COLLECT">Self-Booked (Lead + Collect)</option>
            <option value="POOL">Pool Dispatched</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#667085]">
            Live Queue Search
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#98A2B3]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Booking #, patient, PIN, lab..."
              className="w-full rounded-xl border border-[#D0D5DD] bg-white py-2 pl-8 pr-3 text-xs text-[#101828]"
            />
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-bold text-[#101828]">
            Filtered Queue Results ({filtered.length} Assignment{filtered.length === 1 ? '' : 's'})
          </p>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-10 text-center">
            <Truck className="mx-auto h-7 w-7 text-[#98A2B3]" />
            <p className="mt-2 text-sm font-bold text-[#101828]">No Bookings Match Filter</p>
            <p className="mt-1 text-xs text-[#667085]">
              Adjust timeframe or status filters above, or register an on-spot patient order.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((item) => (
              <div
                key={item._id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E4E7EC] p-4 transition hover:border-[#FFCC00] hover:bg-[#FFFDF5]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-[#101828] px-2 py-0.5 font-mono text-xs font-bold text-[#FFCC00]">
                      {item.bookingNumber}
                    </span>
                    <EnterpriseBadge
                      tone={
                        item.status === 'SAMPLE_RECEIVED' || item.status === 'COMPLETED'
                          ? 'success'
                          : item.status === 'COLLECTION_FAILED'
                            ? 'error'
                            : 'info'
                      }
                    >
                      {item.status.replace(/_/g, ' ')}
                    </EnterpriseBadge>
                    <EnterpriseBadge tone={item.paymentStatus === 'PAID' ? 'success' : 'warning'}>
                      {item.paymentStatus === 'PAID'
                        ? 'Paid'
                        : `Pay at Doorstep: ${formatInr(item.totalPaise)}`}
                    </EnterpriseBadge>
                    {item.leadSource === 'AGENT_SELF_COLLECT' ? (
                      <EnterpriseBadge tone="yellow">Self-Booked</EnterpriseBadge>
                    ) : null}
                  </div>

                  <p className="mt-2 text-sm font-extrabold text-[#101828]">
                    {item.patientName}{' '}
                    <span className="font-medium text-[#667085]">• {item.laboratoryName}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-[#475467]">
                    {item.appointmentDate} ({item.appointmentSlot}) • {item.addressSummary} (PIN{' '}
                    {item.pincode})
                  </p>
                  {item.testsSummary.length > 0 ? (
                    <p className="mt-1 truncate text-[11px] font-medium text-[#667085]">
                      Tests: {item.testsSummary.join(', ')}
                    </p>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenAssignment(item._id)}
                  className="shrink-0 rounded-xl bg-[#101828] px-4 py-2 text-xs font-extrabold text-[#FFCC00] hover:bg-[#1F2937]"
                >
                  Open Workflow →
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
