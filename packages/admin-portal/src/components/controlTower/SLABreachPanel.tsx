import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  Search,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, EnterpriseBadge, SideDrawer } from '@pathline/shared-ui';
import { useAdminPortal } from '../../context/AdminPortalContext.js';
import type { AgentRecord, SlaBreachRecord } from '../../services/adminApi.js';
import { formatLifecycleStatus } from '../../utils/formatters.js';

function formatCompactDuration(minutes: number | undefined | null): string {
  const total = Math.max(0, Math.round(Number(minutes ?? 0)));
  if (total < 60) return `${total}${total === 1 ? 'min' : 'mins'}`;
  const days = Math.floor(total / (24 * 60));
  const hours = Math.floor((total % (24 * 60)) / 60);
  const mins = total % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}${days === 1 ? 'day' : 'days'}`);
  if (hours > 0) parts.push(`${hours}${hours === 1 ? 'hr' : 'hrs'}`);
  if (days === 0 && mins > 0) parts.push(`${mins}${mins === 1 ? 'min' : 'mins'}`);
  return parts.join(' ');
}

interface RowDispatchState {
  pinFilter: string;
  mode: 'PIN' | 'ALL';
  selectedAgentId: string;
}

export const SLABreachPanel: React.FC = () => {
  const { adminApi } = useAdminPortal();
  const qc = useQueryClient();
  const [selectedBreach, setSelectedBreach] = useState<SlaBreachRecord | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [stateFilter, setStateFilter] = useState('ALL');
  const [rowStates, setRowStates] = useState<Record<string, RowDispatchState>>({});

  const { data: breaches = [], isLoading } = useQuery({
    queryKey: ['admin', 'sla-breaches'],
    queryFn: () => adminApi.getSlaBreaches(),
    staleTime: 25_000,
    refetchInterval: 45_000,
  });

  const { data: allAgents = [] } = useQuery({
    queryKey: ['admin', 'agents', 'sla-inline'],
    queryFn: () => adminApi.getAgents(),
    staleTime: 30_000,
  });

  const { data: matchingAgents = [], isLoading: loadingAgents } = useQuery({
    queryKey: ['admin', 'matching-phlebotomists', selectedBreach?._id],
    queryFn: () => adminApi.getMatchingPhlebotomists(selectedBreach!._id),
    enabled: Boolean(selectedBreach?._id),
  });

  const assignMutation = useMutation({
    mutationFn: ({ bookingId, agentId }: { bookingId: string; agentId: string }) =>
      adminApi.assignAgent(bookingId, agentId),
    onSuccess: (updated) => {
      toast.success(`Assigned phlebotomist to ${updated.bookingNumber}`);
      setSelectedBreach(null);
      void qc.invalidateQueries({ queryKey: ['admin', 'sla-breaches'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'bookings'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Assignment failed'),
  });

  const escalateMutation = useMutation({
    mutationFn: (breach: SlaBreachRecord) =>
      adminApi.createEscalation({
        bookingNumber: breach.bookingNumber,
        state: breach.state,
        city: breach.city,
        category: 'SLA Breach — Unaccepted Booking',
        priority: breach.severity === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
        description: `Booking ${breach.bookingNumber} in ${breach.city} (${breach.pincode}) exceeded acceptance SLA (${breach.elapsedMinutes}m elapsed).`,
      }),
    onSuccess: () => {
      toast.success('Escalated to Super Admin');
      void qc.invalidateQueries({ queryKey: ['admin', 'escalations'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Escalation failed'),
  });

  const approvedPhlebos = useMemo(
    () =>
      allAgents.filter(
        (a: AgentRecord) =>
          a.approvalStatus === 'APPROVED' &&
          a.agentType === 'PHLEBOTOMIST' &&
          (stateFilter === 'ALL' || a.state.toLowerCase() === stateFilter.toLowerCase()),
      ),
    [allAgents, stateFilter],
  );

  const distinctStates = useMemo(
    () =>
      Array.from(new Set(allAgents.map((a) => a.state).filter(Boolean))).sort(),
    [allAgents],
  );

  const getRowState = (b: SlaBreachRecord): RowDispatchState =>
    rowStates[b._id] ?? {
      pinFilter: b.pincode || '',
      mode: 'PIN',
      selectedAgentId: '',
    };

  const patchRowState = (id: string, b: SlaBreachRecord, patch: Partial<RowDispatchState>) => {
    setRowStates((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] ?? { pinFilter: b.pincode || '', mode: 'PIN', selectedAgentId: '' }),
        ...patch,
      },
    }));
  };

  if (isLoading) return null;

  if (breaches.length === 0) {
    return (
      <div className="flex items-center justify-between rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-xs text-[#15803D]">
        <span className="flex items-center gap-2 font-semibold">
          <CheckCircle2 className="h-4 w-4" />
          All collection requests are within the 10-minute acceptance SLA.
        </span>
      </div>
    );
  }

  return (
    <>
      <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#DC2626] text-white shadow-sm">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-heading text-sm font-extrabold text-[#991B1B]">
                SLA Breach: Unaccepted Requests{' '}
                <span className="ml-1 font-bold text-[#DC2626]">
                  {breaches.length} booking(s) not accepted by any phlebotomist within 10 minutes.
                </span>
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#7F1D1D]">
              <span>Filter Technicians by State:</span>
              <select
                aria-label="Filter Technicians by State"
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
                className="h-8 rounded-lg border border-[#FECACA] bg-white px-2.5 text-xs font-semibold text-[#101828]"
              >
                <option value="ALL">All States (All Active Phlebotomists)</option>
                {distinctStates.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              className="rounded-lg border border-[#FECACA] bg-white px-3 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
            >
              {collapsed ? 'Show Breaches' : 'Collapse'}
            </button>
          </div>
        </div>

        {!collapsed ? (
          <div className="mt-4 overflow-x-auto rounded-xl border border-[#FECACA] bg-white">
            <table className="w-full min-w-[960px] text-left text-xs">
              <thead className="bg-[#FEF2F2]/70 text-[11px] font-bold uppercase tracking-wide text-[#7F1D1D]">
                <tr>
                  <th className="whitespace-nowrap px-3.5 py-3">Booking Code</th>
                  <th className="whitespace-nowrap px-3.5 py-3">Patient</th>
                  <th className="whitespace-nowrap px-3.5 py-3">Target PIN Code</th>
                  <th className="whitespace-nowrap px-3.5 py-3">Collection Slot</th>
                  <th className="whitespace-nowrap px-3.5 py-3">Elapsed Time</th>
                  <th className="whitespace-nowrap px-3.5 py-3">
                    Assign Phlebotomist (Pincode &amp; Slot Matched)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FEE2E2]">
                {breaches.map((b) => {
                  const rs = getRowState(b);
                  const cleanPin = rs.pinFilter.trim();
                  const pinMatched = approvedPhlebos.filter((a) =>
                    cleanPin ? (a.pincodes ?? []).includes(cleanPin) : true,
                  );
                  const rowOptions = rs.mode === 'ALL' ? approvedPhlebos : pinMatched;

                  return (
                    <tr key={b._id} className="align-top hover:bg-[#FEF2F2]/30">
                      <td className="px-3.5 py-3.5">
                        <span className="inline-block whitespace-nowrap rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-2.5 py-1 font-mono text-[11px] font-bold text-[#1D4ED8]">
                          {b.bookingNumber}
                        </span>
                      </td>
                      <td className="px-3.5 py-3.5">
                        <p className="whitespace-nowrap font-bold text-[#101828]">
                          {b.patientName || b.customerName}
                        </p>
                        <p className="mt-0.5 whitespace-nowrap text-[11px] text-[#667085]">
                          {b.customerPhoneMasked}
                        </p>
                      </td>
                      <td className="px-3.5 py-3.5">
                        <p className="whitespace-nowrap font-bold text-[#101828]">
                          PIN {b.pincode || '—'}
                        </p>
                        <p className="mt-0.5 whitespace-nowrap text-[11px] text-[#667085]">
                          {b.city}
                        </p>
                      </td>
                      <td className="px-3.5 py-3.5">
                        <p className="whitespace-nowrap font-semibold text-[#101828]">
                          {b.appointmentSlot}
                        </p>
                        <p className="mt-0.5 whitespace-nowrap text-[11px] text-[#667085]">
                          {b.appointmentDate}
                        </p>
                      </td>
                      <td className="px-3.5 py-3.5">
                        {(() => {
                          const isCritical = b.severity === 'CRITICAL';
                          const severityLabel = formatLifecycleStatus(b.severity).label;
                          const durationLabel = formatCompactDuration(b.elapsedMinutes);
                          return (
                            <div
                              title={`${durationLabel} — ${severityLabel}`}
                              aria-label={`${durationLabel} — ${severityLabel}`}
                              className={`inline-flex flex-col items-start gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] ${
                                isCritical
                                  ? 'border-[#FECACA] bg-[#FEF2F2]'
                                  : 'border-[#FDE68A] bg-[#FFFBEB]'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 font-bold text-[#101828]">
                                <Clock
                                  className="h-3.5 w-3.5 shrink-0 text-[#101828]"
                                  strokeWidth={2.4}
                                  aria-hidden="true"
                                />
                                <span className="whitespace-nowrap">{durationLabel}</span>
                              </div>
                              <div className="flex items-center gap-1.5 pl-0.5" aria-hidden="true">
                                {[0, 1, 2, 3].map((dotIdx) => (
                                  <span
                                    key={dotIdx}
                                    className={`h-2 w-2 rounded-full ${
                                      isCritical
                                        ? 'bg-[#DC2626]'
                                        : dotIdx < 2
                                          ? 'bg-[#D97706]'
                                          : 'bg-[#FDE68A]'
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                          );
                        })()}
                      </td>
                      <td className="px-3.5 py-3.5">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="relative flex items-center rounded-lg border border-[#E4E7EC] bg-white px-2">
                              <Search className="mr-1 h-3 w-3 text-[#667085]" />
                              <span className="mr-1 text-[10px] font-bold text-[#667085]">PIN</span>
                              <input
                                value={rs.pinFilter}
                                onChange={(e) =>
                                  patchRowState(b._id, b, {
                                    pinFilter: e.target.value,
                                    mode: 'PIN',
                                    selectedAgentId: '',
                                  })
                                }
                                placeholder="PIN filter"
                                className="h-7 w-20 text-xs font-semibold text-[#101828] focus:outline-none"
                              />
                              {rs.pinFilter ? (
                                <button
                                  type="button"
                                  aria-label="Clear PIN filter"
                                  onClick={() =>
                                    patchRowState(b._id, b, {
                                      pinFilter: '',
                                      mode: 'ALL',
                                      selectedAgentId: '',
                                    })
                                  }
                                  className="text-[#98A2B3] hover:text-[#101828]"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              ) : null}
                            </div>

                            <Button
                              size="sm"
                              disabled={!rs.selectedAgentId || assignMutation.isPending}
                              className="h-8 shrink-0 whitespace-nowrap bg-[#DC2626] px-3 text-white hover:bg-[#B91C1C]"
                              onClick={() => {
                                if (!rs.selectedAgentId) return;
                                assignMutation.mutate({
                                  bookingId: b._id,
                                  agentId: rs.selectedAgentId,
                                });
                              }}
                            >
                              Assign
                            </Button>

                            <div className="inline-flex shrink-0 overflow-hidden rounded-full border border-[#FECACA] bg-white text-[10px] font-bold">
                              <button
                                type="button"
                                onClick={() =>
                                  patchRowState(b._id, b, {
                                    mode: 'PIN',
                                    pinFilter: rs.pinFilter || b.pincode,
                                  })
                                }
                                className={`whitespace-nowrap px-2.5 py-1 ${
                                  rs.mode === 'PIN'
                                    ? 'bg-[#DC2626] text-white'
                                    : 'text-[#667085] hover:bg-[#FEF2F2]'
                                }`}
                              >
                                PIN {rs.pinFilter || b.pincode || '—'}
                              </button>
                              <button
                                type="button"
                                onClick={() => patchRowState(b._id, b, { mode: 'ALL' })}
                                className={`whitespace-nowrap px-2.5 py-1 ${
                                  rs.mode === 'ALL'
                                    ? 'bg-[#101828] text-white'
                                    : 'text-[#667085] hover:bg-[#F8FAFC]'
                                }`}
                              >
                                All
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              aria-label={`Select phlebotomist for ${b.bookingNumber}`}
                              value={rs.selectedAgentId}
                              onChange={(e) =>
                                patchRowState(b._id, b, { selectedAgentId: e.target.value })
                              }
                              className="h-8 w-auto max-w-[260px] rounded-lg border border-[#E4E7EC] bg-white px-2.5 text-xs text-[#101828]"
                            >
                              <option value="">
                                {rs.mode === 'PIN'
                                  ? `-- Select Phlebotomist for PIN ${cleanPin || b.pincode} --`
                                  : '-- Select Any Active Phlebotomist --'}
                              </option>
                              {rowOptions.map((a) => (
                                <option key={a._id} value={a._id}>
                                  {a.fullName} ({a.city} • {a.availability} • {a.activeAssignments}{' '}
                                  active)
                                </option>
                              ))}
                            </select>

                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 shrink-0 whitespace-nowrap px-2.5"
                              onClick={() => setSelectedBreach(b)}
                            >
                              Dispatch Drawer
                            </Button>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span
                              className={`font-semibold ${
                                pinMatched.length > 0 ? 'text-[#15803D]' : 'text-[#B45309]'
                              }`}
                            >
                              ● {pinMatched.length || b.matchingPhlebotomistCount} phlebotomist(s)
                              service PIN {cleanPin || b.pincode}
                            </span>
                            <button
                              type="button"
                              disabled={escalateMutation.isPending}
                              onClick={() => escalateMutation.mutate(b)}
                              className="whitespace-nowrap font-semibold text-[#991B1B] underline hover:text-[#DC2626]"
                            >
                              Escalate to Super Admin
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>

      <SideDrawer
        open={Boolean(selectedBreach)}
        onClose={() => setSelectedBreach(null)}
        title={`PIN-Code Dispatch — ${selectedBreach?.bookingNumber ?? ''}`}
      >
        {selectedBreach ? (
          <div className="space-y-5 text-xs">
            <div className="space-y-1 rounded-xl border border-[#FDE68A] bg-[#FFF9E5] p-4">
              <p className="font-bold text-[#101828]">
                <MapPin className="mr-1 inline h-3.5 w-3.5 text-[#A16207]" />
                {selectedBreach.addressSummary} (PIN {selectedBreach.pincode})
              </p>
              <p className="text-[#344054]">
                Slot: {selectedBreach.appointmentDate} • {selectedBreach.appointmentSlot}
              </p>
              <p className="text-[#344054]">Lab: {selectedBreach.laboratoryName}</p>
            </div>

            <div className="space-y-2.5">
              <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#101828]">
                <UserCheck className="h-4 w-4 text-[#A16207]" />
                Eligible Phlebotomists (PIN &amp; Qualification Verified)
              </h4>

              {loadingAgents ? (
                <p className="text-[#667085]">Matching qualified phlebotomists...</p>
              ) : matchingAgents.length === 0 ? (
                <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-[#991B1B]">
                  <ShieldAlert className="mb-1 h-4 w-4" />
                  No eligible phlebotomists found for PIN {selectedBreach.pincode}. Escalate to
                  Super Admin.
                </div>
              ) : (
                matchingAgents.map((agent) => (
                  <div
                    key={agent._id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E4E7EC] p-3.5"
                  >
                    <div>
                      <p className="font-bold text-[#101828]">{agent.fullName}</p>
                      <p className="text-[11px] text-[#667085]">
                        {agent.qualification} • {agent.city} ({agent.zone})
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {agent.pincodeMatch ? (
                          <EnterpriseBadge tone="success">Exact PIN Match</EnterpriseBadge>
                        ) : (
                          <EnterpriseBadge tone="info">City Match</EnterpriseBadge>
                        )}
                        <EnterpriseBadge tone="neutral">
                          {agent.availability} • {agent.activeAssignments} active
                        </EnterpriseBadge>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      disabled={assignMutation.isPending}
                      className="bg-[#FFCC00] text-[#101828] hover:bg-[#F5B800]"
                      onClick={() =>
                        assignMutation.mutate({
                          bookingId: selectedBreach._id,
                          agentId: agent._id,
                        })
                      }
                    >
                      Assign
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : null}
      </SideDrawer>
    </>
  );
};
