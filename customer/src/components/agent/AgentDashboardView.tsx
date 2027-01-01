import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  Award,
  BadgeIndianRupee,
  CalendarClock,
  CheckCircle2,
  Clock,
  MapPin,
  PackageCheck,
  Radio,
  ShieldAlert,
  Sparkles,
  Target,
  TrendingUp,
  Truck,
  XCircle,
} from 'lucide-react';
import { EnterpriseBadge, KpiCard } from '@pathline/shared-ui';
import { formatInr } from '../../services/agentPortalService';
import type { AgentAssignmentDto, AgentDashboardDto, AgentOfferDto } from '../../types/agent';

interface AgentDashboardViewProps {
  dashboard: AgentDashboardDto;
  offers: AgentOfferDto[];
  assignments: AgentAssignmentDto[];
  socketConnected: boolean;
  onAcceptOffer: (offerId: string) => void;
  onSkipOffer: (offerId: string) => void;
  onDeclineOffer: (offerId: string, reason: string) => void;
  isAccepting?: boolean;
  onNavigateSection: (section: string) => void;
  onOpenAssignment: (bookingId: string) => void;
}

function formatCountdown(expiresAt: string | null, nowMs: number, fallbackMinutes: number): string {
  if (!expiresAt) return `${fallbackMinutes}:00 Window`;
  const diffSec = Math.max(0, Math.floor((new Date(expiresAt).getTime() - nowMs) / 1000));
  if (diffSec <= 0) return 'Expired';
  const m = Math.floor(diffSec / 60);
  const s = diffSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} left`;
}

function leadSourceLabel(source: AgentAssignmentDto['leadSource']): string {
  if (source === 'AGENT_SELF_COLLECT') return 'Business + Sample';
  if (source === 'AGENT_SAMPLE_ONLY') return 'Sample Only';
  if (source === 'AGENT_LEAD_ONLY') return 'Lead Only';
  return 'Pool Assigned';
}

export const AgentDashboardView: React.FC<AgentDashboardViewProps> = ({
  dashboard,
  offers,
  assignments,
  socketConnected,
  onAcceptOffer,
  onSkipOffer,
  onDeclineOffer,
  isAccepting,
  onNavigateSection,
  onOpenAssignment,
}) => {
  const todayDate = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [chartWindow, setChartWindow] = useState<'7D' | '30D' | 'LIFETIME'>('7D');
  const [queueDate, setQueueDate] = useState<string>(todayDate);
  const [queueFilter, setQueueFilter] = useState<'SCHEDULED' | 'COMPLETED' | 'ALL'>('SCHEDULED');
  const [decliningId, setDecliningId] = useState<string | null>(null);
  const [declineReason, setDeclineReason] = useState('Outside immediate slot capacity');
  const [showAttentionDetails, setShowAttentionDetails] = useState(true);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const chartData =
    chartWindow === '7D'
      ? dashboard.charts.dailySeries7d
      : chartWindow === '30D'
        ? dashboard.charts.dailySeries30d
        : (dashboard.charts.dailySeriesLifetime ?? dashboard.charts.dailySeries30d);

  const activeOffers = useMemo(
    () =>
      offers.filter((offer) => {
        if (offer.appointmentDate < todayDate) return false;
        if (!offer.expiresAt) return true;
        return new Date(offer.expiresAt).getTime() > nowMs;
      }),
    [offers, nowMs, todayDate],
  );

  const uncompletedVisits = useMemo(
    () =>
      assignments.filter(
        (a) =>
          a.isAssignedToMe !== false &&
          ![
            'SAMPLE_RECEIVED',
            'SAMPLE_ACCEPTED',
            'PROCESSING',
            'REPORT_READY',
            'COMPLETED',
            'CANCELLED',
            'REJECTED',
          ].includes(a.status),
      ),
    [assignments],
  );

  const attentionTotal = activeOffers.length + uncompletedVisits.length;

  const filteredQueue = useMemo(() => {
    const dateRows = assignments.filter(
      (a) => a.isAssignedToMe !== false && (!queueDate || a.appointmentDate === queueDate),
    );
    if (queueFilter === 'ALL') return dateRows;
    if (queueFilter === 'COMPLETED') {
      return dateRows.filter((a) =>
        [
          'SAMPLE_COLLECTED',
          'SAMPLE_IN_TRANSIT',
          'SAMPLE_RECEIVED',
          'SAMPLE_ACCEPTED',
          'COMPLETED',
        ].includes(a.status),
      );
    }
    return dateRows.filter((a) =>
      [
        'AGENT_ASSIGNED',
        'AGENT_EN_ROUTE',
        'AGENT_ARRIVED',
        'PATIENT_VERIFIED',
        'SAMPLE_COLLECTED',
        'SAMPLE_IN_TRANSIT',
      ].includes(a.status),
    );
  }, [assignments, queueFilter, queueDate]);

  const { summary, profile, activeMilestone } = dashboard;
  const poolMinutes = summary.dispatchPoolTimerMinutes ?? 10;
  const remainingMilestoneOrders =
    activeMilestone.remaining ?? Math.max(0, activeMilestone.target - activeMilestone.current);

  return (
    <div className="space-y-3">
      {/* Compact Welcome & Eligibility Banner */}
      <div className="flex flex-col gap-2 rounded-2xl border border-[#FDE68A] bg-gradient-to-r from-[#FFFCF2] via-[#FFF9E5] to-[#F0FDFA] px-4 py-2.5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-heading text-lg font-extrabold text-[#101828]">
            Welcome, {profile.name}
          </h2>
          {profile.availability !== 'ONLINE' ? (
            <p className="text-[11px] font-medium text-[#B45309]">
              You are currently offline. Toggle availability when ready to accept pickups.
            </p>
          ) : !profile.dispatchEligible ? (
            <p className="text-[11px] font-medium text-[#B45309]">
              Dispatch paused:{' '}
              {(profile as { eligibilityReason?: string }).eligibilityReason ||
                'Check KYC approval and assigned coverage PINs with your state admin.'}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigateSection('register-order')}
            className="inline-flex h-8 items-center rounded-xl bg-[#101828] px-3 text-xs font-bold text-[#FDEC00] transition hover:bg-[#1D2939]"
          >
            + Book Order
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('assignments')}
            className="inline-flex h-8 items-center rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-bold text-[#101828] transition hover:border-[#FDEC00]"
          >
            Patient Queue
          </button>
        </div>
      </div>

      {/* Needs Attention: Unassigned & Uncompleted Visits (shown above KPI boxes only when > 0) */}
      {attentionTotal > 0 ? (
        <div className="overflow-hidden rounded-xl border border-[#FDE68A] bg-[#FFFBEB] text-xs shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-[#92400E]">
                <AlertTriangle className="h-3.5 w-3.5 text-[#D97706]" />
                Needs Attention ({attentionTotal}):
              </span>
              {activeOffers.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setShowAttentionDetails(true)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#FCD34D] bg-white px-2.5 py-0.5 font-bold text-[#B45309] transition hover:bg-[#FEF3C7]"
                >
                  <span className="rounded-full bg-[#D97706] px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white">
                    {activeOffers.length}
                  </span>
                  Unassigned Visit{activeOffers.length === 1 ? '' : 's'}
                </button>
              ) : null}
              {uncompletedVisits.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onNavigateSection('assignments')}
                  className="inline-flex items-center gap-1 rounded-full border border-[#99F6E4] bg-white px-2.5 py-0.5 font-bold text-[#0F766E] transition hover:bg-[#F0FDFA]"
                >
                  <span className="rounded-full bg-[#0F766E] px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white">
                    {uncompletedVisits.length}
                  </span>
                  Uncompleted Visit{uncompletedVisits.length === 1 ? '' : 's'}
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
              {activeOffers.map((offer) => (
                <div
                  key={`offer-${offer._id}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 hover:bg-[#FFFDF5]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-[#101828] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FDEC00]">
                        {offer.bookingNumber}
                      </span>
                      <span className="rounded-full border border-[#FCD34D] bg-[#FFFBEB] px-2 py-0.5 text-[10px] font-bold text-[#B45309]">
                        Unassigned
                      </span>
                      <span className="truncate font-bold text-[#101828]">
                        {offer.patientDisplayName || 'Verified Patient'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[#667085]">
                      {offer.servicePincode ? `PIN ${offer.servicePincode} • ` : ''}
                      {offer.locality} • {offer.appointmentDate} ({offer.appointmentSlot}) •{' '}
                      {formatInr(offer.totalPaise)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isAccepting}
                    onClick={() => onAcceptOffer(offer._id)}
                    className="shrink-0 whitespace-nowrap rounded-lg bg-[#0F766E] px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-[#115E59] disabled:opacity-50"
                  >
                    Accept Visit
                  </button>
                </div>
              ))}
              {uncompletedVisits.map((visit) => (
                <div
                  key={`visit-${visit._id}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 hover:bg-[#FFFDF5]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-[#101828] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FDEC00]">
                        {visit.bookingNumber}
                      </span>
                      <span className="rounded-full border border-[#99F6E4] bg-[#F0FDFA] px-2 py-0.5 text-[10px] font-bold text-[#0F766E]">
                        {visit.status.replace(/_/g, ' ')}
                      </span>
                      <span className="truncate font-bold text-[#101828]">
                        {visit.patientName || 'Patient'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[#667085]">
                      {visit.pincode ? `PIN ${visit.pincode} • ` : ''}
                      {visit.addressSummary || visit.city || 'Scheduled visit'} •{' '}
                      {visit.appointmentDate} ({visit.appointmentSlot})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenAssignment(visit._id)}
                    className="shrink-0 whitespace-nowrap rounded-lg border border-[#0F766E] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F766E] transition hover:bg-[#F0FDFA]"
                  >
                    Open Visit
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* 8 Compact Operational KPI Cards (4x2 Desktop Layout) */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {(() => {
          const incomingCount = activeOffers.length;
          const doneCount = summary.todayCompleted;
          const pendingCount = summary.pending;
          const totalTodayCount = doneCount + pendingCount + incomingCount;
          const expectedTodayLive = Math.max(
            summary.expectedTodayPaise,
            (pendingCount + incomingCount) * summary.baseFeePaise,
          );
          return [
            {
              label: "TODAY'S TARGET",
              value: totalTodayCount,
              hint: `${doneCount} done • ${pendingCount} active • ${incomingCount} incoming`,
              icon: Target,
              cls: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]',
              iconCls: 'bg-white text-[#1D4ED8]',
              onClick: () => onNavigateSection('assignments'),
            },
            {
              label: "TODAY'S DONE",
              value: doneCount,
              hint: 'Completed today',
              icon: CheckCircle2,
              cls: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]',
              iconCls: 'bg-white text-[#047857]',
            },
            {
              label: "TODAY'S PENDING",
              value: pendingCount + incomingCount,
              hint: `${pendingCount} accepted • ${incomingCount} incoming`,
              icon: Clock,
              cls: 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]',
              iconCls: 'bg-white text-[#D97706]',
              onClick: () => onNavigateSection('assignments'),
            },
            {
              label: "TODAY'S EARNING",
              value: formatInr(summary.todayCreditedPaise ?? summary.todayEarningPaise),
              hint: `${doneCount} done • ${totalTodayCount} total`,
              icon: BadgeIndianRupee,
              cls: 'bg-[#FFFBEB] border-[#FDE68A] text-[#A16207]',
              iconCls: 'bg-white text-[#A16207]',
              onClick: () => onNavigateSection('earnings'),
            },
            {
              label: 'EXPECTED TODAY',
              value: formatInr(expectedTodayLive),
              hint: `${pendingCount + incomingCount} pending • ${formatInr(summary.baseFeePaise)} base`,
              icon: TrendingUp,
              cls: 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F766E]',
              iconCls: 'bg-white text-[#0F766E]',
            },
            {
              label: 'LIFETIME DELIVERIES',
              value: `${summary.lifetimeDeliveries}/${summary.totalAssignedLifetime}`,
              hint: 'Completed history →',
              icon: PackageCheck,
              cls: 'bg-[#EEF2FF] border-[#C7D2FE] text-[#4338CA]',
              iconCls: 'bg-white text-[#4338CA]',
              onClick: () => onNavigateSection('history'),
            },
            {
              label: 'LAST WEEK RECEIVED',
              value: formatInr(summary.lastWeekReceivedPaise),
              hint: 'Disbursed payouts',
              icon: Activity,
              cls: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]',
              iconCls: 'bg-white text-[#047857]',
              onClick: () => onNavigateSection('earnings'),
            },
            {
              label: 'CURRENT WEEK EXPECTED',
              value: formatInr(summary.currentWeekExpectedPaise + incomingCount * summary.baseFeePaise),
              hint: 'Current-week forecast',
              icon: CalendarClock,
              cls: 'bg-[#F5F3FF] border-[#DDD6FE] text-[#6D28D9]',
              iconCls: 'bg-white text-[#6D28D9]',
              onClick: () => onNavigateSection('earnings'),
            },
          ];
        })().map((card) => {
          const Icon = card.icon;
          const Tag = card.onClick ? 'button' : 'div';
          return (
            <Tag
              key={card.label}
              {...(card.onClick ? { type: 'button' as const, onClick: card.onClick } : {})}
              className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left shadow-sm transition ${
                card.onClick ? 'cursor-pointer hover:-translate-y-0.5' : ''
              } ${card.cls}`}
            >
              <div className="min-w-0">
                <p className="truncate text-[10px] font-extrabold tracking-wide">{card.label}</p>
                <p className="mt-0.5 font-heading text-xl font-extrabold leading-tight tabular-nums">
                  {card.value}
                </p>
                <p className="truncate text-[10px] font-medium text-[#475467]">{card.hint}</p>
              </div>
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-black/5 shadow-sm ${card.iconCls}`}
              >
                <Icon className="h-4 w-4" />
              </span>
            </Tag>
          );
        })}
      </div>

      {/* Live Dispatch Pool */}
      <section className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#DC2626]">
                <Radio className="h-3 w-3 animate-pulse" /> Live Dispatch Pool
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  socketConnected
                    ? 'bg-[#DCFCE7] text-[#15803D]'
                    : 'bg-[#F8FAFC] text-[#667085]'
                }`}
              >
                {socketConnected ? 'Real-Time Connected' : 'Auto Sync'}
              </span>
            </div>
            <h2 className="mt-1.5 font-heading text-lg font-extrabold text-[#101828]">
              Available Pickup Requests in Your PIN Territory
            </h2>
          </div>

          <span className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1.5 text-xs font-bold text-[#1D4ED8]">
            {poolMinutes}-Minute Pool Timer • PIN Territory Dispatch
          </span>
        </div>

        {profile.availability !== 'ONLINE' ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-sm text-[#92400E]">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="h-5 w-5 shrink-0 text-[#D97706]" />
              <p className="font-medium">
                You are currently <strong>{profile.availability}</strong>. Switch your status to{' '}
                <strong>Ready for Pickups (ONLINE)</strong> in the top bar to receive live doorstep
                dispatch offers.
              </p>
            </div>
          </div>
        ) : activeOffers.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center text-sm text-[#667085]">
            No pending dispatch requests right now in your active territory PINs. New orders stream
            here automatically.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {activeOffers.map((offer) => (
              <div
                key={offer._id}
                className="flex flex-col justify-between rounded-2xl border border-[#BFDBFE] bg-gradient-to-br from-[#F8FAFC] to-white p-4 shadow-sm"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-lg bg-[#101828] px-2.5 py-1 font-mono text-xs font-bold text-[#FDEC00]">
                      {offer.bookingNumber}
                    </span>
                    <div className="flex items-center gap-2">
                      <EnterpriseBadge tone={offer.paymentStatus === 'PAID' ? 'success' : 'warning'}>
                        {offer.paymentStatus === 'PAID'
                          ? `Prepaid: ${formatInr(offer.totalPaise)}`
                          : `Collect: ${formatInr(offer.totalPaise)}`}
                      </EnterpriseBadge>
                      <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[#B45309]">
                        {formatCountdown(offer.expiresAt, nowMs, poolMinutes)}
                      </span>
                    </div>
                  </div>

                  <p className="mt-3 font-heading text-base font-bold text-[#101828]">
                    {offer.patientDisplayName || 'Verified Patient'}{' '}
                    <span className="text-xs font-semibold text-[#667085]">
                      • {offer.laboratoryName}
                    </span>
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#475467]">
                    <MapPin className="h-3.5 w-3.5 text-[#0D9488]" />
                    {offer.servicePincode ? `PIN ${offer.servicePincode} • ` : ''}
                    {offer.locality} • {offer.appointmentDate} ({offer.appointmentSlot})
                    {offer.distanceKm !== null ? ` • ~${offer.distanceKm} km` : ''}
                  </p>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {offer.testsSummary.length > 0 ? (
                      offer.testsSummary.map((t) => (
                        <span
                          key={t}
                          className="rounded-md border border-[#E4E7EC] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#344054]"
                        >
                          {t}
                        </span>
                      ))
                    ) : (
                      <span className="rounded-md border border-[#E4E7EC] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#344054]">
                        {offer.testCount} Diagnostic Test(s)
                      </span>
                    )}
                  </div>
                </div>

                {decliningId === offer._id ? (
                  <div className="mt-4 space-y-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3">
                    <label className="block text-[11px] font-bold text-[#991B1B]">
                      Reason for declining offer
                    </label>
                    <input
                      type="text"
                      value={declineReason}
                      onChange={(e) => setDeclineReason(e.target.value)}
                      className="w-full rounded-lg border border-[#FCA5A5] bg-white px-2.5 py-1.5 text-xs text-[#101828]"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onDeclineOffer(offer._id, declineReason || 'Busy with another route');
                          setDecliningId(null);
                        }}
                        className="rounded-lg bg-[#DC2626] px-3 py-1.5 text-xs font-bold text-white"
                      >
                        Confirm Decline
                      </button>
                      <button
                        type="button"
                        onClick={() => setDecliningId(null)}
                        className="rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#344054]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isAccepting}
                      onClick={() => onAcceptOffer(offer._id)}
                      className="flex-1 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#115E59] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50"
                    >
                      ✓ Accept Pickup Request
                    </button>
                    <button
                      type="button"
                      onClick={() => setDecliningId(offer._id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#FCA5A5] bg-white px-3 py-2.5 text-xs font-bold text-[#DC2626] hover:bg-[#FEF2F2]"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Decline
                    </button>
                    <button
                      type="button"
                      onClick={() => onSkipOffer(offer._id)}
                      className="rounded-xl border border-[#E4E7EC] bg-white px-3 py-2.5 text-xs font-semibold text-[#475467] hover:bg-[#F8FAFC]"
                    >
                      Skip
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Today's Patient Schedule Queue */}
      <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] pb-4">
          <div>
            <h2 className="flex items-center gap-2 font-heading text-lg font-extrabold text-[#101828]">
              <Truck className="h-5 w-5 text-[#0D9488]" /> Today&apos;s Patient Schedule Queue
            </h2>
            <p className="text-xs text-[#667085]">
              Filter by date and assignment status, or jump directly to clinical execution.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              aria-label="Filter queue by date"
              value={queueDate}
              onChange={(e) => setQueueDate(e.target.value)}
              className="rounded-xl border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#101828]"
            />
            {(
              [
                ['SCHEDULED', 'Scheduled / Active'],
                ['COMPLETED', 'Completed'],
                ['ALL', `All (${assignments.filter((a) => a.isAssignedToMe !== false && (!queueDate || a.appointmentDate === queueDate)).length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setQueueFilter(key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                  queueFilter === key
                    ? 'bg-[#101828] text-[#FDEC00]'
                    : 'border border-[#E4E7EC] bg-white text-[#475467]'
                }`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onNavigateSection('assignments')}
              className="rounded-xl border border-[#0F766E]/30 bg-[#F0FDFA] px-3 py-1.5 text-xs font-extrabold text-[#0F766E] hover:bg-[#CCFBF1]"
            >
              View Full Queue →
            </button>
          </div>
        </div>

        {filteredQueue.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#667085]">
            No patient visits matching the selected filters ({queueDate || 'All dates'}).{' '}
            <button
              type="button"
              onClick={() => onNavigateSection('assignments')}
              className="font-bold text-[#0F766E] underline"
            >
              Open full queue
            </button>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-[#E4E7EC]">
            {filteredQueue.slice(0, 6).map((item) => (
              <div
                key={item._id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#101828]">
                      {item.bookingNumber}
                    </span>
                    <EnterpriseBadge tone="info">{item.status.replace(/_/g, ' ')}</EnterpriseBadge>
                    <EnterpriseBadge tone={item.paymentStatus === 'PAID' ? 'success' : 'warning'}>
                      {item.paymentStatus === 'PAID' ? 'Paid' : `Collect ${formatInr(item.totalPaise)}`}
                    </EnterpriseBadge>
                    <EnterpriseBadge tone="neutral">{leadSourceLabel(item.leadSource)}</EnterpriseBadge>
                  </div>
                  <p className="mt-1 text-sm font-bold text-[#101828]">{item.patientName}</p>
                  <p className="text-xs text-[#667085]">
                    {item.appointmentDate} ({item.appointmentSlot}) • {item.addressSummary}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenAssignment(item._id)}
                  className="rounded-xl bg-[#FDEC00] px-4 py-2 text-xs font-extrabold text-[#101828] hover:bg-[#F59E0B]"
                >
                  Execute Step →
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Gold Champion Milestone Banner */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#FDE68A] bg-gradient-to-r from-[#FFFBEB] via-[#FEF3C7]/60 to-white p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FDEC00] text-[#101828]">
            <Award className="h-6 w-6" />
          </span>
          <div>
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#B45309]">
              <Sparkles className="h-3 w-3" /> Gold Champion Milestone Progress
            </span>
            <h3 className="text-base font-extrabold text-[#101828]">{activeMilestone.tierName}</h3>
            <p className="text-xs text-[#475467]">
              {activeMilestone.rewardSummary || activeMilestone.unlockCopy}
            </p>
          </div>
        </div>
        <div className="w-full max-w-xs">
          <div className="flex items-center justify-between text-xs font-bold text-[#101828]">
            <span>
              {remainingMilestoneOrders === 0
                ? 'Target Unlocked'
                : `${remainingMilestoneOrders} orders remaining`}
            </span>
            <span className="tabular-nums">
              {activeMilestone.current} / {activeMilestone.target} ({activeMilestone.progressPercent}%)
            </span>
          </div>
          <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#E4E7EC]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#D97706] to-[#FDEC00]"
              style={{ width: `${Math.max(2, activeMilestone.progressPercent)}%` }}
            />
          </div>
          <button
            type="button"
            onClick={() => onNavigateSection('awards')}
            className="mt-2 text-xs font-extrabold text-[#0F766E] hover:underline"
          >
            View All 3 Milestone Tiers →
          </button>
        </div>
      </section>

      {/* Dual Analytics Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-heading text-base font-extrabold text-[#101828]">
                Doorstep Sample Collections
              </h3>
              <p className="text-xs text-[#667085]">Completed &amp; delivered collections trend</p>
            </div>
            <div className="flex rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-0.5 text-xs font-bold">
              {(
                [
                  ['7D', '7 Days'],
                  ['30D', '30 Days'],
                  ['LIFETIME', 'Lifetime'],
                ] as const
              ).map(([w, label]) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setChartWindow(w)}
                  className={`rounded-lg px-2.5 py-1 ${
                    chartWindow === w ? 'bg-[#101828] text-[#FDEC00]' : 'text-[#667085]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="collections" name="Collections" fill="#0F766E" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-heading text-base font-extrabold text-[#101828]">
                Technician Earnings (₹)
              </h3>
              <p className="text-xs text-[#667085]">Credited fee activity over selected period</p>
            </div>
            <EnterpriseBadge tone="info">INR Credits</EnterpriseBadge>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  formatter={(value) => [
                    `₹${Number(value ?? 0).toLocaleString('en-IN')}`,
                    'Earnings',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="earningsInr"
                  name="Earnings (₹)"
                  stroke="#0F766E"
                  strokeWidth={2.5}
                  fill="#CCFBF1"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
