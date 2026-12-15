import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Building2,
  CalendarCheck,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileCheck2,
  FlaskConical,
  Globe2,
  IndianRupee,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EnterpriseBadge, KpiCard } from '@pathline/shared-ui';
import { superAdminApi } from '../services/superAdminApi';
import { useAdminAuthStore } from '../stores/adminAuthStore';
import { SLABreachPanel } from '../components/controlTower/SLABreachPanel';
import { LabPerformanceTable } from '../components/controlTower/LabPerformanceTable';
import { IndiaGeographicMap, type IndiaMapMetric } from '../components/india/IndiaGeographicMap';

function formatInr(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round((paise || 0) / 100));
}

function getGreeting(hourIst: number): string {
  if (hourIst < 12) return 'Good Morning';
  if (hourIst < 17) return 'Good Afternoon';
  return 'Good Evening';
}

const DATE_PRESETS = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: 'Last 7 Days' },
  { key: '30d', label: 'Last 30 Days' },
  { key: '90d', label: 'Last 90 Days' },
  { key: 'this_month', label: 'This Month' },
  { key: 'prev_month', label: 'Last Month' },
  { key: 'this_quarter', label: 'This Quarter' },
  { key: 'fy', label: 'Financial Year (Apr–Mar)' },
  { key: 'all', label: 'All Time' },
  { key: 'custom', label: 'Custom Range' },
] as const;

const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

type WidgetKey = 'financial' | 'operational' | 'geography' | 'network' | 'matrix' | 'action';

