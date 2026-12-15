import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Building2,
  CalendarCheck,
  Download,
  FileCheck2,
  Globe2,
  IndianRupee,
  ShieldAlert,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EnterpriseBadge, KpiCard } from '@pathline/shared-ui';
import { superAdminApi } from '../services/superAdminApi';
import { SLABreachPanel } from '../components/controlTower/SLABreachPanel';
import { LabPerformanceTable } from '../components/controlTower/LabPerformanceTable';

function formatInr(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(paise / 100));
}

const DATE_PRESETS = [
  { key: '30d', label: 'Last 30 Days' },
  { key: '7d', label: 'Last 7 Days' },
  { key: 'today', label: 'Today' },
  { key: 'this_month', label: 'This Month' },
  { key: 'fy', label: 'Financial Year' },
  { key: 'custom', label: 'Custom' },
] as const;

export const SuperAdminDashboardPage: React.FC<{ onNavigate: (key: string) => void }> = ({
  onNavigate,
}) => {
  const [preset, setPreset] = useState<string>('30d');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [selectedState, setSelectedState] = useState<string>('ALL');
  const [bookingStatus, setBookingStatus] = useState<string>('ALL');

  const { data: dashData, isLoading, isError, refetch } = useQuery({
    queryKey: ['super-admin', 'dashboard'],
    queryFn: () => superAdminApi.getDashboard(),
  });

  const { data: statesList = [] } = useQuery({
    queryKey: ['super-admin', 'states'],
    queryFn: () => superAdminApi.getStates(),
  });

  const { data: analytics } = useQuery({
    queryKey: ['super-admin', 'analytics', preset, fromDate, toDate, selectedState, bookingStatus],
    queryFn: () =>
      superAdminApi.getAnalytics({
        preset,
        from: preset === 'custom' ? fromDate : undefined,
        to: preset === 'custom' ? toDate : undefined,
        state: selectedState,
        bookingStatus,
      }),
  });

  const { data: tower } = useQuery({
    queryKey: ['super-admin', 'control-tower', selectedState],
    queryFn: () => superAdminApi.getControlTower(selectedState),
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-32 animate-pulse rounded-xl border border-[#E4E7EC] bg-white" />
        ))}
      </div>
    );
  }

  if (isError || !dashData) {
    return (
      <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-6 text-sm text-[#DC2626]">
        Unable to load Platform Overview.{' '}
        <button type="button" onClick={() => void refetch()} className="font-bold underline">
          Retry
        </button>
      </div>
    );
  }

  const { kpis, topLabs, recentAudit } = dashData;
  const summary = analytics?.summary;
  const bookingsDelta = summary?.comparison?.bookingsDeltaPct;
  const revenueDelta = summary?.comparison?.revenueDeltaPct;

  const deltaLabel = (pct: number | null | undefined, fallback: string) => {
    if (pct === null || pct === undefined) return fallback;
    const sign = pct > 0 ? '+' : '';
    return `${sign}${pct}% vs previous period`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full bg-[#FFF4C2] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#A16207]">
            Company Owner Console
          </span>
          <h1 className="mt-1 font-heading text-2xl font-bold text-[#101828]">
            Super Admin Executive Control Tower
          </h1>
          <p className="text-xs text-[#667085]">
            Multi-state diagnostics operations, SLA governance, laboratory financials, and partner compliance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Date preset"
            value={preset}
            onChange={(e) => setPreset(e.target.value)}
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-medium text-[#101828]"
          >
            {DATE_PRESETS.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>
          {preset === 'custom' ? (
            <>
              <input
                type="date"
                aria-label="From date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-9 rounded-xl border border-[#E4E7EC] px-2.5 text-xs"
              />
              <input
                type="date"
                aria-label="To date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-9 rounded-xl border border-[#E4E7EC] px-2.5 text-xs"
              />
            </>
          ) : null}
          <select
            aria-label="Filter by state"
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-medium text-[#101828]"
          >
            <option value="ALL">All States ({statesList.length})</option>
            {statesList.map((st) => (
              <option key={st.code} value={st.name}>
                {st.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by booking status"
            value={bookingStatus}
            onChange={(e) => setBookingStatus(e.target.value)}
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-medium text-[#101828]"
          >
            <option value="ALL">All Statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="AGENT_ASSIGNED">Agent Assigned</option>
            <option value="SAMPLE_COLLECTED">Sample Collected</option>
            <option value="PROCESSING">Processing</option>
            <option value="REPORT_PUBLISHED">Report Published</option>
            <option value="COMPLETED">Completed</option>
          </select>
          <button
            type="button"
            onClick={() => void superAdminApi.exportCsv('bookings', selectedState)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FFCC00] px-3 text-xs font-bold text-[#101828] hover:bg-[#EAB308]"
          >
            <Download className="h-3.5 w-3.5" />
            Export Bookings
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('bookings')}
          className="text-left transition-transform hover:-translate-y-0.5"
        >
          <KpiCard
            label="Bookings in Scope"
            value={summary ? summary.totalBookings : kpis.totalBookings}
            hint={deltaLabel(bookingsDelta, `${summary?.completionRatePct ?? 0}% completion rate`)}
            icon={CalendarCheck}
            tone="yellow"
          />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('super/finance')}
          className="text-left transition-transform hover:-translate-y-0.5"
        >
          <KpiCard
            label="Gross Booking Value"
            value={formatInr(summary ? summary.grossRevenuePaise : kpis.grossBookingValuePaise)}
            hint={deltaLabel(revenueDelta, `Commission ${formatInr(kpis.netPlatformRevenuePaise)}`)}
            icon={IndianRupee}
            tone="success"
          />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('super/states')}
          className="text-left transition-transform hover:-translate-y-0.5"
        >
          <KpiCard
            label="Active States & Cities"
            value={`${statesList.filter((s) => s.operationalStatus === 'ACTIVE').length} / ${kpis.serviceableCities}`}
            hint={`${kpis.serviceablePincodes} serviceable PINs`}
            icon={Globe2}
            tone="info"
          />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('super/control-tower')}
          className="text-left transition-transform hover:-translate-y-0.5"
        >
          <KpiCard
            label="Open SLA Escalations"
            value={tower?.openEscalations.length ?? 0}
            hint={`${tower?.unassignedBookings.length ?? 0} unassigned dispatch`}
            icon={ShieldAlert}
            tone="warning"
          />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('labs')}
          className="text-left transition-transform hover:-translate-y-0.5"
        >
          <KpiCard
            label="Active Laboratories"
            value={kpis.activeLabs}
            hint={`${kpis.pendingLabApprovals} pending approval`}
            icon={Building2}
            tone="success"
          />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('agents')}
          className="text-left transition-transform hover:-translate-y-0.5"
        >
          <KpiCard
            label="Active Collection Partners"
            value={kpis.activeAgents}
            hint={`${kpis.pendingAgentApprovals} pending verification`}
            icon={Users}
            tone="info"
          />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('reports')}
          className="text-left transition-transform hover:-translate-y-0.5"
        >
          <KpiCard
            label="Published Reports"
            value={summary?.publishedReportsCount ?? 0}
            hint={`${tower?.delayedReports.length ?? 0} delayed TAT`}
            icon={FileCheck2}
            tone="yellow"
          />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('super/analytics')}
          className="text-left transition-transform hover:-translate-y-0.5"
        >
          <KpiCard
            label="Net Platform Share"
            value={formatInr(kpis.netPlatformRevenuePaise)}
            hint={`${recentAudit.length} recent governance events`}
            icon={TrendingUp}
            tone="success"
          />
        </button>
      </div>

      <SLABreachPanel />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading text-base font-bold text-[#101828]">
                Daily Booking & Completion Trend
              </h2>
              <p className="text-xs text-[#667085]">Live booking trajectory across selected scope</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('super/analytics')}
              className="text-xs font-bold text-[#A16207] hover:underline"
            >
              Full Analytics →
            </button>
          </div>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.trends ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="bookings" name="Bookings" fill="#FFCC00" radius={[6, 6, 0, 0]} />
                <Bar dataKey="completed" name="Completed" fill="#101828" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-bold text-[#101828]">
              State Revenue Contribution
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('super/states')}
              className="text-xs font-bold text-[#A16207] hover:underline"
            >
              Manage States →
            </button>
          </div>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.stateContribution ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="state" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(val, name) =>
                    name === 'revenuePaise' && typeof val === 'number' ? formatInr(val) : String(val ?? '')
                  }
                />
                <Bar dataKey="bookings" name="Bookings" fill="#101828" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-heading text-base font-bold text-[#101828]">
              State Performance & Governance Matrix
            </h2>
            <p className="text-xs text-[#667085]">Click any state row to inspect cities, State Admins, labs, and settlements</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('super/states')}
            className="text-xs font-bold text-[#A16207] hover:underline"
          >
            All States →
          </button>
        </div>
        <table className="mt-4 w-full min-w-[760px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="py-2 pr-3">State</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 pr-3">State Admin(s)</th>
              <th className="py-2 pr-3">Labs / Agents</th>
              <th className="py-2 pr-3">Bookings</th>
              <th className="py-2 pr-3">Revenue</th>
              <th className="py-2">SLA Compliance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {statesList.slice(0, 8).map((row) => (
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
                  {row.activeLabs} labs • {row.activeAgents} agents
                </td>
                <td className="py-2.5 pr-3 font-semibold">{row.totalBookings}</td>
                <td className="py-2.5 pr-3 font-semibold">{formatInr(row.revenuePaise)}</td>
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

      <LabPerformanceTable onManageCatalogue={() => onNavigate('tests')} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-bold text-[#101828]">
              Top Partner Laboratories
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('super/approvals')}
              className="text-xs font-bold text-[#A16207] hover:underline"
            >
              Approvals →
            </button>
          </div>
          <div className="mt-4 space-y-3">
            {topLabs.map((lab) => (
              <div
                key={lab._id}
                className="flex items-center justify-between rounded-xl border border-[#E4E7EC] p-3"
              >
                <div>
                  <p className="text-xs font-bold text-[#101828]">{lab.name}</p>
                  <p className="text-[11px] text-[#667085]">
                    {lab.city} • {lab.reportTurnaroundHours}h avg TAT
                  </p>
                </div>
                <EnterpriseBadge tone="success">
                  {lab.rating ? `${lab.rating.toFixed(1)} ★` : 'Approved'}
                </EnterpriseBadge>
              </div>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-bold text-[#101828]">
              Recent Immutable Audit Events
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('super/audit-logs')}
              className="text-xs font-bold text-[#A16207] hover:underline"
            >
              Full Audit Log →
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
              {recentAudit.slice(0, 8).map((ev) => (
                <tr key={ev._id}>
                  <td className="py-2.5 pr-3 font-medium text-[#101828]">
                    <div className="flex items-center gap-1.5">
                      <Activity className="h-3.5 w-3.5 text-[#A16207]" />
                      {ev.actorEmail}
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[11px]">{ev.action}</td>
                  <td className="py-2.5 pr-3 text-[#475467]">{ev.summary}</td>
                  <td className="py-2.5">
                    <EnterpriseBadge tone={ev.result === 'ALLOWED' ? 'success' : 'error'}>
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
  );
};
