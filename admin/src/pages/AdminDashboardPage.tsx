import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Building2,
  CalendarCheck,
  Clock,
  FileText,
  FlaskConical,
  IndianRupee,
  RefreshCw,
  Truck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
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
  const { selectedStateFilter, selectedCityFilter } = useAdminAuthStore();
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
        Unable to load Operations Overview from backend.{' '}
        <button type="button" onClick={() => void refetch()} className="font-bold underline">
          Retry
        </button>
      </div>
    );
  }

  const { kpis, statusDistribution, recentBookings } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101828] sm:text-3xl">
            Pathline Diagnostics — Regional Control Tower
          </h1>
          <p className="mt-1 text-sm text-[#667085]">
            Manage diagnostic bookings, collection professionals, laboratories and operational
            performance across your assigned region.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-[#667085]">
            Updated {new Date(data.lastUpdated).toLocaleTimeString()}
          </span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3.5 py-2 text-xs font-semibold text-[#101828] hover:border-[#FFCC00]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* 1. Critical SLA Breach Alert Panel */}
      <SLABreachPanel />

      {/* 2. KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Bookings"
          value={kpis.totalBookings}
          hint="Within authorized regional scope"
          icon={CalendarCheck}
          tone="yellow"
        />
        <KpiCard
          label="Pending Assignments"
          value={kpis.pendingAssignments}
          hint="Requires phlebotomist dispatch"
          icon={Clock}
          tone="warning"
        />
        <KpiCard
          label="Active Collections"
          value={kpis.activeCollections}
          hint="En route or at customer doorstep"
          icon={Truck}
          tone="info"
        />
        <KpiCard
          label="Authorized Revenue"
          value={formatInr(kpis.authorizedRevenuePaise)}
          hint={`${kpis.completedBookings} completed bookings`}
          icon={IndianRupee}
          tone="success"
        />
        <KpiCard label="Samples in Transit" value={kpis.inTransit} icon={FlaskConical} tone="info" />
        <KpiCard label="Reports Pending" value={kpis.pendingReports} icon={FileText} tone="warning" />
        <KpiCard label="Active Laboratories" value={kpis.activeLabs} icon={Building2} tone="success" />
        <KpiCard label="Online Phlebotomists" value={kpis.onlineAgents} icon={Users} tone="yellow" />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-bold text-[#101828]">
              Bookings by Lifecycle Stage
            </h2>
            <EnterpriseBadge tone="yellow">Live MongoDB Aggregation</EnterpriseBadge>
          </div>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusDistribution}>
                <XAxis dataKey="status" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#FFCC00" radius={[6, 6, 0, 0]} />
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
              Report contents are restricted; only operational metadata is visible to Admin users.
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-8">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-bold text-[#101828]">Recent Bookings</h2>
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
