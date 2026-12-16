import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, HelpCircle, Plus, ShieldCheck, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button, SideDrawer } from '@pathline/shared-ui';
import { useLabPortal } from '../context/LabPortalContext.js';
import type { LabSettingsRecord } from '../services/labApi.js';
import { formatIstDateTime, formatLabStatus } from '../utils/labFormatters.js';

export const LabTeamPage: React.FC = () => {
  const { api } = useLabPortal();
  const qc = useQueryClient();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    role: 'LAB_TECHNICIAN',
    department: 'Biochemistry',
    password: '',
  });

  const { data: members = [], isLoading } = useQuery({
    queryKey: ['lab', 'team'],
    queryFn: () => api.getTeam(),
  });

  const inviteMut = useMutation({
    mutationFn: () => api.inviteTeamMember(form),
    onSuccess: () => {
      toast.success('Laboratory staff member provisioned.');
      setInviteOpen(false);
      setForm({ fullName: '', email: '', role: 'LAB_TECHNICIAN', department: 'Biochemistry', password: '' });
      void qc.invalidateQueries({ queryKey: ['lab', 'team'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to add staff member'),
  });

  const statusMut = useMutation({
    mutationFn: (payload: { id: string; status: 'ACTIVE' | 'SUSPENDED' }) =>
      api.updateTeamMember(payload.id, { status: payload.status }),
    onSuccess: () => {
      toast.success('Staff access updated.');
      void qc.invalidateQueries({ queryKey: ['lab', 'team'] });
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-extrabold text-[#101828]">Laboratory Team Management</h1>
          <p className="text-xs text-[#667085]">
            Provision laboratory technicians, signatories, receptionists, and finance personnel within strict lab isolation.
          </p>
        </div>
        <Button size="sm" onClick={() => setInviteOpen(true)}>
          <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Staff Member
        </Button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        {isLoading ? (
          <p className="p-4 text-xs text-[#667085]">Loading laboratory team...</p>
        ) : (
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="border-b border-[#E5E7EB] bg-[#F6F8FA] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Staff Member</th>
                <th className="p-3.5">Role</th>
                <th className="p-3.5">Department</th>
                <th className="p-3.5">Last Login</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {members.map((m) => (
                <tr key={m._id}>
                  <td className="p-3.5">
                    <p className="font-bold text-[#101828]">{m.fullName}</p>
                    <p className="text-[11px] text-[#667085]">{m.email}</p>
                  </td>
                  <td className="p-3.5 font-semibold text-[#A16207]">{formatLabStatus(m.role).label}</td>
                  <td className="p-3.5">{m.assignedRegions?.[0] || 'General'}</td>
                  <td className="p-3.5 text-[#667085]">{formatIstDateTime(m.lastLoginAt)}</td>
                  <td className="p-3.5">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${formatLabStatus(m.status).badgeClass}`}>
                      {formatLabStatus(m.status).label}
                    </span>
                  </td>
                  <td className="p-3.5 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        statusMut.mutate({
                          id: m._id,
                          status: m.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                        })
                      }
                    >
                      {m.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                    </Button>
                  </td>
                </tr>
              ))}
              {members.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#667085]">
                    <Users className="mx-auto mb-2 h-6 w-6" /> No additional laboratory staff configured.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        )}
      </div>

      <SideDrawer open={inviteOpen} onClose={() => setInviteOpen(false)} title="Provision Laboratory Staff">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            inviteMut.mutate();
          }}
          className="space-y-3 text-xs"
        >
          <input
            required
            placeholder="Full Name"
            value={form.fullName}
            onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
            className="h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
          />
          <input
            required
            type="email"
            placeholder="Work Email"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            className="h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
          />
          <select
            value={form.role}
            onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
            className="h-9 w-full rounded-xl border border-[#E5E7EB] bg-white px-3"
          >
            <option value="LAB_TECHNICIAN">Laboratory Technician</option>
            <option value="LAB_SIGNATORY">Authorized Signatory (Pathologist)</option>
            <option value="SAMPLE_RECEPTIONIST">Sample Receptionist</option>
            <option value="TECHNICAL_REVIEWER">Technical Reviewer</option>
            <option value="LAB_MANAGER">Laboratory Manager</option>
            <option value="LAB_FINANCE">Laboratory Finance User</option>
            <option value="LAB_AUDITOR">Read-Only Auditor</option>
          </select>
          <input
            placeholder="Department"
            value={form.department}
            onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))}
            className="h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
          />
          <input
            required
            type="password"
            minLength={8}
            placeholder="Initial Password (min 8 chars)"
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            className="h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
          />
          <Button type="submit" className="w-full" disabled={inviteMut.isPending}>
            Create Laboratory Staff Account
          </Button>
        </form>
      </SideDrawer>
    </div>
  );
};

export const LabProfilePage: React.FC = () => {
  const { api, staff } = useLabPortal();
  const qc = useQueryClient();
  const [branchOpen, setBranchOpen] = useState(false);
  const [branchForm, setBranchForm] = useState({
    branchCode: '',
    name: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
  });

  const { data } = useQuery({
    queryKey: ['lab', 'profile'],
    queryFn: () => api.getProfile(),
  });

  const branchMut = useMutation({
    mutationFn: () => api.addBranch(branchForm),
    onSuccess: () => {
      toast.success('Branch added to laboratory profile.');
      setBranchOpen(false);
      void qc.invalidateQueries({ queryKey: ['lab', 'profile'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to add branch'),
  });

  const lab = (data?.lab ?? {}) as Record<string, unknown>;
  const accreditations = Array.isArray(lab.accreditations) ? (lab.accreditations as string[]) : [];
  const branches = Array.isArray(lab.branches) ? (lab.branches as Array<Record<string, string>>) : [];
  const pincodes = Array.isArray(lab.pincodes) ? (lab.pincodes as string[]) : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-extrabold text-[#101828]">Laboratory Profile &amp; Credentials</h1>
          <p className="text-xs text-[#667085]">
            Accreditation &amp; verification records remain governed by Pathline quality review.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setBranchOpen(true)}>
          <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Processing Branch
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm text-xs space-y-2.5">
          <div className="flex items-center gap-2 text-[#16A34A] font-bold">
            <ShieldCheck className="h-4 w-4" />
            <span>Verification Status: {String(lab.verificationStatus ?? 'APPROVED')}</span>
          </div>
          <h2 className="text-lg font-extrabold text-[#101828] flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#A16207]" />
            {String(lab.name ?? staff?.laboratoryName ?? 'Partner Laboratory')}
          </h2>
          <p className="text-[#334155]">{String(lab.address ?? lab.branchArea ?? '')} • {String(lab.city ?? '')}, {String(lab.state ?? '')}</p>
          <p className="text-[#667085]">Operating Hours: {String(lab.operatingHours ?? '07:00 AM - 08:00 PM')}</p>
          <p className="text-[#667085]">Target Report TAT: {String(lab.reportTurnaroundHours ?? 12)} hours</p>
          <p className="text-[#667085]">Verified Accreditations: {accreditations.length > 0 ? accreditations.join(', ') : 'Pending Pathline verification'}</p>
          <p className="text-[#667085]">Serviceable PIN Codes ({pincodes.length}): {pincodes.slice(0, 12).join(', ')}{pincodes.length > 12 ? '…' : ''}</p>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm text-xs">
          <h2 className="font-heading text-base font-bold text-[#101828]">Registered Branches ({branches.length})</h2>
          <div className="mt-3 space-y-2">
            {branches.map((b, idx) => (
              <div key={idx} className="rounded-xl border border-[#E5E7EB] bg-[#F6F8FA] p-3">
                <p className="font-bold text-[#101828]">{b.name} ({b.branchCode})</p>
                <p className="text-[#667085]">{b.address} • {b.city}, {b.state} ({b.pincode})</p>
              </div>
            ))}
            {branches.length === 0 ? <p className="text-[#667085]">Operating from primary laboratory center.</p> : null}
          </div>
        </div>
      </div>

      <SideDrawer open={branchOpen} onClose={() => setBranchOpen(false)} title="Add Laboratory Branch">
        <div className="space-y-3 text-xs">
          <input placeholder="Branch Code (e.g., BR02)" value={branchForm.branchCode} onChange={(e) => setBranchForm((f) => ({ ...f, branchCode: e.target.value }))} className="h-9 w-full rounded-xl border border-[#E5E7EB] px-3" />
          <input placeholder="Branch Name" value={branchForm.name} onChange={(e) => setBranchForm((f) => ({ ...f, name: e.target.value }))} className="h-9 w-full rounded-xl border border-[#E5E7EB] px-3" />
          <input placeholder="Full Address" value={branchForm.address} onChange={(e) => setBranchForm((f) => ({ ...f, address: e.target.value }))} className="h-9 w-full rounded-xl border border-[#E5E7EB] px-3" />
          <div className="grid grid-cols-3 gap-2">
            <input placeholder="City" value={branchForm.city} onChange={(e) => setBranchForm((f) => ({ ...f, city: e.target.value }))} className="h-9 rounded-xl border border-[#E5E7EB] px-3" />
            <input placeholder="State" value={branchForm.state} onChange={(e) => setBranchForm((f) => ({ ...f, state: e.target.value }))} className="h-9 rounded-xl border border-[#E5E7EB] px-3" />
            <input placeholder="PIN (6 digits)" value={branchForm.pincode} onChange={(e) => setBranchForm((f) => ({ ...f, pincode: e.target.value }))} className="h-9 rounded-xl border border-[#E5E7EB] px-3" />
          </div>
          <Button className="w-full" disabled={branchMut.isPending} onClick={() => branchMut.mutate()}>
            Save Branch
          </Button>
        </div>
      </SideDrawer>
    </div>
  );
};

export const LabGrievancesPage: React.FC = () => {
  const { api } = useLabPortal();
  const qc = useQueryClient();
  const [replyTarget, setReplyTarget] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['lab', 'grievances'],
    queryFn: () => api.getGrievances(),
  });

  const replyMut = useMutation({
    mutationFn: () =>
      api.replyGrievance(replyTarget!, { status: 'RESOLVED', note: note.trim() }),
    onSuccess: () => {
      toast.success('Response recorded on ticket.');
      setReplyTarget(null);
      setNote('');
      void qc.invalidateQueries({ queryKey: ['lab', 'grievances'] });
    },
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-xl font-extrabold text-[#101828]">Support &amp; Patient Grievances</h1>
        <p className="text-xs text-[#667085]">Tickets scoped strictly to bookings processed by your laboratory.</p>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        {isLoading ? (
          <p className="p-4 text-xs text-[#667085]">Loading tickets...</p>
        ) : tickets.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#667085]">
            <HelpCircle className="mx-auto mb-2 h-6 w-6" /> No active support tickets assigned to this laboratory.
          </div>
        ) : (
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-[#E5E7EB] bg-[#F6F8FA] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Ticket #</th>
                <th className="p-3.5">Category &amp; Subject</th>
                <th className="p-3.5">Priority</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {tickets.map((t) => (
                <tr key={t._id}>
                  <td className="p-3.5 font-mono font-bold text-[#101828]">
                    {t.ticketNumber}
                    {t.bookingNumber ? <span className="block text-[10px] font-normal text-[#667085]">#{t.bookingNumber}</span> : null}
                  </td>
                  <td className="p-3.5">
                    <p className="font-semibold text-[#101828]">{t.category}</p>
                    <p className="text-[#667085]">{t.subject}</p>
                  </td>
                  <td className="p-3.5 font-bold">{t.priority}</td>
                  <td className="p-3.5">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${formatLabStatus(t.status).badgeClass}`}>
                      {formatLabStatus(t.status).label}
                    </span>
                  </td>
                  <td className="p-3.5 text-right">
                    {t.status !== 'RESOLVED' ? (
                      <Button size="sm" variant="outline" onClick={() => setReplyTarget(t._id)}>
                        Respond &amp; Resolve
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <SideDrawer open={Boolean(replyTarget)} onClose={() => setReplyTarget(null)} title="Respond to Grievance">
        <div className="space-y-3 text-xs">
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Document corrective response..."
            className="w-full rounded-xl border border-[#E5E7EB] p-3"
          />
          <Button className="w-full" disabled={replyMut.isPending || note.trim().length < 3} onClick={() => replyMut.mutate()}>
            Submit Response
          </Button>
        </div>
      </SideDrawer>
    </div>
  );
};

const LAB_SETTINGS_TABS = [
  'General Information',
  'Operating Hours',
  'Department Configuration',
  'Sample Requirements',
  'Test Availability',
  'Report Configuration',
  'Notification Preferences',
  'User Access',
  'Security',
] as const;

export const LabSettingsPage: React.FC = () => {
  const { api } = useLabPortal();
  const qc = useQueryClient();
  const [tab, setTab] = useState<(typeof LAB_SETTINGS_TABS)[number]>('General Information');
  const { data } = useQuery({
    queryKey: ['lab', 'settings'],
    queryFn: () => api.getSettings(),
  });
  const [draft, setDraft] = useState<Partial<LabSettingsRecord>>({});

  const saveMut = useMutation({
    mutationFn: () => api.updateSettings(draft),
    onSuccess: () => {
      toast.success('Laboratory settings updated.');
      void qc.invalidateQueries({ queryKey: ['lab', 'settings'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to save settings'),
  });

  const current = { ...(data?.settings ?? {}), ...draft };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-xl font-extrabold text-[#101828]">Laboratory Settings</h1>
        <p className="text-xs text-[#667085]">Role-authorized operational, specimen retention &amp; notification preferences.</p>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E5E7EB] bg-white p-2 shadow-sm">
        {LAB_SETTINGS_TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
              tab === t ? 'bg-[#FFCC00] font-bold text-[#101828]' : 'text-[#667085] hover:bg-[#F6F8FA]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm text-xs space-y-4">
        <h2 className="font-heading text-base font-bold text-[#101828]">{tab}</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="font-semibold text-[#101828]">Booking Acceptance Window (mins)</label>
            <input
              type="number"
              value={current.acceptanceSlaMinutes ?? 15}
              onChange={(e) => setDraft((d) => ({ ...d, acceptanceSlaMinutes: Number(e.target.value) }))}
              className="mt-1 h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
            />
          </div>
          <div>
            <label className="font-semibold text-[#101828]">Sample Retention Window (hours)</label>
            <input
              type="number"
              value={current.sampleRetentionHours ?? 72}
              onChange={(e) => setDraft((d) => ({ ...d, sampleRetentionHours: Number(e.target.value) }))}
              className="mt-1 h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
            />
          </div>
        </div>
        <div>
          <label className="font-semibold text-[#101828]">Report Header Clinical Note</label>
          <input
            value={current.reportHeaderNote ?? ''}
            onChange={(e) => setDraft((d) => ({ ...d, reportHeaderNote: e.target.value }))}
            placeholder="Optional NABL / CAP / SOP clinical footnote"
            className="mt-1 h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
          />
        </div>
        <div>
          <label className="font-semibold text-[#101828]">Critical Result Notification Policy</label>
          <input
            value={current.criticalNotificationPolicy ?? ''}
            onChange={(e) => setDraft((d) => ({ ...d, criticalNotificationPolicy: e.target.value }))}
            className="mt-1 h-9 w-full rounded-xl border border-[#E5E7EB] px-3"
          />
        </div>
        <Button size="sm" disabled={saveMut.isPending} onClick={() => saveMut.mutate()}>
          {saveMut.isPending ? 'Saving...' : 'Save Settings'}
        </Button>
      </div>
    </div>
  );
};
