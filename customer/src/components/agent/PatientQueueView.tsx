import React, { useMemo, useState } from 'react';
import {
  Calendar,
  History,
  PackageCheck,
  PlusCircle,
  RotateCcw,
  Route,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
} from 'lucide-react';
import { EnterpriseBadge } from '@pathline/shared-ui';
import { formatInr } from '../../services/agentPortalService';
import type { AgentAssignmentDto } from '../../types/agent';

type TimeframeOption =
  | 'TODAY'
  | 'TOMORROW'
  | 'THIS_WEEK'
  | 'LAST_WEEK'
  | 'THIS_MONTH'
  | 'LAST_MONTH'
  | 'LIFETIME'
  | 'CUSTOM';

type CategoryOption =
  | 'ALL'
  | 'AGENT_SELF_COLLECT'
  | 'AGENT_SAMPLE_ONLY'
  | 'CUSTOMER_DIRECT'
  | 'AGENT_LEAD_ONLY';

interface QueueFilterState {
  period: TimeframeOption;
  status: string;
  category: CategoryOption;
  customFrom: string;
  customTo: string;
}

const DEFAULT_FILTERS: QueueFilterState = {
  period: 'LIFETIME',
  status: 'ALL',
  category: 'ALL',
  customFrom: '',
  customTo: '',
};

interface PatientQueueViewProps {
  assignments: AgentAssignmentDto[];
  onOpenAssignment: (bookingId: string) => void;
  onNavigateRegisterOrder: () => void;
  onNavigateSection?: (section: string) => void;
}

function getIstDateOffset(daysOffset: number): string {
  return new Date(Date.now() + 5.5 * 3600 * 1000 + daysOffset * 86400000)
    .toISOString()
    .slice(0, 10);
}

function getDateWindow(period: TimeframeOption, customFrom: string, customTo: string): { from?: string; to?: string } {
  const istNow = new Date(Date.now() + 5.5 * 3600 * 1000);
  const today = istNow.toISOString().slice(0, 10);

  if (period === 'TODAY') return { from: today, to: today };
  if (period === 'TOMORROW') {
    const tmr = getIstDateOffset(1);
    return { from: tmr, to: tmr };
  }
  if (period === 'THIS_WEEK') {
    const day = istNow.getUTCDay();
    const diffToMon = (day + 6) % 7;
    const mon = new Date(istNow.getTime() - diffToMon * 86400000).toISOString().slice(0, 10);
    const sun = new Date(new Date(mon).getTime() + 6 * 86400000).toISOString().slice(0, 10);
    return { from: mon, to: sun };
  }
  if (period === 'LAST_WEEK') {
    const day = istNow.getUTCDay();
    const diffToMon = (day + 6) % 7;
    const thisMon = new Date(istNow.getTime() - diffToMon * 86400000);
    const lastMon = new Date(thisMon.getTime() - 7 * 86400000).toISOString().slice(0, 10);
    const lastSun = new Date(thisMon.getTime() - 86400000).toISOString().slice(0, 10);
    return { from: lastMon, to: lastSun };
  }
  if (period === 'THIS_MONTH') {
    const ym = today.slice(0, 7);
    const end = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0))
      .toISOString()
      .slice(0, 10);
    return { from: `${ym}-01`, to: end };
  }
  if (period === 'LAST_MONTH') {
    const firstThisMonth = new Date(Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), 1));
    const lastDayPrev = new Date(firstThisMonth.getTime() - 86400000);
    const firstPrev = new Date(Date.UTC(lastDayPrev.getUTCFullYear(), lastDayPrev.getUTCMonth(), 1));
    return {
      from: firstPrev.toISOString().slice(0, 10),
      to: lastDayPrev.toISOString().slice(0, 10),
    };
  }
  if (period === 'CUSTOM') {
    return {
      from: customFrom || undefined,
      to: customTo || undefined,
    };
  }
  return {};
}

function categoryBadgeLabel(leadSource: AgentAssignmentDto['leadSource']): string {
  if (leadSource === 'AGENT_SELF_COLLECT') return 'Business + Sample';
  if (leadSource === 'AGENT_SAMPLE_ONLY') return 'Sample Only';
  if (leadSource === 'AGENT_LEAD_ONLY') return 'Business Lead Only';
  return 'Pool Assigned';
}

