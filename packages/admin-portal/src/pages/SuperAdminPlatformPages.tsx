import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  FlaskConical,
  KeyRound,
  Search,
  Settings,
  Users,
} from 'lucide-react';
import { Button, EnterpriseBadge, KpiCard } from '@pathline/shared-ui';
import { useAdminPortal } from '../context/AdminPortalContext.js';
import { formatIstDateTime, formatLifecycleStatus } from '../utils/formatters.js';

export const SuperAdminAgentsNetworkPage: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const [stateFilter, setStateFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const { data: states = [] } = useQuery({
    queryKey: ['super-admin', 'states'],
    queryFn: () => superAdminApi.getStates(),
  });

  const { data: agents = [], isLoading } = useQuery({
    queryKey: ['super-admin', 'agent-analytics', stateFilter, search],
    queryFn: () => superAdminApi.getAgentAnalytics({ state: stateFilter, q: search }),
  });

  const approvedCount = agents.filter((a) => a.approvalStatus === 'APPROVED').length;
  const onlineCount = agents.filter((a) => a.availability === 'ONLINE').length;
  const completedSum = agents.reduce((acc, a) => acc + a.completedCollections, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#111827]">
            Collection Agents Directory
          </h1>
          <p className="text-xs text-[#667085]">
            Pan-India field phlebotomists, specimen handlers, PIN coverage & completion rates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search agent or city..."
            className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs"
          />
          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs"
          >
            <option value="ALL">All States</option>
            {states.map((s) => (
              <option key={s.code} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Total Registered" value={agents.length} icon={Users} tone="info" />
        <KpiCard label="Verified Partners" value={approvedCount} icon={CheckCircle2} tone="success" />
        <KpiCard label="Online Dispatchable" value={onlineCount} icon={Clock} tone="yellow" />
        <KpiCard label="Verified Collections" value={completedSum} icon={FileCheck2} tone="purple" />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
        {isLoading ? (
          <p className="text-xs text-[#667085]">Loading collection network analytics...</p>
        ) : agents.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#667085]">
            No collection agents match the selected state or search criteria.
          </p>
        ) : (
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-[#E5E7EB] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="py-2 pr-3">Agent</th>
                <th className="py-2 pr-3">Role / Type</th>
                <th className="py-2 pr-3">Location & Zone</th>
                <th className="py-2 pr-3">Verification</th>
                <th className="py-2 pr-3">Availability</th>
                <th className="py-2 pr-3">Assignments</th>
                <th className="py-2 pr-3">Completed / Failed</th>
                <th className="py-2">Success Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {agents.map((ag) => (
                <tr key={ag._id} className="hover:bg-[#FFFDF5]">
                  <td className="py-2.5 pr-3">
                    <p className="font-bold text-[#111827]">{ag.fullName}</p>
                    <p className="text-[10px] text-[#667085]">{ag.pincodeCount} PINs authorized</p>
                  </td>
                  <td className="py-2.5 pr-3">
                    {formatLifecycleStatus(ag.agentType ?? 'PHLEBOTOMIST').label}
                  </td>
                  <td className="py-2.5 pr-3">
                    {ag.city}, {ag.state}
                    <span className="block text-[10px] text-[#667085]">{ag.zone}</span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                        formatLifecycleStatus(ag.approvalStatus).badgeClass
                      }`}
                    >
                      {formatLifecycleStatus(ag.approvalStatus).label}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                        formatLifecycleStatus(ag.availability).badgeClass
                      }`}
                    >
                      {formatLifecycleStatus(ag.availability).label}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-semibold">{ag.activeAssignments} active</td>
                  <td className="py-2.5 pr-3">
                    <span className="font-bold text-[#16A34A]">{ag.completedCollections}</span> /{' '}
                    <span className="text-[#DC2626]">{ag.failedCollections}</span>
                  </td>
                  <td className="py-2.5 font-bold text-[#111827]">
                    {ag.successRatePct !== null ? `${ag.successRatePct}%` : 'No history'}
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

export const SuperAdminReportsQualityPage: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const { data, isLoading } = useQuery({
    queryKey: ['super-admin', 'reports-quality'],
    queryFn: () => superAdminApi.getReportsQuality(),
  });

  if (isLoading || !data) {
    return <p className="text-xs text-[#667085]">Loading diagnostic quality telemetry...</p>;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-bold text-[#111827]">
          Reports & Diagnostic Quality Control
        </h1>
        <p className="text-xs text-[#667085]">
          Turnaround SLA compliance, pending authorizations, sample rejections & laboratory accuracy metrics.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Published Reports" value={data.summary.published} icon={FileCheck2} tone="success" />
        <KpiCard label="Pending / Review" value={data.summary.pending + data.summary.underReview} icon={Clock} tone="warning" />
        <KpiCard label="Overdue SLA Reports" value={data.summary.overdue} icon={AlertTriangle} tone={data.summary.overdue > 0 ? 'error' : 'info'} />
        <KpiCard
          label="Avg Lab TAT / Rejections"
          value={data.summary.avgTatHours !== null ? `${data.summary.avgTatHours}h` : 'N/A'}
          hint={`${data.summary.sampleRejections} rejected samples • ${data.summary.qualityGrievances} quality tickets`}
          icon={FlaskConical}
          tone="purple"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="overflow-x-auto rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-7">
          <h2 className="font-heading text-base font-bold text-[#111827]">Recent Diagnostic Reports</h2>
          <table className="mt-3 w-full min-w-[540px] text-left text-xs">
            <thead className="border-b border-[#E5E7EB] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="py-2 pr-3">Report #</th>
                <th className="py-2 pr-3">Booking</th>
                <th className="py-2 pr-3">Test</th>
                <th className="py-2 pr-3">Laboratory</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {data.reports.slice(0, 12).map((r) => (
                <tr key={r._id}>
                  <td className="py-2.5 pr-3 font-mono font-bold text-[#111827]">{r.reportNumber}</td>
                  <td className="py-2.5 pr-3 font-mono">{r.bookingNumber}</td>
                  <td className="py-2.5 pr-3">{r.testName}</td>
                  <td className="py-2.5 pr-3">{r.laboratoryName}</td>
                  <td className="py-2.5">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                        formatLifecycleStatus(r.status).badgeClass
                      }`}
                    >
                      {formatLifecycleStatus(r.status).label}
                    </span>
                  </td>
                </tr>
              ))}
              {data.reports.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-[#667085]">
                    No report records generated yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-5">
          <h2 className="font-heading text-base font-bold text-[#111827]">
            Laboratory TAT & Quality Leaderboard
          </h2>
          <div className="mt-3 space-y-2.5 max-h-80 overflow-y-auto text-xs">
            {data.labQuality.map((l) => (
              <div key={l._id} className="flex items-center justify-between rounded-xl border border-[#E5E7EB] p-3">
                <div>
                  <p className="font-bold text-[#111827]">{l.name}</p>
                  <p className="text-[11px] text-[#667085]">
                    {l.city}, {l.state} • Target {l.tatHours}h TAT
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-bold text-[#16A34A]">{l.publishedCount} published</span>
                  <span className="block text-[10px] text-[#DC2626]">{l.delayedCount} delayed</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const SuperAdminRolesPermissionsPage: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const { data: roles = [] } = useQuery({ queryKey: ['sa', 'roles'], queryFn: superAdminApi.getRoles });
  const { data: admins = [] } = useQuery({ queryKey: ['sa', 'admins'], queryFn: superAdminApi.getAdmins });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-bold text-[#111827]">Roles & RBAC Permissions</h1>
        <p className="text-xs text-[#667085]">
          Enterprise role hierarchy, permission boundaries, MFA policy coverage & cross-portal scopes.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {roles.map((r) => (
          <div key={r._id} className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#A16207]" />
                <h2 className="font-heading text-sm font-bold text-[#111827]">{r.name}</h2>
              </div>
              <EnterpriseBadge tone="yellow">{r.portal}</EnterpriseBadge>
            </div>
            <p className="mt-2 text-xs text-[#667085]">
              Assigned accounts: {admins.filter((a) => a.role === r.name).length}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {r.permissions.map((perm) => (
                <span
                  key={perm}
                  className="rounded-md border border-[#E5E7EB] bg-[#F6F8FA] px-2 py-0.5 font-mono text-[10px] text-[#344054]"
                >
                  {perm}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const SETTINGS_TABS = [
  { key: 'GENERAL', label: 'General' },
  { key: 'OPERATIONS', label: 'Operations' },
  { key: 'SLA', label: 'SLA Policies' },
  { key: 'COMMISSIONS', label: 'Commissions' },
  { key: 'FINANCE', label: 'Taxes & Fees' },
  { key: 'NOTIFICATIONS', label: 'Notifications' },
  { key: 'SECURITY', label: 'Security' },
  { key: 'CUSTOMER_APP', label: 'Customer App' },
  { key: 'FEATURE_FLAGS', label: 'Feature Flags' },
  { key: 'MAINTENANCE', label: 'Maintenance' },
] as const;

export const SuperAdminPlatformSettingsPage: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<(typeof SETTINGS_TABS)[number]['key']>('GENERAL');
  const [draftKey, setDraftKey] = useState('');
  const [draftVal, setDraftVal] = useState('');
  const [draftDesc, setDraftDesc] = useState('');

  const { data: settings = [] } = useQuery({
    queryKey: ['sa', 'settings'],
    queryFn: superAdminApi.getSettings,
  });
  const { data: flags = [] } = useQuery({
    queryKey: ['sa', 'flags'],
    queryFn: superAdminApi.getFeatureFlags,
  });
  const { data: catalogMode } = useQuery({
    queryKey: ['sa', 'catalog-availability'],
    queryFn: superAdminApi.getCatalogAvailabilityMode,
  });
  const { data: discountLimit } = useQuery({
    queryKey: ['sa', 'admin-discount-limit'],
    queryFn: superAdminApi.getAdminDiscountLimit,
  });
  const { data: collectionFee } = useQuery({
    queryKey: ['sa', 'collection-fee-policy'],
    queryFn: superAdminApi.getCollectionFeePolicy,
  });
  const [feeThresholdInrInput, setFeeThresholdInrInput] = useState('');
  const [feeChargeInrInput, setFeeChargeInrInput] = useState('');
  const effectiveFeeThreshold =
    feeThresholdInrInput !== ''
      ? feeThresholdInrInput
      : String(Math.round((collectionFee?.freeThresholdPaise ?? 99900) / 100));
  const effectiveFeeCharge =
    feeChargeInrInput !== ''
      ? feeChargeInrInput
      : String(Math.round((collectionFee?.feePaise ?? 20000) / 100));

  const collectionFeeMut = useMutation({
    mutationFn: (payload: { freeThresholdPaise: number; feePaise: number }) =>
      superAdminApi.setCollectionFeePolicy(payload),
    onSuccess: (res) => {
      toast.success(
        `Home collection fee updated: ₹${Math.round(res.feePaise / 100)} below ₹${Math.round(res.freeThresholdPaise / 100)} (FREE at/above).`,
      );
      setFeeThresholdInrInput(String(Math.round(res.freeThresholdPaise / 100)));
      setFeeChargeInrInput(String(Math.round(res.feePaise / 100)));
      void qc.invalidateQueries({ queryKey: ['sa', 'collection-fee-policy'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'collection-fee-policy'] });
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : 'Unable to update collection fee policy'),
  });
  const [discountLimitInput, setDiscountLimitInput] = useState<string>('');
  const effectiveDiscountInput =
    discountLimitInput !== '' ? discountLimitInput : String(discountLimit?.maxDiscountPercent ?? 20);

  const discountLimitMut = useMutation({
    mutationFn: (pct: number) => superAdminApi.setAdminDiscountLimit(pct),
    onSuccess: (res) => {
      toast.success(`Maximum Admin manual booking discount updated to ${res.maxDiscountPercent}%.`);
      setDiscountLimitInput(String(res.maxDiscountPercent));
      void qc.invalidateQueries({ queryKey: ['sa', 'admin-discount-limit'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'discount-limit'] });
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : 'Unable to update discount limit'),
  });

  const catalogModeMut = useMutation({
    mutationFn: (mode: 'universal' | 'territory_based') =>
      superAdminApi.setCatalogAvailabilityMode(mode),
    onSuccess: (res) => {
      toast.success(
        res.mode === 'universal'
          ? 'Universal catalog availability enabled across all locations.'
          : 'Territory-based catalog availability enabled (lab & PIN coverage enforced).',
      );
      void qc.invalidateQueries({ queryKey: ['sa', 'catalog-availability'] });
      void qc.invalidateQueries({ queryKey: ['sa', 'settings'] });
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : 'Unable to update catalog availability mode'),
  });

  const saveMut = useMutation({
    mutationFn: (payload: { key: string; category: string; value: string; description?: string }) =>
      superAdminApi.updateSettings([payload]),
    onSuccess: () => {
      toast.success('Platform setting saved and logged.');
      setDraftKey('');
      setDraftVal('');
      setDraftDesc('');
      void qc.invalidateQueries({ queryKey: ['sa', 'settings'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Save failed'),
  });

  const toggleFlagMut = useMutation({
    mutationFn: ({ key, enabled }: { key: string; enabled: boolean }) =>
      superAdminApi.toggleFeatureFlag(key, enabled),
    onSuccess: () => {
      toast.success('Feature flag updated.');
      void qc.invalidateQueries({ queryKey: ['sa', 'flags'] });
    },
  });

  const filteredSettings = settings.filter(
    (s) => s.category?.toUpperCase() === activeTab || activeTab === 'GENERAL',
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-bold text-[#111827]">Platform Settings</h1>
        <p className="text-xs text-[#667085]">
          Centralized operational policies, SLAs, commercial splits, notifications & feature flags.
        </p>
      </div>

      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#111827]">Home Collection Fee Policy</h2>
            <p className="mt-0.5 text-xs text-[#667085]">
              Orders below the minimum amount are charged the home sample collection fee. Orders at
              or above the threshold get <strong>FREE</strong> home collection.
            </p>
          </div>
          <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#047857]">
            ₹{Math.round((collectionFee?.feePaise ?? 20000) / 100)} below ₹
            {Math.round((collectionFee?.freeThresholdPaise ?? 99900) / 100)}
          </span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const threshold = Number(effectiveFeeThreshold);
            const fee = Number(effectiveFeeCharge);
            if (!Number.isFinite(threshold) || threshold < 0 || !Number.isFinite(fee) || fee < 0) {
              toast.error('Enter valid non-negative rupee amounts.');
              return;
            }
            collectionFeeMut.mutate({
              freeThresholdPaise: Math.round(threshold * 100),
              feePaise: Math.round(fee * 100),
            });
          }}
          className="mt-4 flex flex-wrap items-end gap-3"
        >
          <label className="text-xs font-semibold text-[#344054]">
            Free Collection Threshold (₹)
            <input
              type="number"
              min={0}
              step="1"
              value={effectiveFeeThreshold}
              onChange={(e) => setFeeThresholdInrInput(e.target.value)}
              className="mt-1 block h-10 w-44 rounded-xl border border-[#E5E7EB] px-3 text-sm font-bold text-[#111827] outline-none focus:border-[#22C55E]"
            />
          </label>
          <label className="text-xs font-semibold text-[#344054]">
            Collection Fee Below Threshold (₹)
            <input
              type="number"
              min={0}
              step="1"
              value={effectiveFeeCharge}
              onChange={(e) => setFeeChargeInrInput(e.target.value)}
              className="mt-1 block h-10 w-44 rounded-xl border border-[#E5E7EB] px-3 text-sm font-bold text-[#111827] outline-none focus:border-[#22C55E]"
            />
          </label>
          <button
            type="submit"
            disabled={collectionFeeMut.isPending}
            className="inline-flex h-10 items-center rounded-xl bg-[#22C55E] px-5 text-xs font-extrabold text-white transition hover:bg-[#16A34A] disabled:opacity-50"
          >
            {collectionFeeMut.isPending ? 'Saving...' : 'Save Collection Fee'}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#111827]">Admin Manual Booking Discount Limit</h2>
            <p className="mt-0.5 text-xs text-[#667085]">
              Control the maximum additional percentage discount an Admin can apply (with remarks)
              when booking an order for a patient.
            </p>
          </div>
          <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#047857]">
            Current cap: {discountLimit?.maxDiscountPercent ?? 20}%
          </span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const parsed = Number(effectiveDiscountInput);
            if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
              toast.error('Enter a percentage between 0 and 100.');
              return;
            }
            discountLimitMut.mutate(parsed);
          }}
          className="mt-4 flex flex-wrap items-end gap-3"
        >
          <label className="text-xs font-semibold text-[#344054]">
            Maximum Discount (%)
            <input
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={effectiveDiscountInput}
              onChange={(e) => setDiscountLimitInput(e.target.value)}
              className="mt-1 block h-10 w-36 rounded-xl border border-[#E5E7EB] px-3 text-sm font-bold text-[#111827] outline-none focus:border-[#22C55E]"
            />
          </label>
          <button
            type="submit"
            disabled={discountLimitMut.isPending}
            className="inline-flex h-10 items-center rounded-xl bg-[#22C55E] px-5 text-xs font-extrabold text-white transition hover:bg-[#16A34A] disabled:opacity-50"
          >
            {discountLimitMut.isPending ? 'Saving...' : 'Save Discount Limit'}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#111827]">Catalog Availability Mode</h2>
            <p className="mt-0.5 text-xs text-[#667085]">
              Switch between universal access (all active tests &amp; packages visible everywhere)
              and strict territory-based lab/PIN coverage. Takes effect immediately without
              redeploying.
            </p>
          </div>
          {catalogMode ? (
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                catalogMode.mode === 'universal'
                  ? 'bg-[#ECFDF5] text-[#047857]'
                  : 'bg-[#FEF3C7] text-[#92400E]'
              }`}
            >
              {catalogMode.mode === 'universal' ? 'Universal Active' : 'Territory-Based Active'}
            </span>
          ) : null}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={catalogModeMut.isPending}
            onClick={() => {
              if (catalogMode?.mode === 'universal') return;
              catalogModeMut.mutate('universal');
            }}
            className={`rounded-xl border p-4 text-left text-xs transition ${
              catalogMode?.mode === 'universal'
                ? 'border-[#047857] bg-[#ECFDF5] ring-1 ring-[#047857]/25'
                : 'border-[#E5E7EB] bg-white hover:border-[#CBD5E1]'
            }`}
          >
            <p className="font-bold text-[#111827]">Universal (All Locations)</p>
            <p className="mt-1 text-[#667085]">
              Every active, published test and health package is available across all states,
              cities, and PIN codes.
            </p>
          </button>

          <button
            type="button"
            disabled={catalogModeMut.isPending}
            onClick={() => {
              if (catalogMode?.mode === 'territory_based') return;
              const confirmed = window.confirm(
                'Switch to Territory-Based availability? Tests and packages without assigned active labs or PIN codes may become hidden for customers.',
              );
              if (confirmed) catalogModeMut.mutate('territory_based');
            }}
            className={`rounded-xl border p-4 text-left text-xs transition ${
              catalogMode?.mode === 'territory_based'
                ? 'border-[#B45309] bg-[#FFFBEB] ring-1 ring-[#B45309]/25'
                : 'border-[#E5E7EB] bg-white hover:border-[#CBD5E1]'
            }`}
          >
            <p className="font-bold text-[#111827]">Territory-Based (Lab &amp; PIN Coverage)</p>
            <p className="mt-1 text-[#667085]">
              Restrict catalog visibility and checkout to active partner laboratories and mapped
              serviceable PIN codes.
            </p>
          </button>
        </div>

        {catalogMode?.updatedAt ? (
          <p className="mt-3 text-[11px] text-[#667085]">
            Last updated (IST): {formatIstDateTime(catalogMode.updatedAt)} · Source:{' '}
            {catalogMode.source}
          </p>
        ) : null}
      </section>

      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E5E7EB] bg-white p-2 shadow-sm">
        {SETTINGS_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === t.key
                ? 'bg-[#FFCC00] text-[#111827] font-bold'
                : 'text-[#667085] hover:bg-[#F6F8FA] hover:text-[#111827]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'FEATURE_FLAGS' ? (
        <div className="space-y-3">
          {flags.map((f) => (
            <div
              key={f._id}
              className="flex items-center justify-between rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm"
            >
              <div>
                <p className="font-mono text-xs font-bold text-[#111827]">{f.key}</p>
                <p className="text-xs text-[#667085]">{f.description}</p>
              </div>
              <Button
                size="sm"
                variant={f.enabled ? 'primary' : 'outline'}
                onClick={() => toggleFlagMut.mutate({ key: f.key, enabled: !f.enabled })}
              >
                {f.enabled ? 'Enabled' : 'Disabled'}
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-7">
            <h2 className="font-heading text-base font-bold text-[#111827]">
              Configured Policies ({activeTab})
            </h2>
            {filteredSettings.map((s) => (
              <div
                key={s._id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#F1F5F9] bg-[#F6F8FA] p-3 text-xs"
              >
                <div>
                  <p className="font-mono font-bold text-[#111827]">{s.key}</p>
                  <p className="text-[11px] text-[#667085]">{s.description}</p>
                </div>
                <span className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 font-semibold text-[#111827]">
                  {s.value}
                </span>
              </div>
            ))}
            {filteredSettings.length === 0 ? (
              <p className="text-xs text-[#667085]">
                No custom overrides saved in {activeTab}. Add one on the right.
              </p>
            ) : null}
          </div>

          <div className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm lg:col-span-5 text-xs">
            <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[#111827]">
              <Settings className="h-4 w-4 text-[#A16207]" />
              Add or Update Policy
            </h2>
            <input
              placeholder="Policy key (e.g., SLA_ACCEPTANCE_DEFAULT_MINS)"
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
              className="h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
            />
            <input
              placeholder="Value"
              value={draftVal}
              onChange={(e) => setDraftVal(e.target.value)}
              className="h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
            />
            <textarea
              rows={2}
              placeholder="Operational description"
              value={draftDesc}
              onChange={(e) => setDraftDesc(e.target.value)}
              className="w-full rounded-xl border border-[#E5E7EB] p-3"
            />
            <Button
              size="sm"
              className="w-full bg-[#FFCC00] text-[#111827]"
              disabled={!draftKey.trim() || !draftVal.trim() || saveMut.isPending}
              onClick={() =>
                saveMut.mutate({
                  key: draftKey.trim().toUpperCase(),
                  category: activeTab,
                  value: draftVal.trim(),
                  description: draftDesc.trim() || undefined,
                })
              }
            >
              {saveMut.isPending ? 'Saving...' : 'Save Setting'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export const SuperAdminAuditLogsSearchPage: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const [q, setQ] = useState('');
  const [resultFilter, setResultFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['sa', 'audit-search', q, resultFilter, roleFilter],
    queryFn: () =>
      superAdminApi.searchAuditLogs({ q, result: resultFilter, role: roleFilter }),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#111827]">
            Immutable Audit Logs
          </h1>
          <p className="text-xs text-[#667085]">
            Searchable security & governance trail across all administrative portals.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#667085]" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search actor, action, summary..."
              className="h-9 rounded-xl border border-[#E5E7EB] bg-white pl-8 pr-3 text-xs"
            />
          </div>
          <select
            value={resultFilter}
            onChange={(e) => setResultFilter(e.target.value)}
            className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-2.5 text-xs"
          >
            <option value="ALL">All Results</option>
            <option value="SUCCESS">Success</option>
            <option value="DENIED">Denied</option>
          </select>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-2.5 text-xs"
          >
            <option value="ALL">All Roles</option>
            <option value="SUPER_ADMIN">Super Admin</option>
            <option value="STATE_ADMIN">State Admin</option>
            <option value="REGIONAL_ADMIN">Regional Admin</option>
          </select>
          <Button size="sm" variant="outline" onClick={() => void superAdminApi.exportCsv('audit-logs')}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export CSV
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        {isLoading ? (
          <p className="p-4 text-xs text-[#667085]">Loading audit ledger...</p>
        ) : (
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-[#E5E7EB] bg-[#F6F8FA] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Timestamp (IST)</th>
                <th className="p-3.5">Actor</th>
                <th className="p-3.5">Role</th>
                <th className="p-3.5">Action</th>
                <th className="p-3.5">Result</th>
                <th className="p-3.5">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {logs.map((l) => (
                <tr key={l._id} className="hover:bg-[#FFFDF5]">
                  <td className="p-3.5 whitespace-nowrap text-[#667085]">
                    {formatIstDateTime(l.createdAt)}
                  </td>
                  <td className="p-3.5 font-medium text-[#111827]">{l.actorEmail}</td>
                  <td className="p-3.5">{formatLifecycleStatus(l.actorRole).label}</td>
                  <td className="p-3.5 font-semibold text-[#A16207]">
                    {formatLifecycleStatus(l.action).label}
                  </td>
                  <td className="p-3.5">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                        formatLifecycleStatus(l.result).badgeClass
                      }`}
                    >
                      {l.result === 'SUCCESS' ? 'Success' : 'Denied'}
                    </span>
                  </td>
                  <td className="p-3.5 text-[#344054]">{l.summary}</td>
                </tr>
              ))}
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-[#667085]">
                    No audit records found matching current filters.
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