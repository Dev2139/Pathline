import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CalendarCheck,
  CheckCircle2,
  Download,
  FileText,
  FlaskConical,
  IndianRupee,
  Lock,
  Printer,
  Radar,
  RefreshCw,
  Server,
  ShieldAlert,
  Star,
  Truck,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button, EnterpriseBadge, KpiCard, SideDrawer } from '@pathline/shared-ui';
import { useAdminPortal } from '../context/AdminPortalContext.js';
import { toast } from 'sonner';
import { formatLifecycleStatus } from '../utils/formatters.js';

function formatInr(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round((paise || 0) / 100));
}

export const SuperAdminLiveCommandPage: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const [autoRefresh, setAutoRefresh] = useState(true);
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['super-admin', 'live-feed'],
    queryFn: () => superAdminApi.getLiveFeed(),
    staleTime: 15_000,
    refetchInterval: autoRefresh ? 30_000 : false,
  });

  if (isLoading || !data) {
    return <p className="text-xs text-[#667085]">Loading live operations feed...</p>;
  }

  const s = data.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        <div>
          <span className="inline-flex rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D]">
            Live Telemetry • Synced {new Date(data.syncedAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
          </span>
          <h1 className="mt-1 font-heading text-2xl font-bold text-[#101828]">Live Command Center</h1>
          <p className="text-xs text-[#667085]">
            Real-time active bookings, online collection agents, specimen custody transit, delayed reports & critical alerts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={autoRefresh ? 'primary' : 'outline'}
            onClick={() => setAutoRefresh((v) => !v)}
          >
            <Radar className="mr-1.5 h-3.5 w-3.5" />
            {autoRefresh ? '15s Live Polling: ON' : 'Live Polling: OFF'}
          </Button>
          <Button size="sm" variant="outline" onClick={() => void refetch()} disabled={isFetching}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Sync Now
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Live Active Bookings" value={s.activeBookingsCount} icon={CalendarCheck} tone="yellow" />
        <KpiCard label="Online Agents" value={s.onlineAgentsCount} icon={Truck} tone="success" />
        <KpiCard label="Samples In Transit / Processing" value={`${s.samplesInTransitCount} / ${s.samplesProcessingCount}`} icon={FlaskConical} tone="info" />
        <KpiCard label="Escalations & Payment Alerts" value={`${s.openEscalationsCount} / ${s.paymentExceptionsCount}`} icon={ShieldAlert} tone="error" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-7">
          <h2 className="font-heading text-base font-bold text-[#101828]">Chronological Operations Feed</h2>
          <div className="mt-4 space-y-2.5 max-h-[420px] overflow-y-auto">
            {data.feed.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <EnterpriseBadge
                      tone={ev.severity === 'CRITICAL' ? 'error' : ev.severity === 'HIGH' ? 'warning' : 'info'}
                    >
                      {ev.type.replace(/_/g, ' ')}
                    </EnterpriseBadge>
                    <span className="text-[11px] text-[#667085]">{ev.location}</span>
                  </div>
                  <p className="mt-1 font-semibold text-[#101828]">{ev.description}</p>
                </div>
                <div className="text-right text-[11px] text-[#667085]">
                  <p>{ev.entity}</p>
                  <p>{new Date(ev.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-5">
          <h2 className="font-heading text-base font-bold text-[#101828]">
            Online Field Force ({data.onlineAgents.length})
          </h2>
          <div className="mt-4 space-y-2 max-h-[420px] overflow-y-auto text-xs">
            {data.onlineAgents.map((ag) => (
              <div key={ag._id} className="flex items-center justify-between rounded-xl border border-[#E4E7EC] p-3">
                <div>
                  <p className="font-bold text-[#101828]">{ag.fullName}</p>
                  <p className="text-[#667085]">
                    {ag.city}, {ag.state} • {ag.zone}
                  </p>
                </div>
                <div className="text-right">
                  <EnterpriseBadge tone={ag.availability === 'ONLINE' ? 'success' : 'warning'}>
                    {ag.availability}
                  </EnterpriseBadge>
                  <p className="mt-1 text-[10px] text-[#667085]">{ag.activeAssignments} active</p>
                </div>
              </div>
            ))}
            {data.onlineAgents.length === 0 ? (
              <p className="text-[#667085]">No collection partners currently marked ONLINE.</p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};

export const SuperAdminBiAnalyticsPage: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const [preset, setPreset] = useState('all');
  const { data, isLoading } = useQuery({
    queryKey: ['super-admin', 'bi', preset],
    queryFn: () => superAdminApi.getBusinessIntelligence({ preset }),
  });

  if (isLoading || !data) return <p className="text-xs text-[#667085]">Computing business intelligence...</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#101828]">
            Business Intelligence & Growth Cohorts
          </h1>
          <p className="text-xs text-[#667085]">
            Month-over-month GBV growth, diagnostic service rankings, partner scorecards & patient retention.
          </p>
        </div>
        <select
          value={preset}
          onChange={(e) => setPreset(e.target.value)}
          className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold"
        >
          <option value="all">All Time</option>
          <option value="30d">Last 30 Days</option>
          <option value="90d">Last 90 Days</option>
          <option value="fy">Current Financial Year</option>
        </select>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-7">
          <h2 className="font-heading text-base font-bold text-[#101828]">Monthly Business Growth (GBV)</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlyGrowth}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => `₹${Math.round(Number(v) / 100)}`} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(val) => (typeof val === 'number' ? formatInr(val) : String(val ?? ''))} />
                <Bar dataKey="gbvPaise" name="Gross Booking Value" fill="#FFC107" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
            {data.monthlyGrowth.map((m) => (
              <span key={m.month} className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-2.5 py-1">
                <strong>{m.month}:</strong>{' '}
                {m.momGrowthPct !== null ? `${m.momGrowthPct > 0 ? '+' : ''}${m.momGrowthPct}% MoM` : 'Baseline'}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-5">
          <h2 className="font-heading text-base font-bold text-[#101828]">Most Booked Diagnostic Services</h2>
          <div className="mt-4 space-y-2 max-h-72 overflow-y-auto text-xs">
            {data.topTests.map((t) => (
              <div key={t.name} className="flex items-center justify-between rounded-xl border border-[#F1F5F9] p-3">
                <span className="font-bold text-[#101828]">{t.name}</span>
                <span>
                  {t.bookings} bookings • <strong>{formatInr(t.revenuePaise)}</strong>
                </span>
              </div>
            ))}
            {data.topTests.length === 0 ? <p className="text-[#667085]">No diagnostic service data in range.</p> : null}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
          <h2 className="font-heading text-base font-bold text-[#101828]">Laboratory Performance Ranking</h2>
          <div className="mt-3 space-y-2 text-xs">
            {data.labRankings.map((l) => (
              <div key={l.laboratoryName} className="flex items-center justify-between rounded-xl border border-[#E4E7EC] p-3">
                <div>
                  <p className="font-bold text-[#101828]">{l.laboratoryName}</p>
                  <p className="text-[#667085]">{l.completionPct}% report completion ({l.completed}/{l.bookings})</p>
                </div>
                <strong className="text-[#101828]">{formatInr(l.revenuePaise)}</strong>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
          <h2 className="font-heading text-base font-bold text-[#101828]">Collection Agent Ranking</h2>
          <div className="mt-3 space-y-2 text-xs">
            {data.agentRankings.map((a) => (
              <div key={a.agentName} className="flex items-center justify-between rounded-xl border border-[#E4E7EC] p-3">
                <div>
                  <p className="font-bold text-[#101828]">{a.agentName}</p>
                  <p className="text-[#667085]">{a.completed} / {a.assignments} successful handovers</p>
                </div>
                <EnterpriseBadge tone={a.successRatePct >= 85 ? 'success' : 'warning'}>
                  {a.successRatePct}% rate
                </EnterpriseBadge>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const SuperAdminBookingsWorkspacePage: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [state, setState] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [q, setQ] = useState('');
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [nextStatus, setNextStatus] = useState('AGENT_ASSIGNMENT_PENDING');
  const [reason, setReason] = useState('');
  const [showCols, setShowCols] = useState({
    patient: true,
    location: true,
    lab: true,
    agent: true,
    payment: true,
    amount: true,
  });
  const [colsOpen, setColsOpen] = useState(false);

  const { data: statesList = [] } = useQuery({
    queryKey: ['super-admin', 'states'],
    queryFn: () => superAdminApi.getStates(),
  });
  const { data, isLoading } = useQuery({
    queryKey: ['super-admin', 'paginated-bookings', page, state, status, q],
    queryFn: () => superAdminApi.getPaginatedBookings({ page, limit: 20, state, status, q }),
  });

  const detailQ = useQuery({
    queryKey: ['super-admin', 'booking-detail', selectedBookingId],
    queryFn: () => superAdminApi.getBookingDetail(selectedBookingId!),
    enabled: Boolean(selectedBookingId),
  });

  const interveneMut = useMutation({
    mutationFn: () =>
      superAdminApi.interveneBooking(selectedBookingId!, { nextStatus, reason: reason.trim() }),
    onSuccess: () => {
      toast.success('Booking state updated and logged.');
      setReason('');
      void qc.invalidateQueries({ queryKey: ['super-admin', 'paginated-bookings'] });
      void qc.invalidateQueries({ queryKey: ['super-admin', 'booking-detail', selectedBookingId] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Transition rejected'),
  });

  const items = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#101828]">All Bookings Management</h1>
          <p className="text-xs text-[#667085]">
            Server-side paginated directory ({pagination?.total ?? 0} bookings) with full lifecycle inspection.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={q}
            onChange={(e) => {
              setPage(1);
              setQ(e.target.value);
            }}
            placeholder="Search booking #, patient, lab..."
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs"
          />
          <select
            value={state}
            onChange={(e) => {
              setPage(1);
              setState(e.target.value);
            }}
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs"
          >
            <option value="ALL">All States</option>
            {statesList.map((s) => (
              <option key={s.code} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="AGENT_ASSIGNED">Agent Assigned</option>
            <option value="SAMPLE_COLLECTED">Sample Collected</option>
            <option value="PROCESSING">Processing</option>
            <option value="REPORT_PUBLISHED">Report Published</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
          <Button size="sm" variant="outline" onClick={() => setColsOpen((v) => !v)}>
            Columns
          </Button>
          <Button size="sm" variant="outline" onClick={() => void superAdminApi.exportCsv('bookings', state)}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export CSV
          </Button>
        </div>
      </div>

      {colsOpen ? (
        <div className="flex flex-wrap gap-3 rounded-xl border border-[#E4E7EC] bg-white p-3 text-xs">
          {(
            [
              ['patient', 'Patient'],
              ['location', 'State / City'],
              ['lab', 'Laboratory'],
              ['agent', 'Collection Agent'],
              ['payment', 'Payment'],
              ['amount', 'Amount'],
            ] as const
          ).map(([k, lbl]) => (
            <label key={k} className="flex items-center gap-1.5 font-medium">
              <input
                type="checkbox"
                checked={showCols[k]}
                onChange={() => setShowCols((c) => ({ ...c, [k]: !c[k] }))}
              />
              {lbl}
            </label>
          ))}
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white">
        {isLoading ? (
          <p className="p-4 text-xs text-[#667085]">Loading bookings...</p>
        ) : (
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Booking #</th>
                {showCols.patient ? <th className="p-3.5">Patient</th> : null}
                {showCols.location ? <th className="p-3.5">State / City</th> : null}
                {showCols.lab ? <th className="p-3.5">Laboratory</th> : null}
                {showCols.agent ? <th className="p-3.5">Collection Agent</th> : null}
                <th className="p-3.5">Status</th>
                {showCols.payment ? <th className="p-3.5">Payment</th> : null}
                {showCols.amount ? <th className="p-3.5 text-right">Amount</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {items.map((b) => (
                <tr
                  key={b._id}
                  onClick={() => setSelectedBookingId(b._id)}
                  className="cursor-pointer hover:bg-[#FFFDF5]"
                >
                  <td className="p-3.5 font-mono font-bold text-[#101828]">{b.bookingNumber}</td>
                  {showCols.patient ? <td className="p-3.5">{b.patientName}</td> : null}
                  {showCols.location ? <td className="p-3.5">{b.city}, {b.state} ({b.pincode})</td> : null}
                  {showCols.lab ? <td className="p-3.5">{b.laboratoryName}</td> : null}
                  {showCols.agent ? <td className="p-3.5">{b.assignedAgentName ?? 'Unassigned'}</td> : null}
                  <td className="p-3.5">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${formatLifecycleStatus(b.status).badgeClass}`}>
                      {formatLifecycleStatus(b.status).label}
                    </span>
                  </td>
                  {showCols.payment ? (
                    <td className="p-3.5">
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${formatLifecycleStatus(b.paymentStatus).badgeClass}`}>
                        {formatLifecycleStatus(b.paymentStatus).label}
                      </span>
                    </td>
                  ) : null}
                  {showCols.amount ? <td className="p-3.5 text-right font-bold">{formatInr(b.totalPaise)}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {pagination ? (
        <div className="flex items-center justify-between text-xs text-[#667085]">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} bookings)
          </span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}

      <SideDrawer
        open={Boolean(selectedBookingId)}
        onClose={() => setSelectedBookingId(null)}
        title={`Booking Inspector ${detailQ.data?.booking.bookingNumber ?? ''}`}
      >
        {detailQ.isLoading || !detailQ.data ? (
          <p className="text-xs text-[#667085]">Loading full operational record...</p>
        ) : (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3.5 space-y-1">
              <p><strong>Patient:</strong> {detailQ.data.booking.patientName} ({detailQ.data.booking.customerPhoneMasked})</p>
              <p><strong>Location:</strong> {detailQ.data.booking.city}, {detailQ.data.booking.state} ({detailQ.data.booking.pincode})</p>
              <p><strong>Laboratory:</strong> {detailQ.data.booking.laboratoryName}</p>
              <p><strong>Slot:</strong> {detailQ.data.booking.appointmentDate} · {detailQ.data.booking.appointmentSlot}</p>
              <p><strong>Amount:</strong> {formatInr(detailQ.data.booking.totalPaise)} ({detailQ.data.booking.paymentStatus})</p>
            </div>

            <div>
              <h3 className="font-bold text-[#101828]">Lifecycle Timeline</h3>
              <div className="mt-2 space-y-1.5">
                {(detailQ.data.booking.statusHistory ?? []).map((h, i) => (
                  <div key={i} className="rounded-lg border border-[#F1F5F9] p-2">
                    <span className="font-semibold">
                      {formatLifecycleStatus(h.from).label} → {formatLifecycleStatus(h.to).label}
                    </span>
                    <span className="ml-2 text-[#667085]">by {formatLifecycleStatus(h.actorRole).label}</span>
                    {h.reason ? <p className="text-[#667085]">{h.reason}</p> : null}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFCF2] p-3.5 space-y-2">
              <h3 className="font-bold text-[#101828]">Authorized Operational Intervention</h3>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#E4E7EC] bg-white px-2.5"
              >
                <option value="AGENT_ASSIGNMENT_PENDING">Move to Agent Assignment Pending</option>
                <option value="CANCELLED">Cancel Booking</option>
                <option value="COMPLETED">Mark Completed</option>
              </select>
              <textarea
                rows={2}
                placeholder="Mandatory audit reason..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-lg border border-[#E4E7EC] p-2"
              />
              <Button
                size="sm"
                className="w-full"
                disabled={interveneMut.isPending || reason.trim().length < 4}
                onClick={() => interveneMut.mutate()}
              >
                Apply Validated Transition
              </Button>
            </div>
          </div>
        )}
      </SideDrawer>
    </div>
  );
};

export const SuperAdminReconciliationPage: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const qc = useQueryClient();
  const [refundTx, setRefundTx] = useState<{ id: string; ref: string; maxPaise: number } | null>(null);
  const [refundReason, setRefundReason] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['super-admin', 'reconciliation'],
    queryFn: () => superAdminApi.getReconciliation(),
  });

  const refundMut = useMutation({
    mutationFn: () => superAdminApi.processRefund(refundTx!.id, { reason: refundReason.trim() }),
    onSuccess: () => {
      toast.success('Refund processed and reconciled.');
      setRefundTx(null);
      setRefundReason('');
      void qc.invalidateQueries({ queryKey: ['super-admin', 'reconciliation'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Refund failed'),
  });

  if (isLoading || !data) return <p className="text-xs text-[#667085]">Reconciling gateway and settlement ledgers...</p>;

  const s = data.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#101828]">
            Financial Reconciliation & Refund Center
          </h1>
          <p className="text-xs text-[#667085]">
            Cross-check bookings against payment transactions, laboratory settlements, and process verified refunds.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void superAdminApi.exportCsv('transactions')}>
          <Download className="mr-1.5 h-3.5 w-3.5" />
          Export Transactions CSV
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Verified Collections" value={formatInr(s.totalPaidTxPaise)} icon={IndianRupee} tone="success" />
        <KpiCard label="Platform Commission" value={formatInr(s.totalCommissionPaise)} icon={BarChart3} tone="info" />
        <KpiCard label="Refunded Total" value={formatInr(s.totalRefundedPaise)} icon={AlertTriangle} tone="warning" />
        <KpiCard
          label="Reconciliation Mismatches"
          value={s.mismatchCount}
          hint={`Checked ${s.checkedBookings} bookings & ${s.checkedTransactions} tx`}
          icon={ShieldAlert}
          tone={s.mismatchCount > 0 ? 'error' : 'success'}
        />
      </div>

      {data.mismatches.length > 0 ? (
        <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-5 text-xs">
          <h2 className="font-heading text-base font-bold text-[#991B1B]">
            Flagged Ledger Mismatches ({data.mismatches.length})
          </h2>
          <div className="mt-3 space-y-2">
            {data.mismatches.slice(0, 15).map((m, idx) => (
              <div key={`${m.bookingNumber}-${idx}`} className="flex justify-between rounded-xl bg-white p-3 border border-[#FEE2E2]">
                <div>
                  <span className="font-mono font-bold text-[#101828]">{m.bookingNumber}</span>
                  <span className="ml-2 font-semibold text-[#DC2626]">{m.kind}</span>
                  <p className="text-[#667085]">{m.detail}</p>
                </div>
                <div className="text-right">
                  <p>Booking: {formatInr(m.bookingAmountPaise)}</p>
                  <p>Gateway: {formatInr(m.txAmountPaise)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white p-5">
        <h2 className="font-heading text-base font-bold text-[#101828]">Transaction Ledger & Refunds</h2>
        <table className="mt-4 w-full min-w-[740px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="py-2 pr-3">Ref</th>
              <th className="py-2 pr-3">Booking</th>
              <th className="py-2 pr-3">Method</th>
              <th className="py-2 pr-3">Amount</th>
              <th className="py-2 pr-3">Commission</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {data.transactions.map((tx) => (
              <tr key={tx._id}>
                <td className="py-2.5 pr-3 font-mono font-bold">{tx.transactionRef}</td>
                <td className="py-2.5 pr-3 font-mono">{tx.bookingNumber}</td>
                <td className="py-2.5 pr-3">{tx.method}</td>
                <td className="py-2.5 pr-3 font-semibold">{formatInr(tx.amountPaise)}</td>
                <td className="py-2.5 pr-3">{formatInr(tx.commissionPaise)}</td>
                <td className="py-2.5 pr-3">
                  <EnterpriseBadge tone={tx.status === 'SUCCESS' ? 'success' : tx.status === 'REFUNDED' ? 'warning' : 'error'}>
                    {tx.status}
                  </EnterpriseBadge>
                </td>
                <td className="py-2.5">
                  {tx.status === 'SUCCESS' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setRefundTx({ id: tx._id, ref: tx.transactionRef, maxPaise: tx.amountPaise })}
                    >
                      Issue Refund
                    </Button>
                  ) : (
                    <span className="text-[#98A2B3]">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <SideDrawer
        open={Boolean(refundTx)}
        onClose={() => setRefundTx(null)}
        title={`Confirm Refund ${refundTx?.ref ?? ''}`}
      >
        <div className="space-y-4 text-xs">
          <p className="text-[#475467]">
            Full refundable amount: <strong>{formatInr(refundTx?.maxPaise ?? 0)}</strong>. This updates both the transaction ledger and booking payment status atomically.
          </p>
          <textarea
            rows={3}
            placeholder="Mandatory refund justification..."
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            className="w-full rounded-xl border border-[#E4E7EC] p-3"
          />
          <Button
            className="w-full"
            disabled={refundMut.isPending || refundReason.trim().length < 4}
            onClick={() => refundMut.mutate()}
          >
            {refundMut.isPending ? 'Processing Refund...' : 'Confirm & Record Refund'}
          </Button>
        </div>
      </SideDrawer>
    </div>
  );
};

export const SuperAdminGrievancesPage: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const { data, isLoading } = useQuery({
    queryKey: ['super-admin', 'grievances', statusFilter],
    queryFn: () => superAdminApi.getGrievances({ status: statusFilter }),
  });

  const updateMut = useMutation({
    mutationFn: (payload: { id: string; status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' }) =>
      superAdminApi.updateGrievance(payload.id, { status: payload.status }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['super-admin', 'grievances'] }),
  });

  if (isLoading || !data) return <p className="text-xs text-[#667085]">Loading patient grievances & reviews...</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#101828]">Patient Grievances & Experience</h1>
          <p className="text-xs text-[#667085]">Centralized grievance queue and patient satisfaction reviews.</p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs"
        >
          <option value="ALL">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="RESOLVED">Resolved</option>
        </select>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Open Grievances" value={data.summary.openTickets} icon={ShieldAlert} tone="warning" />
        <KpiCard label="Urgent Escalated" value={data.summary.urgentTickets} icon={AlertTriangle} tone="error" />
        <KpiCard label="Resolved" value={data.summary.resolvedTickets} icon={CheckCircle2} tone="success" />
        <KpiCard
          label="Avg Patient Rating"
          value={data.summary.averageRating !== null ? `${data.summary.averageRating} ★` : 'No reviews'}
          icon={Star}
          tone="yellow"
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white p-5">
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="py-2 pr-3">Ticket #</th>
              <th className="py-2 pr-3">Customer</th>
              <th className="py-2 pr-3">Category</th>
              <th className="py-2 pr-3">Subject</th>
              <th className="py-2 pr-3">Priority</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {data.tickets.map((t) => (
              <tr key={t._id}>
                <td className="py-2.5 pr-3 font-mono font-bold">{t.ticketNumber}</td>
                <td className="py-2.5 pr-3">{t.customerName}</td>
                <td className="py-2.5 pr-3">{t.category}</td>
                <td className="py-2.5 pr-3">{t.subject}</td>
                <td className="py-2.5 pr-3"><EnterpriseBadge tone={t.priority === 'URGENT' ? 'error' : 'warning'}>{t.priority}</EnterpriseBadge></td>
                <td className="py-2.5 pr-3"><EnterpriseBadge tone={t.status === 'RESOLVED' ? 'success' : 'info'}>{t.status}</EnterpriseBadge></td>
                <td className="py-2.5">
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => updateMut.mutate({ id: t._id, status: 'IN_PROGRESS' })}>
                      In Progress
                    </Button>
                    <Button size="sm" onClick={() => updateMut.mutate({ id: t._id, status: 'RESOLVED' })}>
                      Resolve
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const SuperAdminGovernanceDirectoryPage: React.FC<{ mode: 'labs' | 'security' | 'health' | 'reports' }> = ({
  mode,
}) => {
  const { adminApi, superAdminApi, onNavigate } = useAdminPortal();
  const qc = useQueryClient();
  const [commTarget, setCommTarget] = useState<{ id: string; name: string; currentBps: number } | null>(null);
  const [commBps, setCommBps] = useState('1500');
  const [commReason, setCommReason] = useState('');

  const labsQ = useQuery({ queryKey: ['admin', 'labs'], queryFn: adminApi.getLabs, enabled: mode === 'labs' });
  const secQ = useQuery({
    queryKey: ['super-admin', 'security'],
    queryFn: () => superAdminApi.getSecurityCenter(),
    enabled: mode === 'security',
  });
  const healthQ = useQuery({
    queryKey: ['super-admin', 'detailed-health'],
    queryFn: () => superAdminApi.getDetailedHealth(),
    enabled: mode === 'health',
  });

  const govMut = useMutation({
    mutationFn: (payload: { id: string; isActive?: boolean; commissionBps?: number; reason: string }) =>
      superAdminApi.updateLabGovernance(payload.id, payload),
    onSuccess: () => {
      toast.success('Laboratory governance updated.');
      setCommTarget(null);
      setCommReason('');
      void qc.invalidateQueries({ queryKey: ['admin', 'labs'] });
    },
  });

  if (mode === 'labs') {
    return (
      <div className="space-y-4">
        <h1 className="font-heading text-2xl font-bold text-[#101828]">Laboratory Partners Governance</h1>
        <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white p-5">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="py-2 pr-3">Laboratory</th>
                <th className="py-2 pr-3">Location</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">TAT</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {(labsQ.data ?? []).map((lab) => (
                <tr key={lab._id}>
                  <td className="py-2.5 pr-3 font-bold text-[#101828]">{lab.name}</td>
                  <td className="py-2.5 pr-3">{lab.city}, {lab.state}</td>
                  <td className="py-2.5 pr-3">
                    <EnterpriseBadge tone={lab.isActive && lab.verificationStatus === 'APPROVED' ? 'success' : 'warning'}>
                      {lab.verificationStatus} {lab.isActive ? '· ACTIVE' : '· SUSPENDED'}
                    </EnterpriseBadge>
                  </td>
                  <td className="py-2.5 pr-3">{lab.reportTurnaroundHours}h</td>
                  <td className="py-2.5">
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => onNavigate(`super-admin/labs/${lab._id}`)}>
                        Inspect 9 Tabs
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setCommTarget({ id: lab._id, name: lab.name, currentBps: 1500 })}
                      >
                        Set Commission
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          govMut.mutate({
                            id: lab._id,
                            isActive: !lab.isActive,
                            reason: `Super Admin toggled active status to ${!lab.isActive}`,
                          })
                        }
                      >
                        {lab.isActive ? 'Suspend' : 'Activate'}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <SideDrawer
          open={Boolean(commTarget)}
          onClose={() => setCommTarget(null)}
          title={`Commission Rate — ${commTarget?.name ?? ''}`}
        >
          <div className="space-y-3 text-xs">
            <label className="font-semibold text-[#101828]">Commission Basis Points (e.g., 1500 = 15%)</label>
            <input
              type="number"
              value={commBps}
              onChange={(e) => setCommBps(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
            <textarea
              rows={3}
              placeholder="Audit reason..."
              value={commReason}
              onChange={(e) => setCommReason(e.target.value)}
              className="w-full rounded-xl border border-[#E4E7EC] p-3"
            />
            <Button
              className="w-full"
              disabled={govMut.isPending || commReason.trim().length < 3}
              onClick={() =>
                govMut.mutate({
                  id: commTarget!.id,
                  commissionBps: Number(commBps) || 1500,
                  reason: commReason.trim(),
                })
              }
            >
              Update Commission Rate
            </Button>
          </div>
        </SideDrawer>
      </div>
    );
  }

  if (mode === 'security') {
    const sec = secQ.data;
    return (
      <div className="space-y-6">
        <h1 className="font-heading text-2xl font-bold text-[#101828]">Security Center & Access Governance</h1>
        {sec ? (
          <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <KpiCard label="Privileged Accounts" value={sec.summary.totalPrivilegedAccounts} icon={Lock} tone="info" />
              <KpiCard label="Active Sessions" value={sec.summary.activeSessions} icon={Activity} tone="success" />
              <KpiCard label="Locked / Risky" value={sec.summary.lockedOrAtRiskAccounts} icon={ShieldAlert} tone="error" />
              <KpiCard label="Denied Auth Events" value={sec.summary.deniedAccessAttempts} icon={AlertTriangle} tone="warning" />
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white p-5">
              <h2 className="font-heading text-base font-bold text-[#101828]">Recent Access & Account Activity</h2>
              <table className="mt-3 w-full text-left text-xs">
                <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
                  <tr><th className="py-2 pr-3">Name</th><th className="py-2 pr-3">Email</th><th className="py-2 pr-3">Scope</th><th className="py-2 pr-3">MFA</th><th className="py-2">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {sec.adminUsers.map((u) => (
                    <tr key={u._id}>
                      <td className="py-2.5 pr-3 font-bold">{u.fullName}</td>
                      <td className="py-2.5 pr-3">{u.email}</td>
                      <td className="py-2.5 pr-3">{u.role} ({(u.assignedStates ?? []).join(', ') || 'Global'})</td>
                      <td className="py-2.5 pr-3">{u.mfaEnabled ? 'Enabled' : 'Disabled'}</td>
                      <td className="py-2.5"><EnterpriseBadge tone={u.status === 'ACTIVE' ? 'success' : 'error'}>{u.status}</EnterpriseBadge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="text-xs text-[#667085]">Loading security center...</p>
        )}
      </div>
    );
  }

  if (mode === 'health') {
    const h = healthQ.data;
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-heading text-2xl font-bold text-[#101828]">System Health & Infrastructure</h1>
            <p className="text-xs text-[#667085]">Honest live runtime status and configuration telemetry.</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => void healthQ.refetch()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Probe Cluster
          </Button>
        </div>

        {h ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {h.components.map((comp) => (
              <div key={comp.key} className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-bold text-sm text-[#101828]">
                    <Server className="h-4 w-4 text-[#A16207]" />
                    {comp.label}
                  </span>
                  <EnterpriseBadge
                    tone={
                      comp.status === 'OPERATIONAL'
                        ? 'success'
                        : comp.status === 'MONITORING_NOT_CONFIGURED'
                          ? 'neutral'
                          : 'error'
                    }
                  >
                    {comp.status.replace(/_/g, ' ')}
                  </EnterpriseBadge>
                </div>
                <p className="mt-3 text-xs text-[#667085]">{comp.detail}</p>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  // Reports & Export Center
  const exportCards = [
    { key: 'bookings' as const, title: 'Nationwide Bookings Report', desc: 'All bookings, labs, collection partners & billing status (CSV).' },
    { key: 'laboratories' as const, title: 'Laboratory Network Directory', desc: 'States, cities, verification statuses & turnaround SLAs (CSV).' },
    { key: 'settlements' as const, title: 'Laboratory & Payout Settlements', desc: 'Settlement references, gross proceeds, commissions & net payables (CSV).' },
    { key: 'transactions' as const, title: 'Payment & Refund Ledger', desc: 'Gateway references, methods, transaction amounts & status (CSV).' },
    { key: 'audit-logs' as const, title: 'Immutable Administrative Audit Log', desc: 'Actor, action, resource & authorization result (CSV).' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#101828]">Reporting & Export Center</h1>
          <p className="text-xs text-[#667085]">Formula-injection-safe CSV exports and printable summaries logged to the audit trail.</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => window.print()}>
          <Printer className="mr-1.5 h-3.5 w-3.5" />
          Print Summary (PDF)
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {exportCards.map((card) => (
          <div key={card.key} className="flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
            <div>
              <FileText className="h-5 w-5 text-[#A16207]" />
              <h2 className="mt-3 font-heading text-base font-bold text-[#101828]">{card.title}</h2>
              <p className="mt-1 text-xs text-[#667085]">{card.desc}</p>
            </div>
            <Button size="sm" className="mt-4 w-fit" onClick={() => void superAdminApi.exportCsv(card.key)}>
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Download CSV
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
};