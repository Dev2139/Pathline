import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Clock, MapPin, ShieldAlert, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button, EnterpriseBadge, SideDrawer } from '@pathline/shared-ui';
import { useAdminPortal } from '../../context/AdminPortalContext.js';
import type { SlaBreachRecord } from '../../services/adminApi.js';
import { formatDurationMinutes, formatLifecycleStatus } from '../../utils/formatters.js';

export const SLABreachPanel: React.FC = () => {
  const { adminApi } = useAdminPortal();
  const qc = useQueryClient();
  const [selectedBreach, setSelectedBreach] = useState<SlaBreachRecord | null>(null);
  const [collapsed, setCollapsed] = useState(false);

  const { data: breaches = [], isLoading } = useQuery({
    queryKey: ['admin', 'sla-breaches'],
    queryFn: () => adminApi.getSlaBreaches(),
    refetchInterval: 30_000,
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
      <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#DC2626] text-white">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-heading text-sm font-extrabold text-[#991B1B]">
                SLA Breach — Unaccepted Collection Requests ({breaches.length})
              </h2>
              <p className="text-xs text-[#B91C1C]">
                {breaches.length} booking(s) exceeded the 10-minute acceptance SLA and require
                immediate phlebotomist assignment.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="rounded-lg border border-[#FECACA] bg-white px-3 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
          >
            {collapsed ? 'Show Breaches' : 'Collapse'}
          </button>
        </div>

        {!collapsed ? (
          <div className="mt-4 overflow-x-auto rounded-xl border border-[#FECACA] bg-white">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="bg-[#FEF2F2]/60 text-[11px] uppercase text-[#991B1B]">
                <tr>
                  <th className="p-3">Booking</th>
                  <th className="p-3">Locality & PIN</th>
                  <th className="p-3">Slot</th>
                  <th className="p-3">Elapsed</th>
                  <th className="p-3">Matching Phlebotomists</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FEE2E2]">
                {breaches.map((b) => (
                  <tr key={b._id}>
                    <td className="p-3 font-bold text-[#101828]">{b.bookingNumber}</td>
                    <td className="p-3">
                      {b.city} • <span className="font-semibold">{b.pincode}</span>
                    </td>
                    <td className="p-3">{b.appointmentSlot}</td>
                    <td className="p-3">
                      <EnterpriseBadge tone={b.severity === 'CRITICAL' ? 'error' : 'warning'}>
                        <Clock className="mr-1 h-3 w-3" />
                        {formatDurationMinutes(b.elapsedMinutes)} ({formatLifecycleStatus(b.severity).label})
                      </EnterpriseBadge>
                    </td>
                    <td className="p-3 font-semibold text-[#15803D]">
                      {b.matchingPhlebotomistCount} eligible
                    </td>
                    <td className="p-3 text-right space-x-2">
                      <Button
                        size="sm"
                        className="bg-[#FFCC00] hover:bg-[#F5B800] text-[#101828]"
                        onClick={() => setSelectedBreach(b)}
                      >
                        Assign
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={escalateMutation.isPending}
                        onClick={() => escalateMutation.mutate(b)}
                      >
                        Escalate
                      </Button>
                    </td>
                  </tr>
                ))}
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
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFF9E5] p-4 space-y-1">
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
                Eligible Phlebotomists (PIN & Qualification Verified)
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
                      className="bg-[#FFCC00] hover:bg-[#F5B800] text-[#101828]"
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