export const SuperAdminDashboardPage: React.FC<{ onNavigate: (key: string) => void }> = ({
  onNavigate,
}) => {
  const { user } = useAdminAuthStore();

  // Global Filters
  const [preset, setPreset] = useState<string>('30d');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedState, setSelectedState] = useState('ALL');
  const [selectedCity, setSelectedCity] = useState('ALL');
  const [selectedLab, setSelectedLab] = useState('ALL');
  const [selectedAgent, setSelectedAgent] = useState('ALL');
  const [bookingStatus, setBookingStatus] = useState('ALL');
  const [paymentStatus, setPaymentStatus] = useState('ALL');
  const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  // Interactive Chart & Matrix Controls
  const [showNetworkKpis, setShowNetworkKpis] = useState(false);
  const [mapMetric, setMapMetric] = useState<IndiaMapMetric>('bookings');
  const [stateRankMetric, setStateRankMetric] = useState<'gbvPaise' | 'netRevenuePaise' | 'bookings' | 'aovPaise'>('gbvPaise');
  const [visibleRevSeries, setVisibleRevSeries] = useState({
    gbv: true,
    net: true,
    lab: true,
    agent: false,
    refund: true,
  });

  // Matrix sort & search
  const [stateSearch, setStateSearch] = useState('');
  const [sortCol, setSortCol] = useState<'totalBookings' | 'revenuePaise' | 'slaCompliancePct' | 'name'>('totalBookings');
  const [sortAsc, setSortAsc] = useState(false);

  // Customizable layout visibility persisted
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [collapsedWidgets, setCollapsedWidgets] = useState<Record<WidgetKey, boolean>>(() => {
    try {
      const saved = window.localStorage.getItem('pathline_sa_widgets');
      return saved
        ? (JSON.parse(saved) as Record<WidgetKey, boolean>)
        : { financial: false, operational: false, geography: false, network: false, matrix: false, action: false };
    } catch {
      return { financial: false, operational: false, geography: false, network: false, matrix: false, action: false };
    }
  });

  const [istClock, setIstClock] = useState(() =>
    new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date()),
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setIstClock(
        new Intl.DateTimeFormat('en-IN', {
          timeZone: 'Asia/Kolkata',
          dateStyle: 'medium',
          timeStyle: 'short',
        }).format(new Date()),
      );
    }, 30_000);
    return () => clearInterval(timer);
  }, []);

  const toggleWidget = (key: WidgetKey) => {
    setCollapsedWidgets((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem('pathline_sa_widgets', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const { data: overview, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: [
      'super-admin',
      'command-overview',
      preset,
      fromDate,
      toDate,
      selectedState,
      selectedCity,
      selectedLab,
      selectedAgent,
      bookingStatus,
      paymentStatus,
      granularity,
    ],
    queryFn: () =>
      superAdminApi.getCommandOverview({
        preset,
        from: preset === 'custom' ? fromDate : undefined,
        to: preset === 'custom' ? toDate : undefined,
        state: selectedState,
        city: selectedCity,
        laboratory: selectedLab,
        agent: selectedAgent,
        bookingStatus,
        paymentStatus,
        granularity,
      }),
  });

  const { data: statesList = [] } = useQuery({
    queryKey: ['super-admin', 'states'],
    queryFn: () => superAdminApi.getStates(),
  });

  const { data: dashMeta } = useQuery({
    queryKey: ['super-admin', 'dashboard'],
    queryFn: () => superAdminApi.getDashboard(),
  });

  const { data: healthData } = useQuery({
    queryKey: ['super-admin', 'detailed-health'],
    queryFn: () => superAdminApi.getDetailedHealth(),
  });

  const sortedStates = useMemo(() => {
    const q = stateSearch.trim().toLowerCase();
    const list = statesList.filter(
      (s) => !q || s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q),
    );
    return [...list].sort((a, b) => {
      if (sortCol === 'name') {
        return sortAsc ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
      }
      return sortAsc ? a[sortCol] - b[sortCol] : b[sortCol] - a[sortCol];
    });
  }, [statesList, stateSearch, sortCol, sortAsc]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-28 animate-pulse rounded-2xl border border-[#E4E7EC] bg-white" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl border border-[#E4E7EC] bg-white" />
          ))}
        </div>
      </div>
    );
  }

  if (isError || !overview) {
    return (
      <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-6 text-sm text-[#DC2626]">
        Unable to load Executive Command Center telemetry.{' '}
        <button type="button" onClick={() => void refetch()} className="font-bold underline">
          Retry Sync
        </button>
      </div>
    );
  }

  const { kpis, charts, filterOptions, meta } = overview;
  const gbvSpark = charts.revenueSeries.slice(-14).map((r) => Math.round(r.gbvPaise / 100));
  const netSpark = charts.revenueSeries.slice(-14).map((r) => Math.round(r.netPlatformRevenuePaise / 100));
  const bkSpark = charts.revenueSeries.slice(-14).map((r) => r.bookings);
  const compSpark = charts.revenueSeries.slice(-14).map((r) => r.completed);

  const istHour = Number(
    new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', hour12: false }).format(new Date()),
  );

  const deltaBadge = (pct: number | null | undefined, fallback: string) => {
    if (pct === null || pct === undefined) return { text: fallback, dir: 'flat' as const };
    return {
      text: `${pct > 0 ? '+' : ''}${pct}% vs prior period`,
      dir: pct > 0 ? ('up' as const) : pct < 0 ? ('down' as const) : ('flat' as const),
    };
  };

  const gbvDelta = deltaBadge(kpis.deltas.gbvDeltaPct, `${meta.rangeLabel}`);
  const bkDelta = deltaBadge(kpis.deltas.bookingsDeltaPct, `${kpis.activeBookings} active now`);
  const compDelta = deltaBadge(kpis.deltas.completedDeltaPct, `${kpis.reportsPublished} reports live`);

  const apiHealthy =
    healthData?.components.every((c) => c.status === 'OPERATIONAL' || c.status === 'MONITORING_NOT_CONFIGURED') ??
    true;

  const heatmapMax = Math.max(1, ...charts.bookingHeatmap.map((h) => h.count));

  return (
    <div className="space-y-6">
      {/* ROW 1 — Command Center Header + Global Filters */}
      <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-[#FFF4C2] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#A16207]">
                Executive Command Center
              </span>
              <EnterpriseBadge tone={apiHealthy ? 'success' : 'warning'}>
                System {apiHealthy ? 'Operational' : 'Degraded'}
              </EnterpriseBadge>
              <span className="text-[11px] text-[#667085]">{istClock} IST</span>
              <span className="text-[11px] text-[#667085]">
                • Synced {new Date(meta.generatedAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })}
              </span>
            </div>
            <h1 className="mt-1.5 font-heading text-2xl font-extrabold text-[#101828]">
              {getGreeting(istHour)}, {user?.fullName ?? 'Owner'}
            </h1>
            <p className="text-xs text-[#667085]">
              Nationwide diagnostic intelligence, financial reconciliation, SLA monitoring, and state governance ({meta.rangeLabel}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold text-[#101828] hover:border-[#FFC107]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => void superAdminApi.exportCsv('bookings', selectedState)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FFC107] px-3.5 text-xs font-bold text-[#101828] hover:bg-[#EAB308]"
            >
              <Download className="h-3.5 w-3.5" />
              Export Report
            </button>
            <button
              type="button"
              onClick={() => setCustomizeOpen((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#101828] hover:border-[#FFC107]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Layout
            </button>
          </div>
        </div>

        {customizeOpen ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFCF2] p-3 text-xs">
            <span className="font-bold text-[#92400E]">Visible Sections:</span>
            {(
              [
                ['financial', 'Financial Intelligence'],
                ['operational', 'Booking & Funnel Analytics'],
                ['geography', 'Pan-India Map & State Ranking'],
                ['network', 'Labs & Agents Network'],
                ['matrix', 'State Governance Matrix'],
                ['action', 'Action & Audit Center'],
              ] as Array<[WidgetKey, string]>
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => toggleWidget(k)}
                className={`rounded-lg border px-2.5 py-1 font-semibold ${
                  !collapsedWidgets[k]
                    ? 'border-[#FFC107] bg-[#FFC107] text-[#101828]'
                    : 'border-[#E4E7EC] bg-white text-[#667085]'
                }`}
              >
                {!collapsedWidgets[k] ? '✓ ' : '+ '}
                {lbl}
              </button>
            ))}
          </div>
        ) : null}

        {/* Global Filters Bar */}
        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#F1F5F9] pt-4 sm:grid-cols-3 lg:grid-cols-7">
          <select
            aria-label="Date preset"
            value={preset}
            onChange={(e) => setPreset(e.target.value)}
            className="h-9 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-2.5 text-xs font-semibold text-[#101828]"
          >
            {DATE_PRESETS.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by state"
            value={selectedState}
            onChange={(e) => {
              setSelectedState(e.target.value);
              setSelectedCity('ALL');
            }}
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-2.5 text-xs font-medium text-[#101828]"
          >
            <option value="ALL">All States ({statesList.length})</option>
            {statesList.map((s) => (
              <option key={s.code} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by city"
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-2.5 text-xs font-medium text-[#101828]"
          >
            <option value="ALL">All Cities ({filterOptions.cities.length})</option>
            {filterOptions.cities.map((c) => (
              <option key={`${c.state}-${c.name}`} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by laboratory"
            value={selectedLab}
            onChange={(e) => setSelectedLab(e.target.value)}
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-2.5 text-xs font-medium text-[#101828]"
          >
            <option value="ALL">All Laboratories</option>
            {filterOptions.laboratories.map((lab) => (
              <option key={lab} value={lab}>
                {lab}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by agent"
            value={selectedAgent}
            onChange={(e) => setSelectedAgent(e.target.value)}
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-2.5 text-xs font-medium text-[#101828]"
          >
            <option value="ALL">All Collection Agents</option>
            {filterOptions.agents.map((ag) => (
              <option key={ag} value={ag}>
                {ag}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by booking status"
            value={bookingStatus}
            onChange={(e) => setBookingStatus(e.target.value)}
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-2.5 text-xs font-medium text-[#101828]"
          >
            <option value="ALL">All Booking Statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="AGENT_ASSIGNED">Agent Assigned</option>
            <option value="SAMPLE_COLLECTED">Sample Collected</option>
            <option value="PROCESSING">Lab Processing</option>
            <option value="REPORT_PUBLISHED">Report Published</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            aria-label="Filter by payment status"
            value={paymentStatus}
            onChange={(e) => setPaymentStatus(e.target.value)}
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-2.5 text-xs font-medium text-[#101828]"
          >
            <option value="ALL">All Payment Statuses</option>
            <option value="PAID">Paid</option>
            <option value="PENDING">Pending</option>
            <option value="REFUNDED">Refunded</option>
            <option value="FAILED">Failed</option>
          </select>
        </div>

        {preset === 'custom' ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-[#667085]">Custom IST Dates:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-8 rounded-lg border border-[#E4E7EC] px-2.5"
            />
            <span>to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-8 rounded-lg border border-[#E4E7EC] px-2.5"
            />
          </div>
        ) : null}
      </div>

      {/* ROW 2 — Primary Financial KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Gross Booking Value (GBV)"
          value={formatInr(kpis.grossBookingValuePaise)}
          deltaText={gbvDelta.text}
          deltaDirection={gbvDelta.dir}
          sparkline={gbvSpark}
          hint={`Collected ${formatInr(kpis.paidPaymentsPaise)} • Refunds ${formatInr(kpis.refundsPaise)}`}
          icon={IndianRupee}
          tone="info"
          tooltip="Total verified booking proceeds excluding failed payment attempts"
          onClick={() => onNavigate('super/finance')}
        />
        <KpiCard
          label="Net Platform Revenue"
          value={formatInr(kpis.netPlatformRevenuePaise)}
          deltaText={`Commission ${formatInr(kpis.platformCommissionPaise)}`}
          deltaDirection="up"
          sparkline={netSpark}
          hint={`Contribution Margin ${formatInr(kpis.contributionMarginPaise)}`}
          icon={TrendingUp}
          tone="success"
          tooltip="Platform commission minus issued refunds; reconciled with payment ledger"
          onClick={() => onNavigate('super/reconciliation')}
        />
        <KpiCard
          label="Total Bookings"
          value={kpis.totalBookings}
          deltaText={bkDelta.text}
          deltaDirection={bkDelta.dir}
          sparkline={bkSpark}
          hint={`${kpis.pendingBookings} pending • ${kpis.cancelledBookings} cancelled`}
          icon={CalendarCheck}
          tone="yellow"
          onClick={() => onNavigate('super/bookings')}
        />
        <KpiCard
          label="Average Order Value (AOV)"
          value={formatInr(kpis.averageOrderValuePaise)}
          deltaText={
            kpis.paymentSuccessRatePct !== null
              ? `${kpis.paymentSuccessRatePct}% payment success`
              : 'Payment gateway telemetry'
          }
          deltaDirection="flat"
          hint={`Outstanding settlements ${formatInr(kpis.outstandingSettlementsPaise)}`}
          icon={Wallet}
          tone="purple"
          onClick={() => onNavigate('super/finance')}
        />
      </div>

      {/* ROW 3 — Operational KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Completed Bookings"
          value={kpis.completedBookings}
          deltaText={compDelta.text}
          deltaDirection={compDelta.dir}
          sparkline={compSpark}
          hint={`${kpis.reportsPublished} reports published`}
          icon={FileCheck2}
          tone="success"
          onClick={() => onNavigate('reports')}
        />
        <KpiCard
          label="Active Operations"
          value={kpis.activeBookings}
          hint={`${kpis.samplesCollected} collected • ${kpis.samplesProcessing} processing`}
          icon={Activity}
          tone="info"
          onClick={() => onNavigate('super/live')}
        />
        <KpiCard
          label="SLA Compliance Rate"
          value={`${kpis.slaCompliancePct}%`}
          deltaText={`${kpis.resolvedEscalations} escalations resolved`}
          deltaDirection={kpis.slaCompliancePct >= 95 ? 'up' : 'down'}
          hint={
            charts.turnaroundStats.avgTurnaroundHours !== null
              ? `Avg TAT ${charts.turnaroundStats.avgTurnaroundHours}h (p90 ${charts.turnaroundStats.p90TurnaroundHours}h)`
              : `${kpis.pendingReports} reports pending`
          }
          icon={Clock}
          tone={kpis.slaCompliancePct >= 95 ? 'success' : 'warning'}
          onClick={() => onNavigate('super/control-tower')}
        />
        <KpiCard
          label="Active SLA Escalations"
          value={kpis.activeEscalations}
          deltaText={`${kpis.criticalEscalations} critical severity`}
          deltaDirection={kpis.criticalEscalations > 0 ? 'down' : 'flat'}
          hint={`${kpis.failedPaymentsCount} failed payments • ${kpis.outstandingSettlementsCount} pending settlements`}
          icon={ShieldAlert}
          tone={kpis.criticalEscalations > 0 ? 'error' : 'warning'}
          onClick={() => onNavigate('super/control-tower')}
        />
      </div>

      {/* Expandable Network Summary Strip */}
      <div className="rounded-2xl border border-[#E4E7EC] bg-white px-5 py-3 shadow-sm">
        <button
          type="button"
          onClick={() => setShowNetworkKpis((v) => !v)}
          className="flex w-full items-center justify-between text-xs font-bold text-[#101828]"
        >
          <span className="flex items-center gap-2">
            <Globe2 className="h-4 w-4 text-[#A16207]" />
            Network Footprint: {kpis.activeStates} States • {kpis.activeCities} Cities • {kpis.serviceablePincodes} Serviceable PINs • {kpis.activeLabs}/{kpis.registeredLabs} Active Labs • {kpis.activeAgents} Agents • {kpis.totalPatients} Patients
          </span>
          {showNetworkKpis ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        {showNetworkKpis ? (
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#F1F5F9] pt-4 sm:grid-cols-3 lg:grid-cols-6 text-xs">
            <div className="rounded-xl bg-[#F8FAFC] p-3">
              <span className="text-[#667085]">Lab Payables</span>
              <p className="mt-1 font-bold text-[#101828]">{formatInr(kpis.laboratoryPayablesPaise)}</p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] p-3">
              <span className="text-[#667085]">Agent Payables</span>
              <p className="mt-1 font-bold text-[#101828]">{formatInr(kpis.agentPayablesPaise)}</p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] p-3">
              <span className="text-[#667085]">Serviceable PINs</span>
              <p className="mt-1 font-bold text-[#101828]">{kpis.serviceablePincodes}</p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] p-3">
              <span className="text-[#667085]">New Patients (Period)</span>
              <p className="mt-1 font-bold text-[#101828]">{kpis.newPatients}</p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] p-3">
              <span className="text-[#667085]">Repeat Patients</span>
              <p className="mt-1 font-bold text-[#101828]">{kpis.repeatPatients} ({kpis.repeatRatePct}%)</p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] p-3">
              <span className="text-[#667085]">Pending Settlements</span>
              <p className="mt-1 font-bold text-[#101828]">{kpis.outstandingSettlementsCount}</p>
            </div>
          </div>
        ) : null}
      </div>

      {/* ROW 4 — Financial Intelligence (2/3 Revenue Area + 1/3 Donut & Waterfall) */}
      {!collapsedWidgets.financial ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-base font-bold text-[#101828]">
                  Revenue Performance & Payout Trajectory
                </h2>
                <p className="text-xs text-[#667085]">Toggle financial series and aggregation granularity</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                {(['daily', 'weekly', 'monthly'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGranularity(g)}
                    className={`rounded-lg px-2.5 py-1 font-semibold capitalize ${
                      granularity === g ? 'bg-[#101828] text-white' : 'bg-[#F8FAFC] text-[#667085]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
              {(
                [
                  ['gbv', 'GBV', '#2E90FA'],
                  ['net', 'Net Revenue', '#12B76A'],
                  ['lab', 'Lab Payables', '#7F56D9'],
                  ['agent', 'Agent Payables', '#F79009'],
                  ['refund', 'Refunds', '#F04438'],
                ] as const
              ).map(([key, label, color]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setVisibleRevSeries((s) => ({ ...s, [key]: !s[key] }))}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold ${
                    visibleRevSeries[key]
                      ? 'border-[#E4E7EC] bg-white text-[#101828]'
                      : 'border-dashed border-[#E4E7EC] bg-[#F8FAFC] text-[#98A2B3]'
                  }`}
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={charts.revenueSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                  <XAxis dataKey="period" tick={{ fontSize: 10 }} />
                  <YAxis tickFormatter={(v) => `₹${Math.round(Number(v) / 100)}`} tick={{ fontSize: 10 }} />
                  <Tooltip
                    formatter={(val, name) => [
                      typeof val === 'number' ? formatInr(val) : String(val ?? ''),
                      String(name),
                    ]}
                  />
                  {visibleRevSeries.gbv ? (
                    <Area type="monotone" dataKey="gbvPaise" name="Gross Booking Value" stroke="#2E90FA" fill="#2E90FA" fillOpacity={0.14} strokeWidth={2} />
                  ) : null}
                  {visibleRevSeries.net ? (
                    <Area type="monotone" dataKey="netPlatformRevenuePaise" name="Net Platform Revenue" stroke="#12B76A" fill="#12B76A" fillOpacity={0.18} strokeWidth={2} />
                  ) : null}
                  {visibleRevSeries.lab ? (
                    <Area type="monotone" dataKey="labPayablesPaise" name="Lab Payables" stroke="#7F56D9" fill="#7F56D9" fillOpacity={0.1} strokeWidth={1.8} />
                  ) : null}
                  {visibleRevSeries.agent ? (
                    <Area type="monotone" dataKey="agentPayablesPaise" name="Agent Payables" stroke="#F79009" fill="#F79009" fillOpacity={0.1} strokeWidth={1.8} />
                  ) : null}
                  {visibleRevSeries.refund ? (
                    <Area type="monotone" dataKey="refundsPaise" name="Refunds" stroke="#F04438" fill="#F04438" fillOpacity={0.12} strokeWidth={1.8} />
                  ) : null}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
              <h2 className="font-heading text-base font-bold text-[#101828]">Revenue Distribution</h2>
              <p className="text-xs text-[#667085]">Allocation across Pathline, labs & agents</p>
              <div className="mt-2 h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={charts.revenueDistribution}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={74}
                      paddingAngle={3}
                    >
                      {charts.revenueDistribution.map((d) => (
                        <Cell key={d.name} fill={d.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val) => (typeof val === 'number' ? formatInr(val) : String(val ?? ''))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 text-[11px]">
                {charts.revenueDistribution.map((d) => (
                  <div key={d.name} className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[#475467]">
                      <i className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                      {d.name}
                    </span>
                    <strong className="text-[#101828]">{formatInr(d.value)}</strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm text-xs">
              <h3 className="font-bold text-[#101828]">Reconciled Waterfall</h3>
              <div className="mt-2 space-y-1.5">
                {charts.waterfall.map((w) => (
                  <div key={w.stage} className="flex items-center justify-between">
                    <span className="text-[#667085]">{w.stage}</span>
                    <strong
                      className={
                        w.type === 'negative'
                          ? 'text-[#F04438]'
                          : w.type === 'total'
                            ? 'text-[#12B76A]'
                            : 'text-[#101828]'
                      }
                    >
                      {w.amountPaise < 0 ? `-${formatInr(Math.abs(w.amountPaise))}` : formatInr(w.amountPaise)}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* ROW 5 — Operational Intelligence: Booking Trends + Status Donut + Lifecycle Funnel + Heatmap */}
      {!collapsedWidgets.operational ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-5">
              <h2 className="font-heading text-base font-bold text-[#101828]">Booking Volume Trends</h2>
              <p className="text-xs text-[#667085]">Total, completed, pending & cancelled trajectory</p>
              <div className="mt-4 h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={charts.revenueSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                    <XAxis dataKey="period" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Line type="monotone" dataKey="bookings" name="Total" stroke="#2E90FA" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="completed" name="Completed" stroke="#12B76A" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="pending" name="Pending" stroke="#F79009" strokeWidth={1.6} dot={false} />
                    <Line type="monotone" dataKey="cancelled" name="Cancelled" stroke="#F04438" strokeWidth={1.6} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-3">
              <h2 className="font-heading text-base font-bold text-[#101828]">Status Distribution</h2>
              <p className="text-xs text-[#667085]">Live booking lifecycle mix</p>
              <div className="mt-2 h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={charts.statusDistribution}
                      dataKey="count"
                      nameKey="label"
                      innerRadius={38}
                      outerRadius={66}
                      paddingAngle={2}
                    >
                      {charts.statusDistribution.map((s) => (
                        <Cell key={s.status} fill={s.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 max-h-24 space-y-1 overflow-y-auto text-[11px]">
                {charts.statusDistribution.map((s) => (
                  <div key={s.status} className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[#475467]">
                      <i className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
                      {s.label}
                    </span>
                    <strong className="text-[#101828]">{s.count}</strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-4">
              <h2 className="font-heading text-base font-bold text-[#101828]">Booking Lifecycle Funnel</h2>
              <p className="text-xs text-[#667085]">Stage conversion & drop-off indicators</p>
              <div className="mt-3 space-y-2 text-xs">
                {charts.lifecycleFunnel.map((stage) => (
                  <div key={stage.stage}>
                    <div className="flex justify-between text-[11px]">
                      <span className="font-semibold text-[#101828]">{stage.stage}</span>
                      <span className="text-[#667085]">
                        {stage.count} ({stage.conversionPct}%)
                      </span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                      <div
                        className="h-full rounded-full bg-[#FFC107]"
                        style={{ width: `${Math.min(100, stage.conversionPct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Payment Analytics + Booking Density Heatmap */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-4">
              <h2 className="font-heading text-base font-bold text-[#101828]">Payment Methods & Health</h2>
              <p className="text-xs text-[#667085]">Gateway breakdown across paid transactions</p>
              <div className="mt-3 space-y-2 text-xs">
                {charts.paymentMethods.length > 0 ? (
                  charts.paymentMethods.map((pm) => (
                    <div key={pm.method} className="flex items-center justify-between rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] px-3 py-2">
                      <span className="font-semibold text-[#101828]">{pm.method}</span>
                      <span>
                        {pm.count} tx • <strong>{formatInr(pm.amountPaise)}</strong>
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-[#667085]">No gateway transactions in selected range.</p>
                )}
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-8">
              <h2 className="font-heading text-base font-bold text-[#101828]">
                Booking Demand Heatmap (Day × Hour IST)
              </h2>
              <p className="text-xs text-[#667085]">Peak booking hours across India</p>
              <div className="mt-3 min-w-[540px] space-y-1 text-[10px]">
                {DAYS_SHORT.map((dayLabel, dayIdx) => (
                  <div key={dayLabel} className="grid grid-cols-[36px_repeat(24,1fr)] items-center gap-0.5">
                    <span className="font-semibold text-[#667085]">{dayLabel}</span>
                    {Array.from({ length: 24 }).map((_, hr) => {
                      const cell = charts.bookingHeatmap.find(
                        (h) => h.dayOfWeek === dayIdx + 1 && h.hour === hr,
                      );
                      const count = cell?.count ?? 0;
                      const opacity = count > 0 ? Math.max(0.22, count / heatmapMax) : 0;
                      return (
                        <div
                          key={hr}
                          title={`${dayLabel} ${String(hr).padStart(2, '0')}:00 IST — ${count} bookings`}
                          className="h-4 rounded-[3px] border border-[#F1F5F9]"
                          style={{
                            backgroundColor: count > 0 ? `rgba(255, 193, 7, ${opacity})` : '#F8FAFC',
                          }}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* ROW 6 — Pan-India Geographic Intelligence + Top States Ranking */}
      {!collapsedWidgets.geography ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <IndiaGeographicMap
              states={statesList}
              metric={mapMetric}
              onChangeMetric={setMapMetric}
              onSelectState={(code) => onNavigate(`super/states/${code}`)}
            />
          </div>
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-base font-bold text-[#101828]">State Performance Ranking</h2>
                <p className="text-xs text-[#667085]">Compare states across revenue, volume & AOV</p>
              </div>
              <select
                value={stateRankMetric}
                onChange={(e) => setStateRankMetric(e.target.value as typeof stateRankMetric)}
                className="h-8 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-2 text-xs font-semibold"
              >
                <option value="gbvPaise">Gross Booking Value</option>
                <option value="netRevenuePaise">Net Platform Revenue</option>
                <option value="bookings">Booking Volume</option>
                <option value="aovPaise">Average Order Value</option>
              </select>
            </div>
            <div className="mt-4 h-[310px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.stateRanking.slice(0, 8)} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                  <XAxis type="number" tick={{ fontSize: 10 }} />
                  <YAxis type="category" dataKey="state" width={95} tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(val) =>
                      stateRankMetric !== 'bookings' && typeof val === 'number'
                        ? formatInr(val)
                        : String(val ?? '')
                    }
                  />
                  <Bar dataKey={stateRankMetric} fill="#FFC107" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : null}

      {/* ROW 7 & 8 — Network Intelligence (LabPerformanceTable + Financial Quick Alerts) */}
      {!collapsedWidgets.network ? (
        <div className="space-y-6">
          <LabPerformanceTable onManageCatalogue={() => onNavigate('tests')} />
        </div>
      ) : null}

      {/* ROW 9 — Advanced State Performance & Governance Matrix */}
      {!collapsedWidgets.matrix ? (
        <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-base font-bold text-[#101828]">
                State Performance & Governance Matrix
              </h2>
              <p className="text-xs text-[#667085]">
                Sort columns, inspect active PIN coverage, and click any state for drill-down
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={stateSearch}
                onChange={(e) => setStateSearch(e.target.value)}
                placeholder="Search state or code..."
                className="h-9 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 text-xs"
              />
              <button
                type="button"
                onClick={() => onNavigate('super/states')}
                className="h-9 rounded-xl border border-[#E4E7EC] px-3 text-xs font-bold text-[#A16207] hover:border-[#FFC107]"
              >
                Manage All States →
              </button>
            </div>
          </div>
          <table className="mt-4 w-full min-w-[880px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="py-2 pr-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSortCol('name');
                      setSortAsc((v) => (sortCol === 'name' ? !v : true));
                    }}
                    className="font-bold hover:text-[#101828]"
                  >
                    State ⇅
                  </button>
                </th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">State Admin(s)</th>
                <th className="py-2 pr-3">Cities / PINs</th>
                <th className="py-2 pr-3">Labs / Agents</th>
                <th className="py-2 pr-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSortCol('totalBookings');
                      setSortAsc((v) => (sortCol === 'totalBookings' ? !v : false));
                    }}
                    className="font-bold hover:text-[#101828]"
                  >
                    Bookings ⇅
                  </button>
                </th>
                <th className="py-2 pr-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSortCol('revenuePaise');
                      setSortAsc((v) => (sortCol === 'revenuePaise' ? !v : false));
                    }}
                    className="font-bold hover:text-[#101828]"
                  >
                    GBV / Net ⇅
                  </button>
                </th>
                <th className="py-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSortCol('slaCompliancePct');
                      setSortAsc((v) => (sortCol === 'slaCompliancePct' ? !v : false));
                    }}
                    className="font-bold hover:text-[#101828]"
                  >
                    SLA Compliance ⇅
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {sortedStates.map((row) => (
                <tr
                  key={row.code}
                  onClick={() => onNavigate(`super/states/${row.code}`)}
                  className="cursor-pointer hover:bg-[#FFFDF5]"
                >
                  <td className="py-2.5 pr-3 font-bold text-[#101828]">
                    {row.name} <span className="text-[11px] font-normal text-[#667085]">({row.code})</span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <EnterpriseBadge tone={row.operationalStatus === 'ACTIVE' ? 'success' : 'warning'}>
                      {row.operationalStatus}
                    </EnterpriseBadge>
                  </td>
                  <td className="py-2.5 pr-3 text-[#475467]">
                    {row.assignedStateAdmins.length > 0
                      ? row.assignedStateAdmins.map((a) => a.fullName).join(', ')
                      : 'Unassigned'}
                  </td>
                  <td className="py-2.5 pr-3">
                    {row.activeCities} cities • {row.serviceablePincodes} PINs
                  </td>
                  <td className="py-2.5 pr-3">
                    {row.activeLabs} labs • {row.activeAgents} agents
                  </td>
                  <td className="py-2.5 pr-3 font-bold">
                    {row.totalBookings} <span className="font-normal text-[#667085]">({row.completedBookings} done)</span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <strong>{formatInr(row.revenuePaise)}</strong>
                    <span className="block text-[10px] text-[#12B76A]">
                      Net ~{formatInr(row.operatingContributionPaise)}
                    </span>
                  </td>
                  <td className="py-2.5">
                    <EnterpriseBadge tone={row.slaCompliancePct >= 95 ? 'success' : 'warning'}>
                      {row.slaCompliancePct}% ({row.openEscalations} open)
                    </EnterpriseBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {/* ROW 10 — Action Center: Live SLA Panel + Top Labs + Recent Immutable Audit Log */}
      {!collapsedWidgets.action ? (
        <div className="space-y-6">
          <SLABreachPanel />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-5">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-base font-bold text-[#101828]">
                  Top Partner Laboratories
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('super/approvals')}
                  className="text-xs font-bold text-[#A16207] hover:underline"
                >
                  Approvals Queue →
                </button>
              </div>
              <div className="mt-4 space-y-2.5">
                {(dashMeta?.topLabs ?? []).map((lab) => (
                  <div
                    key={lab._id}
                    className="flex items-center justify-between rounded-xl border border-[#E4E7EC] p-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF4C2] text-[#A16207]">
                        <FlaskConical className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-xs font-bold text-[#101828]">{lab.name}</p>
                        <p className="text-[11px] text-[#667085]">
                          {lab.city} • {lab.reportTurnaroundHours}h TAT
                        </p>
                      </div>
                    </div>
                    <EnterpriseBadge tone="success">
                      {lab.rating ? `${lab.rating.toFixed(1)} ★` : 'Approved'}
                    </EnterpriseBadge>
                  </div>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-7">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-base font-bold text-[#101828]">
                  Recent Immutable Audit Events
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('super/audit-logs')}
                  className="text-xs font-bold text-[#A16207] hover:underline"
                >
                  Full Audit Trail →
                </button>
              </div>
              <table className="mt-4 w-full min-w-[540px] text-left text-xs">
                <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
                  <tr>
                    <th className="py-2 pr-3">Actor</th>
                    <th className="py-2 pr-3">Action</th>
                    <th className="py-2 pr-3">Summary</th>
                    <th className="py-2">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {(dashMeta?.recentAudit ?? []).slice(0, 8).map((ev) => (
                    <tr key={ev._id}>
                      <td className="py-2.5 pr-3 font-medium text-[#101828]">
                        <div className="flex items-center gap-1.5">
                          <Building2 className="h-3.5 w-3.5 text-[#A16207]" />
                          {ev.actorEmail}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px]">{ev.action}</td>
                      <td className="py-2.5 pr-3 text-[#475467]">{ev.summary}</td>
                      <td className="py-2.5">
                        <EnterpriseBadge tone={ev.result === 'SUCCESS' ? 'success' : 'error'}>
                          {ev.result}
                        </EnterpriseBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
