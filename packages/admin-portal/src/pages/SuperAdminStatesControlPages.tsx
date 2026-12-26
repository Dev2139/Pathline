import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  CheckCircle2,
  Download,
  Globe2,
  IndianRupee,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button, EnterpriseBadge, KpiCard, SideDrawer } from '@pathline/shared-ui';
import { useAdminPortal } from '../context/AdminPortalContext.js';
import { toast } from 'sonner';
import type { StatePerformanceRow } from '../services/superAdminApi.js';
import {
  formatDurationMinutes,
  formatInr,
  formatIstDateTime,
  formatLifecycleStatus,
} from '../utils/formatters.js';

export const SuperAdminStatesPage: React.FC = () => {
  const { superAdminApi, onNavigate } = useAdminPortal();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pauseTarget, setPauseTarget] = useState<StatePerformanceRow | null>(null);
  const [pauseReason, setPauseReason] = useState('');
  const [form, setForm] = useState({
    name: '',
    code: '',
    operationalStatus: 'ACTIVE' as 'ACTIVE' | 'PAUSED',
    slaAcceptanceMinutes: '10',
    slaReportDelayHours: '24',
    notes: '',
  });
  const [msg, setMsg] = useState<string | null>(null);

  const { data: states = [], isLoading } = useQuery({
    queryKey: ['super-admin', 'states', search],
    queryFn: () => superAdminApi.getStates(search),
  });

  const upsertMut = useMutation({
    mutationFn: () =>
      superAdminApi.upsertState({
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        operationalStatus: form.operationalStatus,
        slaAcceptanceMinutes: Number(form.slaAcceptanceMinutes) || 10,
        slaReportDelayHours: Number(form.slaReportDelayHours) || 24,
        notes: form.notes.trim() || undefined,
      }),
    onSuccess: () => {
      setMsg(`State ${form.name} saved.`);
      setDrawerOpen(false);
      setForm({
        name: '',
        code: '',
        operationalStatus: 'ACTIVE',
        slaAcceptanceMinutes: '10',
        slaReportDelayHours: '24',
        notes: '',
      });
      void qc.invalidateQueries({ queryKey: ['super-admin', 'states'] });
    },
  });

  const toggleStatusMut = useMutation({
    mutationFn: (payload: { code: string; operationalStatus: 'ACTIVE' | 'PAUSED'; notes?: string }) =>
      superAdminApi.updateState(payload.code, {
        operationalStatus: payload.operationalStatus,
        notes: payload.notes,
      }),
    onSuccess: (_res, vars) => {
      toast.success(`Territory ${vars.code} marked ${vars.operationalStatus === 'ACTIVE' ? 'Active' : 'Paused'}.`);
      setPauseTarget(null);
      setPauseReason('');
      void qc.invalidateQueries({ queryKey: ['super-admin', 'states'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to update state status'),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#101828]">
            States & Regional Territories
          </h1>
          <p className="text-xs text-[#667085]">
            Dynamically activate or pause operating states, configure SLA thresholds, and inspect state metrics.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#E4E7EC] bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`rounded-lg px-2.5 py-1 font-semibold ${viewMode === 'table' ? 'bg-[#101828] text-white' : 'text-[#667085]'}`}
            >
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`rounded-lg px-2.5 py-1 font-semibold ${viewMode === 'cards' ? 'bg-[#101828] text-white' : 'text-[#667085]'}`}
            >
              Cards
            </button>
          </div>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search state or code..."
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs"
          />
          <Button size="sm" onClick={() => setDrawerOpen(true)}>
            + Register State
          </Button>
        </div>
      </div>

      {msg ? (
        <div className="rounded-xl border border-[#BBF7D0] bg-[#DCFCE7] px-4 py-2.5 text-xs font-semibold text-[#15803D]">
          {msg}
        </div>
      ) : null}

      {viewMode === 'cards' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {states.map((st) => (
            <div key={st.code} className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="font-heading text-base font-bold text-[#101828]">
                    {st.name} <span className="text-xs font-normal text-[#667085]">({st.code})</span>
                  </h2>
                  <p className="text-[11px] text-[#667085]">
                    {st.activeCities} cities • {st.serviceablePincodes} PINs
                  </p>
                </div>
                <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${formatLifecycleStatus(st.operationalStatus).badgeClass}`}>
                  {formatLifecycleStatus(st.operationalStatus).label}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#F8FAFC] p-3 text-center text-xs">
                <div><p className="text-[10px] text-[#667085]">Bookings</p><strong>{st.totalBookings}</strong></div>
                <div><p className="text-[10px] text-[#667085]">GBV</p><strong>{formatInr(st.revenuePaise)}</strong></div>
                <div><p className="text-[10px] text-[#667085]">SLA</p><strong>{st.slaCompliancePct}%</strong></div>
              </div>
              <div className="mt-4 flex items-center justify-between gap-2">
                <Button size="sm" variant="outline" onClick={() => onNavigate(`super/states/${st.code}`)}>
                  Inspect 9 Tabs
                </Button>
                <Button
                  size="sm"
                  variant={st.operationalStatus === 'ACTIVE' ? 'outline' : 'primary'}
                  onClick={() =>
                    st.operationalStatus === 'ACTIVE'
                      ? setPauseTarget(st)
                      : toggleStatusMut.mutate({ code: st.code, operationalStatus: 'ACTIVE' })
                  }
                >
                  {st.operationalStatus === 'ACTIVE' ? 'Pause' : 'Activate'}
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        {isLoading ? (
          <p className="text-xs text-[#667085]">Loading state performance...</p>
        ) : (
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="py-2 pr-3">State</th>
                <th className="py-2 pr-3">Operational Status</th>
                <th className="py-2 pr-3">State Admins</th>
                <th className="py-2 pr-3">Cities / PINs</th>
                <th className="py-2 pr-3">Labs / Agents</th>
                <th className="py-2 pr-3">Bookings & Revenue</th>
                <th className="py-2 pr-3">SLA Compliance</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {states.map((st) => (
                <tr key={st.code} className="hover:bg-[#FFFDF5]">
                  <td className="py-3 pr-3 font-bold text-[#101828]">
                    <button
                      type="button"
                      onClick={() => onNavigate(`super/states/${st.code}`)}
                      className="text-left hover:underline"
                    >
                      {st.name} <span className="text-[11px] font-normal text-[#667085]">({st.code})</span>
                    </button>
                  </td>
                  <td className="py-3 pr-3">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${formatLifecycleStatus(st.operationalStatus).badgeClass}`}>
                      {formatLifecycleStatus(st.operationalStatus).label}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-[#475467]">
                    {st.assignedStateAdmins.length > 0
                      ? st.assignedStateAdmins.map((a) => a.fullName).join(', ')
                      : 'Unassigned'}
                  </td>
                  <td className="py-3 pr-3">
                    {st.activeCities} cities • {st.serviceablePincodes} PINs
                  </td>
                  <td className="py-3 pr-3">
                    {st.activeLabs} labs • {st.activeAgents} agents
                  </td>
                  <td className="py-3 pr-3">
                    <span className="font-bold text-[#101828]">{st.totalBookings}</span> ({formatInr(st.revenuePaise)})
                  </td>
                  <td className="py-3 pr-3 whitespace-nowrap">
                    {st.totalBookings === 0 ? (
                      <EnterpriseBadge tone="neutral">No data</EnterpriseBadge>
                    ) : (
                      <EnterpriseBadge tone={st.slaCompliancePct >= 95 ? 'success' : 'warning'}>
                        {st.slaCompliancePct}% •{' '}
                        {st.slaAcceptanceMinutes
                          ? `${st.slaAcceptanceMinutes}m SLA`
                          : 'SLA not set'}
                      </EnterpriseBadge>
                    )}
                  </td>
                  <td className="py-3 whitespace-nowrap">
                    <div className="flex items-center gap-2 whitespace-nowrap">
                      <Button
                        size="sm"
                        variant="outline"
                        className="whitespace-nowrap shrink-0"
                        onClick={() => onNavigate(`super/states/${st.code}`)}
                      >
                        View Detail
                      </Button>
                      <Button
                        size="sm"
                        variant={st.operationalStatus === 'ACTIVE' ? 'outline' : 'primary'}
                        className="whitespace-nowrap shrink-0"
                        onClick={() =>
                          st.operationalStatus === 'ACTIVE'
                            ? setPauseTarget(st)
                            : toggleStatusMut.mutate({
                                code: st.code,
                                operationalStatus: 'ACTIVE',
                              })
                        }
                      >
                        {st.operationalStatus === 'ACTIVE' ? 'Pause' : 'Activate'}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      )}

      <SideDrawer
        open={Boolean(pauseTarget)}
        onClose={() => {
          setPauseTarget(null);
          setPauseReason('');
        }}
        title={`Confirm Territory Pause — ${pauseTarget?.name ?? ''}`}
      >
        {pauseTarget ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 space-y-1 text-[#991B1B]">
              <p className="font-bold">Operational Impact Summary</p>
              <p>Active Labs: <strong>{pauseTarget.activeLabs}</strong> • Field Agents: <strong>{pauseTarget.activeAgents}</strong></p>
              <p>Cities: <strong>{pauseTarget.activeCities}</strong> • PINs: <strong>{pauseTarget.serviceablePincodes}</strong></p>
              <p>Total Historical Bookings: <strong>{pauseTarget.totalBookings}</strong></p>
            </div>
            <div>
              <label className="font-semibold text-[#101828]">Mandatory Audit Reason (min 5 chars)</label>
              <textarea
                rows={3}
                value={pauseReason}
                onChange={(e) => setPauseReason(e.target.value)}
                placeholder="Reason for temporarily pausing state bookings..."
                className="mt-1 w-full rounded-xl border border-[#E4E7EC] p-3"
              />
            </div>
            <Button
              className="w-full"
              disabled={toggleStatusMut.isPending || pauseReason.trim().length < 5}
              onClick={() =>
                toggleStatusMut.mutate({
                  code: pauseTarget.code,
                  operationalStatus: 'PAUSED',
                  notes: pauseReason.trim(),
                })
              }
            >
              {toggleStatusMut.isPending ? 'Pausing State...' : 'Confirm Territory Pause'}
            </Button>
          </div>
        ) : null}
      </SideDrawer>

      <SideDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Activate / Configure State">
        <div className="space-y-4 text-xs">
          <div>
            <label className="font-semibold text-[#101828]">State Name</label>
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g., Maharashtra"
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-[#101828]">State Code</label>
              <input
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                placeholder="e.g., MH"
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="font-semibold text-[#101828]">Operational Status</label>
              <select
                value={form.operationalStatus}
                onChange={(e) =>
                  setForm((f) => ({ ...f, operationalStatus: e.target.value as 'ACTIVE' | 'PAUSED' }))
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="PAUSED">PAUSED</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-[#101828]">Acceptance SLA (mins)</label>
              <input
                type="number"
                value={form.slaAcceptanceMinutes}
                onChange={(e) => setForm((f) => ({ ...f, slaAcceptanceMinutes: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="font-semibold text-[#101828]">Report Delay SLA (hrs)</label>
              <input
                type="number"
                value={form.slaReportDelayHours}
                onChange={(e) => setForm((f) => ({ ...f, slaReportDelayHours: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
          </div>
          <div>
            <label className="font-semibold text-[#101828]">Operational Notes</label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              rows={3}
              className="mt-1 w-full rounded-xl border border-[#E4E7EC] p-3"
            />
          </div>
          <Button
            className="w-full"
            disabled={upsertMut.isPending || !form.name.trim() || !form.code.trim()}
            onClick={() => upsertMut.mutate()}
          >
            {upsertMut.isPending ? 'Saving...' : 'Save State Configuration'}
          </Button>
        </div>
      </SideDrawer>
    </div>
  );
};

export const SuperAdminStateDetailPage: React.FC<{ stateCode?: string }> = ({ stateCode = '' }) => {
  const code = stateCode;
  const { superAdminApi, onNavigate } = useAdminPortal();
  const [activeTab, setActiveTab] = useState<
    'overview' | 'admins' | 'cities' | 'labs' | 'agents' | 'bookings' | 'settlements' | 'sla' | 'activity'
  >('overview');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['super-admin', 'state-detail', code],
    queryFn: () => superAdminApi.getStateDetail(code),
    enabled: Boolean(code),
  });

  if (isLoading) return <p className="text-xs text-[#667085]">Loading state intelligence...</p>;
  if (isError || !data) {
    return (
      <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-5 text-xs text-[#DC2626]">
        Could not load state detail for {code}.
      </div>
    );
  }

  const STATE_TABS = [
    ['overview', 'Overview'],
    ['admins', `Admins (${data.admins.length})`],
    ['cities', `Cities (${data.cities.length})`],
    ['labs', `Labs (${data.labs.length})`],
    ['agents', `Agents (${data.agents.length})`],
    ['bookings', `Bookings (${data.bookings.length})`],
    ['settlements', `Settlements (${data.settlements.length})`],
    ['sla', 'SLA Policy'],
    ['activity', 'Activity'],
  ] as const;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button size="sm" variant="outline" onClick={() => onNavigate('super/states')}>
            <ArrowLeft className="mr-1 h-3.5 w-3.5" />
            All States
          </Button>
          <div>
            <h1 className="font-heading text-2xl font-bold text-[#101828]">
              {data.state.name} ({data.state.code})
            </h1>
            <p className="text-xs text-[#667085]">
              9-module state governance workspace across admins, labs, agents, bookings & settlements.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${formatLifecycleStatus(data.state.operationalStatus).badgeClass}`}>
            {formatLifecycleStatus(data.state.operationalStatus).label}
          </span>
          <Button size="sm" onClick={() => void superAdminApi.exportCsv('bookings', data.state.name)}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export CSV
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E4E7EC] bg-white p-2 shadow-sm">
        {STATE_TABS.map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setActiveTab(k)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
              activeTab === k ? 'bg-[#FFCC00] font-bold text-[#101828]' : 'text-[#667085] hover:bg-[#F8FAFC]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {activeTab === 'overview' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard label="State Admins" value={data.admins.length} icon={Globe2} tone="yellow" />
          <KpiCard label="Serviceable Cities" value={data.cities.length} icon={Globe2} tone="info" />
          <KpiCard label="Laboratories" value={data.labs.length} icon={CheckCircle2} tone="success" />
          <KpiCard label="Collection Partners" value={data.agents.length} icon={AlertTriangle} tone="warning" />
        </div>
      ) : null}

      {activeTab === 'admins' ? (
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm space-y-2">
          {data.admins.map((ad) => (
            <div key={ad._id} className="flex items-center justify-between rounded-xl border border-[#E4E7EC] p-3 text-xs">
              <div><p className="font-bold text-[#101828]">{ad.fullName}</p><p className="text-[#667085]">{ad.email}</p></div>
              <EnterpriseBadge tone={ad.status === 'ACTIVE' ? 'success' : 'warning'}>{formatLifecycleStatus(ad.status).label}</EnterpriseBadge>
            </div>
          ))}
          {data.admins.length === 0 ? <p className="text-xs text-[#667085]">No State Admin currently assigned.</p> : null}
        </div>
      ) : null}

      {activeTab === 'cities' ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.cities.map((c) => (
            <div key={c._id} className="rounded-xl border border-[#E4E7EC] bg-white p-4 text-xs">
              <p className="font-bold text-[#101828]">{c.name}</p>
              <p className="text-[#667085]">{c.district || data.state.name}</p>
            </div>
          ))}
        </div>
      ) : null}

      {activeTab === 'labs' ? (
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm space-y-2">
          {data.labs.map((lab) => (
            <div key={lab._id} className="flex items-center justify-between rounded-xl border border-[#E4E7EC] p-3 text-xs">
              <div><p className="font-bold text-[#101828]">{lab.name}</p><p className="text-[#667085]">{lab.city} • {lab.reportTurnaroundHours}h TAT</p></div>
              <EnterpriseBadge tone={lab.verificationStatus === 'APPROVED' ? 'success' : 'warning'}>{formatLifecycleStatus(lab.verificationStatus).label}</EnterpriseBadge>
            </div>
          ))}
        </div>
      ) : null}

      {activeTab === 'agents' ? (
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm space-y-2">
          {data.agents.map((ag) => (
            <div key={ag._id} className="flex items-center justify-between rounded-xl border border-[#E4E7EC] p-3 text-xs">
              <div><p className="font-bold text-[#101828]">{ag.fullName}</p><p className="text-[#667085]">{ag.city}</p></div>
              <EnterpriseBadge tone={ag.availability === 'ONLINE' ? 'success' : 'neutral'}>{formatLifecycleStatus(ag.availability).label}</EnterpriseBadge>
            </div>
          ))}
        </div>
      ) : null}

      {activeTab === 'bookings' ? (
        <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
              <tr><th className="py-2 pr-3">Booking #</th><th className="py-2 pr-3">Patient</th><th className="py-2 pr-3">City / PIN</th><th className="py-2 pr-3">Laboratory</th><th className="py-2 pr-3">Status</th><th className="py-2">Amount</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {data.bookings.slice(0, 20).map((b) => (
                <tr key={b._id}>
                  <td className="py-2.5 pr-3 font-mono font-bold">{b.bookingNumber}</td>
                  <td className="py-2.5 pr-3">{b.patientName}</td>
                  <td className="py-2.5 pr-3">{b.city} ({b.pincode})</td>
                  <td className="py-2.5 pr-3">{b.laboratoryName}</td>
                  <td className="py-2.5 pr-3"><EnterpriseBadge tone="info">{formatLifecycleStatus(b.status).label}</EnterpriseBadge></td>
                  <td className="py-2.5 font-semibold">{formatInr(b.totalPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {activeTab === 'settlements' ? (
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm space-y-2 text-xs">
          {data.settlements.map((s) => (
            <div key={s._id} className="flex items-center justify-between rounded-xl border border-[#E4E7EC] p-3">
              <div><p className="font-mono font-bold text-[#101828]">{s.settlementRef}</p><p className="text-[#667085]">{s.laboratoryName}</p></div>
              <div className="text-right"><strong>{formatInr(s.netPayablePaise)}</strong><span className="block text-[10px] text-[#667085]">{formatLifecycleStatus(s.status).label}</span></div>
            </div>
          ))}
          {data.settlements.length === 0 ? <p className="text-[#667085]">No settlement records for this state yet.</p> : null}
        </div>
      ) : null}

      {activeTab === 'sla' || activeTab === 'activity' ? (
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm text-xs space-y-2">
          <p className="font-bold text-[#101828]">Territory SLA Policy & Activity</p>
          <p className="text-[#667085]">Collection acceptance target: <strong>{data.state.slaAcceptanceMinutes ?? 10} minutes</strong>.</p>
          <p className="text-[#667085]">Active territory status: <strong>{formatLifecycleStatus(data.state.operationalStatus).label}</strong>.</p>
        </div>
      ) : null}
    </div>
  );
};

export const SuperAdminAnalyticsPage: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const [preset, setPreset] = useState('30d');
  const [state, setState] = useState('ALL');
  const { data: states = [] } = useQuery({
    queryKey: ['super-admin', 'states'],
    queryFn: () => superAdminApi.getStates(),
  });
  const { data: analytics, isLoading } = useQuery({
    queryKey: ['super-admin', 'analytics', preset, state],
    queryFn: () => superAdminApi.getAnalytics({ preset, state }),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#101828]">
            Analytics & Cross-State Intelligence
          </h1>
          <p className="text-xs text-[#667085]">
            Dynamic MongoDB aggregations segmented by timeframe, operating state, and laboratory partner.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value)}
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="this_month">This Month</option>
            <option value="fy">Financial Year</option>
          </select>
          <select
            value={state}
            onChange={(e) => setState(e.target.value)}
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs"
          >
            <option value="ALL">All States</option>
            {states.map((s) => (
              <option key={s.code} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
          <Button size="sm" variant="outline" onClick={() => void superAdminApi.exportCsv('bookings', state)}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Bookings CSV
          </Button>
          <Button size="sm" variant="outline" onClick={() => void superAdminApi.exportCsv('transactions')}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Transactions CSV
          </Button>
        </div>
      </div>

      {isLoading || !analytics ? (
        <p className="text-xs text-[#667085]">Computing cross-state analytics...</p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Total Bookings" value={analytics.summary.totalBookings} icon={Globe2} tone="yellow" />
            <KpiCard label="Gross Revenue" value={formatInr(analytics.summary.grossRevenuePaise)} icon={IndianRupee} tone="success" />
            <KpiCard label="Completion Rate" value={`${analytics.summary.completionRatePct}%`} icon={CheckCircle2} tone="info" />
            <KpiCard label="Published Reports" value={analytics.summary.publishedReportsCount} icon={AlertTriangle} tone="warning" />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
              <h2 className="font-heading text-base font-bold text-[#101828]">Daily Bookings Trend</h2>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.trends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="bookings" fill="#FFCC00" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
              <h2 className="font-heading text-base font-bold text-[#101828]">Top Laboratories by Volume</h2>
              <div className="mt-4 space-y-2.5 max-h-64 overflow-y-auto">
                {analytics.labPerformance.map((lab) => (
                  <div key={lab.laboratoryName} className="flex items-center justify-between rounded-xl border border-[#E4E7EC] p-3 text-xs">
                    <div>
                      <p className="font-bold text-[#101828]">{lab.laboratoryName}</p>
                      <p className="text-[#667085]">{lab.completed} completed</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-[#101828]">{lab.bookings} bookings</p>
                      <p className="text-[#667085]">{formatInr(lab.revenuePaise)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export const SuperAdminControlTowerPage: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const qc = useQueryClient();
  const [selectedState, setSelectedState] = useState('ALL');
  const [escTab, setEscTab] = useState<'OPEN' | 'ACKNOWLEDGED' | 'IN_REVIEW' | 'RESOLVED'>('OPEN');
  const [selectedEsc, setSelectedEsc] = useState<{
    id: string;
    code: string;
    status: string;
    assignedOwnerName?: string;
    description: string;
    internalNotes?: Array<{ note: string; authorEmail: string; createdAt: string }>;
  } | null>(null);
  const [ownerName, setOwnerName] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [nextStatus, setNextStatus] = useState<'ACKNOWLEDGED' | 'IN_REVIEW' | 'RESOLVED'>('RESOLVED');

  const { data: states = [] } = useQuery({
    queryKey: ['super-admin', 'states'],
    queryFn: () => superAdminApi.getStates(),
  });
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['super-admin', 'control-tower', selectedState],
    queryFn: () => superAdminApi.getControlTower(selectedState),
  });

  const sweepMut = useMutation({
    mutationFn: () => superAdminApi.runSlaSweep(selectedState),
    onSuccess: (res) => {
      toast.success(`SLA sweep checked ${res.checkedBookings} bookings — ${res.createdCount} new escalation(s).`);
      void qc.invalidateQueries({ queryKey: ['super-admin', 'control-tower'] });
    },
  });

  const noteMut = useMutation({
    mutationFn: () =>
      superAdminApi.addEscalationNote(selectedEsc!.id, {
        note: noteInput.trim(),
        assignedOwnerName: ownerName.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Internal escalation note saved.');
      setNoteInput('');
      void qc.invalidateQueries({ queryKey: ['super-admin', 'control-tower'] });
    },
  });

  const resolveMut = useMutation({
    mutationFn: () =>
      superAdminApi.resolveEscalation(selectedEsc!.id, {
        resolutionNote: noteInput.trim(),
        status: nextStatus,
        assignedOwnerName: ownerName.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success(`Escalation transitioned to ${formatLifecycleStatus(nextStatus).label}.`);
      setSelectedEsc(null);
      setNoteInput('');
      setOwnerName('');
      void qc.invalidateQueries({ queryKey: ['super-admin', 'control-tower'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to update escalation'),
  });

  const allOpen = data?.openEscalations ?? [];
  const resolvedList = data?.resolvedEscalations ?? [];
  const filteredEscalations =
    escTab === 'RESOLVED'
      ? resolvedList
      : allOpen.filter((e) => e.status === escTab);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#101828]">
            Live SLA Control Tower
          </h1>
          <p className="text-xs text-[#667085]">
            Multi-stage incident workflow, unassigned dispatch queues, failed collections & escalation audit log.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs"
          >
            <option value="ALL">All States</option>
            {states.map((s) => (
              <option key={s.code} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
          <Button size="sm" variant="outline" onClick={() => void refetch()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button size="sm" onClick={() => sweepMut.mutate()} disabled={sweepMut.isPending}>
            {sweepMut.isPending ? 'Scanning SLAs...' : 'Run SLA Escalation Sweep'}
          </Button>
        </div>
      </div>

      {sweepMut.data ? (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs font-semibold text-[#92400E]">
          Last Sweep evaluated {sweepMut.data.checkedBookings} bookings & {sweepMut.data.checkedReports} delayed reports — raised {sweepMut.data.createdCount} new escalation(s).
        </div>
      ) : null}

      {isLoading || !data ? (
        <p className="text-xs text-[#667085]">Loading control tower telemetry...</p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Unassigned Bookings" value={data.unassignedBookings.length} icon={ShieldAlert} tone="warning" />
            <KpiCard label="Failed Collections" value={data.failedCollections.length} icon={AlertTriangle} tone="warning" />
            <KpiCard label="Delayed Reports" value={data.delayedReports.length} icon={AlertTriangle} tone="info" />
            <KpiCard label="Open / Active Escalations" value={allOpen.length} icon={ShieldAlert} tone="yellow" />
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E4E7EC] bg-white p-2 shadow-sm">
            {(
              [
                ['OPEN', `Open (${allOpen.filter((e) => e.status === 'OPEN').length})`],
                ['ACKNOWLEDGED', `Acknowledged (${allOpen.filter((e) => e.status === 'ACKNOWLEDGED').length})`],
                ['IN_REVIEW', `In Progress (${allOpen.filter((e) => e.status === 'IN_REVIEW').length})`],
                ['RESOLVED', `Resolved (${resolvedList.length})`],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setEscTab(k)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                  escTab === k ? 'bg-[#FFCC00] font-bold text-[#101828]' : 'text-[#667085] hover:bg-[#F8FAFC]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
            <h2 className="font-heading text-base font-bold text-[#101828]">
              {formatLifecycleStatus(escTab).label} Escalations ({filteredEscalations.length})
            </h2>
            <table className="mt-4 w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
                <tr>
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-3">Booking</th>
                  <th className="py-2 pr-3">State / City</th>
                  <th className="py-2 pr-3">Description & Age</th>
                  <th className="py-2 pr-3">Owner</th>
                  <th className="py-2 pr-3">Priority</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filteredEscalations.map((esc) => {
                  const elapsedMins = Math.max(
                    1,
                    Math.round((Date.now() - new Date(esc.createdAt).getTime()) / 60_000),
                  );
                  return (
                    <tr key={esc._id}>
                      <td className="py-2.5 pr-3 font-mono font-bold">{esc.escalationCode}</td>
                      <td className="py-2.5 pr-3 font-mono">{esc.bookingNumber}</td>
                      <td className="py-2.5 pr-3">{esc.state} / {esc.city}</td>
                      <td className="py-2.5 pr-3 text-[#475467]">
                        <p>{esc.description}</p>
                        <span className="text-[10px] text-[#667085]">
                          Open duration: {formatDurationMinutes(elapsedMins)} • Logged {formatIstDateTime(esc.createdAt)}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-[#475467]">{esc.assignedOwnerName || 'Unassigned'}</td>
                      <td className="py-2.5 pr-3">
                        <EnterpriseBadge tone={esc.priority === 'CRITICAL' ? 'error' : 'warning'}>
                          {formatLifecycleStatus(esc.priority).label}
                        </EnterpriseBadge>
                      </td>
                      <td className="py-2.5">
                        {esc.status !== 'RESOLVED' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedEsc({
                                id: esc._id,
                                code: esc.escalationCode,
                                status: esc.status,
                                assignedOwnerName: esc.assignedOwnerName,
                                description: esc.description,
                                internalNotes: 'internalNotes' in esc ? esc.internalNotes : undefined,
                              });
                              setOwnerName(esc.assignedOwnerName ?? '');
                              setNextStatus('RESOLVED');
                            }}
                          >
                            Manage
                          </Button>
                        ) : (
                          <span className="text-[11px] font-semibold text-[#16A34A]">Resolved</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredEscalations.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-[#667085]">
                      No escalations in {formatLifecycleStatus(escTab).label} status.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </>
      )}

      <SideDrawer
        open={Boolean(selectedEsc)}
        onClose={() => setSelectedEsc(null)}
        title={`Manage Incident — ${selectedEsc?.code ?? ''}`}
      >
        {selectedEsc ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3">
              <p className="font-semibold text-[#101828]">{selectedEsc.description}</p>
              <p className="mt-1 text-[11px] text-[#667085]">
                Current status: {formatLifecycleStatus(selectedEsc.status).label}
              </p>
            </div>

            {selectedEsc.internalNotes && selectedEsc.internalNotes.length > 0 ? (
              <div className="space-y-1.5">
                <p className="font-bold text-[#101828]">Internal Audit Notes</p>
                {selectedEsc.internalNotes.map((n, idx) => (
                  <div key={idx} className="rounded-lg border border-[#F1F5F9] p-2">
                    <p className="text-[#101828]">{n.note}</p>
                    <p className="text-[10px] text-[#667085]">{n.authorEmail} • {formatIstDateTime(n.createdAt)}</p>
                  </div>
                ))}
              </div>
            ) : null}

            <div>
              <label className="font-semibold text-[#101828]">Assigned Incident Owner</label>
              <input
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="e.g., Ops Lead / State Admin name"
                className="mt-1 h-9 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>

            <div>
              <label className="font-semibold text-[#101828]">Workflow Transition</label>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as typeof nextStatus)}
                className="mt-1 h-9 w-full rounded-xl border border-[#E4E7EC] bg-white px-3"
              >
                <option value="ACKNOWLEDGED">Acknowledge Incident</option>
                <option value="IN_REVIEW">Move to In Progress</option>
                <option value="RESOLVED">Resolve Incident</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-[#101828]">Audit Note / Resolution Reason (min 3 chars)</label>
              <textarea
                rows={3}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Document phlebotomist dispatch, lab coordination, or resolution..."
                className="mt-1 w-full rounded-xl border border-[#E4E7EC] p-3"
              />
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                disabled={noteMut.isPending || noteInput.trim().length < 2}
                onClick={() => noteMut.mutate()}
              >
                Save Note Only
              </Button>
              <Button
                className="flex-1"
                disabled={resolveMut.isPending || (nextStatus === 'RESOLVED' && noteInput.trim().length < 3)}
                onClick={() => resolveMut.mutate()}
              >
                {resolveMut.isPending ? 'Updating...' : `Mark ${formatLifecycleStatus(nextStatus).label}`}
              </Button>
            </div>
          </div>
        ) : null}
      </SideDrawer>
    </div>
  );
};

export const SuperAdminPricingSimulatorPage: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const [inputs, setInputs] = useState({
    patientPayableRupees: '1499',
    discountRupees: '100',
    labProcessingCostRupees: '750',
    collectionPartnerPayoutRupees: '120',
    gatewayFeeBps: '200',
    taxRateBps: '0',
  });

  const simMut = useMutation({
    mutationFn: () =>
      superAdminApi.simulatePricing({
        patientPayablePaise: Math.round(Number(inputs.patientPayableRupees) * 100),
        discountPaise: Math.round(Number(inputs.discountRupees) * 100),
        labProcessingCostPaise: Math.round(Number(inputs.labProcessingCostRupees) * 100),
        collectionPartnerPayoutPaise: Math.round(Number(inputs.collectionPartnerPayoutRupees) * 100),
        gatewayFeeBps: Number(inputs.gatewayFeeBps) || 200,
        taxRateBps: Number(inputs.taxRateBps) || 0,
      }),
  });

  const result = simMut.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold text-[#101828]">
          Pricing & Operating Margin Simulator
        </h1>
        <p className="text-xs text-[#667085]">
          Non-mutating server calculation of net collection, gateway fees, tax, direct payouts, and Pathline operating contribution.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-6 space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-[#101828]">Patient Payable (₹)</label>
              <input
                type="number"
                value={inputs.patientPayableRupees}
                onChange={(e) => setInputs((p) => ({ ...p, patientPayableRupees: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="font-semibold text-[#101828]">Discount (₹)</label>
              <input
                type="number"
                value={inputs.discountRupees}
                onChange={(e) => setInputs((p) => ({ ...p, discountRupees: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="font-semibold text-[#101828]">Lab Processing Cost (₹)</label>
              <input
                type="number"
                value={inputs.labProcessingCostRupees}
                onChange={(e) => setInputs((p) => ({ ...p, labProcessingCostRupees: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="font-semibold text-[#101828]">Agent Payout (₹)</label>
              <input
                type="number"
                value={inputs.collectionPartnerPayoutRupees}
                onChange={(e) => setInputs((p) => ({ ...p, collectionPartnerPayoutRupees: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="font-semibold text-[#101828]">Gateway Fee (bps, 200=2%)</label>
              <input
                type="number"
                value={inputs.gatewayFeeBps}
                onChange={(e) => setInputs((p) => ({ ...p, gatewayFeeBps: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="font-semibold text-[#101828]">GST / Tax (bps)</label>
              <input
                type="number"
                value={inputs.taxRateBps}
                onChange={(e) => setInputs((p) => ({ ...p, taxRateBps: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
          </div>
          <Button className="w-full" onClick={() => simMut.mutate()} disabled={simMut.isPending}>
            <Calculator className="mr-1.5 h-4 w-4" />
            {simMut.isPending ? 'Calculating...' : 'Run Profitability Simulation'}
          </Button>
        </div>

        <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-6">
          <h2 className="font-heading text-base font-bold text-[#101828]">Simulation Breakdown</h2>
          {!result ? (
            <p className="mt-4 text-xs text-[#667085]">
              Adjust pricing inputs and run the simulation to inspect unit economics before saving rules.
            </p>
          ) : (
            <div className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between rounded-lg bg-[#F8FAFC] p-3">
                <span>Net Collected from Patient</span>
                <strong className="text-[#101828]">{formatInr(result.netCollectedPaise)}</strong>
              </div>
              <div className="flex justify-between rounded-lg bg-[#F8FAFC] p-3">
                <span>Payment Gateway Fee</span>
                <span>{formatInr(result.paymentGatewayFeePaise)}</span>
              </div>
              <div className="flex justify-between rounded-lg bg-[#F8FAFC] p-3">
                <span>Tax Amount</span>
                <span>{formatInr(result.taxAmountPaise)}</span>
              </div>
              <div className="flex justify-between rounded-lg bg-[#F8FAFC] p-3">
                <span>Total Direct Costs (Lab + Agent + Fee + Tax)</span>
                <span>{formatInr(result.totalDirectCostsPaise)}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[#FDE68A] bg-[#FFFDF2] p-4">
                <div>
                  <p className="font-bold text-[#101828]">Operating Contribution</p>
                  <p className="text-[11px] text-[#667085]">Margin: {result.marginPct}%</p>
                </div>
                <span className="font-heading text-xl font-extrabold text-[#15803D]">
                  {formatInr(result.operatingContributionPaise)}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const SuperAdminPayoutsPage: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const qc = useQueryClient();
  const [periodLabel, setPeriodLabel] = useState('Current Cycle');
  const [msg, setMsg] = useState<string | null>(null);

  const { data: payouts = [], isLoading } = useQuery({
    queryKey: ['super-admin', 'agent-payouts'],
    queryFn: () => superAdminApi.getAgentPayouts(),
  });

  const approveMut = useMutation({
    mutationFn: (row: { agentId: string; agentName: string; payablePaise: number }) =>
      superAdminApi.approveAgentPayout({
        agentId: row.agentId,
        agentName: row.agentName,
        amountPaise: row.payablePaise,
        periodLabel,
      }),
    onSuccess: (_res, vars) => {
      setMsg(`Approved payout for ${vars.agentName}.`);
      void qc.invalidateQueries({ queryKey: ['super-admin', 'agent-payouts'] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#101828]">
            Collection Partner Payouts & Finance Exports
          </h1>
          <p className="text-xs text-[#667085]">
            Completed doorstep collection payouts computed from verified handovers and settlement exports.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            value={periodLabel}
            onChange={(e) => setPeriodLabel(e.target.value)}
            placeholder="Period label"
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs"
          />
          <Button size="sm" variant="outline" onClick={() => void superAdminApi.exportCsv('settlements')}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export Settlements CSV
          </Button>
        </div>
      </div>

      {msg ? (
        <div className="rounded-xl border border-[#BBF7D0] bg-[#DCFCE7] px-4 py-2.5 text-xs font-semibold text-[#15803D]">
          {msg}
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        {isLoading ? (
          <p className="text-xs text-[#667085]">Calculating payable tasks...</p>
        ) : (
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="py-2 pr-3">Collection Partner</th>
                <th className="py-2 pr-3">State / City</th>
                <th className="py-2 pr-3">Verified Collections</th>
                <th className="py-2 pr-3">Payable Amount</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {payouts.map((row) => (
                <tr key={row.agentId}>
                  <td className="py-2.5 pr-3 font-bold text-[#101828]">{row.agentName}</td>
                  <td className="py-2.5 pr-3">{row.state} • {row.city}</td>
                  <td className="py-2.5 pr-3">{row.tasks} tasks</td>
                  <td className="py-2.5 pr-3 font-bold text-[#101828]">{formatInr(row.payablePaise)}</td>
                  <td className="py-2.5">
                    <Button
                      size="sm"
                      disabled={approveMut.isPending}
                      onClick={() => approveMut.mutate(row)}
                    >
                      Approve Payout
                    </Button>
                  </td>
                </tr>
              ))}
              {payouts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-[#667085]">
                    No pending collection partner payouts at this time.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};