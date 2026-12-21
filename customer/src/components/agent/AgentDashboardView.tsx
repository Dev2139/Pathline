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

function formatCountdown(expiresAt: string | null, nowMs: number): string {
  if (!expiresAt) return '10:00 Window';
  const diffSec = Math.max(0, Math.floor((new Date(expiresAt).getTime() - nowMs) / 1000));
  if (diffSec <= 0) return 'Expiring';
  const m = Math.floor(diffSec / 60);
  const s = diffSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} left`;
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
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [chartWindow, setChartWindow] = useState<'7D' | '30D'>('7D');
  const [queueFilter, setQueueFilter] = useState<'SCHEDULED' | 'ALL'>('SCHEDULED');
  const [decliningId, setDecliningId] = useState<string | null>(null);
  const [declineReason, setDeclineReason] = useState('Outside immediate slot capacity');

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const chartData =
    chartWindow === '7D'
      ? dashboard.charts.dailySeries7d
      : dashboard.charts.dailySeries30d;

  const todayDate = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
  const todayQueue = useMemo(() => {
    const todayRows = assignments.filter((a) => a.appointmentDate === todayDate);
    if (queueFilter === 'ALL') return todayRows;
    return todayRows.filter((a) =>
      [
        'AGENT_ASSIGNED',
        'AGENT_EN_ROUTE',
        'AGENT_ARRIVED',
        'PATIENT_VERIFIED',
        'SAMPLE_COLLECTED',
        'SAMPLE_IN_TRANSIT',
      ].includes(a.status),
    );
  }, [assignments, queueFilter, todayDate]);

  const { summary, profile, activeMilestone } = dashboard;

  return (
    <div className="space-y-6">
      {/* 8 KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Today's Target"
          value={summary.todayTarget}
          hint="View today's queue →"
          icon={Target}
          tone="info"
          onClick={() => onNavigateSection('assignments')}
        />
        <KpiCard
          label="Today's Done"
          value={summary.todayCompleted}
          hint="Collected / Delivered today"
          icon={CheckCircle2}
          tone="success"
        />
        <KpiCard
          label="Today's Pending"
          value={summary.pending}
          hint="Remaining doorstep visits →"
          icon={Clock}
          tone="warning"
          onClick={() => onNavigateSection('assignments')}
        />
        <KpiCard
          label="Today's Earning"
          value={formatInr(summary.todayEarningPaise)}
          hint={`${summary.todayCompleted} done • ${summary.todayAssigned} assigned`}
          icon={BadgeIndianRupee}
          tone="yellow"
          onClick={() => onNavigateSection('earnings')}
        />
        <KpiCard
          label="Expected Today"
          value={formatInr(summary.expectedTodayPaise)}
          hint={`${summary.pending} orders @ ${formatInr(summary.baseFeePaise)} base`}
          icon={TrendingUp}
          tone="success"
        />
        <KpiCard
          label="Lifetime Deliveries"
          value={`${summary.lifetimeDeliveries}/${summary.totalAssignedLifetime}`}
          hint="View collection history →"
          icon={PackageCheck}
          tone="info"
          onClick={() => onNavigateSection('history')}
        />
        <KpiCard
          label="Last Week Received"
          value={formatInr(summary.lastWeekReceivedPaise)}
          hint="Payout disbursed to UPI/Bank"
          icon={Activity}
          tone="success"
          onClick={() => onNavigateSection('earnings')}
        />
        <KpiCard
          label="Current Week Exp."
          value={formatInr(summary.currentWeekExpectedPaise)}
          hint="Weekly forecast & fee credits"
          icon={CalendarClock}
          tone="purple"
          onClick={() => onNavigateSection('earnings')}
        />
      </div>

      {/* Live Dispatch Pool */}
      <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] pb-4">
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
            10-Minute Pool Timer • PIN First-Come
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
        ) : offers.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center text-sm text-[#667085]">
            No pending dispatch requests right now in your active territory PINs. New orders stream
            here automatically.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {offers.map((offer) => (
              <div
                key={offer._id}
                className="flex flex-col justify-between rounded-2xl border border-[#BFDBFE] bg-gradient-to-br from-[#F8FAFC] to-white p-4 shadow-sm"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-lg bg-[#101828] px-2.5 py-1 font-mono text-xs font-bold text-[#FFCC00]">
                      {offer.bookingNumber}
                    </span>
                    <div className="flex items-center gap-2">
                      <EnterpriseBadge tone={offer.paymentStatus === 'PAID' ? 'success' : 'warning'}>
                        {offer.paymentStatus === 'PAID'
                          ? `Prepaid: ${formatInr(offer.totalPaise)}`
                          : `Collect: ${formatInr(offer.totalPaise)}`}
                      </EnterpriseBadge>
                      <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[#B45309]">
                        {formatCountdown(offer.expiresAt, nowMs)}
                      </span>
                    </div>
                  </div>

                  <p className="mt-3 font-heading text-base font-bold text-[#101828]">
                    {offer.laboratoryName}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#475467]">
                    <MapPin className="h-3.5 w-3.5 text-[#0D9488]" />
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
              Default shows today&apos;s active pickups. Tap any row to open clinical workflow.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQueueFilter('SCHEDULED')}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                queueFilter === 'SCHEDULED'
                  ? 'bg-[#101828] text-[#FFCC00]'
                  : 'border border-[#E4E7EC] bg-white text-[#475467]'
              }`}
            >
              Scheduled / Active
            </button>
            <button
              type="button"
              onClick={() => setQueueFilter('ALL')}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                queueFilter === 'ALL'
                  ? 'bg-[#101828] text-[#FFCC00]'
                  : 'border border-[#E4E7EC] bg-white text-[#475467]'
              }`}
            >
              All Today ({assignments.filter((a) => a.appointmentDate === todayDate).length})
            </button>
          </div>
        </div>

        {todayQueue.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#667085]">
            No patient visits matching the current filter for today ({todayDate}).{' '}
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
            {todayQueue.slice(0, 6).map((item) => (
              <div
                key={item._id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#101828]">
                      {item.bookingNumber}
                    </span>
                    <EnterpriseBadge tone="info">{item.status.replace(/_/g, ' ')}</EnterpriseBadge>
                    <EnterpriseBadge tone={item.paymentStatus === 'PAID' ? 'success' : 'warning'}>
                      {item.paymentStatus === 'PAID' ? 'Paid' : `Collect ${formatInr(item.totalPaise)}`}
                    </EnterpriseBadge>
                  </div>
                  <p className="mt-1 text-sm font-bold text-[#101828]">{item.patientName}</p>
                  <p className="text-xs text-[#667085]">
                    {item.appointmentSlot} • {item.addressSummary}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenAssignment(item._id)}
                  className="rounded-xl bg-[#FFCC00] px-4 py-2 text-xs font-extrabold text-[#101828] hover:bg-[#F59E0B]"
                >
                  Execute Step →
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active Milestone Banner */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#FDE68A] bg-gradient-to-r from-[#FFFBEB] via-[#FEF3C7]/60 to-white p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFCC00] text-[#101828]">
            <Award className="h-6 w-6" />
          </span>
          <div>
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#B45309]">
              <Sparkles className="h-3 w-3" /> Active Milestone Target
            </span>
            <h3 className="text-base font-extrabold text-[#101828]">{activeMilestone.tierName}</h3>
            <p className="text-xs text-[#475467]">{activeMilestone.unlockCopy}</p>
          </div>
        </div>
        <div className="w-full max-w-xs">
          <div className="flex items-center justify-between text-xs font-bold text-[#101828]">
            <span>Progress</span>
            <span className="tabular-nums">
              {activeMilestone.current} / {activeMilestone.target} ({activeMilestone.progressPercent}%)
            </span>
          </div>
          <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#E4E7EC]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#D97706] to-[#FFCC00]"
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
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-heading text-base font-extrabold text-[#101828]">
                Doorstep Sample Collections
              </h3>
              <p className="text-xs text-[#667085]">Completed &amp; in-transit tubes logged</p>
            </div>
            <div className="flex rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-0.5 text-xs font-bold">
              {(['7D', '30D'] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setChartWindow(w)}
                  className={`rounded-lg px-2.5 py-1 ${
                    chartWindow === w ? 'bg-[#101828] text-[#FFCC00]' : 'text-[#667085]'
                  }`}
                >
                  {w}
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
                Phlebotomist Earnings (₹)
              </h3>
              <p className="text-xs text-[#667085]">Fee credits across recent activity</p>
            </div>
            <EnterpriseBadge tone="info">INR Credits</EnterpriseBadge>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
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
