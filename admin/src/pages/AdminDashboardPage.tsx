import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Building2,
  CalendarCheck,
  Clock,
  Download,
  FileText,
  FlaskConical,
  IndianRupee,
  RefreshCw,
  ShieldAlert,
  Truck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EnterpriseBadge, KpiCard } from '@pathline/shared-ui';
import { adminApi } from '../services/adminApi';
import { useAdminAuthStore } from '../stores/adminAuthStore';
import { SLABreachPanel } from '../components/controlTower/SLABreachPanel';
import { LabPerformanceTable } from '../components/controlTower/LabPerformanceTable';

const STATUS_COLORS = ['#FFCC00', '#2563EB', '#15803D', '#7C3AED', '#D97706', '#DC2626'];

function formatInr(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(paise / 100));
}

export const AdminDashboardPage: React.FC<{ onNavigate: (key: string) => void }> = ({
  onNavigate,
}) => {
  const { user, selectedStateFilter, selectedCityFilter, setRegionFilter } = useAdminAuthStore();
  const isSuperAdmin = user?.portalScope === 'super-admin';
  const assignedState = isSuperAdmin
    ? selectedStateFilter !== 'ALL'
      ? selectedStateFilter
      : 'All States'
    : user?.assignedStates[0] ?? 'Assigned State';

  const { data: territories } = useQuery({
    queryKey: ['admin', 'territories', selectedStateFilter],
    queryFn: () => adminApi.getTerritories(),
  });

  const { data: controlTower } = useQuery({
    queryKey: ['admin', 'control-tower', selectedStateFilter],
    queryFn: () => adminApi.getControlTower(),
  });

  const { data: stateAnalytics } = useQuery({
    queryKey: ['admin', 'state-analytics', selectedStateFilter, selectedCityFilter],
    queryFn: () => adminApi.getStateAnalytics(),
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'dashboard', selectedStateFilter, selectedCityFilter],
    queryFn: () => adminApi.getDashboard(),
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

  if (isError || !data) {
    return (
      <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-6 text-sm text-[#DC2626]">
        Unable to load State Operations Overview.{' '}
        <button type="button" onClick={() => void refetch()} className="font-bold underline">
          Retry
        </button>
      </div>
    );
  }

  const { kpis, statusDistribution, recentBookings } = data;
  const cityPerformance = stateAnalytics?.cityDistribution ?? [];
  const availableCities = territories?.cities ?? [];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full bg-[#FFF4C2] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#A16207]">
            {isSuperAdmin ? 'Regional Drill-Down' : `State Operations — ${assignedState}`}
          </span>
          <h1 className="mt-1 font-heading text-2xl font-bold text-[#101828]">
            {isSuperAdmin ? 'Regional Operations Dashboard' : `State Operations Dashboard — ${assignedState}`}
          </h1>
          <p className="text-xs text-[#667085]">
            Live SLA control tower, city bookings, partner dispatch, laboratory TAT, and sample custody in {assignedState}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by city"
            value={selectedCityFilter}
            onChange={(e) =>
              setRegionFilter(
                isSuperAdmin ? selectedStateFilter : user?.assignedStates[0] ?? 'ALL',
                e.target.value,
              )
            }
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-medium text-[#101828]"
          >
            <option value="ALL">All Cities in {assignedState}</option>
            {availableCities.map((c) => (
              <option key={c._id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void adminApi.exportStateCsv('bookings')}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FFCC00] px-3 text-xs font-bold text-[#101828] hover:bg-[#EAB308]"
          >
            <Download className="h-3.5 w-3.5" />
            Export Bookings
          </button>
        </div>
      </div>

      {/* 1. Operational SLA Control Tower Strip */}
      <SLABreachPanel />

      {/* 2. Top 8 State KPIs (Clickable Drill-Downs) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button type="button" onClick={() => onNavigate('bookings')} className="text-left transition-transform hover:-translate-y-0.5">
          <KpiCard label="Total Bookings" value={kpis.totalBookings} hint={`${kpis.completedBookings} completed`} icon={CalendarCheck} tone="yellow" />
        </button>
        <button type="button" onClick={() => onNavigate('finance')} className="text-left transition-transform hover:-translate-y-0.5">
          <KpiCard label="Authorized Revenue" value={formatInr(kpis.authorizedRevenuePaise)} icon={IndianRupee} tone="success" />
        </button>
        <button type="button" onClick={() => onNavigate('labs')} className="text-left transition-transform hover:-translate-y-0.5">
          <KpiCard label="Active Labs" value={kpis.activeLabs} icon={Building2} tone="info" />
        </button>
        <button type="button" onClick={() => onNavigate('agents')} className="text-left transition-transform hover:-translate-y-0.5">
          <KpiCard
            label="Online Collection Partners"
            value={kpis.onlineAgents}
            hint={`${kpis.activeCollections} active visits`}
            icon={Users}
            tone="warning"
          />
        </button>
        <button type="button" onClick={() => onNavigate('bookings')} className="text-left transition-transform hover:-translate-y-0.5">
          <KpiCard label="Pending Assignment" value={kpis.pendingAssignments} icon={Clock} tone="warning" />
        </button>
        <button type="button" onClick={() => onNavigate('samples')} className="text-left transition-transform hover:-translate-y-0.5">
          <KpiCard label="Samples in Transit" value={kpis.inTransit} icon={FlaskConical} tone="info" />
        </button>
        <button type="button" onClick={() => onNavigate('reports')} className="text-left transition-transform hover:-translate-y-0.5">
          <KpiCard label="Pending Reports" value={kpis.pendingReports} icon={FileText} tone="yellow" />
        </button>
        <button type="button" onClick={() => onNavigate('control-tower')} className="text-left transition-transform hover:-translate-y-0.5">
          <KpiCard
            label="Open SLA Escalations"
            value={controlTower?.openEscalations.length ?? kpis.slaBreachCount}
            hint={`${controlTower?.failedCollections.length ?? 0} failed collections`}
            icon={ShieldAlert}
            tone="warning"
          />
        </button>
      </div>

      {/* 2B. Today's Action Queue */}
      <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-heading text-base font-bold text-[#101828]">Today&apos;s Operations Queue</h2>
            <p className="text-xs text-[#667085]">Live exceptions requiring immediate State Admin attention</p>
          </div>
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EC] px-2.5 py-1.5 text-xs font-semibold hover:border-[#FFCC00]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Queue
          </button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 text-xs">
          <button
            type="button"
            onClick={() => onNavigate('bookings')}
            className="rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] p-3 text-left hover:border-[#FFCC00]"
          >
            <p className="text-[#667085]">Awaiting Dispatch</p>
            <p className="mt-1 font-heading text-lg font-extrabold text-[#101828]">
              {controlTower?.unassignedBookings.length ?? kpis.pendingAssignments}
            </p>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('control-tower')}
            className="rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] p-3 text-left hover:border-[#FFCC00]"
          >
            <p className="text-[#667085]">Failed Collections</p>
            <p className="mt-1 font-heading text-lg font-extrabold text-[#DC2626]">
              {controlTower?.failedCollections.length ?? 0}
            </p>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] p-3 text-left hover:border-[#FFCC00]"
          >
            <p className="text-[#667085]">Delayed Reports</p>
            <p className="mt-1 font-heading text-lg font-extrabold text-[#D97706]">
              {controlTower?.delayedReports.length ?? 0}
            </p>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('territories')}
            className="rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] p-3 text-left hover:border-[#FFCC00]"
          >
            <p className="text-[#667085]">Active Cities / PINs</p>
            <p className="mt-1 font-heading text-lg font-extrabold text-[#101828]">
              {territories?.cities.length ?? 0} / {territories?.areas.length ?? 0}
            </p>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('escalations')}
            className="rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] p-3 text-left hover:border-[#FFCC00]"
          >
            <p className="text-[#667085]">SLA Breaches / Escalations</p>
            <p className="mt-1 font-heading text-lg font-extrabold text-[#101828]">
              {kpis.slaBreachCount} / {controlTower?.openEscalations.length ?? 0}
            </p>
          </button>
        </div>
      </div>

      {/* 3. Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading text-base font-bold text-[#101828]">
                City Performance — {assignedState}
              </h2>
              <p className="text-xs text-[#667085]">Booking distribution across serviceable cities</p>
            </div>
            <Truck className="h-4 w-4 text-[#A16207]" />
          </div>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cityPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="city" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="bookings" fill="#FFCC00" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-5">
          <h2 className="font-heading text-base font-bold text-[#101828]">
            Status Distribution
          </h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusDistribution}
                  dataKey="count"
                  nameKey="status"
                  innerRadius={52}
                  outerRadius={84}
                  paddingAngle={3}
                >
                  {statusDistribution.map((entry, idx) => (
                    <Cell key={entry.status} fill={STATUS_COLORS[idx % STATUS_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 4. Partner Laboratory Sales & Performance */}
      <LabPerformanceTable onManageCatalogue={() => onNavigate('tests')} />

      {/* 5. Operational Alerts + Recent Bookings */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-4">
          <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[#101828]">
            <AlertTriangle className="h-4 w-4 text-[#D97706]" />
            Operational Alerts
          </h2>
          <div className="mt-4 space-y-3">
            {kpis.pendingAssignments > 0 ? (
              <div className="rounded-xl border border-[#FDE68A] bg-[#FFF9E5] p-3.5">
                <p className="text-xs font-bold text-[#A16207]">
                  {kpis.pendingAssignments} booking(s) awaiting agent assignment
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('bookings')}
                  className="mt-1.5 text-xs font-semibold text-[#101828] underline"
                >
                  Open Dispatch Queue →
                </button>
              </div>
            ) : null}
            {kpis.pendingReports > 0 ? (
              <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3.5">
                <p className="text-xs font-bold text-[#2563EB]">
                  {kpis.pendingReports} report(s) in clinical review / processing
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('reports')}
                  className="mt-1.5 text-xs font-semibold text-[#101828] underline"
                >
                  Monitor Report Queue →
                </button>
              </div>
            ) : null}
            <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3.5 text-xs text-[#667085]">
              <Activity className="mb-1 h-4 w-4 text-[#15803D]" />
              Report contents are restricted; only operational metadata is visible to State Admin users.
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-8">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-bold text-[#101828]">
              Recent Bookings in {assignedState}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('bookings')}
              className="text-xs font-bold text-[#A16207] hover:underline"
            >
              View All →
            </button>
          </div>
          <table className="mt-4 w-full min-w-[600px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="py-2.5 pr-3">Booking ID</th>
                <th className="py-2.5 pr-3">Customer</th>
                <th className="py-2.5 pr-3">Laboratory</th>
                <th className="py-2.5 pr-3">Agent</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {recentBookings.map((b) => (
                <tr key={b._id} className="hover:bg-[#F8FAFC]">
                  <td className="py-3 pr-3 font-bold text-[#101828]">{b.bookingNumber}</td>
                  <td className="py-3 pr-3">{b.customerName}</td>
                  <td className="py-3 pr-3">{b.laboratoryName}</td>
                  <td className="py-3 pr-3">{b.assignedAgentName ?? 'Unassigned'}</td>
                  <td className="py-3 pr-3">
                    <EnterpriseBadge tone="yellow">{b.status.replace(/_/g, ' ')}</EnterpriseBadge>
                  </td>
                  <td className="py-3 text-right font-bold tabular-nums text-[#101828]">
                    {formatInr(b.totalPaise)}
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
