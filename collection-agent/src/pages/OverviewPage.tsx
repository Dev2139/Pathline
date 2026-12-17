import React, { useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  IndianRupee,
  LocateFixed,
  MapPin,
  Navigation,
  PackageCheck,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
  Power,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { agentApi, type AgentAssignment } from '../services/agentApi';
import { useAgentAuthStore } from '../stores/agentAuthStore';
import type { AgentNavTab } from '../components/layout/AgentShell';
import type { AgentLocationState } from '../hooks/useAgentLocation';
import { InAppMap } from '../components/map/InAppMap';

interface OverviewPageProps {
  assignments: AgentAssignment[];
  todayEarningsPaise: number;
  loading: boolean;
  location: AgentLocationState;
  onDetectLocation: () => void;
  onNavigate: (tab: AgentNavTab) => void;
  onRefresh: () => void;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  assignments,
  todayEarningsPaise,
  loading,
  location,
  onDetectLocation,
  onNavigate,
  onRefresh,
}) => {
  const { agent, setAvailability } = useAgentAuthStore();
  const isAvailable = agent?.availability === 'ONLINE';
  const firstName = (agent?.fullName || 'Partner').split(' ')[0];
  const [offlineConflict, setOfflineConflict] = useState<string | null>(null);

  const availableOffers = assignments.filter((a) => a.status === 'AGENT_ASSIGNMENT_PENDING');
  const myActive = assignments.filter((a) =>
    ['AGENT_ASSIGNED', 'AGENT_EN_ROUTE', 'ARRIVED', 'SAMPLE_COLLECTED'].includes(a.status),
  );
  const inProgress = assignments.filter((a) => ['AGENT_EN_ROUTE', 'ARRIVED'].includes(a.status));
  const awaitingHandover = assignments.filter((a) => a.status === 'SAMPLE_COLLECTED');
  const completedToday = assignments.filter((a) =>
    ['SAMPLE_HANDED_OVER', 'LAB_PROCESSING', 'REPORT_READY', 'COMPLETED'].includes(a.status),
  );

  const nextAssignment = myActive[0];

  const handleToggleAvailability = async () => {
    const next = isAvailable ? 'OFFLINE' : 'ONLINE';
    try {
      await agentApi.updateAvailability(next);
      setAvailability(next);
      toast.success(next === 'ONLINE' ? "You're Online — ready for assignments" : 'You are now Offline');
      onRefresh();
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (next === 'OFFLINE' && status === 409) {
        setOfflineConflict(
          err instanceof Error ? err.message : 'You have an active collection assignment. Complete or cancel it before going offline.',
        );
      } else {
        toast.error(err instanceof Error ? err.message : 'Failed to update availability');
      }
    }
  };

  const summaryCards = [
    { label: 'Available Offers', value: availableOffers.length, icon: ClipboardList, tone: 'bg-[#FFF5CC] text-[#A66A00]' },
    { label: 'Scheduled Today', value: myActive.length, icon: CalendarDays, tone: 'bg-[#FFFBEB] text-[#101828]' },
    { label: 'In Progress', value: inProgress.length, icon: Clock, tone: 'bg-blue-50 text-[#2563EB]' },
    { label: 'Completed', value: completedToday.length, icon: CheckCircle2, tone: 'bg-emerald-50 text-[#079669]' },
    { label: 'Awaiting Handover', value: awaitingHandover.length, icon: PackageCheck, tone: 'bg-amber-50 text-[#D97706]' },
    {
      label: "Today's Earnings",
      value: `₹${Math.round(todayEarningsPaise / 100)}`,
      icon: IndianRupee,
      tone: 'bg-emerald-50 text-[#079669]',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Top Row: Go Online/Offline + Current Location */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Availability Card */}
        <section
          className={`rounded-2xl border p-5 lg:col-span-7 ${
            isAvailable
              ? 'border-[#E5E7EB] bg-white'
              : 'border-[#FFC700] bg-[#FFFBEB]'
          }`}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-[#079669]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verified {agent?.agentType === 'COURIER' ? 'Specimen Courier' : 'Phlebotomist'}
                </span>
                <span className="text-xs text-[#667085]">
                  {new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
              </div>
              <h2 className="mt-2 text-xl font-bold text-[#101828] sm:text-2xl">
                {inProgress.length > 0
                  ? 'Collection in Progress'
                  : isAvailable
                    ? `You're Online, ${firstName}`
                    : "You're Currently Offline"}
              </h2>
              <p className="mt-1 text-sm text-[#667085]">
                {isAvailable
                  ? `Ready to receive eligible collection opportunities in ${agent?.zone ?? agent?.city}.`
                  : `${getGreeting()}, ${firstName}. Go online to receive eligible collection assignments in your authorized service area.`}
              </p>
            </div>

            <button
              type="button"
              onClick={handleToggleAvailability}
              className={`inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold transition ${
                isAvailable
                  ? 'border border-[#E5E7EB] bg-[#F8F9FB] text-[#101828] hover:bg-[#E5E7EB]'
                  : 'bg-[#FFC700] text-[#101828] hover:bg-[#F2B900]'
              }`}
            >
              <Power className="h-4 w-4" />
              {isAvailable ? 'GO OFFLINE' : 'GO ONLINE'}
            </button>
          </div>
        </section>

        {/* Current Location Card */}
        <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <LocateFixed className="h-4 w-4 text-[#2563EB]" />
              <h3 className="text-sm font-bold text-[#101828]">Current Location</h3>
            </div>
            <button
              type="button"
              onClick={onDetectLocation}
              className="rounded-xl bg-[#FFF5CC] px-3 py-1.5 text-xs font-bold text-[#101828] hover:bg-[#FFC700]"
            >
              {location.status === 'detecting' ? 'Detecting...' : 'Update Location'}
            </button>
          </div>
          <div className="mt-3 space-y-1 text-xs">
            <p className="font-bold text-[#101828]">
              {agent?.zone ?? 'Satellite-Vastrapur'}, {agent?.city ?? 'Ahmedabad'}
            </p>
            {location.status === 'detected' && location.lat !== null && location.lng !== null ? (
              <p className="text-[#079669]">
                GPS active ({location.lat.toFixed(4)}, {location.lng.toFixed(4)}) • ±{location.accuracyMeters}m
              </p>
            ) : (
              <p className="text-[#667085]">
                {location.errorMessage || 'Tap Update Location to verify your live GPS position.'}
              </p>
            )}
            <button
              type="button"
              onClick={() => onNavigate('service-area')}
              className="mt-1 inline-flex items-center gap-1 font-semibold text-[#A66A00] hover:underline"
            >
              View Authorized Service Area <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </section>
      </div>

      {/* Operational Map */}
      <InAppMap
        lat={location.lat}
        lng={location.lng}
        city={agent?.city}
        label="Field Operations Map"
        onDetectLocation={onDetectLocation}
        detecting={location.status === 'detecting'}
      />

      {/* Active Assignment / Next Scheduled Collection */}
      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#101828]">
            {nextAssignment ? 'Active / Next Scheduled Collection' : 'Next Scheduled Collection'}
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('assignments')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#101828] hover:underline"
          >
            All Assignments <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {nextAssignment ? (
          <div className="mt-4 rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#667085]">#{nextAssignment.bookingNumber}</span>
              <span className="rounded-full bg-[#FFF5CC] px-2.5 py-0.5 text-xs font-semibold text-[#101828] ring-1 ring-[#FFC700]">
                {nextAssignment.status.replace(/_/g, ' ')}
              </span>
            </div>
            <p className="mt-2 text-base font-bold text-[#101828]">{nextAssignment.patientName}</p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-[#667085]">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span>{nextAssignment.addressSummary}</span>
            </p>
            <p className="mt-1 text-xs text-[#667085]">
              {nextAssignment.appointmentDate} • {nextAssignment.appointmentSlot} • {nextAssignment.laboratoryName}
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('assignments')}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#FFC700] px-4 text-xs font-bold text-[#101828] hover:bg-[#F2B900]"
              >
                Open Assignment Workflow
              </button>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(nextAssignment.addressSummary)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-4 text-xs font-semibold text-[#101828] hover:bg-[#F8F9FB]"
              >
                <Navigation className="h-3.5 w-3.5" />
                Navigate
              </a>
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-[#E5E7EB] bg-[#F8F9FB] p-6 text-center">
            <p className="text-sm font-bold text-[#101828]">No Upcoming Collections</p>
            <p className="mt-1 text-xs text-[#667085]">
              Your accepted collection appointments will appear here.
            </p>
          </div>
        )}
      </section>

      {/* Actionable Alerts */}
      {(awaitingHandover.length > 0 || availableOffers.length > 0) && (
        <section className="grid gap-3 md:grid-cols-2">
          {awaitingHandover.length > 0 && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#D97706]" />
                <div>
                  <p className="text-sm font-bold text-[#101828]">
                    {awaitingHandover.length} specimen{awaitingHandover.length > 1 ? 's' : ''} awaiting lab handover
                  </p>
                  <p className="text-xs text-[#667085]">Deliver collected samples to the assigned laboratory.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('samples')}
                className="shrink-0 rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#101828] ring-1 ring-[#E5E7EB]"
              >
                View Samples
              </button>
            </div>
          )}

          {availableOffers.length > 0 && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#FFC700] bg-[#FFFBEB] p-4">
              <div className="flex items-start gap-3">
                <ClipboardList className="mt-0.5 h-5 w-5 shrink-0 text-[#A66A00]" />
                <div>
                  <p className="text-sm font-bold text-[#101828]">
                    {availableOffers.length} eligible collection offer{availableOffers.length > 1 ? 's' : ''} in {agent?.city}
                  </p>
                  <p className="text-xs text-[#667085]">Review locality, slot, and payout before accepting.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('assignments')}
                className="shrink-0 rounded-xl bg-[#FFC700] px-3 py-2 text-xs font-bold text-[#101828] hover:bg-[#F2B900]"
              >
                Review Offers
              </button>
            </div>
          )}
        </section>
      )}

      {/* Operational Summary Grid */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
              <div className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${card.tone}`}>
                <Icon className="h-4 w-4" />
              </div>
              <p className="mt-3 text-xl font-bold text-[#101828]">
                {loading ? '—' : card.value}
              </p>
              <p className="mt-0.5 text-xs font-medium text-[#667085]">{card.label}</p>
            </div>
          );
        })}
      </section>

      {/* Offline Conflict Modal */}
      {offlineConflict && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100">
                  <AlertTriangle className="h-5 w-5 text-[#D97706]" />
                </div>
                <h3 className="text-lg font-bold text-[#101828]">Cannot Go Offline</h3>
              </div>
              <button
                type="button"
                onClick={() => setOfflineConflict(null)}
                className="rounded-lg p-1 text-[#667085] hover:bg-[#F8F9FB]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-4 text-sm text-[#475467]">{offlineConflict}</p>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setOfflineConflict(null);
                  onNavigate('assignments');
                }}
                className="flex-1 rounded-xl bg-[#FFC700] px-4 py-2.5 text-sm font-bold text-[#101828] hover:bg-[#F2B900]"
              >
                View Active Assignment
              </button>
              <button
                type="button"
                onClick={() => setOfflineConflict(null)}
                className="flex-1 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-sm font-semibold text-[#101828] hover:bg-[#F8F9FB]"
              >
                Stay Online
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
