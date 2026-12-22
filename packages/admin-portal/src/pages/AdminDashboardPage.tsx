import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Building2,
  Calendar,
  CalendarCheck,
  Clock,
  Download,
  FileText,
  FlaskConical,
  History,
  IndianRupee,
  RefreshCw,
  ShieldAlert,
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
import { EnterpriseBadge } from '@pathline/shared-ui';
import { useAdminPortal } from '../context/AdminPortalContext.js';
import { SLABreachPanel } from '../components/controlTower/SLABreachPanel.js';
import { LabPerformanceTable } from '../components/controlTower/LabPerformanceTable.js';
import { formatInr, formatLifecycleStatus } from '../utils/formatters.js';

const STATUS_COLORS = ['#FFCC00', '#2563EB', '#15803D', '#7C3AED', '#D97706', '#DC2626'];

function toEnterpriseTone(
  tone: ReturnType<typeof formatLifecycleStatus>['tone'],
): 'yellow' | 'success' | 'warning' | 'error' | 'info' | 'neutral' {
  if (tone === 'danger') return 'error';
  if (tone === 'purple' || tone === 'teal') return 'info';
  return tone;
}

export const AdminDashboardPage: React.FC<{ onNavigate: (key: string) => void }> = ({
  onNavigate,
}) => {
  const { user, selectedStateFilter, selectedCityFilter, setRegionFilter, adminApi } =
    useAdminPortal();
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

  const labRoutingCards = useMemo(() => {
    const bookings = data?.recentBookings ?? [];
    const grouped = new Map<
      string,
      { labName: string; pincode: string; orders: number; itemsCount: number; revenuePaise: number }
    >();
    for (const b of bookings) {
      const key = b.laboratoryName || 'Pathline Partner Lab';
      const cur = grouped.get(key) ?? {
        labName: key,
        pincode: b.pincode || '—',
        orders: 0,
        itemsCount: 0,
        revenuePaise: 0,
      };
      cur.orders += 1;
      cur.itemsCount += b.testsSummary?.length || 1;
      cur.revenuePaise += b.totalPaise || 0;
      if (b.pincode && cur.pincode === '—') cur.pincode = b.pincode;
      grouped.set(key, cur);
    }
    return Array.from(grouped.values()).slice(0, 6);
  }, [data?.recentBookings]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl border border-[#E4E7EC] bg-white" />
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-6 text-sm text-[#DC2626]">
        Unable to load Diagnostics Control Tower.{' '}
        <button type="button" onClick={() => void refetch()} className="font-bold underline">
          Retry
        </button>
      </div>
    );
  }

  const { kpis, statusDistribution, recentBookings } = data;
  const trendData = stateAnalytics?.trends ?? [];
  const cityPerformance = stateAnalytics?.cityDistribution ?? [];
  const chartSeries =
    trendData.length > 0
      ? trendData.map((t) => ({ label: t.date, bookings: t.bookings }))
      : cityPerformance.map((c) => ({ label: c.city, bookings: c.bookings }));
  const availableCities = territories?.cities ?? [];

  const kpiCards = [
    {
      label: 'TOTAL ORDERS',
      value: kpis.totalBookings,
      sub: `${kpis.activeCollections} active collection(s)`,
      bg: 'bg-[#EFF6FF] border-[#BFDBFE]',
      text: 'text-[#1D4ED8]',
      iconBg: 'bg-white text-[#1D4ED8]',
      icon: CalendarCheck,
      target: 'bookings',
    },
    {
      label: 'COMPLETED ORDERS',
      value: kpis.completedBookings,
      sub: 'Delivered & processed',
      bg: 'bg-[#ECFDF5] border-[#A7F3D0]',
      text: 'text-[#047857]',
      iconBg: 'bg-white text-[#047857]',
      icon: Activity,
      target: 'bookings',
    },
    {
      label: 'PENDING ORDERS',
      value: kpis.pendingAssignments,
      sub: 'Awaiting phlebo / transit',
      bg: 'bg-[#FFFBEB] border-[#FDE68A]',
      text: 'text-[#B45309]',
      iconBg: 'bg-white text-[#D97706]',
      icon: Clock,
      target: 'bookings',
    },
    {
      label: 'FIELD PHLEBOS',
      value: kpis.onlineAgents,
      sub: 'Online field partners',
      bg: 'bg-[#F5F3FF] border-[#DDD6FE]',
      text: 'text-[#6D28D9]',
      iconBg: 'bg-white text-[#6D28D9]',
      icon: Users,
      target: 'agents',
    },
    {
      label: 'PARTNER LABS',
      value: kpis.activeLabs,
      sub: `${availableCities.length} active cities`,
      bg: 'bg-[#F0FDFA] border-[#99F6E4]',
      text: 'text-[#0F766E]',
      iconBg: 'bg-white text-[#0F766E]',
      icon: Building2,
      target: 'labs',
    },
    {
      label: 'TOTAL REVENUE',
      value: formatInr(kpis.authorizedRevenuePaise),
      sub: 'Authorized GMV',
      bg: 'bg-[#FFF1F2] border-[#FECDD3]',
      text: 'text-[#BE123C]',
      iconBg: 'bg-white text-[#BE123C]',
      icon: IndianRupee,
      target: 'finance',
    },
    {
      label: 'PENDING REPORTS',
      value: kpis.pendingReports,
      sub: 'Clinical QA & Vault',
      bg: 'bg-[#F0F9FF] border-[#BAE6FD]',
      text: 'text-[#0369A1]',
      iconBg: 'bg-white text-[#0369A1]',
      icon: FileText,
      target: 'reports',
    },
    {
      label: 'SLA ESCALATIONS',
      value: controlTower?.openEscalations.length ?? kpis.slaBreachCount,
      sub: `${controlTower?.failedCollections.length ?? 0} failed collections`,
      bg: 'bg-[#FEF2F2] border-[#FECACA]',
      text: 'text-[#B91C1C]',
      iconBg: 'bg-white text-[#DC2626]',
      icon: ShieldAlert,
      target: 'control-tower',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Control Tower Title Bar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full bg-[#FFF4C2] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#A16207]">
            {isSuperAdmin ? 'Control Tower • National' : 'Control Tower'}
          </span>
          <h1 className="mt-1 font-heading text-2xl font-extrabold text-[#101828]">
            Pathline Diagnostics Control Tower
          </h1>
          <p className="text-xs text-[#667085]">
            {isSuperAdmin
              ? `Marketplace aggregator overview: Tests, packages, technician dispatch & lab settlements in ${assignedState}`
              : 'Tests, packages, technician dispatch, and laboratory operations overview'}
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
            <option value="ALL">{isSuperAdmin ? `All Cities in ${assignedState}` : 'All Cities'}</option>
            {availableCities.map((c) => (
              <option key={c._id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onNavigate('activity-logs')}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-bold text-[#101828] hover:bg-[#F8FAFC]"
          >
            <History className="h-3.5 w-3.5 text-[#0F766E]" />
            All Activity Logs &amp; Audit Trail
          </button>
          <button
            type="button"
            onClick={() => void adminApi.exportStateCsv('bookings')}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FFCC00] px-3 text-xs font-bold text-[#101828] hover:bg-[#EAB308]"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* 1. Inline SLA Breach Panel */}
      <SLABreachPanel />

      {/* 2. Quroxa-Style Clickable KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.target)}
              className={`flex items-center justify-between rounded-2xl border p-4 text-left shadow-sm transition hover:-translate-y-0.5 ${card.bg}`}
            >
              <div>
                <p className={`text-[11px] font-extrabold tracking-wide ${card.text}`}>{card.label}</p>
                <p className={`mt-1 font-heading text-2xl font-extrabold tabular-nums ${card.text}`}>
                  {card.value}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-[#475467]">{card.sub}</p>
              </div>
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-xl border border-black/5 shadow-sm ${card.iconBg}`}
              >
                <Icon className="h-5 w-5" />
              </span>
            </button>
          );
        })}
      </div>

      {/* 3. Partner Laboratory Sales & Performance Breakdown */}
      <LabPerformanceTable onManageCatalogue={() => onNavigate('labs')} />

      {/* 4. Today's Lab-wise Diagnostic Orders & Routing */}
      <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[#101828]">
              <FlaskConical className="h-4 w-4 text-[#0284C7]" />
              Today&apos;s Lab-wise Diagnostic Orders &amp; Routing
            </h2>
            <p className="text-xs text-[#667085]">
              Real-time breakdown of patient samples and bookings routed to each partner processing lab
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1 text-[11px] font-bold text-[#1D4ED8]">
            <Calendar className="h-3 w-3" /> Live Today
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {labRoutingCards.length === 0 ? (
            <p className="col-span-full py-4 text-xs text-[#667085]">
              No active lab-routed bookings recorded in current filter.
            </p>
          ) : (
            labRoutingCards.map((item) => (
              <div
                key={item.labName}
                className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-heading text-xs font-extrabold uppercase text-[#101828]">
                    {item.labName}
                  </p>
                  <span className="rounded border border-[#E4E7EC] bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#475467]">
                    PIN {item.pincode}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
                    {item.orders} Orders
                  </span>
                  <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#047857]">
                    {item.itemsCount} Tests/Packages
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-[#E4E7EC] pt-2 text-xs">
                  <span className="text-[#667085]">Order Revenue:</span>
                  <span className="font-extrabold text-[#047857]">{formatInr(item.revenuePaise)}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 5. Today's Diagnostic Bookings & Patient Queue */}
      <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-base font-bold text-[#101828]">
              Today&apos;s Diagnostic Bookings &amp; Patient Queue
            </h2>
            <p className="text-xs text-[#667085]">
              Showing current queue and latest diagnostic orders ({recentBookings.length} visible)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refetch()}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EC] px-2.5 py-1.5 text-xs font-semibold hover:border-[#FFCC00]"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
            <button
              type="button"
              onClick={() => onNavigate('bookings')}
              className="rounded-lg bg-[#101828] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1D2939]"
            >
              View All Orders →
            </button>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3">Booking ID</th>
                <th className="p-3">Patient &amp; Contact</th>
                <th className="p-3">Slot &amp; PIN</th>
                <th className="p-3">Partner Lab</th>
                <th className="p-3">Phlebotomist</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Amount</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {recentBookings.map((b) => {
                const statusMeta = formatLifecycleStatus(b.status);
                return (
                  <tr key={b._id} className="hover:bg-[#FFF9E5]/40">
                    <td className="p-3 font-mono font-bold text-[#1D4ED8]">{b.bookingNumber}</td>
                    <td className="p-3">
                      <p className="font-bold text-[#101828]">{b.patientName || b.customerName}</p>
                      <p className="text-[11px] text-[#667085]">{b.customerPhoneMasked}</p>
                    </td>
                    <td className="p-3">
                      <p className="font-semibold text-[#344054]">{b.appointmentSlot}</p>
                      <p className="text-[11px] text-[#667085]">
                        PIN {b.pincode} • {b.city}
                      </p>
                    </td>
                    <td className="p-3 font-medium text-[#344054]">{b.laboratoryName}</td>
                    <td className="p-3">
                      {b.assignedAgentName ? (
                        <span className="font-semibold text-[#047857]">{b.assignedAgentName}</span>
                      ) : (
                        <span className="font-semibold text-[#B45309]">Unassigned</span>
                      )}
                    </td>
                    <td className="p-3">
                      <EnterpriseBadge tone={toEnterpriseTone(statusMeta.tone)}>
                        {statusMeta.label}
                      </EnterpriseBadge>
                    </td>
                    <td className="p-3 text-right font-bold tabular-nums text-[#101828]">
                      {formatInr(b.totalPaise)}
                    </td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => onNavigate('bookings')}
                        className="rounded-lg border border-[#E4E7EC] px-2.5 py-1 text-[11px] font-bold text-[#101828] hover:border-[#FFCC00] hover:bg-[#FFF9E5]"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 6. Charts: Revenue & Order Trends / City Breakdown + Status Donut */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading text-base font-bold text-[#101828]">
                {trendData.length > 0
                  ? '7-Day Order Flow & City Distribution'
                  : isSuperAdmin
                    ? `City Performance — ${assignedState}`
                    : 'City Performance'}
              </h2>
              <p className="text-xs text-[#667085]">
                Order throughput across active collection zones
              </p>
            </div>
          </div>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="bookings" fill="#FFCC00" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-5">
          <h2 className="font-heading text-base font-bold text-[#101828]">
            Order Status Distribution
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

      {/* 7. Exception Summary & Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-7">
          <h2 className="font-heading text-base font-bold text-[#101828]">
            Live Exception Summary
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('bookings')}
              className="rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] p-3 text-left hover:border-[#FFCC00]"
            >
              <p className="text-[#667085]">Unassigned</p>
              <p className="mt-1 font-heading text-lg font-extrabold text-[#101828]">
                {controlTower?.unassignedBookings.length ?? kpis.pendingAssignments}
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('control-tower')}
              className="rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] p-3 text-left hover:border-[#FFCC00]"
            >
              <p className="text-[#667085]">Failed Samples</p>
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
              <p className="text-[#667085]">Active PIN Zones</p>
              <p className="mt-1 font-heading text-lg font-extrabold text-[#101828]">
                {territories?.areas.length ?? 0}
              </p>
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-5">
          <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[#101828]">
            <AlertTriangle className="h-4 w-4 text-[#D97706]" />
            Operational Safeguards
          </h2>
          <div className="mt-3 space-y-2.5 text-xs">
            {kpis.pendingAssignments > 0 ? (
              <div className="rounded-xl border border-[#FDE68A] bg-[#FFF9E5] p-3">
                <p className="font-bold text-[#A16207]">
                  {kpis.pendingAssignments} booking(s) awaiting agent assignment
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('bookings')}
                  className="mt-1 font-semibold text-[#101828] underline"
                >
                  Open Dispatch Queue →
                </button>
              </div>
            ) : null}
            <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3 text-[#667085]">
              PHI Protection Active: Clinical report payloads remain encrypted for State Admin accounts.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
