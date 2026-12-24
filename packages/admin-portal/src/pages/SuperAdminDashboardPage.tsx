import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns3,
  Download,
  FileWarning,
  FlaskConical,
  IndianRupee,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EnterpriseBadge, KpiCard } from '@pathline/shared-ui';
import { useAdminPortal } from '../context/AdminPortalContext.js';
import { SLABreachPanel } from '../components/controlTower/SLABreachPanel.js';
import { LabPerformanceTable } from '../components/controlTower/LabPerformanceTable.js';
import { IndiaGeographicMap, type IndiaMapMetric } from '../components/india/IndiaGeographicMap.js';
import {
  formatCompactNumber,
  formatInr,
  formatIstDateTime,
  formatLifecycleStatus,
} from '../utils/formatters.js';

function getGreeting(hourIst: number): string {
  if (hourIst < 12) return 'Good Morning';
  if (hourIst < 17) return 'Good Afternoon';
  return 'Good Evening';
}

const DATE_PRESETS = [
  { key: 'all', label: 'All Time' },
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: 'Last 7 Days' },
  { key: '30d', label: 'Last 30 Days' },
  { key: '90d', label: 'Last 90 Days' },
  { key: 'this_month', label: 'This Month' },
  { key: 'this_quarter', label: 'This Quarter' },
  { key: 'fy', label: 'FY (Apr–Mar)' },
  { key: 'custom', label: 'Custom Range' },
] as const;

type WidgetKey = 'financial' | 'operational' | 'geography' | 'network' | 'matrix' | 'action';

