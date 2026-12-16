import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  BarChart3,
  Clock,
  IndianRupee,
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
import { toast } from 'sonner';
import { Button, KpiCard, SideDrawer } from '@pathline/shared-ui';
import { labApi } from '../services/labApi';
import { useLabAuthStore } from '../stores/labAuthStore';
import { canRoleViewFinance, formatInr, formatLabStatus } from '../utils/labFormatters';

export const LabAnalyticsPage: React.FC = () => {
  const { staff } = useLabAuthStore();
  const canFinance = canRoleViewFinance(staff?.role);
  const [tab, setTab] = useState<'overview' | 'bookings' | 'tests' | 'tat' | 'quality' | 'finance'>('overview');

  const { data, isLoading } = useQuery({
    queryKey: ['lab', 'analytics'],
    queryFn: () => labApi.getAnalytics(),
  });

  if (isLoading || !data) return <p className="text-xs text-[#667085]">Computing laboratory analytics...</p>;

  const TABS = [
    ['overview', 'Overview'],
    ['bookings', 'Booking Analytics'],
    ['tests', 'Test Analytics'],
    ['tat', 'Turnaround Time'],
    ['quality', 'Quality Analytics'],
    ...(canFinance ? [['finance', 'Financial Analytics'] as const] : []),
  ] as const;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-xl font-extrabold text-[#101828]">Laboratory Analytics Suite</h1>
        <p className="text-xs text-[#667085]">
          Turnaround percentiles (created-to-published), assay mix, acceptance &amp; quality telemetry.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E5E7EB] bg-white p-2 shadow-sm">
        {TABS.map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
              tab === k ? 'bg-[#FFCC00] font-bold text-[#101828]' : 'text-[#667085] hover:bg-[#F6F8FA]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Total Bookings" value={data.bookingSummary.total} icon={BarChart3} tone="yellow" />
        <KpiCard
          label="Avg Turnaround (TAT)"
          value={data.tatSummary.avgTatHours !== null ? `${data.tatSummary.avgTatHours}h` : 'N/A'}
          hint={`Target ${data.tatSummary.targetHours}h`}
          icon={Clock}
          tone="info"
        />
        <KpiCard
          label="Median / p90 TAT"
          value={
            data.tatSummary.medianTatHours !== null
              ? `${data.tatSummary.medianTatHours}h / ${data.tatSummary.p90TatHours}h`
              : 'N/A'
          }
          icon={TrendingUp}
          tone="purple"
        />
        <KpiCard label="Completed Reports" value={data.bookingSummary.completed} icon={AlertTriangle} tone="success" />
      </div>

      {(tab === 'overview' || tab === 'bookings') && (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <h2 className="font-heading text-base font-bold text-[#101828]">Daily Volume vs Completed Bookings</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.dailyTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Area type="monotone" dataKey="bookings" name="Bookings" stroke="#EAB308" fill="#FFCC00" fillOpacity={0.22} />
                <Area type="monotone" dataKey="completed" name="Completed" stroke="#16A34A" fill="#16A34A" fillOpacity={0.16} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {(tab === 'overview' || tab === 'tests') && (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <h2 className="font-heading text-base font-bold text-[#101828]">Most Ordered Laboratory Tests</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.topTests} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="count" name="Orders" fill="#2563EB" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {(tab === 'tat' || tab === 'quality' || tab === 'finance') && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm text-xs space-y-2">
            <h2 className="font-heading text-base font-bold text-[#101828]">TAT Definition &amp; Compliance</h2>
            <p className="text-[#667085]">
              Turnaround Time measures elapsed hours from initial report creation to verified signatory publication.
            </p>
            <div className="rounded-xl bg-[#F0FDF4] p-3 flex justify-between">
              <span>Published Within {data.tatSummary.targetHours}h SLA</span>
              <strong className="text-[#16A34A]">{data.tatSummary.onTimeCount}</strong>
            </div>
            <div className="rounded-xl bg-[#FEF2F2] p-3 flex justify-between">
              <span>Exceeded {data.tatSummary.targetHours}h SLA</span>
              <strong className="text-[#DC2626]">{data.tatSummary.overdueCount}</strong>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm text-xs space-y-2">
            <h2 className="font-heading text-base font-bold text-[#101828]">Quality &amp; Rejection Signals</h2>
            <p className="text-[#667085]">Repeat Tests: <strong>{data.qualityCounts.repeatTests}</strong> • Report Amendments: <strong>{data.qualityCounts.amendments}</strong></p>
            {data.rejectionReasons.map((r) => (
              <div key={r.reason} className="flex justify-between rounded-xl bg-[#F6F8FA] p-2.5">
                <span>{r.reason}</span>
                <strong>{r.count}</strong>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const LabFinancePage: React.FC = () => {
  const [discOpen, setDiscOpen] = useState(false);
  const [discForm, setDiscForm] = useState({ settlementRef: '', subject: '', details: '' });

  const { data, isLoading } = useQuery({
    queryKey: ['lab', 'finance-summary'],
    queryFn: () => labApi.getFinanceSummary(),
  });

  const discMut = useMutation({
    mutationFn: () => labApi.reportDiscrepancy(discForm),
    onSuccess: () => {
      toast.success('Settlement discrepancy ticket submitted to Pathline Finance.');
      setDiscOpen(false);
      setDiscForm({ settlementRef: '', subject: '', details: '' });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to file discrepancy'),
  });

  if (isLoading || !data) return <p className="text-xs text-[#667085]">Loading authorized financial ledger...</p>;

  const { kpis, monthlyTrend, settlements } = data;
  const donutData = [
    { name: 'Settled', value: kpis.settledPaise, color: '#16A34A' },
    { name: 'Outstanding', value: kpis.outstandingPaise, color: '#D97706' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-extrabold text-[#101828]">
            Laboratory Earnings &amp; Settlements
          </h1>
          <p className="text-xs text-[#667085]">
            Net laboratory earnings computed after Pathline commercial commission ({kpis.commissionPct}%).
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setDiscOpen(true)}>
          Report Discrepancy
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Gross Eligible Bookings" value={formatInr(kpis.grossPaise)} hint={`${kpis.eligibleBookingsCount} paid bookings`} icon={IndianRupee} tone="info" />
        <KpiCard label="Pathline Commission" value={formatInr(kpis.deductionsPaise)} hint={`${kpis.commissionPct}% agreed split`} icon={BarChart3} tone="warning" />
        <KpiCard label="Net Laboratory Payable" value={formatInr(kpis.netPayablePaise)} icon={TrendingUp} tone="success" />
        <KpiCard label="Settled / Outstanding" value={formatInr(kpis.settledPaise)} hint={`Outstanding ${formatInr(kpis.outstandingPaise)}`} icon={IndianRupee} tone="yellow" />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-8">
          <h2 className="font-heading text-base font-bold text-[#101828]">Monthly Gross vs Net Lab Earnings</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                <YAxis tickFormatter={(v) => `₹${Math.round(Number(v) / 100)}`} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(val) => (typeof val === 'number' ? formatInr(val) : String(val ?? ''))} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="grossPaise" name="Gross Paid" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="netEarningsPaise" name="Net Lab Earnings" fill="#16A34A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-4">
          <h2 className="font-heading text-base font-bold text-[#101828]">Settlement Allocation</h2>
          <div className="mt-2 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={donutData} dataKey="value" nameKey="name" innerRadius={46} outerRadius={72}>
                  {donutData.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(val) => (typeof val === 'number' ? formatInr(val) : String(val ?? ''))} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5 text-xs">
            {donutData.map((d) => (
              <div key={d.name} className="flex justify-between">
                <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />{d.name}</span>
                <strong>{formatInr(d.value)}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <h2 className="font-heading text-base font-bold text-[#101828]">Settlement Ledger</h2>
        <table className="mt-3 w-full min-w-[640px] text-left text-xs">
          <thead className="border-b border-[#E5E7EB] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="py-2 pr-3">Settlement Ref</th>
              <th className="py-2 pr-3">Period</th>
              <th className="py-2 pr-3">Gross</th>
              <th className="py-2 pr-3">Commission</th>
              <th className="py-2 pr-3">Net Payable</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {settlements.map((s) => (
              <tr key={s._id}>
                <td className="py-2.5 pr-3 font-mono font-bold text-[#101828]">{s.settlementRef}</td>
                <td className="py-2.5 pr-3">{s.periodLabel}</td>
                <td className="py-2.5 pr-3">{formatInr(s.grossPaise ?? s.netPayablePaise)}</td>
                <td className="py-2.5 pr-3">{formatInr(s.commissionPaise ?? 0)}</td>
                <td className="py-2.5 pr-3 font-bold text-[#16A34A]">{formatInr(s.netPayablePaise)}</td>
                <td className="py-2.5">
                  <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${formatLabStatus(s.status).badgeClass}`}>
                    {formatLabStatus(s.status).label}
                  </span>
                </td>
              </tr>
            ))}
            {settlements.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 text-center text-[#667085]">
                  No payout batches settled yet for current cycle.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <SideDrawer open={discOpen} onClose={() => setDiscOpen(false)} title="Report Settlement Discrepancy">
        <div className="space-y-3 text-xs">
          <input
            placeholder="Settlement Ref or Booking #"
            value={discForm.settlementRef}
            onChange={(e) => setDiscForm((f) => ({ ...f, settlementRef: e.target.value }))}
            className="h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
          />
          <input
            placeholder="Subject *"
            value={discForm.subject}
            onChange={(e) => setDiscForm((f) => ({ ...f, subject: e.target.value }))}
            className="h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
          />
          <textarea
            rows={3}
            placeholder="Discrepancy calculation details *"
            value={discForm.details}
            onChange={(e) => setDiscForm((f) => ({ ...f, details: e.target.value }))}
            className="w-full rounded-xl border border-[#E5E7EB] p-3"
          />
          <Button
            className="w-full"
            disabled={discMut.isPending || discForm.subject.trim().length < 4}
            onClick={() => discMut.mutate()}
          >
            Submit Finance Discrepancy
          </Button>
        </div>
      </SideDrawer>
    </div>
  );
};
