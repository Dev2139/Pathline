import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Download,
  FlaskConical,
  MapPin,
  RefreshCw,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button, EnterpriseBadge, KpiCard, SideDrawer } from '@pathline/shared-ui';
import { useAdminPortal } from '../context/AdminPortalContext.js';

function formatInr(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(paise / 100));
}

export const StateAnalyticsPage: React.FC = () => {
  const { user, adminApi } = useAdminPortal();
  const stateName = user?.assignedStates[0] ?? 'Assigned State';
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'state-analytics', stateName],
    queryFn: () => adminApi.getStateAnalytics(),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#101828]">
            State Analytics — {stateName}
          </h1>
          <p className="text-xs text-[#667085]">
            City performance, daily booking velocity, and partner lab volumes inside your assigned state.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => void adminApi.exportStateCsv('bookings')}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Bookings CSV
          </Button>
          <Button size="sm" variant="outline" onClick={() => void adminApi.exportStateCsv('transactions')}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Transactions CSV
          </Button>
        </div>
      </div>

      {isLoading || !data ? (
        <p className="text-xs text-[#667085]">Loading state analytics...</p>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
            <h2 className="font-heading text-base font-bold text-[#101828]">City Volume Breakdown</h2>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.cityDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                  <XAxis dataKey="city" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="bookings" fill="#FFCC00" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
            <h2 className="font-heading text-base font-bold text-[#101828]">Top Laboratories in {stateName}</h2>
            <div className="mt-4 space-y-2.5 max-h-64 overflow-y-auto">
              {data.labSummary.map((lab) => (
                <div key={lab.laboratoryName} className="flex items-center justify-between rounded-xl border border-[#E4E7EC] p-3 text-xs">
                  <span className="font-bold text-[#101828]">{lab.laboratoryName}</span>
                  <span>{lab.bookings} bookings • {formatInr(lab.revenuePaise)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const StateControlTowerPage: React.FC = () => {
  const qc = useQueryClient();
  const { user, adminApi } = useAdminPortal();
  const stateName = user?.assignedStates[0] ?? 'Assigned State';

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin', 'control-tower', stateName],
    queryFn: () => adminApi.getControlTower(),
  });

  const sweepMut = useMutation({
    mutationFn: () => adminApi.runSlaSweep(),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'control-tower'] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#101828]">
            State SLA Control Tower — {stateName}
          </h1>
          <p className="text-xs text-[#667085]">
            Delayed dispatch queue, failed collections, delayed reports, and state escalations.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => void refetch()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button size="sm" onClick={() => sweepMut.mutate()} disabled={sweepMut.isPending}>
            {sweepMut.isPending ? 'Scanning...' : 'Run State SLA Sweep'}
          </Button>
        </div>
      </div>

      {sweepMut.data ? (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs font-semibold text-[#92400E]">
          Checked {sweepMut.data.checkedBookings} bookings & {sweepMut.data.checkedReports} delayed reports — created {sweepMut.data.createdCount} escalation(s).
        </div>
      ) : null}

      {isLoading || !data ? (
        <p className="text-xs text-[#667085]">Loading state control tower...</p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Unassigned Bookings" value={data.unassignedBookings.length} icon={ShieldAlert} tone="warning" />
            <KpiCard label="Failed Collections" value={data.failedCollections.length} icon={AlertTriangle} tone="warning" />
            <KpiCard label="Delayed Reports" value={data.delayedReports.length} icon={FlaskConical} tone="info" />
            <KpiCard label="Open Escalations" value={data.openEscalations.length} icon={ShieldAlert} tone="yellow" />
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
            <h2 className="font-heading text-base font-bold text-[#101828]">
              Open State Escalations ({data.openEscalations.length})
            </h2>
            <table className="mt-4 w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
                <tr>
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-3">Booking</th>
                  <th className="py-2 pr-3">City</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Description</th>
                  <th className="py-2">Priority</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {data.openEscalations.map((esc) => (
                  <tr key={esc._id}>
                    <td className="py-2.5 pr-3 font-mono font-bold">{esc.escalationCode}</td>
                    <td className="py-2.5 pr-3 font-mono">{esc.bookingNumber}</td>
                    <td className="py-2.5 pr-3">{esc.city}</td>
                    <td className="py-2.5 pr-3">{esc.category}</td>
                    <td className="py-2.5 pr-3 text-[#475467]">{esc.description}</td>
                    <td className="py-2.5">
                      <EnterpriseBadge tone={esc.priority === 'CRITICAL' ? 'error' : 'warning'}>
                        {esc.priority}
                      </EnterpriseBadge>
                    </td>
                  </tr>
                ))}
                {data.openEscalations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-[#667085]">
                      No open SLA escalations in {stateName}.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};

export const StateTerritoriesPage: React.FC = () => {
  const qc = useQueryClient();
  const { user, adminApi } = useAdminPortal();
  const stateName = user?.assignedStates[0] ?? 'Assigned State';
  const [pinFilter, setPinFilter] = useState('');
  const [cityModal, setCityModal] = useState(false);
  const [pinModal, setPinModal] = useState(false);
  const [cityForm, setCityForm] = useState({ name: '', district: '' });
  const [pinForm, setPinForm] = useState({ cityId: '', pincode: '', locality: '', district: '' });
  const [msg, setMsg] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'territories'],
    queryFn: () => adminApi.getTerritories(),
  });

  const createCityMut = useMutation({
    mutationFn: () => adminApi.createTerritoryCity({ name: cityForm.name.trim(), district: cityForm.district.trim() || undefined }),
    onSuccess: () => {
      setMsg(`Registered city ${cityForm.name} in ${stateName}.`);
      setCityModal(false);
      setCityForm({ name: '', district: '' });
      void qc.invalidateQueries({ queryKey: ['admin', 'territories'] });
    },
  });

  const createPinMut = useMutation({
    mutationFn: () =>
      adminApi.createTerritoryPincode({
        cityId: pinForm.cityId,
        pincode: pinForm.pincode.trim(),
        locality: pinForm.locality.trim(),
        district: pinForm.district.trim() || undefined,
      }),
    onSuccess: () => {
      setMsg(`Added service PIN ${pinForm.pincode}.`);
      setPinModal(false);
      setPinForm({ cityId: '', pincode: '', locality: '', district: '' });
      void qc.invalidateQueries({ queryKey: ['admin', 'territories'] });
    },
  });

  const filteredAreas = (data?.areas ?? []).filter(
    (a) =>
      !pinFilter.trim() ||
      a.pincode.includes(pinFilter.trim()) ||
      a.locality.toLowerCase().includes(pinFilter.trim().toLowerCase()) ||
      a.cityName.toLowerCase().includes(pinFilter.trim().toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#101828]">
            Cities & Serviceable PIN Codes — {stateName}
          </h1>
          <p className="text-xs text-[#667085]">
            Manage cities, districts, service PIN codes, and monitor active laboratory & agent coverage.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={pinFilter}
            onChange={(e) => setPinFilter(e.target.value)}
            placeholder="Filter PIN, city or locality..."
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs"
          />
          <Button size="sm" variant="outline" onClick={() => setCityModal(true)}>
            + Add City
          </Button>
          <Button size="sm" onClick={() => setPinModal(true)}>
            + Add Service PIN
          </Button>
        </div>
      </div>

      {msg ? (
        <div className="rounded-xl border border-[#BBF7D0] bg-[#DCFCE7] px-4 py-2.5 text-xs font-semibold text-[#15803D]">
          {msg}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard label="Registered Cities" value={data?.cities.length ?? 0} icon={MapPin} tone="yellow" />
        <KpiCard label="Serviceable PINs" value={data?.areas.length ?? 0} icon={CheckCircle2} tone="success" />
        <KpiCard
          label="Zero-Coverage PINs"
          value={(data?.areas ?? []).filter((a) => a.coveringLabsCount === 0 || a.coveringAgentsCount === 0).length}
          icon={AlertTriangle}
          tone="warning"
        />
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        {isLoading ? (
          <p className="text-xs text-[#667085]">Loading territory coverage...</p>
        ) : (
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="py-2 pr-3">PIN Code</th>
                <th className="py-2 pr-3">Locality</th>
                <th className="py-2 pr-3">City / District</th>
                <th className="py-2 pr-3">Covering Labs</th>
                <th className="py-2 pr-3">Covering Agents</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filteredAreas.slice(0, 100).map((area) => (
                <tr key={area._id}>
                  <td className="py-2.5 pr-3 font-mono font-bold text-[#101828]">{area.pincode}</td>
                  <td className="py-2.5 pr-3">{area.locality}</td>
                  <td className="py-2.5 pr-3">
                    {area.cityName}
                    {area.district ? ` (${area.district})` : ''}
                  </td>
                  <td className="py-2.5 pr-3">
                    <EnterpriseBadge tone={area.coveringLabsCount > 0 ? 'success' : 'warning'}>
                      {area.coveringLabsCount} labs
                    </EnterpriseBadge>
                  </td>
                  <td className="py-2.5 pr-3">
                    <EnterpriseBadge tone={area.coveringAgentsCount > 0 ? 'info' : 'warning'}>
                      {area.coveringAgentsCount} agents
                    </EnterpriseBadge>
                  </td>
                  <td className="py-2.5">
                    <EnterpriseBadge tone={area.isActive ? 'success' : 'neutral'}>
                      {area.isActive ? 'SERVICEABLE' : 'PAUSED'}
                    </EnterpriseBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <SideDrawer open={cityModal} onClose={() => setCityModal(false)} title={`Register City in ${stateName}`}>
        <div className="space-y-4 text-xs">
          <div>
            <label className="font-semibold text-[#101828]">City Name</label>
            <input
              value={cityForm.name}
              onChange={(e) => setCityForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g., Haldwani"
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div>
            <label className="font-semibold text-[#101828]">District (optional)</label>
            <input
              value={cityForm.district}
              onChange={(e) => setCityForm((f) => ({ ...f, district: e.target.value }))}
              placeholder="e.g., Nainital"
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <Button
            className="w-full"
            disabled={createCityMut.isPending || !cityForm.name.trim()}
            onClick={() => createCityMut.mutate()}
          >
            Save City in {stateName}
          </Button>
        </div>
      </SideDrawer>

      <SideDrawer open={pinModal} onClose={() => setPinModal(false)} title={`Add Serviceable PIN in ${stateName}`}>
        <div className="space-y-4 text-xs">
          <div>
            <label className="font-semibold text-[#101828]">Select City</label>
            <select
              value={pinForm.cityId}
              onChange={(e) => setPinForm((f) => ({ ...f, cityId: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            >
              <option value="">Select city...</option>
              {(data?.cities ?? []).map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-semibold text-[#101828]">6-Digit PIN Code</label>
            <input
              value={pinForm.pincode}
              onChange={(e) => setPinForm((f) => ({ ...f, pincode: e.target.value }))}
              placeholder="263139"
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div>
            <label className="font-semibold text-[#101828]">Locality / Area Name</label>
            <input
              value={pinForm.locality}
              onChange={(e) => setPinForm((f) => ({ ...f, locality: e.target.value }))}
              placeholder="Dahariya / Central Market"
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <Button
            className="w-full"
            disabled={createPinMut.isPending || !pinForm.cityId || !/^[1-9]\d{5}$/.test(pinForm.pincode.trim())}
            onClick={() => createPinMut.mutate()}
          >
            Save Serviceable PIN
          </Button>
        </div>
      </SideDrawer>
    </div>
  );
};

const LAB_TABS = [
  'Overview',
  'Tests & Packages',
  'Bookings',
  'Samples',
  'Medical Reports',
  'Collection Partners',
  'Financial Statements',
  'Documents',
  'Activity History',
] as const;

export const StateLaboratoryDetailPage: React.FC<{ labId?: string }> = ({ labId = '' }) => {
  const id = labId;
  const { adminApi, user, onNavigate } = useAdminPortal();
  const [activeTab, setActiveTab] = useState<(typeof LAB_TABS)[number]>('Overview');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'lab-detail', id],
    queryFn: () => adminApi.getLaboratoryDetail(id),
    enabled: Boolean(id),
  });

  if (isLoading) return <p className="text-xs text-[#667085]">Loading laboratory detail...</p>;
  if (isError || !data) {
    return (
      <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-5 text-xs text-[#DC2626]">
        Laboratory could not be loaded or is outside your assigned state.
      </div>
    );
  }

  const lab = data.laboratory;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
            <Button size="sm" variant="outline" onClick={() => onNavigate(user?.portalScope === 'super-admin' ? 'super-admin/labs' : 'labs')}>
            <ArrowLeft className="mr-1 h-3.5 w-3.5" />
            All Laboratories
          </Button>
          <div>
            <h1 className="font-heading text-2xl font-bold text-[#101828]">{lab.name}</h1>
            <p className="text-xs text-[#667085]">
              {lab.city}, {lab.state} • {lab.branchArea} • TAT {lab.reportTurnaroundHours}h
            </p>
          </div>
        </div>
        <EnterpriseBadge tone={lab.verificationStatus === 'APPROVED' ? 'success' : 'warning'}>
          {lab.verificationStatus}
        </EnterpriseBadge>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-[#E4E7EC] pb-2">
        {LAB_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === tab
                ? 'bg-[#FFCC00] text-[#101828]'
                : 'bg-white text-[#667085] hover:bg-[#FFF9E5] hover:text-[#101828]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm text-xs">
        {activeTab === 'Overview' ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-lg bg-[#F8FAFC] p-3">
              <p className="text-[#667085]">Lab Code & Brand</p>
              <p className="mt-1 font-bold text-[#101828]">{lab.laboratoryCode || 'N/A'} • {lab.brandName || lab.name}</p>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] p-3">
              <p className="text-[#667085]">License & Accreditation</p>
              <p className="mt-1 font-bold text-[#101828]">{lab.licenseNumber || 'Pending'} / {lab.accreditationNumber || 'N/A'}</p>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] p-3">
              <p className="text-[#667085]">Address & Primary PIN</p>
              <p className="mt-1 font-bold text-[#101828]">
                {lab.address || lab.branchArea} ({lab.primaryPincode || lab.pincodes?.[0] || 'N/A'})
              </p>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] p-3">
              <p className="text-[#667085]">Daily Capacity</p>
              <p className="mt-1 font-bold text-[#101828]">{lab.dailyCapacity ?? 120} samples / day</p>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] p-3">
              <p className="text-[#667085]">Commission Rate</p>
              <p className="mt-1 font-bold text-[#101828]">{((lab.commissionBps ?? 1500) / 100).toFixed(2)}%</p>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] p-3">
              <p className="text-[#667085]">Service PIN Count</p>
              <p className="mt-1 font-bold text-[#101828]">{(lab.pincodes ?? []).length} covered PINs</p>
            </div>
          </div>
        ) : null}

        {activeTab === 'Tests & Packages' ? (
          <div className="space-y-4">
            <h3 className="font-bold text-[#101828]">Tests ({data.tests.length}) & Health Packages ({data.packages.length})</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {data.tests.slice(0, 20).map((t) => (
                <div key={t._id} className="flex justify-between rounded-lg border border-[#E4E7EC] p-2.5">
                  <span className="font-semibold">{t.name} ({t.code})</span>
                  <span>{formatInr(t.pricePaise)}</span>
                </div>
              ))}
              {data.packages.slice(0, 10).map((p) => (
                <div key={p._id} className="flex justify-between rounded-lg border border-[#FDE68A] bg-[#FFFCF2] p-2.5">
                  <span className="font-semibold">Package: {p.title}</span>
                  <span>{formatInr(p.finalPricePaise)}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {activeTab === 'Bookings' ? (
          <table className="w-full text-left">
            <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
              <tr><th className="py-2 pr-3">Booking #</th><th className="py-2 pr-3">Patient</th><th className="py-2 pr-3">Status</th><th className="py-2">Amount</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {data.bookings.map((b) => (
                <tr key={b._id}>
                  <td className="py-2 pr-3 font-mono font-bold">{b.bookingNumber}</td>
                  <td className="py-2 pr-3">{b.patientName}</td>
                  <td className="py-2 pr-3"><EnterpriseBadge tone="info">{b.status}</EnterpriseBadge></td>
                  <td className="py-2 font-semibold">{formatInr(b.totalPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}

        {activeTab === 'Samples' ? (
          <div className="space-y-2">
            {data.samples.map((s) => (
              <div key={s._id} className="flex justify-between rounded-lg border border-[#E4E7EC] p-2.5">
                <span className="font-mono font-bold">{s.barcode} — {s.bookingNumber}</span>
                <EnterpriseBadge tone="info">{s.status}</EnterpriseBadge>
              </div>
            ))}
            {data.samples.length === 0 ? <p className="text-[#667085]">No samples logged for this laboratory.</p> : null}
          </div>
        ) : null}

        {activeTab === 'Medical Reports' ? (
          <div className="space-y-2">
            {data.reports.map((r) => (
              <div key={r._id} className="flex justify-between rounded-lg border border-[#E4E7EC] p-2.5">
                <span className="font-mono font-bold">{r.reportNumber} (Booking {r.bookingNumber})</span>
                <EnterpriseBadge tone={r.status === 'PUBLISHED' ? 'success' : 'warning'}>{r.status}</EnterpriseBadge>
              </div>
            ))}
            {data.reports.length === 0 ? <p className="text-[#667085]">No medical report metadata recorded yet.</p> : null}
          </div>
        ) : null}

        {activeTab === 'Collection Partners' ? (
          <div className="space-y-2">
            {data.agents.map((a) => (
              <div key={a._id} className="flex justify-between rounded-lg border border-[#E4E7EC] p-2.5">
                <span className="font-semibold">{a.fullName} ({a.city} • {a.zone})</span>
                <EnterpriseBadge tone={a.availability === 'ONLINE' ? 'success' : 'neutral'}>{a.availability}</EnterpriseBadge>
              </div>
            ))}
            {data.agents.length === 0 ? <p className="text-[#667085]">No collection partners mapped to this city yet.</p> : null}
          </div>
        ) : null}

        {activeTab === 'Financial Statements' ? (
          <div className="space-y-2">
            {data.settlements.map((s) => (
              <div key={s._id} className="flex justify-between rounded-lg border border-[#E4E7EC] p-2.5">
                <span className="font-semibold">{s.settlementRef} ({s.periodLabel})</span>
                <span>Net {formatInr(s.netPayablePaise)} • <EnterpriseBadge tone="info">{s.status}</EnterpriseBadge></span>
              </div>
            ))}
            {data.settlements.length === 0 ? <p className="text-[#667085]">No settlement statements generated yet.</p> : null}
          </div>
        ) : null}

        {activeTab === 'Documents' ? (
          <div className="space-y-2">
            <p className="font-semibold text-[#101828]">Registered Credentials & Accreditation</p>
            <p>License Number: {lab.licenseNumber || 'Pending upload'}</p>
            <p>NABL / ISO Accreditation: {lab.accreditationNumber || 'N/A'} {lab.accreditationValidity ? `(Valid thru ${lab.accreditationValidity})` : ''}</p>
            <p>Contact: {lab.phone || 'N/A'} • {lab.email || 'N/A'}</p>
          </div>
        ) : null}

        {activeTab === 'Activity History' ? (
          <p className="text-[#667085]">
            Total bookings processed: {data.bookings.length} • Active tests: {data.tests.length} • Authorized collection partners: {data.agents.length}.
          </p>
        ) : null}
      </div>
    </div>
  );
};

export const StateLabsListView: React.FC = () => {
  const { adminApi, user, onNavigate } = useAdminPortal();
  const labDetailBase = user?.portalScope === 'super-admin' ? 'super-admin/labs' : 'labs';
  const [q, setQ] = useState('');
  const { data: labs = [], isLoading } = useQuery({ queryKey: ['admin', 'labs'], queryFn: adminApi.getLabs });

  const filtered = labs.filter(
    (l) => !q.trim() || l.name.toLowerCase().includes(q.toLowerCase()) || l.city.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#101828]">Laboratories in Scope</h1>
          <p className="text-xs text-[#667085]">Inspect partner and franchise labs across 9 operational dimensions.</p>
        </div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search laboratory or city..."
          className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs"
        />
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white">
        {isLoading ? (
          <p className="p-4 text-xs text-[#667085]">Loading laboratories...</p>
        ) : (
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Laboratory</th>
                <th className="p-3.5">City & Area</th>
                <th className="p-3.5">State</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">TAT</th>
                <th className="p-3.5">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {filtered.map((l) => (
                <tr key={l._id} className="hover:bg-[#FFFDF5]">
                  <td className="p-3.5 font-bold text-[#101828]">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-[#A16207]" />
                      {l.name}
                    </div>
                  </td>
                  <td className="p-3.5">{l.branchArea}, {l.city}</td>
                  <td className="p-3.5">{l.state}</td>
                  <td className="p-3.5">
                    <EnterpriseBadge tone={l.verificationStatus === 'APPROVED' ? 'success' : 'warning'}>
                      {l.verificationStatus}
                    </EnterpriseBadge>
                  </td>
                  <td className="p-3.5">{l.reportTurnaroundHours} hrs</td>
                  <td className="p-3.5">
                    <Button size="sm" variant="outline" onClick={() => onNavigate(`${labDetailBase}/${l._id}`)}>
                      View 9-Tab Detail
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export const StateAgentsManagementView: React.FC = () => {
  const { adminApi } = useAdminPortal();
  const qc = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    city: '',
    zone: '',
    pincodesText: '',
    agentType: 'PHLEBOTOMIST' as 'PHLEBOTOMIST' | 'COURIER',
    qualification: 'DMLT Certified Phlebotomist',
  });

  const { data: agents = [], isLoading } = useQuery({ queryKey: ['admin', 'agents'], queryFn: adminApi.getAgents });

  const inviteMut = useMutation({
    mutationFn: () =>
      adminApi.inviteAgent({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        city: form.city.trim(),
        zone: form.zone.trim(),
        pincodes: form.pincodesText.split(',').map((s) => s.trim()).filter(Boolean),
        agentType: form.agentType,
        qualification: form.qualification.trim(),
      }),
    onSuccess: () => {
      setMsg(`Invited Collection Partner ${form.fullName}.`);
      setDrawerOpen(false);
      setForm({
        fullName: '',
        email: '',
        phone: '',
        city: '',
        zone: '',
        pincodesText: '',
        agentType: 'PHLEBOTOMIST',
        qualification: 'DMLT Certified Phlebotomist',
      });
      void qc.invalidateQueries({ queryKey: ['admin', 'agents'] });
    },
  });

  const statusMut = useMutation({
    mutationFn: (payload: { id: string; approvalStatus: 'APPROVED' | 'SUSPENDED' }) =>
      adminApi.updateAgentStatus(payload.id, payload.approvalStatus),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'agents'] }),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#101828]">Collection Partners</h1>
          <p className="text-xs text-[#667085]">Invite certified phlebotomists & couriers and manage operational status.</p>
        </div>
        <Button size="sm" onClick={() => setDrawerOpen(true)}>
          <UserPlus className="mr-1.5 h-3.5 w-3.5" />
          Invite Collection Partner
        </Button>
      </div>

      {msg ? (
        <div className="rounded-xl border border-[#BBF7D0] bg-[#DCFCE7] px-4 py-2.5 text-xs font-semibold text-[#15803D]">
          {msg}
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white">
        {isLoading ? (
          <p className="p-4 text-xs text-[#667085]">Loading collection partners...</p>
        ) : (
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Partner Name</th>
                <th className="p-3.5">Type & Qualification</th>
                <th className="p-3.5">City / PINs</th>
                <th className="p-3.5">Availability</th>
                <th className="p-3.5">Approval</th>
                <th className="p-3.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {agents.map((a) => (
                <tr key={a._id}>
                  <td className="p-3.5 font-bold text-[#101828]">{a.fullName}</td>
                  <td className="p-3.5">{a.agentType} • {a.qualification}</td>
                  <td className="p-3.5">{a.city} ({a.pincodes.slice(0, 3).join(', ')})</td>
                  <td className="p-3.5">
                    <EnterpriseBadge tone={a.availability === 'ONLINE' ? 'success' : 'neutral'}>{a.availability}</EnterpriseBadge>
                  </td>
                  <td className="p-3.5">
                    <EnterpriseBadge tone={a.approvalStatus === 'APPROVED' ? 'success' : 'warning'}>{a.approvalStatus}</EnterpriseBadge>
                  </td>
                  <td className="p-3.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        statusMut.mutate({
                          id: a._id,
                          approvalStatus: a.approvalStatus === 'APPROVED' ? 'SUSPENDED' : 'APPROVED',
                        })
                      }
                    >
                      {a.approvalStatus === 'APPROVED' ? 'Suspend' : 'Activate'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <SideDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Invite Collection Partner">
        <div className="space-y-3 text-xs">
          <input
            placeholder="Full Name"
            value={form.fullName}
            onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
            className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
          />
          <input
            placeholder="Email address"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
          />
          <input
            placeholder="10-digit mobile number"
            value={form.phone}
            onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              placeholder="City"
              value={form.city}
              onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
              className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
            <input
              placeholder="Zone / Area"
              value={form.zone}
              onChange={(e) => setForm((f) => ({ ...f, zone: e.target.value }))}
              className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <input
            placeholder="PIN codes (comma separated, e.g., 263139, 263140)"
            value={form.pincodesText}
            onChange={(e) => setForm((f) => ({ ...f, pincodesText: e.target.value }))}
            className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
          />
          <select
            value={form.agentType}
            onChange={(e) => setForm((f) => ({ ...f, agentType: e.target.value as 'PHLEBOTOMIST' | 'COURIER' }))}
            className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
          >
            <option value="PHLEBOTOMIST">Qualified Phlebotomist</option>
            <option value="COURIER">Specimen Courier</option>
          </select>
          <Button
            className="w-full"
            disabled={inviteMut.isPending || !form.fullName || !form.email || !form.phone || !form.city}
            onClick={() => inviteMut.mutate()}
          >
            {inviteMut.isPending ? 'Sending Invite...' : 'Send Collection Partner Invitation'}
          </Button>
        </div>
      </SideDrawer>
    </div>
  );
};

export const StateSettlementsPage: React.FC = () => {
  const { adminApi } = useAdminPortal();
  const qc = useQueryClient();
  const [labId, setLabId] = useState('');
  const [periodLabel, setPeriodLabel] = useState('Monthly Statement');
  const [msg, setMsg] = useState<string | null>(null);

  const { data: labs = [] } = useQuery({ queryKey: ['admin', 'labs'], queryFn: adminApi.getLabs });
  const { data: settlements = [], isLoading } = useQuery({
    queryKey: ['admin', 'state-settlements'],
    queryFn: () => adminApi.getStateSettlements(),
  });

  const prepMut = useMutation({
    mutationFn: () => adminApi.prepareStateSettlement({ laboratoryId: labId, periodLabel }),
    onSuccess: (created) => {
      setMsg(`Prepared statement ${created.settlementRef} for Super Admin approval.`);
      void qc.invalidateQueries({ queryKey: ['admin', 'state-settlements'] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#101828]">State Laboratory Settlements</h1>
          <p className="text-xs text-[#667085]">Prepare settlement drafts for Super Admin approval and export state financial logs.</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void adminApi.exportStateCsv('transactions')}>
          <Download className="mr-1.5 h-3.5 w-3.5" />
          Export State Transactions CSV
        </Button>
      </div>

      {msg ? (
        <div className="rounded-xl border border-[#BBF7D0] bg-[#DCFCE7] px-4 py-2.5 text-xs font-semibold text-[#15803D]">
          {msg}
        </div>
      ) : null}

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[#E4E7EC] bg-white p-4 shadow-sm text-xs">
        <div className="flex-1 min-w-[200px]">
          <label className="font-semibold text-[#101828]">Select State Laboratory</label>
          <select
            value={labId}
            onChange={(e) => setLabId(e.target.value)}
            className="mt-1 h-9 w-full rounded-xl border border-[#E4E7EC] px-3"
          >
            <option value="">Choose laboratory...</option>
            {labs.map((l) => (
              <option key={l._id} value={l._id}>
                {l.name} ({l.city})
              </option>
            ))}
          </select>
        </div>
        <div className="w-56">
          <label className="font-semibold text-[#101828]">Settlement Period</label>
          <input
            value={periodLabel}
            onChange={(e) => setPeriodLabel(e.target.value)}
            className="mt-1 h-9 w-full rounded-xl border border-[#E4E7EC] px-3"
          />
        </div>
        <Button size="sm" disabled={!labId || prepMut.isPending} onClick={() => prepMut.mutate()}>
          Prepare Settlement Draft
        </Button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        {isLoading ? (
          <p className="text-xs text-[#667085]">Loading settlement statements...</p>
        ) : (
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="py-2 pr-3">Reference</th>
                <th className="py-2 pr-3">Laboratory</th>
                <th className="py-2 pr-3">Period</th>
                <th className="py-2 pr-3">Gross</th>
                <th className="py-2 pr-3">Net Payable</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {settlements.map((s) => (
                <tr key={s._id}>
                  <td className="py-2.5 pr-3 font-mono font-bold">{s.settlementRef}</td>
                  <td className="py-2.5 pr-3">{s.laboratoryName}</td>
                  <td className="py-2.5 pr-3">{s.periodLabel}</td>
                  <td className="py-2.5 pr-3">{formatInr(s.grossPaise)}</td>
                  <td className="py-2.5 pr-3 font-bold">{formatInr(s.netPayablePaise)}</td>
                  <td className="py-2.5"><EnterpriseBadge tone="info">{s.status}</EnterpriseBadge></td>
                </tr>
              ))}
              {settlements.length === 0 ? (
                <tr><td colSpan={6} className="py-6 text-center text-[#667085]">No settlements prepared yet.</td></tr>
              ) : null}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export const StateSupportTicketsView: React.FC = () => {
  const { adminApi } = useAdminPortal();
  const qc = useQueryClient();
  const { data: tickets = [] } = useQuery({ queryKey: ['admin', 'tickets'], queryFn: adminApi.getTickets });

  const updateMut = useMutation({
    mutationFn: (payload: { id: string; status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'; escalate?: boolean }) =>
      adminApi.updateSupportTicket(payload.id, {
        status: payload.status,
        escalateToSuperAdmin: payload.escalate,
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'tickets'] }),
  });

  return (
    <div className="space-y-4">
      <h1 className="font-heading text-2xl font-bold text-[#101828]">Support Tickets & Escalations</h1>
      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white">
        <table className="w-full min-w-[740px] text-left text-xs">
          <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="p-3.5">Ticket #</th>
              <th className="p-3.5">Customer</th>
              <th className="p-3.5">Category</th>
              <th className="p-3.5">Subject</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {tickets.map((t) => (
              <tr key={t._id}>
                <td className="p-3.5 font-mono font-bold">{t.ticketNumber}</td>
                <td className="p-3.5">{t.customerName}</td>
                <td className="p-3.5">{t.category}</td>
                <td className="p-3.5">{t.subject}</td>
                <td className="p-3.5"><EnterpriseBadge tone="info">{t.status}</EnterpriseBadge></td>
                <td className="p-3.5">
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateMut.mutate({ id: t._id, status: 'RESOLVED' })}
                    >
                      Mark Resolved
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateMut.mutate({ id: t._id, status: 'IN_PROGRESS', escalate: true })}
                    >
                      Escalate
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

export const StateActivityLogsPage: React.FC = () => {
  const { adminApi } = useAdminPortal();
  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['admin', 'activity-logs'],
    queryFn: () => adminApi.getStateActivityLogs(),
  });

  return (
    <div className="space-y-4">
      <h1 className="font-heading text-2xl font-bold text-[#101828]">My Activity Logs</h1>
      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        {isLoading ? (
          <p className="text-xs text-[#667085]">Loading activity trail...</p>
        ) : (
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="py-2 pr-3">Action</th>
                <th className="py-2 pr-3">Resource</th>
                <th className="py-2 pr-3">Summary</th>
                <th className="py-2">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {logs.map((ev) => (
                <tr key={ev._id}>
                  <td className="py-2.5 pr-3 font-mono font-bold">{ev.action}</td>
                  <td className="py-2.5 pr-3">{ev.resourceType}</td>
                  <td className="py-2.5 pr-3 text-[#475467]">{ev.summary}</td>
                  <td className="py-2.5">
                    <EnterpriseBadge tone={ev.result === 'ALLOWED' ? 'success' : 'error'}>{ev.result}</EnterpriseBadge>
                  </td>
                </tr>
              ))}
              {logs.length === 0 ? (
                <tr><td colSpan={4} className="py-6 text-center text-[#667085]">No activity logs recorded yet.</td></tr>
              ) : null}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export const PaginatedBookingsDirectoryView: React.FC = () => {
  const { user, adminApi, superAdminApi } = useAdminPortal();
  const isSuperAdmin = user?.portalScope === 'super-admin';
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('ALL');
  const [q, setQ] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['paginated-bookings', isSuperAdmin, page, status, q],
    queryFn: () =>
      isSuperAdmin
        ? superAdminApi.getPaginatedBookings({ page, limit: 20, status, q })
        : adminApi.getPaginatedBookings({ page, limit: 20, status, q }),
  });

  const items = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#101828]">
            {isSuperAdmin ? 'All Bookings Directory' : 'State Bookings Directory'}
          </h1>
          <p className="text-xs text-[#667085]">
            Server-side paginated operational directory ({pagination?.total ?? 0} total bookings).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={q}
            onChange={(e) => {
              setPage(1);
              setQ(e.target.value);
            }}
            placeholder="Search booking #, patient or lab..."
            className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs"
          />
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
          </select>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              void (isSuperAdmin ? superAdminApi.exportCsv('bookings') : adminApi.exportStateCsv('bookings'))
            }
          >
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export CSV
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white">
        {isLoading ? (
          <p className="p-4 text-xs text-[#667085]">Loading bookings...</p>
        ) : (
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Booking #</th>
                <th className="p-3.5">Patient</th>
                <th className="p-3.5">Location</th>
                <th className="p-3.5">Laboratory</th>
                <th className="p-3.5">Agent</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {items.map((b) => (
                <tr key={b._id}>
                  <td className="p-3.5 font-mono font-bold text-[#101828]">{b.bookingNumber}</td>
                  <td className="p-3.5">{b.patientName}</td>
                  <td className="p-3.5">{b.city}, {b.state} ({b.pincode})</td>
                  <td className="p-3.5">{b.laboratoryName}</td>
                  <td className="p-3.5">{b.assignedAgentName ?? 'Unassigned'}</td>
                  <td className="p-3.5"><EnterpriseBadge tone="yellow">{b.status}</EnterpriseBadge></td>
                  <td className="p-3.5 text-right font-bold">{formatInr(b.totalPaise)}</td>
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
    </div>
  );
};