import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  FileCheck2,
  FlaskConical,
  IndianRupee,
  Microscope,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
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
import { labApi } from '../services/labApi';
import { useLabAuthStore } from '../stores/labAuthStore';
import type { LabNavTab } from '../components/layout/LabShell';
import {
  canRoleAccessLabSection,
  formatInr,
  formatIstDateTime,
  formatLabStatus,
} from '../utils/labFormatters';

interface LabDashboardPageProps {
  onNavigate: (tab: LabNavTab) => void;
}

const DATE_PRESETS = [
  { key: 'all', label: 'All Time' },
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: 'Last 7 Days' },
  { key: '30d', label: 'Last 30 Days' },
  { key: 'this_month', label: 'This Month' },
  { key: 'custom', label: 'Custom Range' },
] as const;

const STAGE_STYLES: Record<string, string> = {
  amber: 'border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]',
  teal: 'border-[#99F6E4] bg-[#F0FDFA] text-[#0D9488]',
  blue: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB]',
  purple: 'border-[#E9D5FF] bg-[#FAF5FF] text-[#7C3AED]',
  green: 'border-[#BBF7D0] bg-[#F0FDF4] text-[#16A34A]',
};

export const LabDashboardPage: React.FC<LabDashboardPageProps> = ({ onNavigate }) => {
  const { staff } = useLabAuthStore();
  const [preset, setPreset] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const { data: overview, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['lab', 'overview', preset, fromDate, toDate, granularity],
    queryFn: () =>
      labApi.getOverview({
        preset,
        from: preset === 'custom' ? fromDate : undefined,
        to: preset === 'custom' ? toDate : undefined,
        granularity,
      }),
    refetchInterval: 45_000,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-2xl border border-[#E5E7EB] bg-white" />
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
        <p className="font-bold">Failed to load Laboratory Overview telemetry.</p>
        <p className="mt-1 text-xs">
          Verify your laboratory authorization session or network connectivity. Zeros are not substituted when requests fail.
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-3 rounded-xl bg-[#DC2626] px-4 py-2 text-xs font-bold text-white"
        >
          Retry Sync
        </button>
      </div>
    );
  }

  const { meta, kpis, workflowStages, charts, performance, attention, financialSummary, recentActivity } =
    overview;
  const role = staff?.role ?? meta.role;

  const settlementPct =
    financialSummary.authorized && financialSummary.netEarningsPaise > 0
      ? Math.min(100, Math.round((financialSummary.settledPaise / financialSummary.netEarningsPaise) * 100))
      : 0;

  return (
    <div className="space-y-5">
      {/* A. Dashboard Header */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF4C2] px-2.5 py-0.5 text-[11px] font-bold text-[#A16207]">
                <ShieldCheck className="h-3 w-3" />
                {formatLabStatus(meta.verificationStatus).label}
              </span>
              <EnterpriseBadge tone={meta.operationalStatus === 'ACTIVE' ? 'success' : 'warning'}>
                {meta.operationalStatus === 'ACTIVE' ? 'Operational' : 'Paused'}
              </EnterpriseBadge>
              {meta.city ? (
                <span className="text-xs font-medium text-[#667085]">
                  {meta.city}
                  {meta.state ? `, ${meta.state}` : ''}
                </span>
              ) : null}
              <span className="text-[11px] text-[#667085]">
                • Synced {formatIstDateTime(meta.generatedAt)}
              </span>
            </div>
            <h1 className="mt-1.5 font-heading text-2xl font-extrabold text-[#101828]">
              {meta.laboratoryName}
            </h1>
            <p className="text-xs text-[#667085]">
              Signed in as <strong>{staff?.fullName}</strong> ({formatLabStatus(role).label}) •
              Reporting window: <strong>{meta.rangeLabel}</strong> (live queue counts remain real-time)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Reporting window"
              value={preset}
              onChange={(e) => setPreset(e.target.value)}
              className="h-9 rounded-xl border border-[#E5E7EB] bg-[#F6F8FA] px-3 text-xs font-semibold text-[#101828]"
            >
              {DATE_PRESETS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#101828] hover:border-[#FFCC00]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => onNavigate('worklist')}
              className="h-9 rounded-xl bg-[#FFCC00] px-3.5 text-xs font-bold text-[#101828] hover:bg-[#EAB308]"
            >
              View Worklist
            </button>
            {canRoleAccessLabSection(role, 'samples') ? (
              <button
                type="button"
                onClick={() => onNavigate('samples')}
                className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#101828] hover:border-[#FFCC00]"
              >
                Receive Sample
              </button>
            ) : null}
            {canRoleAccessLabSection(role, 'results') ? (
              <button
                type="button"
                onClick={() => onNavigate('results')}
                className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#101828] hover:border-[#FFCC00]"
              >
                Enter Results
              </button>
            ) : null}
            {canRoleAccessLabSection(role, 'approvals') ? (
              <button
                type="button"
                onClick={() => onNavigate('approvals')}
                className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#101828] hover:border-[#FFCC00]"
              >
                Review Reports
              </button>
            ) : null}
          </div>
        </div>

        {preset === 'custom' ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#F1F5F9] pt-3 text-xs">
            <span className="font-semibold text-[#667085]">Custom Date Window:</span>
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

      {/* B. Primary 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Incoming Bookings"
          value={kpis.incomingBookings}
          deltaText={`${kpis.liveIncomingBookings} awaiting lab acceptance`}
          deltaDirection={kpis.liveIncomingBookings > 0 ? 'up' : 'flat'}
          hint={`Reporting window: ${meta.rangeLabel}`}
          icon={ClipboardList}
          tone="yellow"
          onClick={() => onNavigate('bookings')}
        />
        <KpiCard
          label="Samples in Processing"
          value={kpis.samplesInProcessing}
          deltaText={`${kpis.samplesReceivedToday} received today`}
          deltaDirection="flat"
          hint={`${kpis.pendingResults} pending parameter result entry`}
          icon={FlaskConical}
          tone="info"
          onClick={() => onNavigate('samples')}
        />
        <KpiCard
          label="Reports Awaiting Approval"
          value={kpis.reportsAwaitingApproval}
          deltaText={
            kpis.criticalUnackCount > 0
              ? `${kpis.criticalUnackCount} critical unacknowledged`
              : `${kpis.overdueReportsCount} overdue reports`
          }
          deltaDirection={kpis.criticalUnackCount > 0 || kpis.overdueReportsCount > 0 ? 'down' : 'flat'}
          hint="Pending signatory clinical release"
          icon={ClipboardCheck}
          tone="purple"
          onClick={() => onNavigate('approvals')}
        />
        <KpiCard
          label="Published Reports"
          value={kpis.publishedReports}
          deltaText={`${kpis.slaCompliancePct}% SLA compliance`}
          deltaDirection={kpis.slaCompliancePct >= 95 ? 'up' : 'down'}
          hint={
            kpis.avgTatHours !== null
              ? `Avg report turnaround ${kpis.avgTatHours}h`
              : `Target TAT ${meta.reportTurnaroundHours}h`
          }
          icon={FileCheck2}
          tone="success"
          onClick={() => onNavigate('published')}
        />
      </div>

      {/* C. Compact Secondary Metrics Strip */}
      <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-sm sm:grid-cols-4 lg:grid-cols-7">
        {[
          { label: 'Received Today', val: kpis.samplesReceivedToday, tab: 'samples' as LabNavTab },
          { label: 'Pending Results', val: kpis.pendingResults, tab: 'results' as LabNavTab },
          { label: 'Overdue Reports', val: kpis.overdueReportsCount, tab: 'sla' as LabNavTab, warn: kpis.overdueReportsCount > 0 },
          { label: 'Rejected Samples', val: kpis.rejectedSamplesCount, tab: 'samples' as LabNavTab, warn: kpis.rejectedSamplesCount > 0 },
          { label: 'Avg Turnaround', val: kpis.avgTatHours !== null ? `${kpis.avgTatHours}h` : 'N/A', tab: 'analytics' as LabNavTab },
          { label: 'SLA Compliance', val: `${kpis.slaCompliancePct}%`, tab: 'sla' as LabNavTab },
          { label: 'Critical Alerts', val: kpis.criticalUnackCount, tab: 'quality' as LabNavTab, warn: kpis.criticalUnackCount > 0 },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onNavigate(item.tab)}
            className={`rounded-xl border px-3 py-2 text-left transition ${
              item.warn
                ? 'border-[#FECACA] bg-[#FEF2F2] hover:border-[#DC2626]'
                : 'border-transparent bg-[#F6F8FA] hover:border-[#FFCC00] hover:bg-[#FFFBEB]'
            }`}
          >
            <p className="text-[11px] font-medium text-[#667085]">{item.label}</p>
            <p className={`mt-0.5 text-base font-extrabold ${item.warn ? 'text-[#DC2626]' : 'text-[#101828]'}`}>
              {item.val}
            </p>
          </button>
        ))}
      </div>

      {/* D. Live Diagnostic Workflow */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-base font-bold text-[#101828]">
              Live Diagnostic Workflow Pipeline
            </h2>
            <p className="text-xs text-[#667085]">
              Real-time queue counts across the validated specimen-to-publication lifecycle
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('worklist')}
            className="text-xs font-bold text-[#A16207] hover:underline"
          >
            Open Live Worklist →
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-9">
          {workflowStages.map((stage) => (
            <button
              key={stage.key}
              type="button"
              onClick={() => onNavigate(stage.targetTab as LabNavTab)}
              className={`rounded-xl border p-3 text-left transition hover:shadow-sm ${
                STAGE_STYLES[stage.tone] ?? STAGE_STYLES.amber
              }`}
            >
              <p className="text-[10px] font-bold uppercase tracking-wider opacity-85">
                {stage.label}
              </p>
              <p className="mt-1.5 text-xl font-extrabold text-[#101828]">{stage.count}</p>
            </button>
          ))}
        </div>
      </div>

      {/* E & F. Laboratory Workload Bar Chart + Department Distribution Donut */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-base font-bold text-[#101828]">
                Laboratory Workload Trajectory
              </h2>
              <p className="text-xs text-[#667085]">
                Incoming bookings, samples received &amp; published reports
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-[#F6F8FA] p-1 text-[11px]">
              {(['daily', 'weekly', 'monthly'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGranularity(g)}
                  className={`rounded-lg px-2.5 py-1 font-semibold capitalize ${
                    granularity === g ? 'bg-[#111827] text-white' : 'text-[#667085]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 h-64">
            {charts.workloadSeries.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-[#E5E7EB] text-xs text-[#667085]">
                No workload activity recorded for {meta.rangeLabel}.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.workloadSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                  <XAxis dataKey="period" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="bookings" name="Incoming Bookings" fill="#FFCC00" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="samplesReceived" name="Samples Received" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="reportsPublished" name="Reports Published" fill="#16A34A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading text-base font-bold text-[#101828]">
                Department Distribution
              </h2>
              <p className="text-xs text-[#667085]">Configured active laboratory tests</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('catalogue')}
              className="text-xs font-bold text-[#A16207] hover:underline"
            >
              Catalogue →
            </button>
          </div>

          <div className="relative mt-2 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={
                    charts.departmentDistribution.length > 0
                      ? charts.departmentDistribution
                      : [{ name: 'No Tests Configured', count: 1, color: '#E5E7EB' }]
                  }
                  dataKey="count"
                  nameKey="name"
                  innerRadius={48}
                  outerRadius={74}
                  paddingAngle={2}
                >
                  {(charts.departmentDistribution.length > 0
                    ? charts.departmentDistribution
                    : [{ name: 'No Tests Configured', count: 1, color: '#E5E7EB' }]
                  ).map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-extrabold text-[#101828]">{charts.totalCatalogueTests}</span>
              <span className="text-[10px] font-semibold uppercase text-[#667085]">Tests</span>
            </div>
          </div>

          <div className="mt-2 space-y-1.5 text-xs">
            {charts.departmentDistribution.map((d) => (
              <div key={d.name} className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#334155]">
                  <i className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                  {d.name}
                </span>
                <strong className="text-[#101828]">{d.count}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* G & H. Performance Indicators + Requires Immediate Attention */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-5">
          <h2 className="font-heading text-base font-bold text-[#101828]">
            Clinical &amp; Operational Performance
          </h2>
          <p className="text-xs text-[#667085]">Live quality &amp; adherence benchmarks</p>

          <div className="mt-4 space-y-3 text-xs">
            {[
              { label: 'SLA Compliance Rate', val: performance.slaCompliancePct, suffix: '%' },
              { label: 'Booking Acceptance Rate', val: performance.acceptanceRatePct, suffix: '%' },
              { label: 'On-Time Report Publication', val: performance.onTimePublicationPct, suffix: '%' },
              { label: 'Sample Acceptance Rate', val: performance.sampleAcceptanceRatePct, suffix: '%' },
            ].map((bar) => (
              <div key={bar.label}>
                <div className="flex justify-between font-semibold text-[#101828]">
                  <span>{bar.label}</span>
                  <span>{bar.val !== null ? `${bar.val}${bar.suffix}` : 'Insufficient data'}</span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                  <div
                    className={`h-full rounded-full ${
                      (bar.val ?? 0) >= 90
                        ? 'bg-[#16A34A]'
                        : (bar.val ?? 0) >= 75
                          ? 'bg-[#D97706]'
                          : 'bg-[#2563EB]'
                    }`}
                    style={{ width: `${Math.min(100, bar.val ?? 0)}%` }}
                  />
                </div>
              </div>
            ))}

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="rounded-xl bg-[#F6F8FA] p-3">
                <p className="text-[11px] text-[#667085]">Avg Report TAT</p>
                <p className="mt-0.5 text-base font-extrabold text-[#101828]">
                  {performance.avgTatHours !== null ? `${performance.avgTatHours} hrs` : 'No published data'}
                </p>
              </div>
              <div className="rounded-xl bg-[#F6F8FA] p-3">
                <p className="text-[11px] text-[#667085]">Amendment Rate</p>
                <p className="mt-0.5 text-base font-extrabold text-[#101828]">
                  {performance.correctionRatePct !== null ? `${performance.correctionRatePct}%` : '0%'}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading text-base font-bold text-[#101828]">
                Requires Immediate Attention
              </h2>
              <p className="text-xs text-[#667085]">
                Clinical safety alerts &amp; SLA deadlines prioritized first
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {attention.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onNavigate(item.target as LabNavTab)}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition ${
                  item.count > 0 && item.severity === 'critical'
                    ? 'border-[#FECACA] bg-[#FEF2F2] hover:border-[#DC2626]'
                    : 'border-[#E5E7EB] bg-[#F6F8FA] hover:border-[#FFCC00] hover:bg-[#FFFBEB]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {item.severity === 'critical' ? (
                    <ShieldAlert className="h-4 w-4 shrink-0 text-[#DC2626]" />
                  ) : item.severity === 'warn' ? (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706]" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
                  )}
                  <span className="text-xs font-semibold text-[#101828]">{item.title}</span>
                </div>
                <span className="flex items-center gap-1.5 shrink-0">
                  <strong
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      item.count > 0 && item.severity === 'critical'
                        ? 'bg-[#DC2626] text-white'
                        : item.count > 0
                          ? 'bg-[#FEF3C7] text-[#D97706]'
                          : 'bg-[#DCFCE7] text-[#16A34A]'
                    }`}
                  >
                    {item.count}
                  </strong>
                  <ArrowRight className="h-3.5 w-3.5 text-[#667085]" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* I & J. Role-Restricted Financial Summary + Recent Activity Feed */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {financialSummary.authorized ? (
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-heading text-base font-bold text-[#101828]">
                  Laboratory Financial Summary
                </h2>
                <p className="text-xs text-[#667085]">Net payable after Pathline deductions</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('settlements')}
                className="text-xs font-bold text-[#A16207] hover:underline"
              >
                Ledger →
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#F6F8FA] p-3">
                <p className="text-[#667085]">Net Lab Earnings</p>
                <p className="mt-1 text-lg font-extrabold text-[#101828]">
                  {formatInr(financialSummary.netEarningsPaise)}
                </p>
              </div>
              <div className="rounded-xl bg-[#F0FDF4] p-3">
                <p className="text-[#16A34A]">Settled Amount</p>
                <p className="mt-1 text-lg font-extrabold text-[#16A34A]">
                  {formatInr(financialSummary.settledPaise)}
                </p>
              </div>
              <div className="rounded-xl bg-[#FFFBEB] p-3">
                <p className="text-[#D97706]">Outstanding Payable</p>
                <p className="mt-1 text-base font-extrabold text-[#D97706]">
                  {formatInr(financialSummary.outstandingPaise)}
                </p>
              </div>
              <div className="rounded-xl bg-[#F6F8FA] p-3">
                <p className="text-[#667085]">Platform Deductions</p>
                <p className="mt-1 text-base font-extrabold text-[#101828]">
                  {formatInr(financialSummary.deductionsPaise)}
                </p>
              </div>
            </div>

            <div className="mt-4 text-xs">
              <div className="flex justify-between font-semibold text-[#101828]">
                <span className="flex items-center gap-1">
                  <IndianRupee className="h-3.5 w-3.5 text-[#A16207]" />
                  Settlement Progress
                </span>
                <span>{settlementPct}% settled</span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                <div className="h-full rounded-full bg-[#16A34A]" style={{ width: `${settlementPct}%` }} />
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col justify-center rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-5">
            <div className="flex items-center gap-2 text-[#101828]">
              <Microscope className="h-5 w-5 text-[#2563EB]" />
              <h2 className="font-heading text-base font-bold">Role Focus: Clinical Operations</h2>
            </div>
            <p className="mt-2 text-xs text-[#667085]">
              Your account ({formatLabStatus(role).label}) prioritizes specimen verification, diagnostic processing, and clinical accuracy. Financial ledger records are restricted to authorized owners and finance personnel.
            </p>
          </div>
        )}

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-bold text-[#101828]">
              Recent Laboratory Activity
            </h2>
            <Activity className="h-4 w-4 text-[#A16207]" />
          </div>
          <div className="mt-3 space-y-2 max-h-64 overflow-y-auto text-xs">
            {recentActivity.length === 0 ? (
              <p className="py-6 text-center text-[#667085]">No recent laboratory events logged yet.</p>
            ) : (
              recentActivity.map((ev) => (
                <div
                  key={ev._id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[#F1F5F9] bg-[#F6F8FA] px-3 py-2"
                >
                  <div>
                    <p className="font-bold text-[#101828]">{formatLabStatus(ev.action).label}</p>
                    <p className="text-[11px] text-[#334155]">{ev.summary}</p>
                    <p className="text-[10px] text-[#667085]">
                      {ev.actorEmail} • {formatIstDateTime(ev.createdAt)}
                    </p>
                  </div>
                  <EnterpriseBadge tone={ev.result === 'SUCCESS' ? 'success' : 'error'}>
                    {ev.result === 'SUCCESS' ? 'Logged' : 'Denied'}
                  </EnterpriseBadge>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