export const SuperAdminDashboardPage: React.FC<{ onNavigate: (key: string) => void }> = ({
  onNavigate,
}) => {
  const { user, superAdminApi } = useAdminPortal();

  // Global Filters (Default to All Time so seeded & historical records are always visible)
  const [preset, setPreset] = useState<string>('all');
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
  const [mapMetric, setMapMetric] = useState<IndiaMapMetric>('bookings');
  const [stateRankMetric, setStateRankMetric] = useState<
    'gbvPaise' | 'netRevenuePaise' | 'bookings' | 'aovPaise'
  >('gbvPaise');
  const [visibleRevSeries, setVisibleRevSeries] = useState({
    gbv: true,
    net: true,
    lab: true,
    refund: true,
  });

  // Matrix sort, search, pagination & column visibility
  const [stateSearch, setStateSearch] = useState('');
  const [sortCol, setSortCol] = useState<
    'totalBookings' | 'revenuePaise' | 'slaCompliancePct' | 'name'
  >('totalBookings');
  const [sortAsc, setSortAsc] = useState(false);
  const [matrixPage, setMatrixPage] = useState(1);
  const [showColsMenu, setShowColsMenu] = useState(false);
  const [visibleCols, setVisibleCols] = useState({
    admin: true,
    coverage: true,
    network: true,
    bookings: true,
    revenue: true,
    sla: true,
  });

  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [collapsedWidgets, setCollapsedWidgets] = useState<Record<WidgetKey, boolean>>(() => {
    try {
      const saved = window.localStorage.getItem('pathline_sa_widgets');
      return saved
        ? (JSON.parse(saved) as Record<WidgetKey, boolean>)
        : {
            financial: false,
            operational: false,
            geography: false,
            network: false,
            matrix: false,
            action: false,
          };
    } catch {
      return {
        financial: false,
        operational: false,
        geography: false,
        network: false,
        matrix: false,
        action: false,
      };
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
        // ignore storage restrictions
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

  const pageSize = 8;
  const totalPages = Math.max(1, Math.ceil(sortedStates.length / pageSize));
  const pagedStates = sortedStates.slice((matrixPage - 1) * pageSize, matrixPage * pageSize);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-2xl border border-[#E5E7EB] bg-white" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl border border-[#E5E7EB] bg-white" />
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
  const netSpark = charts.revenueSeries
    .slice(-14)
    .map((r) => Math.round(r.netPlatformRevenuePaise / 100));
  const bkSpark = charts.revenueSeries.slice(-14).map((r) => r.bookings);

  const istHour = Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      hour12: false,
    }).format(new Date()),
  );

  const deltaBadge = (pct: number | null | undefined, fallback: string) => {
    if (pct === null || pct === undefined) return { text: fallback, dir: 'flat' as const };
    return {
      text: `${pct > 0 ? '+' : ''}${pct}% vs prior period`,
      dir: pct > 0 ? ('up' as const) : pct < 0 ? ('down' as const) : ('flat' as const),
    };
  };

  const gbvDelta = deltaBadge(
    kpis.deltas.gbvDeltaPct,
    preset === 'all' ? 'Cumulative verified value' : 'Insufficient prior data',
  );
  const bkDelta = deltaBadge(
    kpis.deltas.bookingsDeltaPct,
    `${kpis.activeBookings} active workflows`,
  );

  const apiHealthy =
    healthData?.components.every(
      (c) => c.status === 'OPERATIONAL' || c.status === 'MONITORING_NOT_CONFIGURED',
    ) ?? true;

  const statusBuckets =
    charts.consolidatedStatusBuckets && charts.consolidatedStatusBuckets.length > 0
      ? charts.consolidatedStatusBuckets
      : [
          { key: 'completed', label: 'Completed', color: '#16A34A', count: kpis.completedBookings },
          { key: 'in_progress', label: 'In Progress', color: '#2563EB', count: kpis.activeBookings },
          { key: 'pending', label: 'Pending', color: '#D97706', count: kpis.pendingBookings },
          { key: 'cancelled', label: 'Cancelled', color: '#DC2626', count: kpis.cancelledBookings },
        ];
  const bucketTotal = Math.max(
    1,
    statusBuckets.reduce((acc, b) => acc + b.count, 0),
  );

  const attentionItems = [
    {
      key: 'sla',
      title: 'Critical SLA Escalations',
      count: kpis.activeEscalations,
      severity: kpis.criticalEscalations > 0 ? 'critical' : 'warn',
      detail: `${kpis.criticalEscalations} critical breaches exceeding SLA target`,
      target: 'super/control-tower',
    },
    {
      key: 'reports',
      title: 'Delayed Diagnostic Reports',
      count: kpis.overdueReportsCount ?? kpis.pendingReports,
      severity: (kpis.overdueReportsCount ?? 0) > 0 ? 'critical' : 'info',
      detail: 'Reports awaiting pathologist sign-off past lab TAT',
      target: 'super/reports-quality',
    },
    {
      key: 'labs',
      title: 'Pending Lab Verifications',
      count: kpis.pendingLabsCount ?? 0,
      severity: (kpis.pendingLabsCount ?? 0) > 0 ? 'warn' : 'info',
      detail: 'Partner laboratory accreditations awaiting approval',
      target: 'super/approvals',
    },
    {
      key: 'grievances',
      title: 'Open Patient Grievances',
      count: kpis.openTicketsCount ?? 0,
      severity: (kpis.openTicketsCount ?? 0) > 0 ? 'warn' : 'info',
      detail: 'Unresolved support tickets & quality escalations',
      target: 'super/grievances',
    },
    {
      key: 'settlements',
      title: 'Outstanding Settlements & Failed Payments',
      count: kpis.outstandingSettlementsCount + kpis.failedPaymentsCount,
      severity: kpis.failedPaymentsCount > 0 ? 'warn' : 'info',
      detail: `${kpis.outstandingSettlementsCount} payouts queued • ${kpis.failedPaymentsCount} failed tx`,
      target: 'super/finance',
    },
  ];

  const stackedTrends = charts.revenueSeries.slice(-14).map((row) => ({
    period: row.period,
    Completed: row.completed,
    'In Progress': Math.max(0, row.bookings - row.completed - row.pending - row.cancelled),
    Pending: row.pending,
    Cancelled: row.cancelled,
  }));

  return (
    <div className="space-y-5">
      {/* A. Compact Executive Header & Quick Actions */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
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
                • Synced {formatIstDateTime(meta.generatedAt)}
              </span>
            </div>
            <h1 className="mt-1.5 font-heading text-2xl font-extrabold text-[#111827]">
              {getGreeting(istHour)}, {user?.fullName ?? 'Executive Owner'}
            </h1>
            <p className="text-xs text-[#667085]">
              Pan-India diagnostic telemetry, SLA compliance, settlements & state governance (
              {meta.rangeLabel}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#111827] hover:border-[#FFCC00]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => void superAdminApi.exportCsv('bookings', selectedState)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FFCC00] px-3.5 text-xs font-bold text-[#111827] hover:bg-[#EAB308]"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => setCustomizeOpen((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#F6F8FA] px-3 text-xs font-semibold text-[#111827] hover:border-[#FFCC00]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Layout
            </button>
          </div>
        </div>

        {customizeOpen ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFCF2] p-3 text-xs">
            <span className="font-bold text-[#92400E]">Visible Sections:</span>
            {(
              [
                ['financial', 'Revenue & Distribution'],
                ['operational', 'Trends & State Rankings'],
                ['geography', 'Pan-India Map & Action Center'],
                ['network', 'Laboratory Leaderboard'],
                ['matrix', 'State Governance Matrix'],
                ['action', 'SLA Breaches & Audit Log'],
              ] as Array<[WidgetKey, string]>
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => toggleWidget(k)}
                className={`rounded-lg border px-2.5 py-1 font-semibold ${
                  !collapsedWidgets[k]
                    ? 'border-[#FFCC00] bg-[#FFCC00] text-[#111827]'
                    : 'border-[#E5E7EB] bg-white text-[#667085]'
                }`}
              >
                {!collapsedWidgets[k] ? '✓ ' : '+ '}
                {lbl}
              </button>
            ))}
          </div>
        ) : null}

        {/* Global Filters Bar */}
        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#F1F5F9] pt-3 sm:grid-cols-3 lg:grid-cols-7">
          <select
            aria-label="Date preset"
            value={preset}
            onChange={(e) => setPreset(e.target.value)}
            className="h-9 rounded-xl border border-[#E5E7EB] bg-[#F6F8FA] px-2.5 text-xs font-semibold text-[#111827]"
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
            className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#111827]"
          >
            <option value="ALL">All States ({statesList.length})</option>
            {statesList.map((s) => (
              <option key={s.code} value={s.name}>
                {s.name} ({s.code})
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by city"
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#111827]"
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
            className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#111827]"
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
            className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#111827]"
          >
            <option value="ALL">All Phlebotomists</option>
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
            className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#111827]"
          >
            <option value="ALL">All Lifecycle Stages</option>
            <option value="BOOKING_CREATED">Booking Created</option>
            <option value="AGENT_ASSIGNED">Phlebotomist Assigned</option>
            <option value="SAMPLE_COLLECTED">Sample Collected</option>
            <option value="PROCESSING_STARTED">Processing Started</option>
            <option value="REPORT_PUBLISHED">Report Published</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            aria-label="Filter by payment status"
            value={paymentStatus}
            onChange={(e) => setPaymentStatus(e.target.value)}
            className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#111827]"
          >
            <option value="ALL">All Payments</option>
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
              className="h-8 rounded-lg border border-[#E5E7EB] px-2.5"
            />
            <span>to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-8 rounded-lg border border-[#E5E7EB] px-2.5"
            />
          </div>
        ) : null}
      </div>

      {/* B. 4 Primary Executive KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Gross Booking Value (GBV)"
          value={formatInr(kpis.grossBookingValuePaise)}
          deltaText={gbvDelta.text}
          deltaDirection={gbvDelta.dir}
          sparkline={gbvSpark}
          hint={`AOV ${formatInr(kpis.averageOrderValuePaise)} • Refunds ${formatInr(kpis.refundsPaise)}`}
          icon={IndianRupee}
          tone="info"
          tooltip="Total verified booking value excluding failed payment attempts"
          onClick={() => onNavigate('super/finance')}
        />
        <KpiCard
          label="Platform Net Revenue"
          value={formatInr(kpis.netPlatformRevenuePaise)}
          deltaText={`Commission ${formatInr(kpis.platformCommissionPaise)}`}
          deltaDirection={kpis.netPlatformRevenuePaise > 0 ? 'up' : 'flat'}
          sparkline={netSpark}
          hint={`Lab Payables ${formatInr(kpis.laboratoryPayablesPaise)}`}
          icon={TrendingUp}
          tone="success"
          tooltip="Platform commission net of refunds & adjustments"
          onClick={() => onNavigate('super/finance')}
        />
        <KpiCard
          label="Total Bookings"
          value={formatCompactNumber(kpis.totalBookings)}
          deltaText={bkDelta.text}
          deltaDirection={bkDelta.dir}
          sparkline={bkSpark}
          hint={`${kpis.completedBookings} completed • ${kpis.pendingBookings} pending • ${kpis.cancelledBookings} cancelled`}
          icon={CalendarCheck}
          tone="yellow"
          onClick={() => onNavigate('super/bookings')}
        />
        <KpiCard
          label="SLA Compliance Rate"
          value={kpis.totalBookings?`${kpis.slaCompliancePct}%`:'—'}
          deltaText={`${kpis.activeEscalations} open SLA breaches`}
          deltaDirection={kpis.slaCompliancePct >= 95 ? 'up' : 'down'}
          hint={
            charts.turnaroundStats.avgTurnaroundHours !== null
              ? `Avg Report TAT ${charts.turnaroundStats.avgTurnaroundHours}h • ${kpis.resolvedEscalations} resolved`
              : `${kpis.reportsPublished} reports published`
          }
          icon={Clock}
          tone={kpis.slaCompliancePct >= 95 ? 'success' : 'warning'}
          onClick={() => onNavigate('super/control-tower')}
        />
      </div>

      {!!overview.receiverIssues?.length && (
        <details className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-slate-900">
          <summary className="cursor-pointer font-semibold">
            Missing or inactive laboratory OTP receivers ({overview.receiverIssues.length})
          </summary>
          <p className="mt-2">Review these laboratories before live handovers. Test routing is excluded.</p>
          <ul className="mt-2 list-inside list-disc break-words">
            {overview.receiverIssues.map((name,i)=><li key={i}>{name}</li>)}
          </ul>
        </details>
      )}
      {overview.inventory&&<details className="min-w-0 rounded-2xl border bg-white p-4">
        <summary className="cursor-pointer text-sm font-semibold">Platform records · all regions and dates</summary>
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Object.entries(overview.inventory).map(([key,count])=><div key={key} className="min-w-0 rounded-xl bg-slate-50 p-3">
            <dt className="break-words text-xs capitalize">{key==='pins'?'PIN codes':key==='superAdmins'?'Super Admins':key==='collectors'?'Collection partners':key==='payments'?'Payment attempts':key}</dt>
            <dd className="font-bold">{count.toLocaleString('en-IN')}</dd>
          </div>)}
        </dl>
      </details>}
      {/* C. Compact 8-Metric Secondary Operational Strip */}
      <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-sm sm:grid-cols-4 lg:grid-cols-8">
        {[
          { label: 'Active States', val: kpis.activeStates, target: 'super/states' },
          { label: 'Active Cities', val: kpis.activeCities, target: 'super/states' },
          {
            label: 'Active Labs',
            val: `${kpis.activeLabs}/${kpis.registeredLabs}`,
            target: 'super/approvals',
          },
          { label: 'Phlebotomists', val: kpis.activeAgents, target: 'super/agents' },
          { label: 'Pending Reports', val: kpis.pendingReports, target: 'super/reports-quality' },
          { label: 'Open SLA Breaches', val: kpis.activeEscalations, target: 'super/control-tower' },
          {
            label: 'Open Grievances',
            val: kpis.openTicketsCount ?? 0,
            target: 'super/grievances',
          },
          {
            label: 'Registered Patients',
            val: formatCompactNumber(kpis.totalPatients),
            target: 'super/analytics',
          },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onNavigate(item.target)}
            className="rounded-xl border border-transparent bg-[#F6F8FA] px-3 py-2 text-left transition hover:border-[#FFCC00] hover:bg-[#FFFBEB]"
          >
            <p className="text-[11px] font-medium text-[#667085]">{item.label}</p>
            <p className="mt-0.5 text-base font-extrabold text-[#111827]">{item.val}</p>
          </button>
        ))}
      </div>

      {/* D & E. Financial Trajectory (2/3) + Mutually Exclusive Status Donut (1/3) */}
      {!collapsedWidgets.financial ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-base font-bold text-[#111827]">
                  Revenue Performance & Payout Trajectory
                </h2>
                <p className="text-xs text-[#667085]">
                  GBV, Net Revenue, Lab Payables & Refunds ({granularity})
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                {(['daily', 'weekly', 'monthly'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGranularity(g)}
                    className={`rounded-lg px-2.5 py-1 font-semibold capitalize ${
                      granularity === g
                        ? 'bg-[#111827] text-white'
                        : 'bg-[#F6F8FA] text-[#667085] hover:text-[#111827]'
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
                  ['gbv', 'Gross Revenue (GBV)', '#FFCC00'],
                  ['net', 'Platform Net Revenue', '#16A34A'],
                  ['lab', 'Lab Payables', '#2563EB'],
                  ['refund', 'Refunds', '#DC2626'],
                ] as const
              ).map(([key, label, color]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setVisibleRevSeries((s) => ({ ...s, [key]: !s[key] }))}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold ${
                    visibleRevSeries[key]
                      ? 'border-[#E5E7EB] bg-white text-[#111827]'
                      : 'border-dashed border-[#E5E7EB] bg-[#F6F8FA] text-[#98A2B3]'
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
                  <YAxis
                    tickFormatter={(v) => `₹${Math.round(Number(v) / 100)}`}
                    tick={{ fontSize: 10 }}
                  />
                  <Tooltip
                    formatter={(val, name) => [
                      typeof val === 'number' ? formatInr(val) : String(val ?? ''),
                      String(name),
                    ]}
                  />
                  {visibleRevSeries.gbv ? (
                    <Area
                      type="monotone"
                      dataKey="gbvPaise"
                      name="Gross Revenue (GBV)"
                      stroke="#EAB308"
                      fill="#FFCC00"
                      fillOpacity={0.22}
                      strokeWidth={2.2}
                    />
                  ) : null}
                  {visibleRevSeries.net ? (
                    <Area
                      type="monotone"
                      dataKey="netPlatformRevenuePaise"
                      name="Platform Net Revenue"
                      stroke="#16A34A"
                      fill="#16A34A"
                      fillOpacity={0.16}
                      strokeWidth={2}
                    />
                  ) : null}
                  {visibleRevSeries.lab ? (
                    <Area
                      type="monotone"
                      dataKey="labPayablesPaise"
                      name="Lab Payables"
                      stroke="#2563EB"
                      fill="#2563EB"
                      fillOpacity={0.1}
                      strokeWidth={1.8}
                    />
                  ) : null}
                  {visibleRevSeries.refund ? (
                    <Area
                      type="monotone"
                      dataKey="refundsPaise"
                      name="Refunds"
                      stroke="#DC2626"
                      fill="#DC2626"
                      fillOpacity={0.12}
                      strokeWidth={1.8}
                    />
                  ) : null}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-heading text-base font-bold text-[#111827]">
                  Booking Status Distribution
                </h2>
                <p className="text-xs text-[#667085]">Mutually exclusive booking buckets</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('super/bookings')}
                className="text-xs font-bold text-[#A16207] hover:underline"
              >
                Explore →
              </button>
            </div>
            <div className="mt-2 h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusBuckets}
                    dataKey="count"
                    nameKey="label"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={2}
                    onClick={() => onNavigate('super/bookings')}
                    className="cursor-pointer"
                  >
                    {statusBuckets.map((b) => (
                      <Cell key={b.key} fill={b.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 space-y-2 text-xs">
              {statusBuckets.map((b) => {
                const pct = Math.round((b.count / bucketTotal) * 100);
                return (
                  <button
                    key={b.key}
                    type="button"
                    onClick={() => onNavigate('super/bookings')}
                    className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-left hover:bg-[#F6F8FA]"
                  >
                    <span className="flex items-center gap-2 font-medium text-[#344054]">
                      <i className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: b.color }} />
                      {b.label}
                    </span>
                    <span className="font-bold text-[#111827]">
                      {b.count} <span className="font-normal text-[#667085]">({pct}%)</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      {/* F & G. Stacked Booking Trends (7 cols) + Top 5 States Bar (5 cols) */}
      {!collapsedWidgets.operational ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-base font-bold text-[#111827]">
                  Booking Volume Trends
                </h2>
                <p className="text-xs text-[#667085]">
                  Completed vs In-Progress vs Pending vs Cancelled ({granularity})
                </p>
              </div>
            </div>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stackedTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                  <XAxis dataKey="period" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="Completed" stackId="a" fill="#16A34A" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="In Progress" stackId="a" fill="#2563EB" />
                  <Bar dataKey="Pending" stackId="a" fill="#D97706" />
                  <Bar dataKey="Cancelled" stackId="a" fill="#DC2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-base font-bold text-[#111827]">
                  Top 5 State Contributions
                </h2>
                <p className="text-xs text-[#667085]">Top operational territories</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="State ranking metric"
                  value={stateRankMetric}
                  onChange={(e) => setStateRankMetric(e.target.value as typeof stateRankMetric)}
                  className="h-8 rounded-lg border border-[#E5E7EB] bg-[#F6F8FA] px-2 text-xs font-semibold"
                >
                  <option value="gbvPaise">Revenue (GBV)</option>
                  <option value="bookings">Bookings</option>
                  <option value="netRevenuePaise">Net Revenue</option>
                  <option value="aovPaise">AOV</option>
                </select>
                <button
                  type="button"
                  onClick={() => onNavigate('super/states')}
                  className="text-xs font-bold text-[#A16207] hover:underline"
                >
                  View All
                </button>
              </div>
            </div>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.stateRanking.slice(0, 5)} layout="vertical">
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
                  <Bar dataKey={stateRankMetric} fill="#FFCC00" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : null}

      {/* H & I. Interactive India Coverage Map (7 cols) + Requires Attention Action Centre (5 cols) */}
      {!collapsedWidgets.geography ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <IndiaGeographicMap
              states={statesList}
              metric={mapMetric}
              onChangeMetric={setMapMetric}
              onSelectState={(code) => onNavigate(`super/states/${code}`)}
            />
          </div>

          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-heading text-base font-bold text-[#111827]">
                  Requires Attention
                </h2>
                <p className="text-xs text-[#667085]">
                  Prioritized operational bottlenecks across India
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('super/control-tower')}
                className="text-xs font-bold text-[#A16207] hover:underline"
              >
                Control Tower →
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {attentionItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onNavigate(item.target)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] p-3 text-left transition hover:border-[#FFCC00] hover:bg-[#FFFBEB]"
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        item.severity === 'critical'
                          ? 'bg-rose-50 text-rose-600'
                          : item.severity === 'warn'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-blue-50 text-blue-600'
                      }`}
                    >
                      {item.severity === 'critical' ? (
                        <ShieldAlert className="h-4 w-4" />
                      ) : item.severity === 'warn' ? (
                        <AlertTriangle className="h-4 w-4" />
                      ) : (
                        <FileWarning className="h-4 w-4" />
                      )}
                    </span>
                    <div>
                      <p className="text-xs font-bold text-[#111827]">{item.title}</p>
                      <p className="text-[11px] text-[#667085]">{item.detail}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                        item.count > 0
                          ? item.severity === 'critical'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {item.count}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#667085]" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* J. State Performance & Governance Matrix (with pagination + column visibility + progress bar) */}
      {!collapsedWidgets.matrix ? (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-base font-bold text-[#111827]">
                State Performance & Governance Matrix
              </h2>
              <p className="text-xs text-[#667085]">
                Verified Indian territories, SLA compliance bars, and revenue contribution
              </p>
            </div>
            <div className="relative flex flex-wrap items-center gap-2">
              <input
                value={stateSearch}
                onChange={(e) => {
                  setStateSearch(e.target.value);
                  setMatrixPage(1);
                }}
                placeholder="Search state or code..."
                className="h-9 rounded-xl border border-[#E5E7EB] bg-[#F6F8FA] px-3 text-xs"
              />
              <button
                type="button"
                onClick={() => setShowColsMenu((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E7EB] px-3 text-xs font-semibold text-[#344054] hover:border-[#FFCC00]"
              >
                <Columns3 className="h-3.5 w-3.5" />
                Columns
              </button>
              {showColsMenu ? (
                <div className="absolute right-0 top-11 z-20 w-48 rounded-xl border border-[#E5E7EB] bg-white p-2 shadow-lg text-xs">
                  {(
                    [
                      ['admin', 'State Admin'],
                      ['coverage', 'Cities & PINs'],
                      ['network', 'Labs & Agents'],
                      ['bookings', 'Bookings'],
                      ['revenue', 'GBV & Net Revenue'],
                      ['sla', 'SLA Compliance'],
                    ] as const
                  ).map(([key, lbl]) => (
                    <label
                      key={key}
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-[#F6F8FA]"
                    >
                      <input
                        type="checkbox"
                        checked={visibleCols[key]}
                        onChange={() => setVisibleCols((c) => ({ ...c, [key]: !c[key] }))}
                      />
                      <span>{lbl}</span>
                    </label>
                  ))}
                </div>
              ) : null}
              <button
                type="button"
                onClick={() => onNavigate('super/states')}
                className="h-9 rounded-xl border border-[#E5E7EB] px-3 text-xs font-bold text-[#A16207] hover:border-[#FFCC00]"
              >
                Manage All States →
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="border-b border-[#E5E7EB] text-[11px] uppercase text-[#667085]">
                <tr>
                  <th className="py-2 pr-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSortCol('name');
                        setSortAsc((v) => (sortCol === 'name' ? !v : true));
                      }}
                      className="font-bold hover:text-[#111827]"
                    >
                      State ⇅
                    </button>
                  </th>
                  <th className="py-2 pr-3">Status</th>
                  {visibleCols.admin ? <th className="py-2 pr-3">State Admin(s)</th> : null}
                  {visibleCols.coverage ? <th className="py-2 pr-3">Cities / PINs</th> : null}
                  {visibleCols.network ? <th className="py-2 pr-3">Labs / Agents</th> : null}
                  {visibleCols.bookings ? (
                    <th className="py-2 pr-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSortCol('totalBookings');
                          setSortAsc((v) => (sortCol === 'totalBookings' ? !v : false));
                        }}
                        className="font-bold hover:text-[#111827]"
                      >
                        Bookings ⇅
                      </button>
                    </th>
                  ) : null}
                  {visibleCols.revenue ? (
                    <th className="py-2 pr-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSortCol('revenuePaise');
                          setSortAsc((v) => (sortCol === 'revenuePaise' ? !v : false));
                        }}
                        className="font-bold hover:text-[#111827]"
                      >
                        GBV / Net ⇅
                      </button>
                    </th>
                  ) : null}
                  {visibleCols.sla ? (
                    <th className="py-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSortCol('slaCompliancePct');
                          setSortAsc((v) => (sortCol === 'slaCompliancePct' ? !v : false));
                        }}
                        className="font-bold hover:text-[#111827]"
                      >
                        SLA Compliance ⇅
                      </button>
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {pagedStates.map((row) => (
                  <tr
                    key={row.code}
                    onClick={() => onNavigate(`super/states/${row.code}`)}
                    className="cursor-pointer hover:bg-[#FFFDF5]"
                  >
                    <td className="py-2.5 pr-3 font-bold text-[#111827]">
                      {row.name}{' '}
                      <span className="rounded bg-[#F6F8FA] px-1.5 py-0.5 text-[10px] font-bold text-[#667085]">
                        {row.code}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                          formatLifecycleStatus(row.operationalStatus).badgeClass
                        }`}
                      >
                        {formatLifecycleStatus(row.operationalStatus).label}
                      </span>
                    </td>
                    {visibleCols.admin ? (
                      <td className="py-2.5 pr-3 text-[#475467]">
                        {row.assignedStateAdmins.length > 0
                          ? row.assignedStateAdmins.map((a) => a.fullName).join(', ')
                          : 'Unassigned'}
                      </td>
                    ) : null}
                    {visibleCols.coverage ? (
                      <td className="py-2.5 pr-3">
                        {row.activeCities} cities • {row.serviceablePincodes} PINs
                      </td>
                    ) : null}
                    {visibleCols.network ? (
                      <td className="py-2.5 pr-3">
                        {row.activeLabs} labs • {row.activeAgents} agents
                      </td>
                    ) : null}
                    {visibleCols.bookings ? (
                      <td className="py-2.5 pr-3 font-bold">
                        {row.totalBookings}{' '}
                        <span className="font-normal text-[#667085]">
                          ({row.completedBookings} completed)
                        </span>
                      </td>
                    ) : null}
                    {visibleCols.revenue ? (
                      <td className="py-2.5 pr-3">
                        <strong>{formatInr(row.revenuePaise)}</strong>
                        <span className="block text-[10px] text-[#16A34A]">
                          Net ~{formatInr(row.operatingContributionPaise)}
                        </span>
                      </td>
                    ) : null}
                    {visibleCols.sla ? (
                      <td className="py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-20 overflow-hidden rounded-full bg-[#F1F5F9]">
                            <div
                              className={`h-full rounded-full ${
                                row.slaCompliancePct >= 95
                                  ? 'bg-[#16A34A]'
                                  : row.slaCompliancePct >= 85
                                    ? 'bg-[#D97706]'
                                    : 'bg-[#DC2626]'
                              }`}
                              style={{ width: `${Math.min(100, row.slaCompliancePct)}%` }}
                            />
                          </div>
                          <span className="font-bold text-[#111827]">{row.slaCompliancePct}%</span>
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-[#F1F5F9] pt-3 text-xs text-[#667085]">
            <span>
              Showing {pagedStates.length} of {sortedStates.length} states
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={matrixPage <= 1}
                onClick={() => setMatrixPage((p) => Math.max(1, p - 1))}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E5E7EB] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="px-2 font-semibold text-[#111827]">
                {matrixPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={matrixPage >= totalPages}
                onClick={() => setMatrixPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E5E7EB] disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Network Lab Leaderboard */}
      {!collapsedWidgets.network ? (
        <LabPerformanceTable onManageCatalogue={() => onNavigate('tests')} />
      ) : null}

      {/* K. SLA Breach Panel + Compact Top Labs & Recent Activity Feed */}
      {!collapsedWidgets.action ? (
        <div className="space-y-5">
          <SLABreachPanel />

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-5">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-base font-bold text-[#111827]">
                  Top Partner Laboratories
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('super/approvals')}
                  className="text-xs font-bold text-[#A16207] hover:underline"
                >
                  Lab Network →
                </button>
              </div>
              <div className="mt-4 space-y-2.5">
                {(dashMeta?.topLabs ?? []).slice(0, 5).map((lab) => (
                  <div
                    key={lab._id}
                    className="flex items-center justify-between rounded-xl border border-[#E5E7EB] p-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF4C2] text-[#A16207]">
                        <FlaskConical className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-xs font-bold text-[#111827]">{lab.name}</p>
                        <p className="text-[11px] text-[#667085]">
                          {lab.city} • {lab.reportTurnaroundHours}h TAT
                        </p>
                      </div>
                    </div>
                    <EnterpriseBadge tone="success">
                      {lab.rating ? `${lab.rating.toFixed(1)} ★` : 'Verified'}
                    </EnterpriseBadge>
                  </div>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-7">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-base font-bold text-[#111827]">
                  Recent Governance & Audit Activity
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('super/audit-logs')}
                  className="text-xs font-bold text-[#A16207] hover:underline"
                >
                  Audit Logs →
                </button>
              </div>
              <div className="mt-4 space-y-2">
                {(dashMeta?.recentAudit ?? []).slice(0, 6).map((ev) => (
                  <div
                    key={ev._id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-[#F1F5F9] bg-[#F6F8FA] px-3 py-2.5 text-xs"
                  >
                    <div className="flex items-start gap-2.5">
                      <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#A16207]" />
                      <div>
                        <p className="font-semibold text-[#111827]">
                          {formatLifecycleStatus(ev.action).label}
                        </p>
                        <p className="text-[11px] text-[#475467]">{ev.summary}</p>
                        <p className="mt-0.5 text-[10px] text-[#667085]">
                          {ev.actorEmail}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        ev.result === 'SUCCESS'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-rose-200 bg-rose-50 text-rose-700'
                      }`}
                    >
                      {ev.result === 'SUCCESS' ? 'Success' : 'Denied'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
