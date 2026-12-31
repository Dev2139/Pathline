import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Building2,
  Calendar,
  CalendarCheck,
  Clock,
  Download,
  FileText,
  FlaskConical,
  History,
  IndianRupee,
  RefreshCw,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { EnterpriseBadge } from '@pathline/shared-ui';
import { useAdminPortal } from '../context/AdminPortalContext.js';
import { LabPerformanceTable } from '../components/controlTower/LabPerformanceTable.js';
import { SLABreachPanel } from '../components/controlTower/SLABreachPanel.js';
import { formatInr, formatLifecycleStatus } from '../utils/formatters.js';

function toEnterpriseTone(
  tone: ReturnType<typeof formatLifecycleStatus>['tone'],
): 'yellow' | 'success' | 'warning' | 'error' | 'info' | 'neutral' {
  if (tone === 'danger') return 'error';
  if (tone === 'purple' || tone === 'teal') return 'info';
  return tone;
}

export const AdminDashboardPage: React.FC<{ onNavigate: (key: string) => void }> = ({
  onNavigate,
}) => {
  const { user, selectedStateFilter, selectedCityFilter, setRegionFilter, adminApi } =
    useAdminPortal();
  const qc = useQueryClient();
  const isSuperAdmin = user?.portalScope === 'super-admin';
  const assignedState = isSuperAdmin
    ? selectedStateFilter !== 'ALL'
      ? selectedStateFilter
      : 'All States'
    : user?.assignedStates[0] ?? 'Assigned State';

  // Prefetch frequently visited admin pages in parallel so tab switches render instantly from cache.
  useEffect(() => {
    const staleTime = 5 * 60_000;
    void Promise.allSettled([
      qc.prefetchQuery({
        queryKey: ['admin', 'bookings', 'directory', 'ALL'],
        queryFn: () => adminApi.getBookings({ status: 'ALL', page: 1 }),
        staleTime,
      }),
      qc.prefetchQuery({
        queryKey: ['admin', 'reports'],
        queryFn: () => adminApi.getReports(),
        staleTime,
      }),
      qc.prefetchQuery({
        queryKey: ['admin', 'labs'],
        queryFn: () => adminApi.getLabs(),
        staleTime,
      }),
      qc.prefetchQuery({
        queryKey: ['admin', 'agents'],
        queryFn: () => adminApi.getAgents(),
        staleTime,
      }),
      qc.prefetchQuery({
        queryKey: ['admin', 'callbacks'],
        queryFn: () => adminApi.getCallbacks(),
        staleTime,
      }),
      qc.prefetchQuery({
        queryKey: ['admin', 'tests'],
        queryFn: () => adminApi.getTests(),
        staleTime,
      }),
      qc.prefetchQuery({
        queryKey: ['admin', 'packages'],
        queryFn: () => adminApi.getPackages(),
        staleTime,
      }),
    ]);
  }, [adminApi, qc, user.id]);

  const { data: urgentBookings = [] } = useQuery({
    queryKey: ['admin', 'bookings', 'directory', 'ALL'],
    queryFn: () => adminApi.getBookings({ status: 'ALL', page: 1 }),
    staleTime: 60_000,
  });

  const { data: dashboardAgents = [] } = useQuery({
    queryKey: ['admin', 'agents'],
    queryFn: () => adminApi.getAgents(),
    staleTime: 5 * 60_000,
  });

  const [showAttentionDetails, setShowAttentionDetails] = useState(true);
  const [selectedAgentByBooking, setSelectedAgentByBooking] = useState<Record<string, string>>({});
  const [assigningBookingId, setAssigningBookingId] = useState<string | null>(null);

  const handleInlineAssign = async (bookingId: string, bookingNumber: string) => {
    const agentId = selectedAgentByBooking[bookingId] || dashboardAgents[0]?._id || '';
    if (!agentId) {
      toast.error('Please select a phlebotomist first.');
      return;
    }
    try {
      setAssigningBookingId(bookingId);
      await adminApi.assignAgent(bookingId, agentId, true);
      const picked = dashboardAgents.find((a) => a._id === agentId);
      toast.success(
        `Assigned ${picked?.fullName || 'phlebotomist'} to ${bookingNumber}.`,
      );
      setSelectedAgentByBooking((prev) => {
        const next = { ...prev };
        delete next[bookingId];
        return next;
      });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['admin', 'bookings'] }),
        qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] }),
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to assign phlebotomist.');
    } finally {
      setAssigningBookingId(null);
    }
  };

  const urgentSummary = useMemo(() => {
    const unassigned = urgentBookings.filter(
      (b) =>
        ['CONFIRMED', 'AGENT_ASSIGNMENT_PENDING'].includes(b.status) && !b.assignedAgentName,
    );
    const submittedToLab = urgentBookings.filter((b) => b.status === 'SAMPLE_RECEIVED');
    const awaitingReport = urgentBookings.filter((b) =>
      ['SAMPLE_ACCEPTED', 'PROCESSING'].includes(b.status),
    );
    return {
      unassigned,
      submittedToLab,
      awaitingReport,
      total: unassigned.length + submittedToLab.length + awaitingReport.length,
    };
  }, [urgentBookings]);

  const { data: territories, error: areaError, refetch: retryAreas } = useQuery({
    queryKey: ['admin', 'territories', user.id],
    queryFn: () => adminApi.getTerritories(),
    staleTime: 5 * 60_000,
    placeholderData: (prev) => prev,
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'dashboard', user.id, selectedStateFilter, selectedCityFilter],
    staleTime: 60_000,
    placeholderData: (prev) => prev,
    refetchInterval: 60_000,
    queryFn: () => adminApi.getDashboard(),
  });

  const labRoutingCards = useMemo(() => {
    const bookings = data?.recentBookings ?? [];
    const grouped = new Map<
      string,
      { labName: string; pincode: string; orders: number; itemsCount: number; revenuePaise: number }
    >();
    for (const b of bookings) {
      const key = b.laboratoryName || 'Unassigned';
      const cur = grouped.get(key) ?? {
        labName: key,
        pincode: b.pincode || '—',
        orders: 0,
        itemsCount: 0,
        revenuePaise: 0,
      };
      cur.orders += 1;
      cur.itemsCount += b.testsSummary?.length ?? 0;
      if(b.paymentStatus==='PAID')cur.revenuePaise += b.totalPaise;
      if (b.pincode && cur.pincode === '—') cur.pincode = b.pincode;
      grouped.set(key, cur);
    }
    return Array.from(grouped.values()).slice(0, 6);
  }, [data?.recentBookings]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl border border-[#E4E7EC] bg-white" />
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-6 text-sm text-[#DC2626]">
        Unable to load Diagnostics Control Tower.{' '}
        <button type="button" onClick={() => void refetch()} className="font-bold underline">
          Retry
        </button>
      </div>
    );
  }

  const { kpis, recentBookings } = data;
  const allAuthorizedCities = territories?.cities ?? [];
  const availableCities =
    !isSuperAdmin && user.assignedStates.length > 0
      ? allAuthorizedCities.filter((c) => {
          if (selectedStateFilter && selectedStateFilter !== 'ALL') {
            return c.state.toLowerCase() === selectedStateFilter.toLowerCase();
          }
          return true;
        })
      : selectedStateFilter && selectedStateFilter !== 'ALL'
        ? allAuthorizedCities.filter((c) => c.state.toLowerCase() === selectedStateFilter.toLowerCase())
        : allAuthorizedCities;

  const kpiCards = [
    {
      label: 'TOTAL BOOKINGS',
      value: kpis.totalBookings,
      sub: `${kpis.activeCollections} active collection(s)`,
      bg: 'bg-[#EFF6FF] border-[#BFDBFE]',
      text: 'text-[#1D4ED8]',
      iconBg: 'bg-white text-[#1D4ED8]',
      icon: CalendarCheck,
      target: 'bookings',
    },
    {
      label: 'COMPLETED BOOKINGS',
      value: kpis.completedBookings,
      sub: 'Delivered & processed',
      bg: 'bg-[#ECFDF5] border-[#A7F3D0]',
      text: 'text-[#047857]',
      iconBg: 'bg-white text-[#047857]',
      icon: Activity,
      target: 'bookings',
    },
    {
      label: 'PENDING ASSIGNMENTS',
      value: kpis.pendingAssignments,
      sub: 'Awaiting assignment',
      bg: 'bg-[#FFFBEB] border-[#FDE68A]',
      text: 'text-[#B45309]',
      iconBg: 'bg-white text-[#D97706]',
      icon: Clock,
      target: 'bookings',
    },
    {
      label: 'COLLECTION PARTNERS',
      value: kpis.assignedAgents??'—',
      sub: `${kpis.onlineAgents} online`,
      bg: 'bg-[#F5F3FF] border-[#DDD6FE]',
      text: 'text-[#6D28D9]',
      iconBg: 'bg-white text-[#6D28D9]',
      icon: Users,
      target: 'agents',
    },
    {
      label: 'PARTNER LABS',
      value: kpis.assignedLabs??'—',
      sub: `${kpis.activeLabs} active`,
      bg: 'bg-[#F0FDFA] border-[#99F6E4]',
      text: 'text-[#0F766E]',
      iconBg: 'bg-white text-[#0F766E]',
      icon: Building2,
      target: 'labs',
    },
    {
      label: 'PAID BOOKING VALUE',
      value: formatInr(kpis.authorizedRevenuePaise),
      sub: 'In selected region',
      bg: 'bg-[#FFF1F2] border-[#FECDD3]',
      text: 'text-[#BE123C]',
      iconBg: 'bg-white text-[#BE123C]',
      icon: IndianRupee,
      target: 'finance',
    },
    {
      label: 'PENDING REPORTS',
      value: kpis.pendingReports,
      sub: 'Clinical QA & Vault',
      bg: 'bg-[#F0F9FF] border-[#BAE6FD]',
      text: 'text-[#0369A1]',
      iconBg: 'bg-white text-[#0369A1]',
      icon: FileText,
      target: 'reports',
    },
    {
      label: 'SAMPLES IN TRANSIT',
      value: kpis.inTransit,
      sub: 'Cold-chain pickup logistics',
      bg: 'bg-[#F8FAFC] border-[#CBD5E1]',
      text: 'text-[#334155]',
      iconBg: 'bg-white text-[#334155]',
      icon: FlaskConical,
      target: 'samples',
    },
  ];

  return (
    <div className="space-y-3">
      {/* Compact Control Tower Title Bar */}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-[#E4E7EC] bg-white px-4 py-2.5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <h1 className="font-heading text-lg font-extrabold text-[#101828] sm:text-xl">
          {isSuperAdmin ? 'Pathline Diagnostics Control Tower' : 'Pathline Diagnostic Control Tower'}
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          {user.assignedStates.length > 1 || isSuperAdmin ? (
            <select
              aria-label="Filter by state"
              value={selectedStateFilter}
              onChange={(e) => {
                const nextState = e.target.value;
                const cityStillValid = allAuthorizedCities.some(
                  (c) =>
                    c.name === selectedCityFilter &&
                    (nextState === 'ALL' || c.state.toLowerCase() === nextState.toLowerCase()),
                );
                setRegionFilter(nextState, cityStillValid ? selectedCityFilter : 'ALL');
              }}
              className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-medium text-[#101828] focus:border-[#059669] focus:outline-none"
            >
              <option value="ALL">{isSuperAdmin ? 'All States' : 'All Assigned States'}</option>
              {(isSuperAdmin
                ? Array.from(new Set(allAuthorizedCities.map((c) => c.state))).sort()
                : user.assignedStates
              ).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          ) : null}
          <select
            aria-label="Filter by city"
            disabled={availableCities.length === 0 && !territories}
            value={selectedCityFilter}
            onChange={(e) =>
              setRegionFilter(
                isSuperAdmin || user.assignedStates.length > 1
                  ? selectedStateFilter
                  : (user?.assignedStates[0] ?? 'ALL'),
                e.target.value,
              )
            }
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-medium text-[#101828] focus:border-[#059669] focus:outline-none"
          >
            <option value="ALL">{isSuperAdmin ? `All Cities in ${assignedState}` : 'All Cities'}</option>
            {availableCities.map((c) => (
              <option key={c._id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
          {areaError&&<button className="text-xs font-bold underline" onClick={()=>void retryAreas()}>Retry territory lookup</button>}
          <button
            type="button"
            onClick={() => onNavigate('activity-logs')}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-bold text-[#101828] hover:bg-[#F8FAFC]"
          >
            <History className="h-3.5 w-3.5 text-[#0F766E]" />
            All Activity Logs &amp; Audit Trail
          </button>
          <button
            type="button"
            onClick={() => void adminApi.exportStateCsv('bookings')}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FFCC00] px-3 text-xs font-bold text-[#101828] hover:bg-[#EAB308]"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Detailed Urgent Action Queue (shown above KPI cards) */}
      {urgentSummary.total > 0 ? (
        <div className="overflow-hidden rounded-xl border border-[#FDE68A] bg-[#FFFBEB] text-xs shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-[#92400E]">
                <AlertTriangle className="h-3.5 w-3.5 text-[#D97706]" />
                Needs Attention ({urgentSummary.total}):
              </span>
              {urgentSummary.unassigned.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onNavigate('bookings')}
                  className="inline-flex items-center gap-1 rounded-full border border-[#FCD34D] bg-white px-2.5 py-0.5 font-bold text-[#B45309] transition hover:bg-[#FEF3C7]"
                >
                  <span className="rounded-full bg-[#D97706] px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white">
                    {urgentSummary.unassigned.length}
                  </span>
                  Unassigned Order{urgentSummary.unassigned.length === 1 ? '' : 's'}
                </button>
              ) : null}
              {urgentSummary.submittedToLab.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onNavigate('bookings')}
                  className="inline-flex items-center gap-1 rounded-full border border-[#99F6E4] bg-white px-2.5 py-0.5 font-bold text-[#0F766E] transition hover:bg-[#F0FDFA]"
                >
                  <span className="rounded-full bg-[#0F766E] px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white">
                    {urgentSummary.submittedToLab.length}
                  </span>
                  Sample{urgentSummary.submittedToLab.length === 1 ? '' : 's'} Submitted to Lab
                </button>
              ) : null}
              {urgentSummary.awaitingReport.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onNavigate('reports')}
                  className="inline-flex items-center gap-1 rounded-full border border-[#BFDBFE] bg-white px-2.5 py-0.5 font-bold text-[#1D4ED8] transition hover:bg-[#EFF6FF]"
                >
                  <span className="rounded-full bg-[#1D4ED8] px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white">
                    {urgentSummary.awaitingReport.length}
                  </span>
                  Awaiting Report Upload
                </button>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setShowAttentionDetails((v) => !v)}
              className="text-[11px] font-bold text-[#92400E] hover:underline"
            >
              {showAttentionDetails ? 'Hide details' : 'Show details'}
            </button>
          </div>

          {showAttentionDetails ? (
            <div className="max-h-72 divide-y divide-[#FDE68A]/80 overflow-y-auto border-t border-[#FDE68A] bg-white">
              {[
                ...urgentSummary.submittedToLab.map((b) => ({
                  b,
                  tag: 'Accept Sample',
                  tagCls: 'bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]',
                  actionLabel: 'Accept in Bookings',
                  target: 'bookings',
                })),
                ...urgentSummary.unassigned.map((b) => ({
                  b,
                  tag: 'No Phlebo Assigned',
                  tagCls: 'bg-[#FFFBEB] text-[#B45309] border-[#FCD34D]',
                  actionLabel: 'Assign Phlebo',
                  target: 'bookings',
                })),
                ...urgentSummary.awaitingReport.map((b) => ({
                  b,
                  tag: 'Report Pending',
                  tagCls: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
                  actionLabel: 'Add Report',
                  target: 'reports',
                })),
              ].map(({ b, tag, tagCls, actionLabel, target }) => {
                const title =
                  b.packageSnapshot?.name?.trim() ||
                  (b.testsSummary?.length ? b.testsSummary.join(', ') : 'Diagnostic Order');
                const amountRupees = Math.round((b.totalPaise ?? 0) / 100);
                const paymentPaid = b.paymentStatus === 'PAID';
                const patientDisplay = b.patientName || b.customerName || 'Patient';
                return (
                  <div
                    key={`${target}-${b._id}`}
                    className="px-3.5 py-2.5 text-[11px] transition hover:bg-[#FFFBEB]/40"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <span
                          className={`shrink-0 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-bold ${tagCls}`}
                        >
                          {tag}
                        </span>
                        <span className="shrink-0 whitespace-nowrap font-mono text-xs font-extrabold text-[#1D4ED8]">
                          {b.bookingNumber}
                        </span>
                        <span
                          className={`shrink-0 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                            paymentPaid
                              ? 'border-[#BBF7D0] bg-[#DCFCE7] text-[#15803D]'
                              : 'border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C]'
                          }`}
                        >
                          {b.paymentStatus || 'PENDING'} • ₹{amountRupees.toLocaleString('en-IN')}
                        </span>
                        <span className="shrink-0 whitespace-nowrap rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-semibold text-[#334155]">
                          {b.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      {tag === 'No Phlebo Assigned' ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            aria-label={`Select phlebotomist for ${b.bookingNumber}`}
                            value={selectedAgentByBooking[b._id] ?? dashboardAgents[0]?._id ?? ''}
                            onChange={(e) =>
                              setSelectedAgentByBooking((prev) => ({
                                ...prev,
                                [b._id]: e.target.value,
                              }))
                            }
                            className="h-7 max-w-[210px] rounded-lg border border-[#D0D5DD] bg-white px-2 text-[11px] font-semibold text-[#101828] focus:border-[#047857] focus:outline-none"
                          >
                            {dashboardAgents.length === 0 ? (
                              <option value="">No phlebos available</option>
                            ) : (
                              dashboardAgents.map((agent) => (
                                <option key={agent._id} value={agent._id}>
                                  {agent.fullName} ({agent.city} • {agent.availability})
                                </option>
                              ))
                            )}
                          </select>
                          <button
                            type="button"
                            disabled={assigningBookingId === b._id || dashboardAgents.length === 0}
                            onClick={() => void handleInlineAssign(b._id, b.bookingNumber)}
                            className="h-7 shrink-0 whitespace-nowrap rounded-lg bg-[#047857] px-3 text-[11px] font-bold text-white transition hover:bg-[#065F46] disabled:opacity-50"
                          >
                            {assigningBookingId === b._id ? 'Assigning…' : 'Assign'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavigate(target)}
                          className="shrink-0 whitespace-nowrap rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-1 text-[11px] font-bold text-[#101828] hover:border-[#047857] hover:bg-[#ECFDF5] hover:text-[#047857]"
                        >
                          {actionLabel} →
                        </button>
                      )}
                    </div>

                    <div className="mt-2 grid grid-cols-1 gap-2 rounded-lg border border-[#F2F4F7] bg-[#F8FAFC] px-3 py-2 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <span className="block text-[9px] font-bold uppercase tracking-wider text-[#667085]">
                          Patient
                        </span>
                        <span className="block font-bold text-[#101828]">{patientDisplay}</span>
                        {b.customerPhoneMasked ? (
                          <span className="block text-[10px] text-[#475467]">
                            {b.customerPhoneMasked}
                          </span>
                        ) : null}
                      </div>

                      <div>
                        <span className="block text-[9px] font-bold uppercase tracking-wider text-[#667085]">
                          Test / Package &amp; Lab
                        </span>
                        <span className="block font-bold text-[#101828]">{title}</span>
                        <span className="block text-[10px] text-[#475467]">
                          Lab: {b.laboratoryName || '—'}
                        </span>
                      </div>

                      <div>
                        <span className="block text-[9px] font-bold uppercase tracking-wider text-[#667085]">
                          Collection Address
                        </span>
                        <span className="block text-[#101828]">
                          {b.addressSummary || `${b.city}, ${b.state}`}
                        </span>
                        <span className="block text-[10px] font-semibold text-[#475467]">
                          {b.city}, {b.state} — PIN {b.pincode}
                        </span>
                      </div>

                      <div>
                        <span className="block text-[9px] font-bold uppercase tracking-wider text-[#667085]">
                          Slot &amp; Phlebotomist
                        </span>
                        <span className="block font-semibold text-[#101828]">
                          {b.appointmentDate} • {b.appointmentSlot}
                        </span>
                        <span className="block text-[10px] text-[#475467]">
                          Agent: {b.assignedAgentName || 'Not assigned yet'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* 1. Compact Operational KPI Grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.target)}
              className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left shadow-sm transition hover:-translate-y-0.5 ${card.bg}`}
            >
              <div className="min-w-0">
                <p className={`truncate text-[10px] font-extrabold tracking-wide ${card.text}`}>
                  {card.label}
                </p>
                <p className={`mt-0.5 font-heading text-xl font-extrabold leading-tight tabular-nums ${card.text}`}>
                  {card.value}
                </p>
                <p className="truncate text-[10px] font-medium text-[#475467]">{card.sub}</p>
              </div>
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-black/5 shadow-sm ${card.iconBg}`}
              >
                <Icon className="h-4 w-4" />
              </span>
            </button>
          );
        })}
      </div>

      {/* 3. Partner Laboratory Sales & Performance Breakdown */}
      <LabPerformanceTable onManageCatalogue={() => onNavigate('labs')} />

      {/* 4. Today's Lab-wise Diagnostic Orders & Routing */}
      <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[#101828]">
              <FlaskConical className="h-4 w-4 text-[#0284C7]" />
              Today&apos;s Lab-wise Diagnostic Orders &amp; Routing
            </h2>
            <p className="text-xs text-[#667085]">
              Real-time breakdown of patient samples and bookings routed to each partner processing lab
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1 text-[11px] font-bold text-[#1D4ED8]">
            <Calendar className="h-3 w-3" /> Live Today
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {labRoutingCards.length === 0 ? (
            <p className="col-span-full py-4 text-xs text-[#667085]">
              No active lab-routed bookings recorded in current filter.
            </p>
          ) : (
            labRoutingCards.map((item) => (
              <div
                key={item.labName}
                className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-heading text-xs font-extrabold uppercase text-[#101828]">
                    {item.labName}
                  </p>
                  <span className="rounded border border-[#E4E7EC] bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#475467]">
                    PIN {item.pincode}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
                    {item.orders} Orders
                  </span>
                  <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#047857]">
                    {item.itemsCount} Tests/Packages
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-[#E4E7EC] pt-2 text-xs">
                  <span className="text-[#667085]">Order Revenue:</span>
                  <span className="font-extrabold text-[#047857]">{formatInr(item.revenuePaise)}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 5. Today's Diagnostic Bookings & Patient Queue */}
      <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-base font-bold text-[#101828]">
              Today&apos;s Diagnostic Bookings &amp; Patient Queue
            </h2>
            <p className="text-xs text-[#667085]">
              Showing current queue and latest diagnostic orders ({recentBookings.length} visible)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refetch()}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EC] px-2.5 py-1.5 text-xs font-semibold hover:border-[#FFCC00]"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
            <button
              type="button"
              onClick={() => onNavigate('bookings')}
              className="rounded-lg bg-[#101828] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1D2939]"
            >
              View All Orders →
            </button>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3">Booking ID</th>
                <th className="p-3">Patient &amp; Contact</th>
                <th className="p-3">Slot &amp; PIN</th>
                <th className="p-3">Partner Lab</th>
                <th className="p-3">Phlebotomist</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Amount</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {recentBookings.map((b) => {
                const statusMeta = formatLifecycleStatus(b.status);
                return (
                  <tr key={b._id} className="hover:bg-[#FFF9E5]/40">
                    <td className="p-3 font-mono font-bold text-[#1D4ED8]">{b.bookingNumber}</td>
                    <td className="p-3">
                      <p className="font-bold text-[#101828]">{b.patientName || b.customerName}</p>
                      <p className="text-[11px] text-[#667085]">{b.customerPhoneMasked}</p>
                    </td>
                    <td className="p-3">
                      <p className="font-semibold text-[#344054]">{b.appointmentSlot}</p>
                      <p className="text-[11px] text-[#667085]">
                        PIN {b.pincode} • {b.city}
                      </p>
                    </td>
                    <td className="p-3 font-medium text-[#344054]">{b.laboratoryName}</td>
                    <td className="p-3">
                      {b.assignedAgentName ? (
                        <span className="font-semibold text-[#047857]">{b.assignedAgentName}</span>
                      ) : (
                        <span className="font-semibold text-[#B45309]">Unassigned</span>
                      )}
                    </td>
                    <td className="p-3">
                      <EnterpriseBadge tone={toEnterpriseTone(statusMeta.tone)}>
                        {statusMeta.label}
                      </EnterpriseBadge>
                    </td>
                    <td className="p-3 text-right font-bold tabular-nums text-[#101828]">
                      {formatInr(b.totalPaise)}
                    </td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => onNavigate('bookings')}
                        className="rounded-lg border border-[#E4E7EC] px-2.5 py-1 text-[11px] font-bold text-[#101828] hover:border-[#FFCC00] hover:bg-[#FFF9E5]"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* SLA Breach Panel — Unassigned Customer Orders */}
      <SLABreachPanel />

      {/* Operational Summary & Safeguards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-7">
          <h2 className="font-heading text-base font-bold text-[#101828]">
            Operations Queue Summary
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('bookings')}
              className="rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] p-3 text-left hover:border-[#FFCC00]"
            >
              <p className="text-[#667085]">Unassigned Orders</p>
              <p className="mt-1 font-heading text-lg font-extrabold text-[#101828]">
                {kpis.pendingAssignments}
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('bookings')}
              className="rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] p-3 text-left hover:border-[#FFCC00]"
            >
              <p className="text-[#667085]">Active Pickups</p>
              <p className="mt-1 font-heading text-lg font-extrabold text-[#0284C7]">
                {kpis.activeCollections}
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] p-3 text-left hover:border-[#FFCC00]"
            >
              <p className="text-[#667085]">Pending Reports</p>
              <p className="mt-1 font-heading text-lg font-extrabold text-[#D97706]">
                {kpis.pendingReports}
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('territories')}
              className="rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] p-3 text-left hover:border-[#FFCC00]"
            >
              <p className="text-[#667085]">Active PIN Zones</p>
              <p className="mt-1 font-heading text-lg font-extrabold text-[#101828]">
                {areaError?'Unavailable':territories?new Set(territories.areas.map(a=>a.pincode)).size:'Loading…'}
              </p>
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-5">
          <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[#101828]">
            <AlertTriangle className="h-4 w-4 text-[#D97706]" />
            Operational Safeguards
          </h2>
          <div className="mt-3 space-y-2.5 text-xs">
            {kpis.pendingAssignments > 0 ? (
              <div className="rounded-xl border border-[#FDE68A] bg-[#FFF9E5] p-3">
                <p className="font-bold text-[#A16207]">
                  {kpis.pendingAssignments} booking(s) awaiting agent assignment
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('bookings')}
                  className="mt-1 font-semibold text-[#101828] underline"
                >
                  Open Dispatch Queue →
                </button>
              </div>
            ) : null}
            <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3 text-[#667085]">
              PHI Protection Active: Clinical report payloads remain encrypted for State Admin accounts.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
