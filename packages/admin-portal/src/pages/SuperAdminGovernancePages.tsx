import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CheckCircle2, Plus, ShieldCheck } from 'lucide-react';
import { Button, EnterpriseBadge, SideDrawer } from '@pathline/shared-ui';
import { useAdminPortal } from '../context/AdminPortalContext.js';
import { formatLifecycleStatus } from '../utils/formatters.js';

function formatInr(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(paise / 100));
}

export const SuperAdminAdminsView: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const qc = useQueryClient();
  const { data: admins = [] } = useQuery({ queryKey: ['sa', 'admins'], queryFn: superAdminApi.getAdmins });
  const { data: roles = [] } = useQuery({ queryKey: ['sa', 'roles'], queryFn: superAdminApi.getRoles });
  const { data: labs = [] } = useQuery({ queryKey: ['sa', 'labs'], queryFn: superAdminApi.getLabs });
  const { data: agents = [] } = useQuery({ queryKey: ['sa', 'agents'], queryFn: superAdminApi.getAgents });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [assignLabId, setAssignLabId] = useState('');
  const [assignAdminId, setAssignAdminId] = useState('');
  const [assignAgentId, setAssignAgentId] = useState('');
  const [form, setForm] = useState({
    email: '',
    fullName: '',
    role: 'REGIONAL_ADMIN',
    portalScope: 'admin' as 'admin' | 'super-admin',
    assignedStatesText: '',
    assignedCitiesText: '',
    password: '',
    sendInvite: false,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      superAdminApi.createAdmin({
        email: form.email,
        fullName: form.fullName,
        role: form.role,
        portalScope: 'admin',
        assignedStates: form.assignedStatesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        assignedCities: form.assignedCitiesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        password: form.sendInvite || !form.password ? undefined : form.password,
        sendInvite: form.sendInvite,
      }),
    onSuccess: () => {
      toast.success(form.sendInvite ? 'Administrator invitation issued' : 'Administrator account created');
      setDrawerOpen(false);
      void qc.invalidateQueries({ queryKey: ['sa', 'admins'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to create admin'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'SUSPENDED' }) =>
      superAdminApi.updateAdminStatus(id, status),
    onSuccess: () => {
      toast.success('Account status updated');
      void qc.invalidateQueries({ queryKey: ['sa', 'admins'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Update failed'),
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => superAdminApi.revokeAdminSessions(id),
    onSuccess: () => toast.success('All active sessions revoked for user'),
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to revoke sessions'),
  });

  const assignLabMutation = useMutation({
    mutationFn: () =>
      superAdminApi.assignLaboratoryToAdmin({
        laboratoryId: assignLabId,
        adminId: assignAdminId,
        isPrimary: true,
      }),
    onSuccess: () => {
      toast.success('Laboratory assigned to administrator');
      setAssignLabId('');
      void qc.invalidateQueries({ queryKey: ['sa', 'labs'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Assignment failed'),
  });

  const assignAgentMutation = useMutation({
    mutationFn: () =>
      superAdminApi.assignAgentToAdmin({
        agentId: assignAgentId,
        adminId: assignAdminId,
        isPrimary: true,
      }),
    onSuccess: () => {
      toast.success('Collection partner assigned to administrator');
      setAssignAgentId('');
      void qc.invalidateQueries({ queryKey: ['sa', 'agents'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Assignment failed'),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101828]">
            Administrators & Roles
          </h1>
          <p className="text-sm text-[#667085]">
            Manage privileged accounts, MFA enforcement, and RBAC permission templates.
          </p>
        </div>
        <Button
          size="sm"
          className="bg-[#FFCC00] hover:bg-[#F5B800] text-[#101828]"
          onClick={() => setDrawerOpen(true)}
        >
          <Plus className="mr-1.5 h-4 w-4" /> Create Admin
        </Button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="p-3.5">Name</th>
              <th className="p-3.5">Email</th>
              <th className="p-3.5">Portal</th>
              <th className="p-3.5">Role</th>
              <th className="p-3.5">MFA</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {admins.map((a) => (
              <tr key={a._id}>
                <td className="p-3.5 font-bold text-[#101828]">{a.fullName}</td>
                <td className="p-3.5">{a.email}</td>
                <td className="p-3.5">{a.portalScope}</td>
                <td className="p-3.5 font-semibold text-[#A16207]">{formatLifecycleStatus(a.role).label}</td>
                <td className="p-3.5">
                  <EnterpriseBadge tone={a.mfaEnabled ? 'success' : 'warning'}>
                    {a.mfaEnabled ? 'Enabled' : 'Disabled'}
                  </EnterpriseBadge>
                </td>
                <td className="p-3.5">
                  <EnterpriseBadge tone={a.status === 'ACTIVE' ? 'success' : 'error'}>
                    {formatLifecycleStatus(a.status).label}
                  </EnterpriseBadge>
                </td>
                <td className="p-3.5 text-right space-x-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      superAdminApi
                        .createAdmin({
                          email: a.email,
                          fullName: a.fullName,
                          role: a.role,
                          portalScope: a.portalScope === 'super-admin' ? 'super-admin' : 'admin',
                          sendInvite: true,
                        })
                        .then(() => toast.success(`Activation invite re-issued to ${a.email}`))
                        .catch((err) => toast.error(err instanceof Error ? err.message : 'Unable to send invite'))
                    }
                  >
                    Resend Invite
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => revokeMutation.mutate(a._id)}
                  >
                    Revoke Sessions
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      statusMutation.mutate({
                        id: a._id,
                        status: a.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                      })
                    }
                  >
                    {a.status === 'ACTIVE' ? 'Suspend' : 'Restore'}
                  </Button>
                </td>
              </tr>
            ))}
            {admins.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center">
                  <p className="text-xs font-semibold text-[#101828]">No regional or state administrators provisioned yet.</p>
                  <Button
                    size="sm"
                    className="mt-3 bg-[#FFCC00] text-[#101828]"
                    onClick={() => setDrawerOpen(true)}
                  >
                    <Plus className="mr-1.5 h-3.5 w-3.5" /> Invite First State Admin
                  </Button>
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#E4E7EC] bg-white p-5 lg:grid-cols-2">
        <div className="space-y-3">
          <h2 className="font-heading text-base font-bold text-[#101828]">
            Assign Laboratory to Admin
          </h2>
          <select
            value={assignAdminId}
            onChange={(e) => setAssignAdminId(e.target.value)}
            className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs"
          >
            <option value="">Select Managing Admin...</option>
            {admins
              .filter((a) => a.portalScope === 'admin' && a.status === 'ACTIVE')
              .map((a) => (
                <option key={a._id} value={a._id}>
                  {a.fullName} ({a.email})
                </option>
              ))}
          </select>
          <div className="flex gap-2">
            <select
              value={assignLabId}
              onChange={(e) => setAssignLabId(e.target.value)}
              className="h-10 flex-1 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs"
            >
              <option value="">Select Laboratory...</option>
              {labs.map((l) => (
                <option key={l._id} value={l._id}>
                  {l.name} ({l.city})
                </option>
              ))}
            </select>
            <Button
              size="sm"
              disabled={!assignAdminId || !assignLabId || assignLabMutation.isPending}
              className="bg-[#FFCC00] text-[#101828]"
              onClick={() => assignLabMutation.mutate()}
            >
              Assign Lab
            </Button>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="font-heading text-base font-bold text-[#101828]">
            Assign Collection Partner to Admin
          </h2>
          <div className="flex gap-2">
            <select
              value={assignAgentId}
              onChange={(e) => setAssignAgentId(e.target.value)}
              className="h-10 flex-1 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs"
            >
              <option value="">Select Collection Partner...</option>
              {agents.map((ag) => (
                <option key={ag._id} value={ag._id}>
                  {ag.fullName} ({ag.city})
                </option>
              ))}
            </select>
            <Button
              size="sm"
              disabled={!assignAdminId || !assignAgentId || assignAgentMutation.isPending}
              className="bg-[#FFCC00] text-[#101828]"
              onClick={() => assignAgentMutation.mutate()}
            >
              Assign Agent
            </Button>
          </div>
          <p className="text-[11px] text-[#667085]">
            Reassignments automatically preserve historical entity ownership records in the audit ledger.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-[#E4E7EC] bg-white p-5">
        <h2 className="font-heading text-base font-bold text-[#101828]">Role Permission Matrix</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {roles.map((r) => (
            <div key={r._id} className="rounded-xl border border-[#E4E7EC] p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-[#101828]">{r.name}</p>
                <EnterpriseBadge tone="yellow">{r.portal}</EnterpriseBadge>
              </div>
              <p className="mt-2 text-xs text-[#667085]">{r.permissions.join(', ')}</p>
            </div>
          ))}
        </div>
      </div>

      <SideDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Provision Regional Administrator">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4 text-xs"
        >
          <input
            required
            placeholder="Full Name"
            value={form.fullName}
            onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
            className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
          />
          <input
            required
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
          />
          <input
            placeholder="Assigned States (comma separated, e.g. Gujarat, Uttarakhand)"
            value={form.assignedStatesText}
            onChange={(e) => setForm((f) => ({ ...f, assignedStatesText: e.target.value }))}
            className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
          />
          <input
            placeholder="Assigned Cities (comma separated, e.g. Ahmedabad, Haldwani)"
            value={form.assignedCitiesText}
            onChange={(e) => setForm((f) => ({ ...f, assignedCitiesText: e.target.value }))}
            className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
          />
          <label className="flex items-center gap-2 font-semibold text-[#344054]">
            <input
              type="checkbox"
              checked={form.sendInvite}
              onChange={(e) => setForm((f) => ({ ...f, sendInvite: e.target.checked }))}
            />
            Send secure activation invite (Admin sets own password)
          </label>
          {!form.sendInvite ? (
            <input
              required
              type="password"
              minLength={8}
              placeholder="Initial Password (min 8 chars)"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          ) : null}
          <Button type="submit" className="w-full bg-[#FFCC00] hover:bg-[#F5B800] text-[#101828]">
            {form.sendInvite ? 'Send Invitation' : 'Create Admin Account'}
          </Button>
        </form>
      </SideDrawer>
    </div>
  );
};

export const SuperAdminApprovalsView: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const qc = useQueryClient();
  const { data: labs = [] } = useQuery({ queryKey: ['sa', 'labs'], queryFn: superAdminApi.getLabs });
  const { data: agents = [] } = useQuery({ queryKey: ['sa', 'agents'], queryFn: superAdminApi.getAgents });

  const labMut = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'APPROVED' | 'REJECTED' | 'SUSPENDED' }) =>
      superAdminApi.approveLab(id, decision),
    onSuccess: () => {
      toast.success('Laboratory verification updated');
      void qc.invalidateQueries({ queryKey: ['sa', 'labs'] });
    },
  });

  const agentMut = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'APPROVED' | 'REJECTED' | 'SUSPENDED' }) =>
      superAdminApi.approveAgent(id, decision),
    onSuccess: () => {
      toast.success('Collection professional verification updated');
      void qc.invalidateQueries({ queryKey: ['sa', 'agents'] });
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-extrabold text-[#101828]">
        Marketplace Onboarding Approvals
      </h1>

      <div className="rounded-xl border border-[#E4E7EC] bg-white p-5">
        <h2 className="font-heading text-base font-bold text-[#101828]">Partner Laboratories</h2>
        <div className="mt-4 space-y-3">
          {labs.map((l) => (
            <div key={l._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E7EC] p-4">
              <div>
                <p className="text-sm font-bold text-[#101828]">{l.name}</p>
                <p className="text-xs text-[#667085]">{l.branchArea}, {l.city}</p>
              </div>
              <div className="flex items-center gap-2">
                <EnterpriseBadge tone={l.verificationStatus === 'APPROVED' ? 'success' : 'warning'}>
                  {l.verificationStatus}
                </EnterpriseBadge>
                {l.verificationStatus !== 'APPROVED' ? (
                  <Button
                    size="sm"
                    className="bg-[#FFCC00] hover:bg-[#F5B800] text-[#101828]"
                    onClick={() => labMut.mutate({ id: l._id, decision: 'APPROVED' })}
                  >
                    Approve
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => labMut.mutate({ id: l._id, decision: 'SUSPENDED' })}
                  >
                    Suspend
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[#E4E7EC] bg-white p-5">
        <h2 className="font-heading text-base font-bold text-[#101828]">Collection Professionals</h2>
        <div className="mt-4 space-y-3">
          {agents.map((a) => (
            <div key={a._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E7EC] p-4">
              <div>
                <p className="text-sm font-bold text-[#101828]">{a.fullName}</p>
                <p className="text-xs text-[#667085]">{a.agentType} • {a.city}</p>
              </div>
              <div className="flex items-center gap-2">
                <EnterpriseBadge tone={a.approvalStatus === 'APPROVED' ? 'success' : 'warning'}>
                  {a.approvalStatus}
                </EnterpriseBadge>
                {a.approvalStatus !== 'APPROVED' ? (
                  <Button
                    size="sm"
                    className="bg-[#FFCC00] hover:bg-[#F5B800] text-[#101828]"
                    onClick={() => agentMut.mutate({ id: a._id, decision: 'APPROVED' })}
                  >
                    Approve
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const SuperAdminLocationsFinanceView: React.FC<{ tab: 'locations' | 'finance' }> = ({ tab }) => {
  const { superAdminApi } = useAdminPortal();
  const qc = useQueryClient();
  const { data: cities = [] } = useQuery({ queryKey: ['sa', 'cities'], queryFn: superAdminApi.getCities, enabled: tab === 'locations' });
  const { data: settlements = [] } = useQuery({ queryKey: ['sa', 'settlements'], queryFn: superAdminApi.getSettlements, enabled: tab === 'finance' });
  const { data: coupons = [] } = useQuery({ queryKey: ['sa', 'coupons'], queryFn: superAdminApi.getCoupons, enabled: tab === 'finance' });

  const approveSettlement = useMutation({
    mutationFn: (id: string) => superAdminApi.approveSettlement(id),
    onSuccess: () => {
      toast.success('Settlement approved');
      void qc.invalidateQueries({ queryKey: ['sa', 'settlements'] });
    },
  });

  if (tab === 'locations') {
    return (
      <div className="space-y-4">
        <h1 className="font-heading text-2xl font-extrabold text-[#101828]">
          Cities & Serviceability Coverage
        </h1>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cities.map((c) => (
            <div key={c._id} className="rounded-xl border border-[#E4E7EC] bg-white p-4">
              <div className="flex items-center justify-between">
                <p className="font-bold text-[#101828]">{c.name}</p>
                {c.isPopular ? <EnterpriseBadge tone="yellow">Popular City</EnterpriseBadge> : null}
              </div>
              <p className="mt-1 text-xs text-[#667085]">{c.state} • Landmark: {c.landmarkName}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-extrabold text-[#101828]">
        Laboratory Settlements & Coupons
      </h1>
      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white">
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr><th className="p-3.5">Ref</th><th className="p-3.5">Laboratory</th><th className="p-3.5">Period</th><th className="p-3.5 text-right">Net Payable</th><th className="p-3.5">Status</th><th className="p-3.5 text-right">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {settlements.map((s) => (
              <tr key={s._id}>
                <td className="p-3.5 font-bold">{s.settlementRef}</td>
                <td className="p-3.5">{s.laboratoryName}</td>
                <td className="p-3.5">{s.periodLabel}</td>
                <td className="p-3.5 text-right font-bold tabular-nums">{formatInr(s.netPayablePaise)}</td>
                <td className="p-3.5"><EnterpriseBadge tone={s.status === 'APPROVED' ? 'success' : 'warning'}>{s.status}</EnterpriseBadge></td>
                <td className="p-3.5 text-right">
                  {s.status === 'PENDING' ? (
                    <Button size="sm" className="bg-[#FFCC00] hover:bg-[#F5B800] text-[#101828]" onClick={() => approveSettlement.mutate(s._id)}>
                      Approve
                    </Button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border border-[#E4E7EC] bg-white p-5">
        <h2 className="font-heading text-base font-bold text-[#101828]">Active Platform Coupons</h2>
        <div className="mt-3 flex flex-wrap gap-3">
          {coupons.map((c) => (
            <div key={c._id} className="rounded-xl border border-[#E4E7EC] bg-[#FFF9E5] px-4 py-3 text-xs">
              <p className="font-bold text-[#101828]">{c.code}</p>
              <p className="text-[#667085]">{c.discountType} • {c.value} • Used {c.usageCount} times</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const SuperAdminSystemView: React.FC<{ mode: 'audit' | 'flags' | 'health' }> = ({ mode }) => {
  const { superAdminApi } = useAdminPortal();
  const qc = useQueryClient();
  const { data: logs = [] } = useQuery({ queryKey: ['sa', 'audit'], queryFn: superAdminApi.getAuditLogs, enabled: mode === 'audit' });
  const { data: flags = [] } = useQuery({ queryKey: ['sa', 'flags'], queryFn: superAdminApi.getFeatureFlags, enabled: mode === 'flags' });
  const { data: health } = useQuery({ queryKey: ['sa', 'health'], queryFn: superAdminApi.getHealth, enabled: mode === 'health' });
  const { data: ready } = useQuery({ queryKey: ['sa', 'ready'], queryFn: superAdminApi.getReady, enabled: mode === 'health' });

  const toggleMut = useMutation({
    mutationFn: ({ key, enabled }: { key: string; enabled: boolean }) =>
      superAdminApi.toggleFeatureFlag(key, enabled),
    onSuccess: () => {
      toast.success('Feature flag updated');
      void qc.invalidateQueries({ queryKey: ['sa', 'flags'] });
    },
  });

  if (mode === 'flags') {
    return (
      <div className="space-y-4">
        <h1 className="font-heading text-2xl font-extrabold text-[#101828]">Feature Flags</h1>
        <div className="space-y-3">
          {flags.map((f) => (
            <div key={f._id} className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-white p-4">
              <div>
                <p className="font-mono text-xs font-bold text-[#101828]">{f.key}</p>
                <p className="text-xs text-[#667085]">{f.description}</p>
              </div>
              <Button
                size="sm"
                variant={f.enabled ? 'primary' : 'outline'}
                onClick={() => toggleMut.mutate({ key: f.key, enabled: !f.enabled })}
              >
                {f.enabled ? 'Enabled' : 'Disabled'}
              </Button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'health') {
    return (
      <div className="space-y-4">
        <h1 className="font-heading text-2xl font-extrabold text-[#101828]">System Health</h1>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-5">
            <p className="flex items-center gap-2 text-sm font-bold text-[#15803D]">
              <CheckCircle2 className="h-4 w-4" /> Backend API
            </p>
            <p className="mt-1 text-xs text-[#344054]">Status: {health?.status ?? 'Checking...'}</p>
          </div>
          <div className="rounded-xl border border-[#E4E7EC] bg-white p-5">
            <p className="flex items-center gap-2 text-sm font-bold text-[#101828]">
              <ShieldCheck className="h-4 w-4 text-[#A16207]" /> MongoDB Readiness
            </p>
            <p className="mt-1 text-xs text-[#344054]">
              Database: {ready?.dependencies?.mongodb ?? 'Checking...'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="font-heading text-2xl font-extrabold text-[#101828]">Immutable Audit Logs</h1>
      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white">
        <table className="w-full min-w-[740px] text-left text-xs">
          <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr><th className="p-3.5">Actor</th><th className="p-3.5">Role</th><th className="p-3.5">Action</th><th className="p-3.5">Resource</th><th className="p-3.5">Result</th><th className="p-3.5">Summary</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {logs.map((l) => (
              <tr key={l._id}>
                <td className="p-3.5 font-medium">{l.actorEmail}</td>
                <td className="p-3.5">{l.actorRole}</td>
                <td className="p-3.5 font-bold text-[#A16207]">{l.action}</td>
                <td className="p-3.5">{l.resourceType}</td>
                <td className="p-3.5"><EnterpriseBadge tone={l.result === 'SUCCESS' ? 'success' : 'error'}>{l.result}</EnterpriseBadge></td>
                <td className="p-3.5">{l.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};