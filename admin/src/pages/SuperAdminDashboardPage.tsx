import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Building2,
  CalendarCheck,
  Globe2,
  IndianRupee,
  ShieldAlert,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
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

export const SuperAdminDashboardPage: React.FC<{ onNavigate: (key: string) => void }> = ({
  onNavigate,
}) => {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['super-admin', 'dashboard'],
    queryFn: () => superAdminApi.getDashboard(),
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
        Unable to load Platform Overview.{' '}
        <button type="button" onClick={() => void refetch()} className="font-bold underline">
          Retry
        </button>
      </div>
    );
  }

  const { kpis, cityPerformance, topLabs, recentAudit } = data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#101828] sm:text-3xl">
          Pathline Diagnostics — Global Control Tower
        </h1>
        <p className="mt-1 text-sm text-[#667085]">
          Monitor regional operations, diagnostic bookings, laboratory performance, collection
          dispatch and marketplace revenue.
        </p>
      </div>

      <SLABreachPanel />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Gross Booking Value"
          value={formatInr(kpis.grossBookingValuePaise)}
          hint="Total customer payments settled"
          icon={IndianRupee}
          tone="yellow"
        />
        <KpiCard
          label="Net Platform Revenue"
          value={formatInr(kpis.netPlatformRevenuePaise)}
          hint="Platform commission earned"
          icon={TrendingUp}
          tone="success"
        />
        <KpiCard
          label="Total Bookings"
          value={kpis.totalBookings}
          hint={`${kpis.completedBookings} completed`}
          icon={CalendarCheck}
          tone="info"
        />
        <KpiCard
          label="Serviceable Coverage"
          value={`${kpis.serviceableCities} Cities`}
          hint={`${kpis.serviceablePincodes} verified PIN codes`}
          icon={Globe2}
          tone="yellow"
        />
        <KpiCard
          label="Active Laboratories"
          value={kpis.activeLabs}
          hint={`${kpis.pendingLabApprovals} pending onboarding`}
          icon={Building2}
          tone="success"
        />
        <KpiCard
          label="Active Agents"
          value={kpis.activeAgents}
          hint={`${kpis.pendingAgentApprovals} pending verification`}
          icon={Users}
          tone="info"
        />
        <KpiCard
          label="Pending Approvals"
          value={kpis.pendingLabApprovals + kpis.pendingAgentApprovals}
          hint="Labs & collection professionals"
          icon={ShieldAlert}
          tone="warning"
        />
        <KpiCard
          label="Audit Trail"
          value={recentAudit.length}
          hint="Recent governance events"
          icon={Activity}
          tone="yellow"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-7">
          <h2 className="font-heading text-base font-bold text-[#101828]">
            Booking Volume by City
          </h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cityPerformance}>
                <XAxis dataKey="city" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="bookings" fill="#FFCC00" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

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
                    {lab.city} • {lab.reportTurnaroundHours}h avg turnaround
                  </p>
                </div>
                <EnterpriseBadge tone="success">
                  {lab.rating ? `${lab.rating.toFixed(1)} ★` : 'Approved'}
                </EnterpriseBadge>
              </div>
            ))}
          </div>
        </div>
      </div>

      <LabPerformanceTable onManageCatalogue={() => onNavigate('tests')} />

      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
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
        <table className="mt-4 w-full min-w-[640px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="py-2 pr-3">Actor</th>
              <th className="py-2 pr-3">Action</th>
              <th className="py-2 pr-3">Resource</th>
              <th className="py-2 pr-3">Result</th>
              <th className="py-2">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {recentAudit.map((log) => (
              <tr key={log._id}>
                <td className="py-2.5 pr-3 font-medium text-[#101828]">{log.actorEmail}</td>
                <td className="py-2.5 pr-3 font-bold text-[#A16207]">{log.action}</td>
                <td className="py-2.5 pr-3">{log.resourceType}</td>
                <td className="py-2.5 pr-3">
                  <EnterpriseBadge tone={log.result === 'SUCCESS' ? 'success' : 'error'}>
                    {log.result}
                  </EnterpriseBadge>
                </td>
                <td className="py-2.5 text-[#344054]">{log.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