export const PatientQueueView: React.FC<PatientQueueViewProps> = ({
  assignments,
  onOpenAssignment,
  onNavigateRegisterOrder,
  onNavigateSection,
}) => {
  const [draftFilters, setDraftFilters] = useState<QueueFilterState>(DEFAULT_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<QueueFilterState>(DEFAULT_FILTERS);
  const [searchQuery, setSearchQuery] = useState('');

  const handleApplyFilters = () => {
    setAppliedFilters(draftFilters);
  };

  const handleResetFilters = () => {
    setDraftFilters(DEFAULT_FILTERS);
    setAppliedFilters(DEFAULT_FILTERS);
    setSearchQuery('');
  };

  const filtered = useMemo(() => {
    const { from, to } = getDateWindow(
      appliedFilters.period,
      appliedFilters.customFrom,
      appliedFilters.customTo,
    );
    const q = searchQuery.trim().toLowerCase();

    return assignments.filter((a) => {
      if (from && a.appointmentDate < from) return false;
      if (to && a.appointmentDate > to) return false;

      if (appliedFilters.status !== 'ALL') {
        if (appliedFilters.status === 'ACTIVE') {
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
        } else if (appliedFilters.status === 'DELIVERED') {
          if (
            !['SAMPLE_RECEIVED', 'SAMPLE_ACCEPTED', 'PROCESSING', 'REPORT_PUBLISHED', 'COMPLETED'].includes(
              a.status,
            )
          ) {
            return false;
          }
        } else if (a.status !== appliedFilters.status) {
          return false;
        }
      }

      if (appliedFilters.category !== 'ALL' && a.leadSource !== appliedFilters.category) {
        return false;
      }

      if (q) {
        const hay =
          `${a.bookingNumber} ${a.patientName} ${a.customerPhoneMasked ?? ''} ${a.addressSummary} ${a.pincode} ${a.laboratoryName} ${a.testsSummary.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [assignments, appliedFilters, searchQuery]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-extrabold text-[#101828]">
            Patient Collection Queue &amp; Status Tracker
          </h2>
          <p className="text-xs text-[#667085]">
            Filter visits, execute doorstep verification &amp; collection, and track laboratory
            custody handovers.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onNavigateSection ? (
            <>
              <button
                type="button"
                onClick={() => onNavigateSection('routes')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3 py-2 text-xs font-bold text-[#344054] hover:border-[#FDEC00]"
              >
                <Route className="h-3.5 w-3.5 text-[#0F766E]" /> Route Planner
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection('samples')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3 py-2 text-xs font-bold text-[#344054] hover:border-[#FDEC00]"
              >
                <PackageCheck className="h-3.5 w-3.5 text-[#0F766E]" /> Sample Custody
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection('handover')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3 py-2 text-xs font-bold text-[#344054] hover:border-[#FDEC00]"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E]" /> Lab Handover
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection('history')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3 py-2 text-xs font-bold text-[#344054] hover:border-[#FDEC00]"
              >
                <History className="h-3.5 w-3.5 text-[#0F766E]" /> History
              </button>
            </>
          ) : null}
          <button
            type="button"
            onClick={onNavigateRegisterOrder}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-[#115E59]"
          >
            <PlusCircle className="h-4 w-4" /> Register New Order
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-3 rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#667085]">
              <Calendar className="h-3 w-3" /> Timeframe Period
            </label>
            <select
              value={draftFilters.period}
              onChange={(e) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  period: e.target.value as TimeframeOption,
                }))
              }
              className="w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#101828]"
            >
              <option value="TODAY">Today</option>
              <option value="TOMORROW">Tomorrow</option>
              <option value="THIS_WEEK">This Week</option>
              <option value="LAST_WEEK">Last Week</option>
              <option value="THIS_MONTH">This Month</option>
              <option value="LAST_MONTH">Last Month</option>
              <option value="LIFETIME">Lifetime</option>
              <option value="CUSTOM">Custom Date Range</option>
            </select>
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#667085]">
              <SlidersHorizontal className="h-3 w-3" /> Order Status
            </label>
            <select
              value={draftFilters.status}
              onChange={(e) =>
                setDraftFilters((prev) => ({ ...prev, status: e.target.value }))
              }
              className="w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#101828]"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">All Active Doorstep</option>
              <option value="AGENT_ASSIGNMENT_PENDING">Scheduled / Pool Pending</option>
              <option value="AGENT_ASSIGNED">Assigned / Accepted</option>
              <option value="AGENT_EN_ROUTE">En Route</option>
              <option value="AGENT_ARRIVED">Arrived (Needs PIN)</option>
              <option value="PATIENT_VERIFIED">PIN Verified (Needs Collection)</option>
              <option value="SAMPLE_COLLECTED">Sample Collected</option>
              <option value="SAMPLE_IN_TRANSIT">In Transit to Lab</option>
              <option value="DELIVERED">Delivered / Completed</option>
              <option value="COLLECTION_FAILED">Failed</option>
              <option value="RESCHEDULED">Rescheduled</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#667085]">
              Collection Category
            </label>
            <select
              value={draftFilters.category}
              onChange={(e) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  category: e.target.value as CategoryOption,
                }))
              }
              className="w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#101828]"
            >
              <option value="ALL">All Categories</option>
              <option value="AGENT_SELF_COLLECT">Business &amp; Sample Collection</option>
              <option value="AGENT_SAMPLE_ONLY">Sample Collection Only</option>
              <option value="CUSTOMER_DIRECT">Pool Dispatched</option>
              <option value="AGENT_LEAD_ONLY">Business Generation Only (Leads)</option>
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
                placeholder="Booking #, patient, phone, address, test..."
                className="w-full rounded-xl border border-[#D0D5DD] bg-white py-2 pl-8 pr-3 text-xs text-[#101828]"
              />
            </div>
          </div>
        </div>

        {draftFilters.period === 'CUSTOM' ? (
          <div className="grid grid-cols-1 gap-3 border-t border-[#E4E7EC] pt-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#344054]">From Date</label>
              <input
                type="date"
                value={draftFilters.customFrom}
                onChange={(e) =>
                  setDraftFilters((prev) => ({ ...prev, customFrom: e.target.value }))
                }
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-1.5 text-xs text-[#101828]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#344054]">To Date</label>
              <input
                type="date"
                value={draftFilters.customTo}
                onChange={(e) =>
                  setDraftFilters((prev) => ({ ...prev, customTo: e.target.value }))
                }
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-1.5 text-xs text-[#101828]"
              />
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E4E7EC] pt-3">
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1 rounded-xl border border-[#E4E7EC] bg-white px-3.5 py-1.5 text-xs font-bold text-[#475467] hover:bg-[#F8FAFC]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Filters
          </button>
          <button
            type="button"
            onClick={handleApplyFilters}
            className="rounded-xl bg-[#101828] px-4 py-1.5 text-xs font-extrabold text-[#FDEC00] hover:bg-[#1F2937]"
          >
            Apply Filters
          </button>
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
            {filtered.map((item) => {
              const canExecute = item.isAssignedToMe !== false && item.status !== 'AGENT_ASSIGNMENT_PENDING';
              return (
                <div
                  key={item._id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E4E7EC] p-4 transition hover:border-[#FDEC00] hover:bg-[#FFFDF5]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-[#101828] px-2 py-0.5 font-mono text-xs font-bold text-[#FDEC00]">
                        {item.bookingNumber}
                      </span>
                      <EnterpriseBadge
                        tone={
                          ['SAMPLE_RECEIVED', 'SAMPLE_ACCEPTED', 'COMPLETED'].includes(item.status)
                            ? 'success'
                            : ['COLLECTION_FAILED', 'CANCELLED'].includes(item.status)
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
                      <EnterpriseBadge
                        tone={item.leadSource === 'AGENT_SELF_COLLECT' ? 'yellow' : 'neutral'}
                      >
                        {categoryBadgeLabel(item.leadSource)}
                      </EnterpriseBadge>
                      {item.payoutPaise > 0 ? (
                        <span className="text-[11px] font-extrabold text-[#047857]">
                          Earning: {formatInr(item.payoutPaise)}
                        </span>
                      ) : null}
                    </div>

                    <p className="mt-2 text-sm font-extrabold text-[#101828]">
                      {item.patientName}{' '}
                      <span className="font-medium text-[#667085]">
                        • {item.laboratoryName}
                        {item.customerPhoneMasked ? ` • ${item.customerPhoneMasked}` : ''}
                      </span>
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

                  {canExecute ? (
                    <button
                      type="button"
                      onClick={() => onOpenAssignment(item._id)}
                      className="shrink-0 rounded-xl bg-[#101828] px-4 py-2 text-xs font-extrabold text-[#FDEC00] hover:bg-[#1F2937]"
                    >
                      Open Workflow →
                    </button>
                  ) : (
                    <span className="shrink-0 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2 text-xs font-bold text-[#667085]">
                      {item.status === 'AGENT_ASSIGNMENT_PENDING' ? 'In Pool Dispatch' : 'Pool Assigned'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
