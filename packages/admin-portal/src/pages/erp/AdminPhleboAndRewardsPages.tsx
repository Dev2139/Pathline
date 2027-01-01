import {downloadRows} from '../../utils/operations.js';
import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  Ban,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  Gift,
  IndianRupee,
  KeyRound,
  MapPin,
  Plus,
  Search,
  Shield,
  Snowflake,
  Sun,
  Tag,
  Trash2,
  Users,
  Vibrate,
  Wallet,
  Wind,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, EnterpriseBadge, SideDrawer } from '@pathline/shared-ui';
import { useAdminPortal } from '../../context/AdminPortalContext.js';
import type {
  AgentPayoutWithdrawalRecord,
  AgentRecord,
  TroubleshootingItemRecord,
} from '../../services/adminApi.js';
import { CollectionApplicationsPage } from '../CollectionApplicationsPage.js';
import { formatInr, formatIstDateTime } from '../../utils/formatters.js';

/* -------------------------------------------------------------------------- */
/* 1. Technicians (Phlebotomists) Hub — 3 Tabs + 7 Row Actions                */
/* -------------------------------------------------------------------------- */

export const TechniciansErpPage: React.FC = () => {
  const { adminApi, user } = useAdminPortal();
  const qc = useQueryClient();

  const [mainTab, setMainTab] = useState<'ACTIVE' | 'APPLICATIONS' | 'REJECTED'>('ACTIVE');
  const [search, setSearch] = useState('');
  const [pinFilter, setPinFilter] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);

  const [inspectAgent, setInspectAgent] = useState<AgentRecord | null>(null);
  const [editAgent, setEditAgent] = useState<AgentRecord | null>(null);
  const [pinsAgent, setPinsAgent] = useState<AgentRecord | null>(null);
  const [resetPwdAgent, setResetPwdAgent] = useState<AgentRecord | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);

  const [editForm, setEditForm] = useState({
    fullName: '',
    phone: '',
    qualification: '',
    city: '',
    zone: '',
    employeeCode: '',
    vehicleType: 'Two-Wheeler',
    vehicleNumber: '',
  });
  const [pinsText, setPinsText] = useState('');
  const [selectedLabIds, setSelectedLabIds] = useState<string[]>([]);

  const [inviteForm, setInviteForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    city: 'New Delhi',
    zone: 'West',
    pincodesText: '110059',
    agentType: 'PHLEBOTOMIST' as 'PHLEBOTOMIST' | 'COURIER',
    qualification: 'DMLT',
    state: user.assignedStates[0] ?? 'Delhi',
  });

  const { data: agents = [], isLoading } = useQuery({
    queryKey: ['admin', 'agents'],
    queryFn: adminApi.getAgents,
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });
  const { data: labs = [] } = useQuery({
    queryKey: ['admin', 'labs'],
    queryFn: adminApi.getLabs,
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: 'APPROVED' | 'SUSPENDED' | 'REJECTED';
    }) => adminApi.updateAgentStatus(id, status),
    onSuccess: () => {
      toast.success('Technician account status updated');
      void qc.invalidateQueries({ queryKey: ['admin', 'agents'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Status update failed'),
  });

  const updateDetailsMutation = useMutation({
    mutationFn: () =>
      adminApi.updateAgentDetails(editAgent!._id, {
        fullName: editForm.fullName.trim(),
        phone: editForm.phone.trim(),
        qualification: editForm.qualification.trim(),
        city: editForm.city.trim(),
        zone: editForm.zone.trim(),
        employeeCode: editForm.employeeCode.trim() || undefined,
        vehicleType: editForm.vehicleType.trim() || undefined,
        vehicleNumber: editForm.vehicleNumber.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Phlebotomist profile updated');
      setEditAgent(null);
      void qc.invalidateQueries({ queryKey: ['admin', 'agents'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Update failed'),
  });

  const updatePinsMutation = useMutation({
    mutationFn: () =>
      adminApi.updateAgentPincodes(pinsAgent!._id, {
        pincodes: pinsText
          .split(/[,\s]+/)
          .map((x) => x.trim())
          .filter((x) => /^[1-9]\d{5}$/.test(x)),
        authorizedLaboratoryIds: selectedLabIds.length > 0 ? selectedLabIds : undefined,
      }),
    onSuccess: () => {
      toast.success('Covered PIN zones updated & synced to agent portal');
      setPinsAgent(null);
      void qc.invalidateQueries({ queryKey: ['admin', 'agents'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to save PINs'),
  });

  const openResetPwdDrawer = (a: AgentRecord) => {
    setResetPwdAgent(a);
    setNewPassword('');
    setConfirmPassword('');
    setShowNewPwd(false);
    setShowConfirmPwd(false);
  };

  const resetPasswordMutation = useMutation({
    mutationFn: () =>
      adminApi.resetAgentPassword(resetPwdAgent!._id, {
        newPassword,
        confirmPassword,
      }),
    onSuccess: (res) => {
      toast.success(
        `Password updated & active sessions revoked${res.email ? ` for ${res.email}` : ''}.`,
      );
      setResetPwdAgent(null);
      setNewPassword('');
      setConfirmPassword('');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Password reset failed'),
  });

  const resetAccessMutation = useMutation({
    mutationFn: (id: string) => adminApi.resetAgentAccess(id),
    onSuccess: (res) =>
      toast.success(
        `Sessions revoked & 48h password reset invite issued${res.email ? ` for ${res.email}` : ''}`,
      ),
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Reset failed'),
  });

  const toggleAwardsMutation = useMutation({
    mutationFn: ({ id, show }: { id: string; show: boolean }) =>
      adminApi.updateAgentDetails(id, { showAwardsSection: show }),
    onSuccess: (_res, vars) => {
      toast.success(
        vars.show
          ? 'Awards & 3-Tier Milestones enabled for this phlebotomist'
          : 'Awards & 3-Tier Milestones hidden for this phlebotomist',
      );
      void qc.invalidateQueries({ queryKey: ['admin', 'agents'] });
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : 'Could not update Awards visibility'),
  });

  const inviteMutation = useMutation({
    mutationFn: () =>
      adminApi.inviteAgent({
        fullName: inviteForm.fullName.trim(),
        email: inviteForm.email.trim(),
        phone: inviteForm.phone.trim(),
        city: inviteForm.city.trim(),
        zone: inviteForm.zone.trim(),
        pincodes: inviteForm.pincodesText
          .split(/[,\s]+/)
          .map((x) => x.trim())
          .filter(Boolean),
        agentType: inviteForm.agentType,
        qualification: inviteForm.qualification.trim(),
        state: inviteForm.state.trim(),
      }),
    onSuccess: () => {
      toast.success('Collection partner onboarded & invited');
      setInviteOpen(false);
      void qc.invalidateQueries({ queryKey: ['admin', 'agents'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Invite failed'),
  });

  const [region,setRegion]=useState("");
  const visibleAgents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const pFilter = pinFilter.trim();
    return agents.filter((a) => {
      if(region&&![a.city,a.state,...a.pincodes].includes(region))return false;
      if (mainTab === 'ACTIVE' && a.approvalStatus === 'REJECTED') return false;
      if (mainTab === 'REJECTED' && a.approvalStatus !== 'REJECTED') return false;
      if (pFilter && !(a.pincodes ?? []).some((p) => p.includes(pFilter))) return false;
      if (!q) return true;
      return (
        a.fullName.toLowerCase().includes(q) ||
        a.phone.includes(q) ||
        a.city.toLowerCase().includes(q) ||
        a.zone.toLowerCase().includes(q)
      );
    });
  }, [agents, mainTab, search, pinFilter,region]);

  const openEditDrawer = (a: AgentRecord) => {
    setEditAgent(a);
    setEditForm({
      fullName: a.fullName,
      phone: a.phone,
      qualification: a.qualification,
      city: a.city,
      zone: a.zone,
      employeeCode: '',
      vehicleType: 'Two-Wheeler',
      vehicleNumber: '',
    });
  };

  const openPinsDrawer = (a: AgentRecord) => {
    setPinsAgent(a);
    setPinsText((a.pincodes ?? []).join(', '));
    setSelectedLabIds([]);
  };

  const copyOnboardingUrl=()=>window.location.assign('https://pathline.in/partner/collection');
  const exportAgentsCsv=()=>downloadRows('technicians',[['Name','City','State','PINs','Status','Collections'],...visibleAgents.map(a=>[a.fullName,a.city,a.state,a.pincodes.join(', '),a.approvalStatus,a.completedCollections])],true);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <Users className="h-6 w-6 text-[#6D28D9]" />
            Phlebotomist Network &amp; Logistics
          </h1>
          <p className="text-xs text-[#667085]">
            Manage active phlebotomists, review KYC onboarding applications, assign covered PIN zones, and reset credentials.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={copyOnboardingUrl}>
            <Copy className="mr-1.5 h-3.5 w-3.5" /> Onboarding Portal Link
          </Button>
          <Button variant="outline" size="sm" onClick={exportAgentsCsv}>
            <Download className="mr-1.5 h-3.5 w-3.5" /> Export to Excel
          </Button>
        </div>
      </div>

      {/* Top Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-3">
        <section className="grid gap-4 rounded-2xl bg-white p-4 text-xs md:grid-cols-3">
      {['By State','By City','Top PIN Territories'].map((title,i)=>{
        const counts=new Map<string,number>();
        for(const a of agents.filter(a=>a.approvalStatus==='APPROVED'))for(const key of i===2?a.pincodes:[i?a.city:a.state])counts.set(key,(counts.get(key)??0)+1);
        return <div key={title}><h3 className="mb-2 font-bold">{title}</h3>{[...counts].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k,n])=><button key={k} className="m-1 rounded-lg bg-slate-100 px-2.5 py-1.5 font-semibold text-[#344054] hover:bg-slate-200" onClick={()=>setRegion(k)}>{k} · {n}</button>)}</div>
      })}{region&&<button className="font-semibold text-[#DC2626] hover:underline" onClick={()=>setRegion('')}>Clear {region} ×</button>}</section>
      <div className="flex flex-wrap gap-1.5 text-xs font-bold">
          <button
            type="button"
            onClick={() => setMainTab('ACTIVE')}
            className={`rounded-xl px-4 py-2 ${
              mainTab === 'ACTIVE' ? 'bg-[#101828] text-white' : 'text-[#475467] hover:bg-[#F8FAFC]'
            }`}
          >
            Active Phlebotomist Network ({agents.filter((a) => a.approvalStatus !== 'REJECTED').length})
          </button>
          <button
            type="button"
            onClick={() => setMainTab('APPLICATIONS')}
            className={`rounded-xl px-4 py-2 ${
              mainTab === 'APPLICATIONS'
                ? 'bg-[#101828] text-white'
                : 'text-[#475467] hover:bg-[#F8FAFC]'
            }`}
          >
            Onboarding Applications &amp; KYC
          </button>
          <button
            type="button"
            onClick={() => setMainTab('REJECTED')}
            className={`rounded-xl px-4 py-2 ${
              mainTab === 'REJECTED'
                ? 'bg-[#101828] text-white'
                : 'text-[#475467] hover:bg-[#F8FAFC]'
            }`}
          >
            Rejected / Deactivated ({agents.filter((a) => a.approvalStatus === 'REJECTED').length})
          </button>
        </div>

        {mainTab !== 'APPLICATIONS' ? (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
              <input
                type="search"
                name="agent-directory-search"
                autoComplete="off"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, phone, city..."
                className="h-9 rounded-xl border border-[#E4E7EC] pl-8 pr-3 text-xs"
              />
            </div>
            <input
              name="agent-pin-filter"
              autoComplete="off"
              value={pinFilter}
              onChange={(e) => setPinFilter(e.target.value)}
              placeholder="Filter PIN (e.g. 110059)"
              className="h-9 w-40 rounded-xl border border-[#E4E7EC] px-3 font-mono text-xs"
            />
          </div>
        ) : null}
      </div>

      {mainTab === 'APPLICATIONS' ? (
        <CollectionApplicationsPage />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Phlebotomist</th>
                <th className="p-3.5">Qualification &amp; Zone</th>
                <th className="p-3.5">Covered PINs</th>
                <th className="p-3.5">Availability &amp; Load</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">7 Field Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td colSpan={6} className="p-3.5">
                      <div className="h-8 rounded-lg bg-[#F2F4F7]" />
                    </td>
                  </tr>
                ))
              ) : visibleAgents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#667085]">
                    <p>No collection partners match the current filter.</p>
                    {(search || pinFilter || region) && agents.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSearch('');
                          setPinFilter('');
                          setRegion('');
                        }}
                        className="mt-2 rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-bold text-[#101828] hover:bg-[#F8FAFC]"
                      >
                        Clear Filters
                      </button>
                    ) : null}
                  </td>
                </tr>
              ) : (
                visibleAgents.map((a) => (
                  <tr key={a._id} className="hover:bg-[#FFF9E5]/40">
                    <td className="p-3.5">
                      <p className="font-bold text-[#101828]">{a.fullName}</p>
                      <p className="font-mono text-[11px] text-[#667085]">
                        {a.phone} • {a.agentType}
                      </p>
                      {(a as { createdAt?: string }).createdAt ? (
                        <p className="mt-0.5 text-[10px] text-[#667085]">
                          Joined: {formatIstDateTime((a as { createdAt?: string }).createdAt)}
                        </p>
                      ) : null}
                    </td>
                    <td className="p-3.5">
                      <p className="font-semibold text-[#344054]">{a.qualification}</p>
                      <p className="text-[11px] text-[#667085]">
                        {a.zone}, {a.city} ({a.state})
                      </p>
                    </td>
                    <td className="p-3.5 max-w-[220px]">
                      <div className="flex flex-wrap gap-1">
                        {(a.pincodes ?? []).slice(0, 4).map((pin) => (
                          <span
                            key={pin}
                            className="rounded bg-[#EFF6FF] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1D4ED8]"
                          >
                            {pin}
                          </span>
                        ))}
                        {(a.pincodes ?? []).length > 4 ? (
                          <span className="text-[10px] font-bold text-[#667085]">
                            +{a.pincodes.length - 4} more
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="p-3.5">
                      <p className="font-semibold text-[#101828]">
                        {a.availability} • {a.activeAssignments} active
                      </p>
                      <p className="text-[11px] text-[#047857]">
                        {a.completedCollections} completed visits
                      </p>
                    </td>
                    <td className="p-3.5">
                      <EnterpriseBadge
                        tone={
                          a.approvalStatus === 'APPROVED'
                            ? 'success'
                            : a.approvalStatus === 'REJECTED'
                              ? 'error'
                              : 'warning'
                        }
                      >
                        {a.approvalStatus}
                      </EnterpriseBadge>
                    </td>
                    <td className="p-3 text-right align-middle">
                      <div className="inline-flex flex-col items-end gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            title="2. Edit Profile & Vehicle"
                            onClick={() => openEditDrawer(a)}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#E4E7EC] bg-white px-2.5 py-1 text-[11px] font-bold text-[#101828] transition hover:border-[#FFCC00] hover:bg-[#FFF9E5]"
                          >
                            <Edit3 className="h-3 w-3 shrink-0" />
                            Edit
                          </button>
                          <button
                            type="button"
                            title="4. Reset Password & Revoke Sessions"
                            onClick={() => openResetPwdDrawer(a)}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-bold text-[#B45309] transition hover:bg-[#FEF3C7]"
                          >
                            <KeyRound className="h-3 w-3 shrink-0" />
                            Reset Pwd
                          </button>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            title={
                              a.showAwardsSection === false
                                ? 'Show Awards & 3-Tier Milestones for this phlebotomist'
                                : 'Hide Awards & 3-Tier Milestones for this phlebotomist'
                            }
                            disabled={toggleAwardsMutation.isPending}
                            onClick={() =>
                              toggleAwardsMutation.mutate({
                                id: a._id,
                                show: a.showAwardsSection === false,
                              })
                            }
                            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[10px] font-bold transition ${
                              a.showAwardsSection === false
                                ? 'border-[#E4E7EC] bg-[#F8FAFC] text-[#667085]'
                                : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                            }`}
                          >
                            <Award className="h-3 w-3 shrink-0" />
                            {a.showAwardsSection === false ? 'Awards Off' : 'Awards On'}
                          </button>
                          <button
                            type="button"
                            title="1. Inspect Profile"
                            onClick={() => setInspectAgent(a)}
                            className="rounded-lg border border-[#E4E7EC] bg-white p-1.5 text-[#344054] transition hover:bg-[#F8FAFC]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="3. Review Onboarding KYC Docs"
                            onClick={() => setMainTab('APPLICATIONS')}
                            className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-1.5 text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
                          >
                            <FileCheck2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="5. Edit Covered PIN Zones & Partner Labs"
                            onClick={() => openPinsDrawer(a)}
                            className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-1.5 text-[#047857] transition hover:bg-[#D1FAE5]"
                          >
                            <MapPin className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title={
                              a.approvalStatus === 'APPROVED'
                                ? '6. Suspend Phlebotomist'
                                : '6. Activate / Approve Phlebotomist'
                            }
                            onClick={() =>
                              updateStatusMutation.mutate({
                                id: a._id,
                                status:
                                  a.approvalStatus === 'APPROVED' ? 'SUSPENDED' : 'APPROVED',
                              })
                            }
                            className="rounded-lg border border-[#E4E7EC] bg-white p-1.5 text-[#D97706] transition hover:bg-[#FFFBEB]"
                          >
                            {a.approvalStatus === 'APPROVED' ? (
                              <Ban className="h-3.5 w-3.5" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5 text-[#047857]" />
                            )}
                          </button>
                          <button
                            type="button"
                            title="7. Deactivate / Reject"
                            onClick={() =>
                              updateStatusMutation.mutate({ id: a._id, status: 'REJECTED' })
                            }
                            className="rounded-lg border border-[#FECACA] bg-white p-1.5 text-[#DC2626] transition hover:bg-[#FEF2F2]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Inspect Profile SideDrawer */}
      <SideDrawer
        open={Boolean(inspectAgent)}
        onClose={() => setInspectAgent(null)}
        title={`Phlebotomist Profile — ${inspectAgent?.fullName ?? ''}`}
      >
        {inspectAgent ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4 space-y-1.5">
              <p className="text-sm font-extrabold text-[#101828]">{inspectAgent.fullName}</p>
              <p className="font-mono text-[#475467]">
                Mobile: {inspectAgent.phone} • Role: {inspectAgent.agentType}
              </p>
              <p className="text-[#475467]">Qualification: {inspectAgent.qualification}</p>
              <p className="text-[#475467]">
                Region: {inspectAgent.zone}, {inspectAgent.city} ({inspectAgent.state})
              </p>
            </div>
            <div className="rounded-xl border border-[#E4E7EC] p-4">
              <p className="font-bold text-[#101828]">
                Authorized Service PINs ({inspectAgent.pincodes.length})
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {inspectAgent.pincodes.map((p) => (
                  <EnterpriseBadge key={p} tone="info">
                    {p}
                  </EnterpriseBadge>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-[#E4E7EC] pt-3">
              <Button
                size="sm"
                variant="primary"
                className="flex-1 gap-1.5 font-bold"
                onClick={() => {
                  const target = inspectAgent;
                  setInspectAgent(null);
                  openEditDrawer(target);
                }}
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Profile
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="flex-1 gap-1.5 border-[#FDE68A] bg-[#FFFBEB] font-bold text-[#B45309] hover:bg-[#FEF3C7]"
                onClick={() => {
                  const target = inspectAgent;
                  setInspectAgent(null);
                  openResetPwdDrawer(target);
                }}
              >
                <KeyRound className="h-3.5 w-3.5" />
                Reset Password
              </Button>
            </div>
          </div>
        ) : null}
      </SideDrawer>

      {/* Edit Profile SideDrawer */}
      <SideDrawer
        open={Boolean(editAgent)}
        onClose={() => setEditAgent(null)}
        title={`Edit Phlebotomist — ${editAgent?.fullName ?? ''}`}
      >
        <div className="space-y-4 text-xs">
          <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3">
            <p className="font-bold text-[#101828]">{editAgent?.fullName}</p>
            <p className="text-[11px] text-[#667085]">
              {editAgent?.agentType} • {editAgent?.approvalStatus} • {editAgent?.availability}
            </p>
          </div>

          <div>
            <label className="block font-semibold text-[#344054]">Full Name *</label>
            <input
              value={editForm.fullName}
              onChange={(e) => setEditForm((f) => ({ ...f, fullName: e.target.value }))}
              placeholder="Enter full name"
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 focus:border-[#FFCC00] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-[#344054]">Mobile (10 digits) *</label>
              <input
                value={editForm.phone}
                maxLength={10}
                onChange={(e) =>
                  setEditForm((f) => ({ ...f, phone: e.target.value.replace(/\D/g, '') }))
                }
                placeholder="10-digit mobile"
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-mono focus:border-[#FFCC00] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Qualification</label>
              <input
                value={editForm.qualification}
                onChange={(e) => setEditForm((f) => ({ ...f, qualification: e.target.value }))}
                placeholder="e.g. DMLT / B.Sc MLT"
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 focus:border-[#FFCC00] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-[#344054]">City *</label>
              <input
                value={editForm.city}
                onChange={(e) => setEditForm((f) => ({ ...f, city: e.target.value }))}
                placeholder="e.g. Ahmedabad"
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 focus:border-[#FFCC00] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Dispatch Zone *</label>
              <input
                value={editForm.zone}
                onChange={(e) => setEditForm((f) => ({ ...f, zone: e.target.value }))}
                placeholder="e.g. Ahmedabad Central"
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 focus:border-[#FFCC00] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-[#344054]">Employee Code</label>
              <input
                value={editForm.employeeCode}
                onChange={(e) => setEditForm((f) => ({ ...f, employeeCode: e.target.value }))}
                placeholder="e.g. PHL-GJ-001"
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-mono focus:border-[#FFCC00] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Vehicle Type</label>
              <select
                value={editForm.vehicleType}
                onChange={(e) => setEditForm((f) => ({ ...f, vehicleType: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 focus:border-[#FFCC00] focus:outline-none"
              >
                <option value="Two-Wheeler">Two-Wheeler</option>
                <option value="Four-Wheeler">Four-Wheeler</option>
                <option value="Bicycle">Bicycle</option>
                <option value="Public Transit">Public Transit</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#344054]">Vehicle Reg Number</label>
            <input
              value={editForm.vehicleNumber}
              onChange={(e) => setEditForm((f) => ({ ...f, vehicleNumber: e.target.value.toUpperCase() }))}
              placeholder="e.g. GJ-01-XX-1234"
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-mono uppercase focus:border-[#FFCC00] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            <Button
              size="sm"
              variant="outline"
              className="flex-1"
              onClick={() => setEditAgent(null)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant="primary"
              className="flex-1 font-bold"
              disabled={!editForm.fullName.trim() || editForm.phone.length !== 10 || updateDetailsMutation.isPending}
              onClick={() => updateDetailsMutation.mutate()}
            >
              {updateDetailsMutation.isPending ? 'Saving...' : 'Save Phlebotomist Profile'}
            </Button>
          </div>

          {editAgent ? (
            <div className="mt-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3">
              <p className="font-bold text-[#92400E]">Portal Password &amp; Session Security</p>
              <p className="mt-0.5 text-[11px] text-[#B45309]">
                Revokes active sessions and issues a 48-hour password reset invite to this technician.
              </p>
              <Button
                size="sm"
                variant="outline"
                className="mt-2.5 w-full gap-1.5 border-[#F59E0B] bg-white font-bold text-[#B45309] hover:bg-[#FEF3C7]"
                onClick={() => {
                  const target = editAgent;
                  setEditAgent(null);
                  openResetPwdDrawer(target);
                }}
              >
                <KeyRound className="h-3.5 w-3.5" />
                Reset Password
              </Button>
            </div>
          ) : null}
        </div>
      </SideDrawer>

      {/* Direct Reset Password SideDrawer */}
      <SideDrawer
        open={Boolean(resetPwdAgent)}
        onClose={() => setResetPwdAgent(null)}
        title={`Reset Password — ${resetPwdAgent?.fullName ?? ''}`}
      >
        <form
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            if (
              newPassword.length >= 6 &&
              newPassword === confirmPassword &&
              !resetPasswordMutation.isPending
            ) {
              resetPasswordMutation.mutate();
            }
          }}
          className="space-y-4 text-xs"
        >
          <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3">
            <p className="font-bold text-[#92400E]">{resetPwdAgent?.fullName}</p>
            <p className="mt-0.5 text-[11px] text-[#B45309]">
              Set a new password directly (no old password required). Active sessions will be signed out immediately.
            </p>
          </div>

          <div>
            <label className="block font-semibold text-[#344054]">New Password *</label>
            <div className="relative mt-1">
              <input
                type={showNewPwd ? 'text' : 'password'}
                name="agent-new-password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password (min 6 characters)"
                className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3 pr-10 focus:border-[#FFCC00] focus:outline-none"
              />
              <button
                type="button"
                aria-label={showNewPwd ? 'Hide password' : 'Show password'}
                onClick={() => setShowNewPwd((v) => !v)}
                className="absolute right-3 top-2.5 text-[#667085]"
              >
                {showNewPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#344054]">Confirm New Password *</label>
            <div className="relative mt-1">
              <input
                type={showConfirmPwd ? 'text' : 'password'}
                name="agent-confirm-password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3 pr-10 focus:border-[#FFCC00] focus:outline-none"
              />
              <button
                type="button"
                aria-label={showConfirmPwd ? 'Hide confirm password' : 'Show confirm password'}
                onClick={() => setShowConfirmPwd((v) => !v)}
                className="absolute right-3 top-2.5 text-[#667085]"
              >
                {showConfirmPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {confirmPassword && newPassword !== confirmPassword ? (
              <p className="mt-1 text-[11px] font-semibold text-[#DC2626]">
                Passwords do not match.
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-2 pt-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="flex-1"
              onClick={() => setResetPwdAgent(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              variant="primary"
              className="flex-1 font-bold"
              disabled={
                newPassword.length < 6 ||
                newPassword !== confirmPassword ||
                resetPasswordMutation.isPending
              }
            >
              {resetPasswordMutation.isPending ? 'Updating...' : 'Update Password'}
            </Button>
          </div>

          {resetPwdAgent ? (
            <div className="border-t border-[#E4E7EC] pt-3">
              <button
                type="button"
                disabled={resetAccessMutation.isPending}
                onClick={() => resetAccessMutation.mutate(resetPwdAgent._id)}
                className="text-[11px] font-semibold text-[#667085] underline hover:text-[#101828]"
              >
                {resetAccessMutation.isPending
                  ? 'Sending 48h invite link...'
                  : 'Or send 48h password reset invite link instead'}
              </button>
            </div>
          ) : null}
        </form>
      </SideDrawer>

      {/* Covered PINs & Authorized Labs Drawer */}
      <SideDrawer
        open={Boolean(pinsAgent)}
        onClose={() => setPinsAgent(null)}
        title={`PIN Zones & Lab Authorizations — ${pinsAgent?.fullName ?? ''}`}
      >
        <div className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#344054]">
              Authorized Service PIN Codes (comma-separated)
            </label>
            <textarea
              rows={3}
              value={pinsText}
              onChange={(e) => setPinsText(e.target.value)}
              placeholder="110059, 110043, 110075"
              className="mt-1 w-full rounded-xl border border-[#E4E7EC] p-3 font-mono"
            />
          </div>
          <div>
            <p className="font-semibold text-[#344054]">
              Authorized Sample Drop-Off Labs (Optional)
            </p>
            <div className="mt-2 max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-[#E4E7EC] p-3">
              {labs.map((lab) => (
                <label key={lab._id} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedLabIds.includes(lab._id)}
                    onChange={(e) =>
                      setSelectedLabIds((prev) =>
                        e.target.checked
                          ? [...prev, lab._id]
                          : prev.filter((id) => id !== lab._id),
                      )
                    }
                  />
                  <span>
                    {lab.name} ({lab.city})
                  </span>
                </label>
              ))}
            </div>
          </div>
          <Button
            size="sm"
            className="w-full bg-[#FFCC00] font-bold text-[#101828]"
            disabled={updatePinsMutation.isPending}
            onClick={() => updatePinsMutation.mutate()}
          >
            {updatePinsMutation.isPending ? 'Syncing PINs...' : 'Save Coverage & Sync Portal'}
          </Button>
        </div>
      </SideDrawer>

      {/* Invite Phlebotomist SideDrawer */}
      <SideDrawer
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite New Field Phlebotomist"
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[#344054]">Full Name</label>
            <input
              value={inviteForm.fullName}
              onChange={(e) => setInviteForm((f) => ({ ...f, fullName: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#344054]">Email</label>
              <input
                type="email"
                value={inviteForm.email}
                onChange={(e) => setInviteForm((f) => ({ ...f, email: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Mobile</label>
              <input
                value={inviteForm.phone}
                onChange={(e) => setInviteForm((f) => ({ ...f, phone: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#344054]">State</label>
              <input
                value={inviteForm.state}
                onChange={(e) => setInviteForm((f) => ({ ...f, state: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">City</label>
              <input
                value={inviteForm.city}
                onChange={(e) => setInviteForm((f) => ({ ...f, city: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#344054]">Zone</label>
              <input
                value={inviteForm.zone}
                onChange={(e) => setInviteForm((f) => ({ ...f, zone: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Qualification</label>
              <input
                value={inviteForm.qualification}
                onChange={(e) => setInviteForm((f) => ({ ...f, qualification: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Covered PINs</label>
            <input
              value={inviteForm.pincodesText}
              onChange={(e) => setInviteForm((f) => ({ ...f, pincodesText: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-mono"
            />
          </div>
          <Button
            size="sm"
            className="w-full bg-[#FFCC00] font-bold text-[#101828]"
            disabled={
              !inviteForm.fullName.trim() ||
              !inviteForm.email.trim() ||
              !inviteForm.phone.trim() ||
              inviteMutation.isPending
            }
            onClick={() => inviteMutation.mutate()}
          >
            {inviteMutation.isPending ? 'Inviting...' : 'Create Phlebotomist Account'}
          </Button>
        </div>
      </SideDrawer>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Phlebotomist Area PIN Requests                                          */
/* -------------------------------------------------------------------------- */

export const PhleboAreaRequestsErpPage: React.FC = () => {
  const { adminApi } = useAdminPortal();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['admin', 'area-requests'],
    queryFn: adminApi.getAreaRequests,
  });

  const reviewMutation = useMutation({
    mutationFn: ({
      id,
      decision,
    }: {
      id: string;
      decision: 'APPROVED' | 'REJECTED' | 'ESCALATED';
    }) => adminApi.reviewAreaRequest(id, decision,decision==='REJECTED'?window.prompt('Reason for rejection')??'':undefined),
    onSuccess: (_res, vars) => {
      toast.success(
        vars.decision === 'APPROVED'
          ? 'Approved & synced PIN codes onto agent coverage profile'
          : `Request marked ${vars.decision}`,
      );
      void qc.invalidateQueries({ queryKey: ['admin', 'area-requests'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'agents'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Review failed'),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter(
      (r) =>
        !q ||
        r.phlebotomistName.toLowerCase().includes(q) ||
        r.requestCode.toLowerCase().includes(q) ||
        r.requestedArea.toLowerCase().includes(q) ||
        r.requestedPincodes.some((p) => p.includes(q)),
    );
  }, [requests, search]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
          <MapPin className="h-6 w-6 text-[#A16207]" />
          Phlebotomist Area PIN Requests
        </h1>
        <p className="text-xs text-[#667085]">
          Approving a request automatically syncs the requested PIN codes onto the technician&apos;s live dispatch profile.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
          <p className="font-bold text-[#667085]">TOTAL REQUESTS</p>
          <p className="mt-1 font-heading text-2xl font-extrabold text-[#101828]">
            {requests.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4">
          <p className="font-bold text-[#B45309]">PENDING DECISION</p>
          <p className="mt-1 font-heading text-2xl font-extrabold text-[#B45309]">
            {requests.filter((r) => r.status === 'PENDING' || r.status === 'ESCALATED').length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4">
          <p className="font-bold text-[#047857]">APPROVED</p>
          <p className="mt-1 font-heading text-2xl font-extrabold text-[#047857]">
            {requests.filter((r) => r.status === 'APPROVED').length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4">
          <p className="font-bold text-[#DC2626]">REJECTED</p>
          <p className="mt-1 font-heading text-2xl font-extrabold text-[#DC2626]">
            {requests.filter((r) => r.status === 'REJECTED').length}
          </p>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search phlebo, locality, or PIN..."
          className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white pl-9 pr-3 text-xs"
        />
      </div>

      <div className="space-y-3">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-2xl border border-[#E4E7EC] bg-white" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center text-xs text-[#667085]">
            No area expansion requests found.
          </div>
        ) : (
          filtered.map((req) => (
            <div
              key={req._id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E4E7EC] bg-white p-4 text-xs shadow-sm"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-[#1D4ED8]">{req.requestCode}</span>
                  <EnterpriseBadge
                    tone={
                      req.status === 'APPROVED'
                        ? 'success'
                        : req.status === 'REJECTED'
                          ? 'error'
                          : 'warning'
                    }
                  >
                    {req.status}
                  </EnterpriseBadge>
                </div>
                <p className="mt-1 text-sm font-bold text-[#101828]">
                  {req.phlebotomistName} • {req.city}, {req.state}
                </p>
                <p className="text-[#475467]">
                  Current: <strong>{req.currentArea}</strong> → Requested:{' '}
                  <strong>{req.requestedArea}</strong> (PINs: {req.requestedPincodes.join(', ')})
                </p>
                <p className="mt-1 text-[#667085]">Reason: {req.reason}</p>
              </div>
              {req.status === 'PENDING' || req.status === 'ESCALATED' ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    className="bg-[#047857] text-white"
                    disabled={reviewMutation.isPending}
                    onClick={() => reviewMutation.mutate({ id: req._id, decision: 'APPROVED' })}
                  >
                    Approve &amp; Sync PINs
                  </Button>
                  {req.status !== 'ESCALATED' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={reviewMutation.isPending}
                      onClick={() => reviewMutation.mutate({ id: req._id, decision: 'ESCALATED' })}
                    >
                      Escalate
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={reviewMutation.isPending}
                    onClick={() => reviewMutation.mutate({ id: req._id, decision: 'REJECTED' })}
                  >
                    Reject
                  </Button>
                </div>
              ) : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Rewards, Wallets, Withdrawals & 3-Tier Policy (7 Sub-Tabs)              */
/* -------------------------------------------------------------------------- */

const REWARD_TABS = [
  'Phlebo Awards',
  'Payout Requests',
  'Patient Gifts & Rewards',
  'Disburse Cashback & Slips',
  'Payout Rates & 3-Tier Policy',
  'SOP Documents',
  'Field Troubleshooting Guide',
] as const;

type RewardsTab = (typeof REWARD_TABS)[number];

export const RewardsWalletsErpPage: React.FC = () => {
  const { adminApi, superAdminApi, user, onNavigate } = useAdminPortal();
  const isSuperAdmin = user.portalScope === 'super-admin';
  const qc = useQueryClient();

  const [activeTab, setActiveTab] = useState<RewardsTab>('Payout Requests');
  const [payModal, setPayModal] = useState<AgentPayoutWithdrawalRecord | null>(null);
  const [utrInput, setUtrInput] = useState('');
  const [rejectModal, setRejectModal] = useState<AgentPayoutWithdrawalRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const [bonusForm, setBonusForm] = useState({
    agentId: '',
    amountRupees: 250,
    remarks: 'Weekly punctuality & cold-chain incentive',
    slipRef: '',
  });
  const [giftForm, setGiftForm] = useState({
    customerName: '',
    type: 'GIFT_VOUCHER' as 'REWARD_POINTS' | 'REFERRAL_CREDIT' | 'GIFT_VOUCHER' | 'ADJUSTMENT',
    amountRupees: 200,
    points: 100,
    reason: 'Preventive wellness loyalty voucher',
  });
  const [couponForm, setCouponForm] = useState({
    code: '',
    discountType: 'PERCENT' as 'PERCENT' | 'FLAT',
    value: 15,
    minOrderRupees: 500,
  });

  const { data: workspace, isLoading } = useQuery({
    queryKey: ['admin', 'rewards-workspace'],
    queryFn: adminApi.getRewardsWorkspace,
  });
  const { data: agents = [] } = useQuery({
    queryKey: ['admin', 'agents'],
    queryFn: adminApi.getAgents,
  });
  const { data: coupons = [] } = useQuery({
    queryKey: ['super-admin', 'coupons'],
    queryFn: superAdminApi.getCoupons,
    enabled: isSuperAdmin,
  });

  const [policyForm, setPolicyForm] = useState<{
    baseFeeRupees: number;
    perKmRupees: number;
    minDistanceKm: number;
    cancellationRupees: number;
    goldTarget180d: number;
    goldReward: string;
    silverTarget90d: number;
    silverReward: string;
    leadTarget: number;
    leadReward: string;
  } | null>(null);

  const rule = workspace?.compensationRule;
  const activePolicy = policyForm ?? {
    baseFeeRupees: Math.round((rule?.baseFeePaise ?? 15000) / 100),
    perKmRupees: Math.round((rule?.perKmPaise ?? 800) / 100),
    minDistanceKm: rule?.minDistanceKm ?? 3,
    cancellationRupees: Math.round((rule?.cancellationCompensationPaise ?? 5000) / 100),
    goldTarget180d: rule?.tierPolicies?.goldTarget180d ?? 100,
    goldReward:
      rule?.tierPolicies?.goldReward ??
      '₹30L Term Insurance + ₹1,000 Recharge + Silver Coins + ₹100 Bonus',
    silverTarget90d: rule?.tierPolicies?.silverTarget90d ?? 125,
    silverReward:
      rule?.tierPolicies?.silverReward ?? '₹10L Insurance Cover + ₹1,000 Recharge + Silver Coins',
    leadTarget: rule?.tierPolicies?.leadTarget ?? 10,
    leadReward:
      rule?.tierPolicies?.leadReward ?? '25% / Instant Cashback Commission to Wallet',
  };

  const approveWithdrawalMut = useMutation({
    mutationFn: (id: string) => superAdminApi.approveWithdrawal(id),
    onSuccess: () => {
      toast.success('Withdrawal approved for payout batch');
      void qc.invalidateQueries({ queryKey: ['admin', 'rewards-workspace'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Approve failed'),
  });

  const markPaidMut = useMutation({
    mutationFn: () => superAdminApi.markWithdrawalPaid(payModal!._id, utrInput.trim()),
    onSuccess: () => {
      toast.success('Withdrawal marked Paid & UTR dispatched to phlebotomist');
      setPayModal(null);
      setUtrInput('');
      void qc.invalidateQueries({ queryKey: ['admin', 'rewards-workspace'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Settlement failed'),
  });

  const rejectMut = useMutation({
    mutationFn: () => superAdminApi.rejectWithdrawal(rejectModal!._id, rejectReason.trim()),
    onSuccess: () => {
      toast.success('Withdrawal rejected & funds released back to phlebotomist wallet');
      setRejectModal(null);
      setRejectReason('');
      void qc.invalidateQueries({ queryKey: ['admin', 'rewards-workspace'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Rejection failed'),
  });

  const bonusMut = useMutation({
    mutationFn: () =>
      superAdminApi.disburseAgentBonus({
        agentId: bonusForm.agentId || agents[0]?._id || '',
        amountRupees: Number(bonusForm.amountRupees),
        remarks: bonusForm.remarks.trim(),
        slipRef: bonusForm.slipRef.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Cashback / bonus credited directly into phlebotomist wallet');
      setBonusForm((f) => ({ ...f, slipRef: '' }));
      void qc.invalidateQueries({ queryKey: ['admin', 'rewards-workspace'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Bonus credit failed'),
  });

  const policyMut = useMutation({
    mutationFn: () =>
      superAdminApi.updateCompensationRule({
        baseFeePaise: Math.round(activePolicy.baseFeeRupees * 100),
        perKmPaise: Math.round(activePolicy.perKmRupees * 100),
        minDistanceKm: Number(activePolicy.minDistanceKm),
        cancellationCompensationPaise: Math.round(activePolicy.cancellationRupees * 100),
        tierPolicies: {
          goldTarget180d: Number(activePolicy.goldTarget180d),
          goldReward: activePolicy.goldReward,
          silverTarget90d: Number(activePolicy.silverTarget90d),
          silverReward: activePolicy.silverReward,
          leadTarget: Number(activePolicy.leadTarget),
          leadReward: activePolicy.leadReward,
        },
      }),
    onSuccess: () => {
      toast.success('Phlebotomist payout rates & 3-tier awards policy updated');
      setPolicyForm(null);
      void qc.invalidateQueries({ queryKey: ['admin', 'rewards-workspace'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Policy save failed'),
  });

  const rewardMut = useMutation({
    mutationFn: () =>
      superAdminApi.createRewardEntry({
        customerName: giftForm.customerName.trim(),
        type: giftForm.type,
        amountPaise: Math.round(giftForm.amountRupees * 100),
        points: Number(giftForm.points) || 0,
        reason: giftForm.reason.trim(),
      }),
    onSuccess: () => {
      toast.success('Customer reward / gift voucher issued');
      setGiftForm((g) => ({ ...g, customerName: '' }));
      void qc.invalidateQueries({ queryKey: ['admin', 'rewards-workspace'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to issue reward'),
  });

  const createCouponMut = useMutation({
    mutationFn: () =>
      superAdminApi.createCoupon({
        code: couponForm.code.trim().toUpperCase(),
        discountType: couponForm.discountType,
        value: Number(couponForm.value),
        minOrderPaise: Math.round(couponForm.minOrderRupees * 100),
      }),
    onSuccess: () => {
      toast.success('Promo coupon created');
      setCouponForm({ code: '', discountType: 'PERCENT', value: 15, minOrderRupees: 500 });
      void qc.invalidateQueries({ queryKey: ['super-admin', 'coupons'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Coupon failed'),
  });

  const toggleCouponMut = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      superAdminApi.toggleCoupon(id, isActive),
    onSuccess: () => {
      toast.success('Coupon availability toggled');
      void qc.invalidateQueries({ queryKey: ['super-admin', 'coupons'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Toggle failed'),
  });

  const payouts = workspace?.payouts ?? [];
  const awardsProgress = workspace?.awardsProgress ?? [];
  const rewardsLedger = workspace?.rewardsLedger ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
          <Wallet className="h-6 w-6 text-[#A16207]" />
          Rewards, Wallets &amp; 3-Tier Awards Center
        </h1>
        <p className="text-xs text-[#667085]">
          Review phlebotomist wallet withdrawal requests, disburse incentives, track 3-tier milestones, and manage loyalty rewards.
        </p>
      </div>

      {/* 7 Sub-Tabs */}
      <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white p-1.5 text-xs font-bold">
        {REWARD_TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setActiveTab(t)}
            className={`shrink-0 rounded-xl px-3.5 py-2 transition ${
              activeTab === t ? 'bg-[#FFCC00] text-[#101828]' : 'text-[#667085] hover:bg-[#F8FAFC]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center text-xs text-[#667085]">
          Loading wallets &amp; rewards workspace...
        </div>
      ) : null}

      {/* Tab 1: Phlebo Awards */}
      {activeTab === 'Phlebo Awards' && !isLoading ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
            <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4">
              <p className="flex items-center gap-1.5 font-extrabold text-[#B45309]">
                <Award className="h-4 w-4" /> Tier 1: Gold Champion ({activePolicy.goldTarget180d} Visits / 180d)
              </p>
              <p className="mt-1 text-[#344054]">{activePolicy.goldReward}</p>
            </div>
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="flex items-center gap-1.5 font-extrabold text-[#334155]">
                <Award className="h-4 w-4" /> Tier 2: Silver Warrior ({activePolicy.silverTarget90d} Visits / 90d)
              </p>
              <p className="mt-1 text-[#344054]">{activePolicy.silverReward}</p>
            </div>
            <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4">
              <p className="flex items-center gap-1.5 font-extrabold text-[#047857]">
                <Tag className="h-4 w-4" /> Tier 3: Phlebo Lead Generator ({activePolicy.leadTarget} Self Leads)
              </p>
              <p className="mt-1 text-[#344054]">{activePolicy.leadReward}</p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
                <tr>
                  <th className="p-3.5">Phlebotomist</th>
                  <th className="p-3.5">Region</th>
                  <th className="p-3.5">Gold Progress</th>
                  <th className="p-3.5">Silver Progress</th>
                  <th className="p-3.5">Self-Leads</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {awardsProgress.map((ap) => (
                  <tr key={ap.agentId}>
                    <td className="p-3.5">
                      <p className="font-bold text-[#101828]">{ap.fullName}</p>
                      <p className="font-mono text-[10px] text-[#667085]">
                        {ap.employeeCode || 'Partner'}
                      </p>
                    </td>
                    <td className="p-3.5 text-[#475467]">
                      {ap.city}, {ap.state}
                    </td>
                    <td className="p-3.5 font-bold text-[#B45309]">
                      {ap.goldCount} / {activePolicy.goldTarget180d}
                    </td>
                    <td className="p-3.5 font-bold text-[#334155]">
                      {ap.silverCount} / {activePolicy.silverTarget90d}
                    </td>
                    <td className="p-3.5 font-bold text-[#047857]">
                      {ap.leadCount} / {activePolicy.leadTarget}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* Tab 2: Payout Requests */}
      {activeTab === 'Payout Requests' && !isLoading ? (
        <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
          <table className="w-full min-w-[860px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Phlebotomist</th>
                <th className="p-3.5">Destination</th>
                <th className="p-3.5">Period / Ref</th>
                <th className="p-3.5 text-right">Amount</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Settlement Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {payouts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-[#667085]">
                    No withdrawal requests found in queue.
                  </td>
                </tr>
              ) : (
                payouts.map((p) => (
                  <tr key={p._id} className="hover:bg-[#FFF9E5]/40">
                    <td className="p-3.5">
                      <p className="font-bold text-[#101828]">{p.agentName}</p>
                      <p className="font-mono text-[11px] text-[#667085]">
                        {p.agentPhone} • {p.city}
                      </p>
                    </td>
                    <td className="p-3.5">
                      <span className="font-semibold text-[#344054]">
                        {p.payoutMethod ?? 'UPI'}
                      </span>
                      <p className="font-mono text-[11px] text-[#667085]">
                        {p.destinationMasked || 'Verified Bank/UPI'}
                      </p>
                    </td>
                    <td className="p-3.5">
                      <p className="font-semibold text-[#101828]">{p.periodLabel}</p>
                      {p.utr ? (
                        <p className="font-mono text-[10px] text-[#047857]">UTR: {p.utr}</p>
                      ) : null}
                    </td>
                    <td className="p-3.5 text-right font-extrabold tabular-nums text-[#101828]">
                      {formatInr(p.totalPaise)}
                    </td>
                    <td className="p-3.5">
                      <EnterpriseBadge
                        tone={
                          p.status === 'COMPLETED'
                            ? 'success'
                            : p.status === 'FAILED'
                              ? 'error'
                              : p.status === 'PROCESSING'
                                ? 'info'
                                : 'warning'
                        }
                      >
                        {p.status}
                      </EnterpriseBadge>
                    </td>
                    <td className="p-3.5 text-right">
                      {!isSuperAdmin ? (
                        <span className="text-[11px] text-[#667085]">
                          Super Admin Settlement Only
                        </span>
                      ) : ['PENDING', 'PROCESSING'].includes(p.status) ? (
                        <div className="inline-flex items-center gap-1.5">
                          {p.status === 'PENDING' ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={approveWithdrawalMut.isPending}
                              onClick={() => approveWithdrawalMut.mutate(p._id)}
                            >
                              Approve
                            </Button>
                          ) : null}
                          <Button
                            size="sm"
                            className="bg-[#047857] text-white"
                            onClick={() => {
                              setPayModal(p);
                              setUtrInput(`UTR${Date.now().toString().slice(-8)}`);
                            }}
                          >
                            Mark Paid (UTR)
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setRejectModal(p);
                              setRejectReason('');
                            }}
                          >
                            Reject
                          </Button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#667085]">
                          {p.completedAt ? formatIstDateTime(p.completedAt) : 'Settled'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : null}

      {/* Tab 3: Patient Gifts & Rewards + Coupons */}
      {activeTab === 'Patient Gifts & Rewards' && !isLoading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-5 text-xs shadow-sm lg:col-span-7">
            <h2 className="flex items-center gap-1.5 font-heading text-base font-bold text-[#101828]">
              <Gift className="h-4 w-4 text-[#A16207]" /> Patient Gift Vouchers &amp; Reward Credits (
              {rewardsLedger.length})
            </h2>
            {isSuperAdmin ? (
              <div className="grid grid-cols-1 gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFCF2] p-3 sm:grid-cols-4">
                <input
                  value={giftForm.customerName}
                  onChange={(e) => setGiftForm((g) => ({ ...g, customerName: e.target.value }))}
                  placeholder="Patient Name"
                  className="h-9 rounded-lg border border-[#E4E7EC] bg-white px-2.5"
                />
                <input
                  type="number"
                  value={giftForm.amountRupees}
                  onChange={(e) =>
                    setGiftForm((g) => ({ ...g, amountRupees: Number(e.target.value) }))
                  }
                  placeholder="Value ₹"
                  className="h-9 rounded-lg border border-[#E4E7EC] bg-white px-2.5"
                />
                <input
                  value={giftForm.reason}
                  onChange={(e) => setGiftForm((g) => ({ ...g, reason: e.target.value }))}
                  placeholder="Reason"
                  className="h-9 rounded-lg border border-[#E4E7EC] bg-white px-2.5"
                />
                <Button
                  size="sm"
                  className="bg-[#FFCC00] font-bold text-[#101828]"
                  disabled={!giftForm.customerName.trim() || rewardMut.isPending}
                  onClick={() => rewardMut.mutate()}
                >
                  Issue Gift
                </Button>
              </div>
            ) : null}
            <div className="divide-y divide-[#E4E7EC] rounded-xl border border-[#E4E7EC]">
              {rewardsLedger.map((r) => (
                <div key={r._id} className="flex items-center justify-between p-3">
                  <div>
                    <p className="font-bold text-[#101828]">
                      {r.customerName}{' '}
                      <span className="font-mono text-[10px] text-[#1D4ED8]">{r.entryCode}</span>
                    </p>
                    <p className="text-[#667085]">{r.reason}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-extrabold text-[#047857]">{formatInr(r.amountPaise)}</p>
                    <p className="text-[10px] text-[#667085]">{r.points} pts</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-5 text-xs shadow-sm lg:col-span-5">
            <h2 className="font-heading text-base font-bold text-[#101828]">
              Active Promo Coupons ({coupons.length})
            </h2>
            {isSuperAdmin ? (
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3">
                <input
                  value={couponForm.code}
                  onChange={(e) =>
                    setCouponForm((c) => ({ ...c, code: e.target.value.toUpperCase() }))
                  }
                  placeholder="PATHLINE15"
                  className="h-9 rounded-lg border border-[#E4E7EC] bg-white px-2.5 font-mono"
                />
                <input
                  type="number"
                  value={couponForm.value}
                  onChange={(e) => setCouponForm((c) => ({ ...c, value: Number(e.target.value) }))}
                  placeholder="% / ₹ off"
                  className="h-9 rounded-lg border border-[#E4E7EC] bg-white px-2.5"
                />
                <Button
                  size="sm"
                  className="col-span-2 bg-[#101828] text-white"
                  disabled={!couponForm.code.trim() || createCouponMut.isPending}
                  onClick={() => createCouponMut.mutate()}
                >
                  Create Promo Coupon
                </Button>
              </div>
            ) : null}
            <div className="divide-y divide-[#E4E7EC] rounded-xl border border-[#E4E7EC]">
              {coupons.map((c) => (
                <div key={c._id} className="flex items-center justify-between p-3">
                  <div>
                    <p className="font-mono font-bold text-[#101828]">{c.code}</p>
                    <p className="text-[11px] text-[#667085]">
                      {c.discountType === 'PERCENT' ? `${c.value}% OFF` : `₹${c.value / 100} OFF`} •{' '}
                      {c.usageCount} uses
                    </p>
                  </div>
                  {isSuperAdmin ? (
                    <button
                      type="button"
                      onClick={() => toggleCouponMut.mutate({ id: c._id, isActive: !c.isActive })}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        c.isActive ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#F1F5F9] text-[#64748B]'
                      }`}
                    >
                      {c.isActive ? 'Active' : 'Disabled'}
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Tab 4: Disburse Cashback & Slips */}
      {activeTab === 'Disburse Cashback & Slips' && !isLoading ? (
        <div className="max-w-xl rounded-2xl border border-[#E4E7EC] bg-white p-6 text-xs shadow-sm">
          <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[#101828]">
            <IndianRupee className="h-4 w-4 text-[#047857]" /> Disburse Cashback / Bonus Slip to Agent Wallet
          </h2>
          <p className="mt-1 text-[#667085]">
            Credits approved incentive transactions directly into the technician&apos;s withdrawable Earnings ledger.
          </p>
          <div className="mt-4 space-y-3">
            <div>
              <label className="block font-semibold text-[#344054]">Select Phlebotomist</label>
              <select
                value={bonusForm.agentId || agents[0]?._id || ''}
                onChange={(e) => setBonusForm((f) => ({ ...f, agentId: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              >
                {agents.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.fullName} ({a.city})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#344054]">Cashback / Bonus (₹)</label>
                <input
                  type="number"
                  min={1}
                  value={bonusForm.amountRupees}
                  onChange={(e) =>
                    setBonusForm((f) => ({ ...f, amountRupees: Number(e.target.value) }))
                  }
                  className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#344054]">Slip Reference (Optional)</label>
                <input
                  value={bonusForm.slipRef}
                  onChange={(e) => setBonusForm((f) => ({ ...f, slipRef: e.target.value }))}
                  placeholder="SLIP-2026-W50"
                  className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Narration / Remarks</label>
              <input
                value={bonusForm.remarks}
                onChange={(e) => setBonusForm((f) => ({ ...f, remarks: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <Button
              size="sm"
              className="w-full bg-[#FFCC00] font-bold text-[#101828]"
              disabled={!isSuperAdmin || !bonusForm.remarks.trim() || bonusMut.isPending}
              onClick={() => bonusMut.mutate()}
            >
              {isSuperAdmin
                ? bonusMut.isPending
                  ? 'Disbursing...'
                  : 'Credit Bonus to Phlebotomist Wallet'
                : 'Super Admin Role Required to Disburse'}
            </Button>
          </div>
        </div>
      ) : null}

      {/* Tab 5: Payout Rates & 3-Tier Policy */}
      {activeTab === 'Payout Rates & 3-Tier Policy' && !isLoading ? (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 text-xs shadow-sm">
          <h2 className="font-heading text-base font-bold text-[#101828]">
            Active Doorstep Visit Compensation &amp; 3-Tier Awards Policy
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className="block font-semibold text-[#344054]">Base Per Visit Fee (₹)</label>
              <input
                type="number"
                value={activePolicy.baseFeeRupees}
                onChange={(e) =>
                  setPolicyForm({ ...activePolicy, baseFeeRupees: Number(e.target.value) })
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Distance Extra / km (₹)</label>
              <input
                type="number"
                value={activePolicy.perKmRupees}
                onChange={(e) =>
                  setPolicyForm({ ...activePolicy, perKmRupees: Number(e.target.value) })
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Free Included km</label>
              <input
                type="number"
                value={activePolicy.minDistanceKm}
                onChange={(e) =>
                  setPolicyForm({ ...activePolicy, minDistanceKm: Number(e.target.value) })
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Cancellation Payout (₹)</label>
              <input
                type="number"
                value={activePolicy.cancellationRupees}
                onChange={(e) =>
                  setPolicyForm({ ...activePolicy, cancellationRupees: Number(e.target.value) })
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3">
              <label className="block font-bold text-[#B45309]">Gold Target (180d Visits)</label>
              <input
                type="number"
                value={activePolicy.goldTarget180d}
                onChange={(e) =>
                  setPolicyForm({ ...activePolicy, goldTarget180d: Number(e.target.value) })
                }
                className="h-9 w-full rounded-lg border border-[#FDE68A] bg-white px-2.5"
              />
              <input
                value={activePolicy.goldReward}
                onChange={(e) =>
                  setPolicyForm({ ...activePolicy, goldReward: e.target.value })
                }
                className="h-9 w-full rounded-lg border border-[#FDE68A] bg-white px-2.5"
              />
            </div>
            <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <label className="block font-bold text-[#334155]">Silver Target (90d Visits)</label>
              <input
                type="number"
                value={activePolicy.silverTarget90d}
                onChange={(e) =>
                  setPolicyForm({ ...activePolicy, silverTarget90d: Number(e.target.value) })
                }
                className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5"
              />
              <input
                value={activePolicy.silverReward}
                onChange={(e) =>
                  setPolicyForm({ ...activePolicy, silverReward: e.target.value })
                }
                className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5"
              />
            </div>
            <div className="space-y-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3">
              <label className="block font-bold text-[#047857]">Lead Target</label>
              <input
                type="number"
                value={activePolicy.leadTarget}
                onChange={(e) =>
                  setPolicyForm({ ...activePolicy, leadTarget: Number(e.target.value) })
                }
                className="h-9 w-full rounded-lg border border-[#A7F3D0] bg-white px-2.5"
              />
              <input
                value={activePolicy.leadReward}
                onChange={(e) =>
                  setPolicyForm({ ...activePolicy, leadReward: e.target.value })
                }
                className="h-9 w-full rounded-lg border border-[#A7F3D0] bg-white px-2.5"
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <Button
              size="sm"
              className="bg-[#FFCC00] font-bold text-[#101828]"
              disabled={!isSuperAdmin || policyMut.isPending}
              onClick={() => policyMut.mutate()}
            >
              {isSuperAdmin ? 'Save Active Policy' : 'Super Admin Only'}
            </Button>
          </div>
        </div>
      ) : null}

      {/* Tab 6: SOP Documents */}
      {activeTab === 'SOP Documents' ? (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 text-xs shadow-sm space-y-3">
          <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[#101828]">
            <FileText className="h-4 w-4 text-[#0F766E]" /> Phlebotomy Field SOP Documents
          </h2>
          <p className="text-[#475467]">
            Standard operating protocols mirrored inside every technician&apos;s SOP &amp; Guidelines portal view:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-[#344054]">
            <li>
              <strong>Cold-Chain Vacutainer Protocol:</strong> Pre-conditioned 2°C–8°C gel ice packs, zero direct ice contact with EDTA whole blood tubes.
            </li>
            <li>
              <strong>Barcode &amp; Patient Verification SOP:</strong> Dual patient DOB / booking verification, OTP confirmation prior to venipuncture, barcoded primary tubes.
            </li>
            <li>
              <strong>Biomedical Waste &amp; Needle Disposal:</strong> Immediate puncture-proof sharps container disposal at point of care.
            </li>
          </ul>
        </div>
      ) : null}

      {/* Tab 7: Field Troubleshooting Guide Shortcut */}
      {activeTab === 'Field Troubleshooting Guide' ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E4E7EC] bg-white p-6 text-xs shadow-sm">
          <div>
            <h2 className="font-heading text-base font-bold text-[#101828]">
              Master Field Troubleshooting Guides
            </h2>
            <p className="text-[#667085]">
              Add, reorder, seasonal-tag, and publish cards shown live to technicians in `/agent`.
            </p>
          </div>
          <Button
            size="sm"
            className="bg-[#FFCC00] font-bold text-[#101828]"
            onClick={() => onNavigate('troubleshooting')}
          >
            Open Full Troubleshooting Manager →
          </Button>
        </div>
      ) : null}

      {/* Mark Paid UTR SideDrawer */}
      <SideDrawer
        open={Boolean(payModal)}
        onClose={() => setPayModal(null)}
        title={`Settle Withdrawal — ${payModal?.agentName ?? ''}`}
      >
        <div className="space-y-4 text-xs">
          <p className="font-bold text-[#101828]">
            Payable Amount: {payModal ? formatInr(payModal.totalPaise) : ''} via{' '}
            {payModal?.payoutMethod ?? 'UPI'} ({payModal?.destinationMasked})
          </p>
          <div>
            <label className="block font-semibold text-[#344054]">Bank / UPI UTR Reference</label>
            <input
              value={utrInput}
              onChange={(e) => setUtrInput(e.target.value)}
              placeholder="UTR4029182901"
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-mono"
            />
          </div>
          <Button
            size="sm"
            className="w-full bg-[#047857] font-bold text-white"
            disabled={utrInput.trim().length < 4 || markPaidMut.isPending}
            onClick={() => markPaidMut.mutate()}
          >
            {markPaidMut.isPending ? 'Settling...' : 'Confirm Settled & Notify Phlebotomist'}
          </Button>
        </div>
      </SideDrawer>

      {/* Reject Withdrawal SideDrawer */}
      <SideDrawer
        open={Boolean(rejectModal)}
        onClose={() => setRejectModal(null)}
        title={`Reject Withdrawal — ${rejectModal?.agentName ?? ''}`}
      >
        <div className="space-y-4 text-xs">
          <p className="text-[#475467]">
            Rejecting releases claimed earnings back into the technician&apos;s withdrawable wallet balance immediately.
          </p>
          <div>
            <label className="block font-semibold text-[#344054]">Rejection Reason</label>
            <input
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Incorrect IFSC or unverified UPI handle"
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <Button
            size="sm"
            className="w-full bg-[#DC2626] font-bold text-white"
            disabled={rejectReason.trim().length < 3 || rejectMut.isPending}
            onClick={() => rejectMut.mutate()}
          >
            {rejectMut.isPending ? 'Releasing...' : 'Reject & Release Wallet Balance'}
          </Button>
        </div>
      </SideDrawer>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Field Troubleshooting Guides (Live Preview + Master Directory CRUD)     */
/* -------------------------------------------------------------------------- */

function renderGuideIcon(iconKey?: string): React.ReactNode {
  switch (iconKey) {
    case 'snowflake':
      return <Snowflake className="h-4 w-4 text-[#0284C7]" />;
    case 'vibrate':
      return <Vibrate className="h-4 w-4 text-[#1D4ED8]" />;
    case 'sun':
      return <Sun className="h-4 w-4 text-[#D97706]" />;
    case 'wind':
      return <Wind className="h-4 w-4 text-[#0F766E]" />;
    case 'flask':
      return <FileText className="h-4 w-4 text-[#6D28D9]" />;
    default:
      return <Shield className="h-4 w-4 text-[#D97706]" />;
  }
}

export const FieldTroubleshootingErpPage: React.FC = () => {
  const { adminApi } = useAdminPortal();
  const qc = useQueryClient();

  const [drawerMode, setDrawerMode] = useState<'NONE' | 'NEW' | 'EDIT'>('NONE');
  const [editingItem, setEditingItem] = useState<TroubleshootingItemRecord | null>(null);
  const [form, setForm] = useState({
    title: '',
    category: 'Cold Chain Management',
    summary: '',
    stepsText: '',
    season: 'ALL' as 'ALL' | 'SUMMER' | 'WINTER',
    iconKey: 'shield',
    displayOrder: 1,
    published: true,
  });

  const { data: guides = [], isLoading } = useQuery({
    queryKey: ['admin', 'troubleshooting-all'],
    queryFn: adminApi.getAllTroubleshooting,
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        title: form.title.trim(),
        category: form.category.trim(),
        summary: form.summary.trim(),
        steps: form.stepsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        season: form.season,
        iconKey: form.iconKey,
        displayOrder: Number(form.displayOrder) || 1,
        published: form.published,
      };
      if (drawerMode === 'NEW') {
        return adminApi.createTroubleshooting(payload);
      }
      return adminApi.updateTroubleshooting(editingItem!._id, payload);
    },
    onSuccess: () => {
      toast.success(drawerMode === 'NEW' ? 'Guide published' : 'Guide updated');
      setDrawerMode('NONE');
      void qc.invalidateQueries({ queryKey: ['admin', 'troubleshooting-all'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Save failed'),
  });

  const togglePubMutation = useMutation({
    mutationFn: ({ id, published }: { id: string; published: boolean }) =>
      adminApi.updateTroubleshooting(id, { published }),
    onSuccess: () => {
      toast.success('Publication status updated');
      void qc.invalidateQueries({ queryKey: ['admin', 'troubleshooting-all'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Toggle failed'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteTroubleshooting(id),
    onSuccess: () => {
      toast.success('Guide deleted');
      void qc.invalidateQueries({ queryKey: ['admin', 'troubleshooting-all'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Delete failed'),
  });

  const openNew = () => {
    setEditingItem(null);
    setForm({
      title: '',
      category: 'Cold Chain Management',
      summary: '',
      stepsText: '',
      season: 'ALL',
      iconKey: 'shield',
      displayOrder: guides.length + 1,
      published: true,
    });
    setDrawerMode('NEW');
  };

  const openEdit = (g: TroubleshootingItemRecord) => {
    setEditingItem(g);
    setForm({
      title: g.title,
      category: g.category,
      summary: g.summary,
      stepsText: (g.steps ?? []).join('\n'),
      season: g.season ?? 'ALL',
      iconKey: g.iconKey ?? 'shield',
      displayOrder: g.displayOrder ?? 1,
      published: g.published,
    });
    setDrawerMode('EDIT');
  };

  const [keyword,setKeyword]=useState('');
  const [visibility,setVisibility]=useState('');
  const publishedGuides = guides.filter((g) => g.published);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <Wrench className="h-6 w-6 text-[#0F766E]" />
            Quick Field Troubleshooting Guides
          </h1>
          <p className="text-xs text-[#667085]">
            Dynamic field resolution cards displayed live to phlebotomists in `/agent` SOP &amp; Guidelines.
          </p>
        </div>
        <Button
          size="sm"
          className="bg-[#0F766E] font-bold text-white hover:bg-[#0D9488]"
          onClick={openNew}
        >
          <Plus className="mr-1 h-4 w-4" /> Add New Troubleshooting Guide
        </Button>
      </div>

      <input placeholder="Search guide or category" className="rounded-xl border p-2" value={keyword} onChange={e=>setKeyword(e.target.value)}/><select aria-label="Visibility" value={visibility} onChange={e=>setVisibility(e.target.value)}><option value="">All guides</option><option value="true">Active</option><option value="false">Inactive</option></select>
      <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-xs font-extrabold text-[#101828]">
            Live Phlebotomist View Preview ({publishedGuides.length} Published Cards)
          </p>
          <span className="rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 font-mono text-[10px] font-bold text-[#DC2626]">
            Matches Collection Agent Portal
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 text-xs">
          {publishedGuides.map((g) => (
            <div
              key={g._id}
              className="flex flex-col justify-between rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4"
            >
              <div>
                <p className="flex items-center gap-1.5 font-bold text-[#101828]">
                  {renderGuideIcon(g.iconKey)}
                  {g.title}
                </p>
                <p className="mt-2 leading-relaxed text-[#475467]">{g.summary}</p>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="rounded border border-[#E4E7EC] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#667085]">
                  {g.category}
                </span>
                {g.season && g.season !== 'ALL' ? (
                  <EnterpriseBadge tone={g.season === 'SUMMER' ? 'warning' : 'info'}>
                    {g.season}
                  </EnterpriseBadge>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Master Directory Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[840px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="p-3.5">Order</th>
              <th className="p-3.5">Guide Title &amp; Icon</th>
              <th className="p-3.5">Category &amp; Season</th>
              <th className="p-3.5">Instructions / Solution Content</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-[#667085]">
                  Loading guides...
                </td>
              </tr>
            ) : (
              guides.filter(g=>(!visibility||String(g.published)===visibility)&&(g.title+' '+g.category).toLowerCase().includes(keyword.toLowerCase())).map((g, idx) => (
                <tr key={g._id} className="hover:bg-[#FFF9E5]/40">
                  <td className="p-3.5 font-mono font-bold text-[#667085]">
                    {g.displayOrder ?? idx + 1}
                  </td>
                  <td className="p-3.5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFFBEB]">
                        {renderGuideIcon(g.iconKey)}
                      </span>
                      <div>
                        <p className="font-bold text-[#101828]">{g.title}</p>
                        <p className="font-mono text-[10px] text-[#DC2626]">
                          Icon: {g.iconKey ?? 'shield'}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="p-3.5">
                    <span className="rounded border border-[#E4E7EC] px-2 py-0.5 font-semibold text-[#344054]">
                      {g.category}
                    </span>
                    {g.season && g.season !== 'ALL' ? (
                      <p className="mt-1 text-[10px] font-bold text-[#0284C7]">{g.season}</p>
                    ) : null}
                  </td>
                  <td className="p-3.5 max-w-md text-[#475467]">{g.summary}</td>
                  <td className="p-3.5">
                    <button
                      type="button"
                      onClick={() =>
                        togglePubMutation.mutate({ id: g._id, published: !g.published })
                      }
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        g.published
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : 'bg-[#F1F5F9] text-[#64748B]'
                      }`}
                    >
                      {g.published ? 'Active' : 'Draft'}
                    </button>
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(g)}
                        className="rounded-lg border border-[#BFDBFE] p-1.5 text-[#1D4ED8] hover:bg-[#EFF6FF]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(g._id)}
                        className="rounded-lg border border-[#FECACA] p-1.5 text-[#DC2626] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <SideDrawer
        open={drawerMode !== 'NONE'}
        onClose={() => setDrawerMode('NONE')}
        title={drawerMode === 'NEW' ? 'Add Field Troubleshooting Guide' : 'Edit Guide'}
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[#344054]">Title</label>
            <input
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-semibold text-[#344054]">Category</label>
              <input
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Season</label>
              <select
                value={form.season}
                onChange={(e) =>
                  setForm((f) => ({ ...f, season: e.target.value as 'ALL' | 'SUMMER' | 'WINTER' }))
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              >
                <option value="ALL">ALL SEASONS</option>
                <option value="SUMMER">SUMMER</option>
                <option value="WINTER">WINTER</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Icon &amp; Order</label>
              <div className="mt-1 flex gap-1">
                <select
                  value={form.iconKey}
                  onChange={(e) => setForm((f) => ({ ...f, iconKey: e.target.value }))}
                  className="h-10 flex-1 rounded-xl border border-[#E4E7EC] px-2"
                >
                  <option value="shield">Shield</option>
                  <option value="snowflake">Snowflake</option>
                  <option value="vibrate">OTP / Mobile</option>
                  <option value="sun">Summer Sun</option>
                  <option value="wind">Winter Wind</option>
                  <option value="flask">Flask</option>
                </select>
                <input
                  type="number"
                  value={form.displayOrder}
                  onChange={(e) => setForm((f) => ({ ...f, displayOrder: Number(e.target.value) }))}
                  className="h-10 w-14 rounded-xl border border-[#E4E7EC] px-2 text-center"
                />
              </div>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Instructions / Summary</label>
            <textarea
              rows={3}
              value={form.summary}
              onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[#E4E7EC] p-3"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Steps (one per line)</label>
            <textarea
              rows={3}
              value={form.stepsText}
              onChange={(e) => setForm((f) => ({ ...f, stepsText: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[#E4E7EC] p-3"
            />
          </div>
          <Button
            size="sm"
            className="w-full bg-[#FFCC00] font-bold text-[#101828]"
            disabled={!form.title.trim() || !form.summary.trim() || saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
          >
            {saveMutation.isPending ? 'Saving...' : 'Save Troubleshooting Guide'}
          </Button>
        </div>
      </SideDrawer>
    </div>
  );
};
