import React, { useMemo, useState } from 'react';
import { Compass, HeartPulse, MapPin, Navigation, RefreshCw } from 'lucide-react';
import { EnterpriseBadge } from '@pathline/shared-ui';
import type { AgentAssignmentDto, AgentAvailability, AgentGeoPoint } from '../../types/agent';
import { AgentMapRoute } from './AgentMapRoute';

interface AgentRoutePlannerViewProps {
  assignments: AgentAssignmentDto[];
  availability: AgentAvailability;
  agentLocation: AgentGeoPoint | null;
  isTracking: boolean;
  hasPermission: boolean;
  gpsError: string | null;
  lastHeartbeatSuccess: boolean;
  lastHeartbeatAt: string | null;
  heartbeatFailures: number;
  onRefreshLocation: () => void;
  onOpenAssignment: (id: string) => void;
}

export const AgentRoutePlannerView: React.FC<AgentRoutePlannerViewProps> = ({
  assignments,
  availability,
  agentLocation,
  isTracking,
  hasPermission,
  gpsError,
  lastHeartbeatSuccess,
  lastHeartbeatAt,
  heartbeatFailures,
  onRefreshLocation,
  onOpenAssignment,
}) => {
  const activeStops = useMemo(
    () =>
      assignments
        .filter((a) =>
          [
            'AGENT_ASSIGNED',
            'AGENT_EN_ROUTE',
            'AGENT_ARRIVED',
            'PATIENT_VERIFIED',
            'SAMPLE_COLLECTED',
            'SAMPLE_IN_TRANSIT',
          ].includes(a.status),
        )
        .sort((a, b) => a.appointmentSlot.localeCompare(b.appointmentSlot)),
    [assignments],
  );

  const [selectedId, setSelectedId] = useState<string>(activeStops[0]?._id ?? '');
  const focusedStop = activeStops.find((s) => s._id === selectedId) ?? activeStops[0] ?? null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-extrabold text-[#101828]">
            Live Route Planner &amp; GPS Telemetry
          </h2>
          <p className="text-xs text-[#667085]">
            Ordered sequence of assigned doorstep pickups, cold-chain drop-offs, and heartbeat
            diagnostics.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefreshLocation}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#101828] px-4 py-2 text-xs font-extrabold text-[#FDEC00]"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Sync GPS Now
        </button>
      </div>

      {/* Telemetry Health Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#667085]">
            <Compass className="h-3.5 w-3.5 text-[#0D9488]" /> GPS Tracking
          </p>
          <p className="mt-1.5 text-sm font-extrabold text-[#101828]">
            {isTracking ? 'Active WatchPosition' : availability === 'ONLINE' ? 'Initializing GPS' : 'Paused (Offline)'}
          </p>
          <p className="mt-0.5 text-xs text-[#667085]">
            {agentLocation
              ? `${agentLocation.lat.toFixed(4)}, ${agentLocation.lng.toFixed(4)} (±${Math.round(agentLocation.accuracy)}m)`
              : gpsError || (hasPermission ? 'Waiting for coordinates...' : 'Location permission needed')}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#667085]">
            <HeartPulse className="h-3.5 w-3.5 text-[#0F766E]" /> Dispatch Heartbeat (30s)
          </p>
          <p className="mt-1.5 text-sm font-extrabold text-[#101828]">
            {lastHeartbeatSuccess ? 'Connected' : `Retrying (${heartbeatFailures}/3)`}
          </p>
          <p className="mt-0.5 text-xs text-[#667085]">
            {lastHeartbeatAt
              ? `Last ping: ${new Date(lastHeartbeatAt).toLocaleTimeString('en-IN')}`
              : 'Pings automatically when ONLINE'}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#667085]">
            <Navigation className="h-3.5 w-3.5 text-[#B45309]" /> Remaining Active Stops
          </p>
          <p className="mt-1.5 text-sm font-extrabold text-[#101828]">
            {activeStops.length} Stop{activeStops.length === 1 ? '' : 's'}
          </p>
          <p className="mt-0.5 text-xs text-[#667085]">Ordered by pickup slot window</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          {activeStops.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center text-sm text-[#667085]">
              No active pickup or transit stops queued right now.
            </div>
          ) : (
            activeStops.map((stop, idx) => (
              <div
                key={stop._id}
                onClick={() => setSelectedId(stop._id)}
                className={`cursor-pointer rounded-2xl border p-4 transition ${
                  focusedStop?._id === stop._id
                    ? 'border-[#FDEC00] bg-[#FFFBEB] shadow-sm'
                    : 'border-[#E4E7EC] bg-white hover:border-[#CBD5E1]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#101828]">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#101828] text-[10px] text-[#FDEC00]">
                      {idx + 1}
                    </span>
                    {stop.bookingNumber}
                  </span>
                  <EnterpriseBadge tone="info">{stop.status.replace(/_/g, ' ')}</EnterpriseBadge>
                </div>
                <p className="mt-2 text-sm font-bold text-[#101828]">{stop.patientName}</p>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-[#475467]">
                  <MapPin className="h-3.5 w-3.5 text-[#0D9488]" />
                  {stop.addressSummary} • PIN {stop.pincode}
                </p>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#667085]">
                    {stop.appointmentDate} • {stop.appointmentSlot}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenAssignment(stop._id);
                    }}
                    className="rounded-lg bg-[#0F766E] px-3 py-1 text-[11px] font-bold text-white"
                  >
                    Execute →
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-7">
          {focusedStop ? (
            <AgentMapRoute
              agentLocation={agentLocation}
              patientCoords={focusedStop.collectionLocation?.coordinates ?? null}
              patientAddress={focusedStop.addressSummary}
              laboratoryName={focusedStop.laboratoryName}
              city={focusedStop.city}
              stage={
                ['SAMPLE_COLLECTED', 'SAMPLE_IN_TRANSIT', 'SAMPLE_RECEIVED'].includes(focusedStop.status)
                  ? 'TO_LAB'
                  : 'TO_PATIENT'
              }
              onRefreshLocation={onRefreshLocation}
            />
          ) : (
            <AgentMapRoute
              agentLocation={agentLocation}
              patientCoords={null}
              patientAddress="No active destination selected"
              laboratoryName="Partner Laboratory"
              city="Service Area"
              stage="TO_PATIENT"
              onRefreshLocation={onRefreshLocation}
            />
          )}
        </div>
      </div>
    </div>
  );
};
