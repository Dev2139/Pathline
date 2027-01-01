import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Ban,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  LogOut,
  Mail,
  Pencil,
  Percent,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Wallet,
} from 'lucide-react';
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

const INDIA_STATES_DISTRICTS: Record<string, string[]> = {
  'Andhra Pradesh': ['Visakhapatnam', 'Vijayawada', 'Guntur', 'Tirupati', 'Nellore'],
  Assam: ['Guwahati', 'Silchar', 'Dibrugarh', 'Jorhat'],
  Bihar: ['Patna', 'Gaya', 'Muzaffarpur', 'Bhagalpur'],
  Chandigarh: ['Chandigarh'],
  Chhattisgarh: ['Raipur', 'Bhilai', 'Bilaspur', 'Durg'],
  Delhi: ['New Delhi', 'Central Delhi', 'South Delhi', 'Dwarka', 'Rohini'],
  Goa: ['North Goa', 'South Goa', 'Panaji', 'Margao'],
  Gujarat: ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Gandhinagar', 'Bhavnagar', 'Jamnagar'],
  Haryana: ['Gurugram', 'Faridabad', 'Panipat', 'Ambala', 'Karnal', 'Hisar'],
  'Himachal Pradesh': ['Shimla', 'Solan', 'Kangra', 'Mandi', 'Dharamshala'],
  Jharkhand: ['Ranchi', 'Jamshedpur', 'Dhanbad', 'Bokaro'],
  Karnataka: ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi', 'Belagavi'],
  Kerala: ['Kochi', 'Thiruvananthapuram', 'Kozhikode', 'Thrissur', 'Kollam'],
  'Madhya Pradesh': ['Indore', 'Bhopal', 'Jabalpur', 'Gwalior', 'Ujjain'],
  Maharashtra: ['Mumbai', 'Pune', 'Nagpur', 'Nashik', 'Thane', 'Navi Mumbai', 'Aurangabad'],
  Odisha: ['Bhubaneswar', 'Cuttack', 'Rourkela', 'Puri'],
  Punjab: ['Ludhiana', 'Amritsar', 'Jalandhar', 'Mohali', 'Patiala'],
  Rajasthan: ['Jaipur', 'Udaipur', 'Jodhpur', 'Kota', 'Ajmer'],
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem'],
  Telangana: ['Hyderabad', 'Warangal', 'Secunderabad', 'Nizamabad'],
  'Uttar Pradesh': ['Lucknow', 'Noida', 'Ghaziabad', 'Kanpur', 'Varanasi', 'Agra', 'Prayagraj'],
  Uttarakhand: [
    'Dehradun',
    'Haridwar',
    'Nainital',
    'Haldwani',
    'Pauri',
    'Rudrapur',
    'Almora',
    'Pithoragarh',
    'Tehri',
    'Uttarkashi',
    'Champawat',
    'Bageshwar',
    'Rudraprayag',
  ],
  'West Bengal': ['Kolkata', 'Howrah', 'Siliguri', 'Durgapur', 'Asansol'],
};

const ALL_STATES = Object.keys(INDIA_STATES_DISTRICTS);

const MASTER_PERMISSION_GROUPS = [
  {
    key: 'packages',
    label: 'Packages & Tests (Catalog)',
    description: 'Create, edit, and manage diagnostic tests, packages & categories',
    perms: ['catalogue.read', 'catalogue.manage'],
  },
  {
    key: 'labs',
    label: 'Laboratory Management',
    description: 'Create, verify, and manage partner laboratories & branches',
    perms: ['laboratories.read', 'laboratories.view', 'laboratories.create', 'laboratories.verify', 'laboratories.manage'],
  },
  {
    key: 'agents',
    label: 'Collection Partners',
    description: 'Manage phlebotomists, onboarding approvals & territory PINs',
    perms: ['agents.read', 'collection_partners.view', 'collection_partners.create', 'collection_partners.verify', 'collection_partners.manage'],
  },
  {
    key: 'bookings',
    label: 'Bookings & Manual Orders',
    description: 'View bookings, create manual orders, assign collections & customers',
    perms: ['bookings.read', 'bookings.view', 'bookings.manage', 'bookings.assign', 'collections.assign', 'customers.read', 'analytics.read', 'samples.read', 'samples.manage', 'reports.metadata.read'],
  },
] as const;

const SETTLEMENT_PERMS = ['payments.read', 'finance.view', 'refunds.request'] as const;

interface AdminRow {
  _id: string;
  email: string;
  phone?: string;
  fullName: string;
  role: string;
  portalScope: string;
  status: string;
  mfaEnabled: boolean;
  assignedStates?: string[];
  assignedCities?: string[];
  permissions?: string[];
  canGiveDiscount?: boolean;
  maxDiscountPercent?: number;
}

interface AdminFormState {
  phone: string;
  fullName: string;
  email: string;
  role: string;
  assignedStates: string[];
  assignedCities: string[];
  password: string;
  sendInvite: boolean;
  masterGroups: Record<string, boolean>;
  settlementEnabled: boolean;
  canGiveDiscount: boolean;
  maxDiscountPercent: number;
}

const DEFAULT_FORM: AdminFormState = {
  phone: '',
  fullName: '',
  email: '',
  role: 'REGIONAL_ADMIN',
  assignedStates: [],
  assignedCities: [],
  password: '',
  sendInvite: false,
  masterGroups: { packages: true, labs: true, agents: true, bookings: true },
  settlementEnabled: true,
  canGiveDiscount: false,
  maxDiscountPercent: 0,
};

function buildPermissionsArray(form: AdminFormState): string[] {
  const set = new Set<string>(['analytics.read']);
  for (const grp of MASTER_PERMISSION_GROUPS) {
    if (form.masterGroups[grp.key]) {
      grp.perms.forEach((p) => set.add(p));
    }
  }
  if (form.settlementEnabled) {
    SETTLEMENT_PERMS.forEach((p) => set.add(p));
  }
  return Array.from(set);
}

function formFromAdmin(a: AdminRow): AdminFormState {
  const perms = new Set(a.permissions ?? []);
  const isAll = perms.has('*');
  return {
    phone: (a.phone ?? '').replace(/\D/g, '').slice(-10),
    fullName: a.fullName ?? '',
    email: a.email ?? '',
    role: a.role ?? 'REGIONAL_ADMIN',
    assignedStates: a.assignedStates ?? [],
    assignedCities: a.assignedCities ?? [],
    password: '',
    sendInvite: false,
    masterGroups: {
      packages: isAll || perms.has('catalogue.manage'),
      labs: isAll || perms.has('laboratories.manage'),
      agents: isAll || perms.has('collection_partners.manage') || perms.has('agents.read'),
      bookings: isAll || perms.has('bookings.manage'),
    },
    settlementEnabled: isAll || perms.has('payments.read') || perms.has('finance.view'),
    canGiveDiscount: Boolean(a.canGiveDiscount),
    maxDiscountPercent: Number(a.maxDiscountPercent ?? 0),
  };
}

export const SuperAdminAdminsView: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const qc = useQueryClient();
  const { data: admins = [] } = useQuery({ queryKey: ['sa', 'admins'], queryFn: superAdminApi.getAdmins });
  const { data: labs = [] } = useQuery({ queryKey: ['sa', 'labs'], queryFn: superAdminApi.getLabs });
  const { data: agents = [] } = useQuery({ queryKey: ['sa', 'agents'], queryFn: superAdminApi.getAgents });

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState<AdminRow | null>(null);
  const [form, setForm] = useState<AdminFormState>(DEFAULT_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [stateDropdownOpen, setStateDropdownOpen] = useState(false);
  const [stateSearch, setStateSearch] = useState('');
  const [customDistrict, setCustomDistrict] = useState('');
  const [search, setSearch] = useState('');

  const [assignLabId, setAssignLabId] = useState('');
  const [assignAdminId, setAssignAdminId] = useState('');
  const [assignAgentId, setAssignAgentId] = useState('');

  const availableDistricts = useMemo(() => {
    const list: string[] = [];
    for (const s of form.assignedStates) {
      for (const d of INDIA_STATES_DISTRICTS[s] ?? []) {
        if (!list.includes(d)) list.push(d);
      }
    }
    return list;
  }, [form.assignedStates]);

  const filteredStates = useMemo(() => {
    const q = stateSearch.trim().toLowerCase();
    return q ? ALL_STATES.filter((s) => s.toLowerCase().includes(q)) : ALL_STATES;
  }, [stateSearch]);

  const filteredAdmins = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return admins;
    return admins.filter(
      (a) =>
        a.fullName.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        (a.phone ?? '').includes(q) ||
        (a.assignedStates ?? []).some((s) => s.toLowerCase().includes(q)) ||
        (a.assignedCities ?? []).some((c) => c.toLowerCase().includes(q)),
    );
  }, [admins, search]);

  const openCreateDrawer = () => {
    setEditingAdmin(null);
    setForm(DEFAULT_FORM);
    setShowPassword(false);
    setStateDropdownOpen(false);
    setStateSearch('');
    setCustomDistrict('');
    setDrawerOpen(true);
  };

  const openEditDrawer = (admin: AdminRow) => {
    setEditingAdmin(admin);
    setForm(formFromAdmin(admin));
    setShowPassword(false);
    setStateDropdownOpen(false);
    setStateSearch('');
    setCustomDistrict('');
    setDrawerOpen(true);
  };

  const toggleState = (st: string) => {
    setForm((prev) => {
      const exists = prev.assignedStates.includes(st);
      const nextStates = exists
        ? prev.assignedStates.filter((x) => x !== st)
        : [...prev.assignedStates, st];
      return { ...prev, assignedStates: nextStates };
    });
  };

  const toggleDistrict = (dist: string) => {
    setForm((prev) => {
      const exists = prev.assignedCities.includes(dist);
      return {
        ...prev,
        assignedCities: exists
          ? prev.assignedCities.filter((x) => x !== dist)
          : [...prev.assignedCities, dist],
      };
    });
  };

  const addCustomDistrict = () => {
    const trimmed = customDistrict.trim();
    if (!trimmed) return;
    if (!form.assignedCities.includes(trimmed)) {
      setForm((prev) => ({ ...prev, assignedCities: [...prev.assignedCities, trimmed] }));
    }
    setCustomDistrict('');
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const permissions = buildPermissionsArray(form);
      const cleanPhone = form.phone.replace(/\D/g, '').slice(0, 10);
      if (editingAdmin) {
        return superAdminApi.updateAdmin(editingAdmin._id, {
          fullName: form.fullName.trim(),
          phone: cleanPhone || undefined,
          assignedStates: form.assignedStates,
          assignedCities: form.assignedCities,
          permissions,
          canGiveDiscount: form.canGiveDiscount,
          maxDiscountPercent: form.canGiveDiscount ? form.maxDiscountPercent : 0,
          password: form.password.trim() || undefined,
        });
      }
      return superAdminApi.createAdmin({
        phone: cleanPhone || undefined,
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        role: form.role,
        portalScope: 'admin',
        assignedStates: form.assignedStates,
        assignedCities: form.assignedCities,
        permissions,
        canGiveDiscount: form.canGiveDiscount,
        maxDiscountPercent: form.canGiveDiscount ? form.maxDiscountPercent : 0,
        password: form.sendInvite || !form.password ? undefined : form.password,
        sendInvite: form.sendInvite,
      });
    },
    onSuccess: () => {
      toast.success(
        editingAdmin
          ? 'Administrator permissions updated'
          : form.sendInvite
            ? 'Administrator invitation issued'
            : 'Administrator account created',
      );
      setDrawerOpen(false);
      void qc.invalidateQueries({ queryKey: ['sa', 'admins'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to save administrator'),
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

  const deleteMutation = useMutation({
    mutationFn: (id: string) => superAdminApi.deleteAdmin(id),
    onSuccess: () => {
      toast.success('Administrator deleted');
      void qc.invalidateQueries({ queryKey: ['sa', 'admins'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to delete administrator'),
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

  const allMasterOn = MASTER_PERMISSION_GROUPS.every((g) => form.masterGroups[g.key]);

  return (
    <div className="space-y-5">
      {/* Header (fixed clipped Create Admin button) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-heading text-2xl font-extrabold text-[#101828]">
            Administrators &amp; Roles
          </h1>
          <p className="text-xs text-[#667085] sm:text-sm">
            Manage regional admin accounts, territories, module access, payment settlement, and per-admin discount limits.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <div className="relative hidden sm:block">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#667085]" />
            <input
              type="search"
              placeholder="Search admin, state, city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-56 rounded-xl border border-[#E4E7EC] bg-white pl-9 pr-3 text-xs text-[#101828] focus:border-[#FFCC00] focus:outline-none"
            />
          </div>
          <Button
            size="sm"
            className="shrink-0 whitespace-nowrap bg-[#FFCC00] text-[#101828] hover:bg-[#F5B800]"
            onClick={openCreateDrawer}
          >
            <Plus className="mr-1.5 h-4 w-4" /> Create Admin
          </Button>
        </div>
      </div>

      {/* Admins Table */}
      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[960px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] bg-[#F1F5F9] text-[11px] font-bold uppercase tracking-wider text-[#334155]">
            <tr>
              <th className="px-4 py-3 whitespace-nowrap">Administrator</th>
              <th className="px-4 py-3 whitespace-nowrap">Email / User ID</th>
              <th className="px-4 py-3 whitespace-nowrap">Territory</th>
              <th className="px-4 py-3 whitespace-nowrap">Permissions &amp; Discount</th>
              <th className="px-4 py-3 whitespace-nowrap">MFA</th>
              <th className="px-4 py-3 whitespace-nowrap">Status</th>
              <th className="px-4 py-3 text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {filteredAdmins.map((a) => {
              const perms = new Set(a.permissions ?? []);
              const isSuper = a.portalScope === 'super-admin' || a.role === 'SUPER_ADMIN';
              const hasMaster = isSuper || perms.has('*') || perms.has('catalogue.manage') || perms.has('laboratories.manage');
              const hasSettlement = isSuper || perms.has('*') || perms.has('payments.read') || perms.has('finance.view');
              const states = a.assignedStates ?? [];
              const cities = a.assignedCities ?? [];

              return (
                <tr key={a._id} className="hover:bg-[#F8FAFC]">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <p className="font-bold text-[#0F172A]">{a.fullName}</p>
                    <p className="text-[11px] text-[#64748B]">
                      {formatLifecycleStatus(a.role).label}
                      {a.phone ? ` • +91 ${a.phone}` : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap font-medium text-[#334155]">
                    {a.email}
                  </td>
                  <td className="px-4 py-3">
                    {isSuper ? (
                      <span className="inline-flex rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8] whitespace-nowrap">
                        All India
                      </span>
                    ) : states.length === 0 && cities.length === 0 ? (
                      <span className="text-[11px] text-[#94A3B8]">Unassigned</span>
                    ) : (
                      <div className="flex flex-wrap gap-1 max-w-[200px]">
                        {states.slice(0, 2).map((s) => (
                          <span
                            key={s}
                            className="rounded-md bg-[#FFF4C2] px-1.5 py-0.5 text-[10px] font-bold text-[#9A6B12] whitespace-nowrap"
                          >
                            {s}
                          </span>
                        ))}
                        {states.length > 2 ? (
                          <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-semibold text-[#475569]">
                            +{states.length - 2}
                          </span>
                        ) : null}
                        {cities.length > 0 ? (
                          <span className="text-[10px] text-[#64748B] whitespace-nowrap">
                            {cities.slice(0, 2).join(', ')}
                            {cities.length > 2 ? ` +${cities.length - 2}` : ''}
                          </span>
                        ) : null}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex flex-wrap gap-1">
                      {hasMaster ? (
                        <span className="rounded-md bg-[#F0FDF4] px-1.5 py-0.5 text-[10px] font-bold text-[#15803D]">
                          Master
                        </span>
                      ) : null}
                      {hasSettlement ? (
                        <span className="rounded-md bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
                          Settlement
                        </span>
                      ) : null}
                      {isSuper ? (
                        <span className="rounded-md bg-[#FAF5FF] px-1.5 py-0.5 text-[10px] font-bold text-[#7E22CE]">
                          Full Discount
                        </span>
                      ) : a.canGiveDiscount ? (
                        <span className="rounded-md bg-[#FFFBEB] px-1.5 py-0.5 text-[10px] font-bold text-[#B45309]">
                          Disc ≤ {a.maxDiscountPercent ?? 0}%
                        </span>
                      ) : (
                        <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-semibold text-[#64748B]">
                          No Disc
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <EnterpriseBadge tone={a.mfaEnabled ? 'success' : 'warning'}>
                      {a.mfaEnabled ? 'Enabled' : 'Disabled'}
                    </EnterpriseBadge>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <EnterpriseBadge tone={a.status === 'ACTIVE' ? 'success' : 'error'}>
                      {formatLifecycleStatus(a.status).label}
                    </EnterpriseBadge>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {!isSuper ? (
                        <button
                          type="button"
                          title="Edit Admin & Permissions"
                          aria-label={`Edit ${a.fullName}`}
                          onClick={() => openEditDrawer(a)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#334155] transition hover:border-[#047857] hover:bg-[#F0FDF4] hover:text-[#047857]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        title="Resend Activation Invite"
                        aria-label={`Resend invite to ${a.fullName}`}
                        onClick={() =>
                          superAdminApi
                            .createAdmin({
                              email: a.email,
                              fullName: a.fullName,
                              role: a.role,
                              portalScope: isSuper ? 'super-admin' : 'admin',
                              sendInvite: true,
                            })
                            .then(() => toast.success(`Activation invite re-issued to ${a.email}`))
                            .catch((err) => toast.error(err instanceof Error ? err.message : 'Unable to send invite'))
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#334155] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                      >
                        <Mail className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Revoke All Active Sessions"
                        aria-label={`Revoke sessions for ${a.fullName}`}
                        onClick={() => revokeMutation.mutate(a._id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#334155] transition hover:border-[#D97706] hover:bg-[#FFFBEB] hover:text-[#D97706]"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title={a.status === 'ACTIVE' ? 'Suspend Account' : 'Restore Account'}
                        aria-label={a.status === 'ACTIVE' ? `Suspend ${a.fullName}` : `Restore ${a.fullName}`}
                        onClick={() =>
                          statusMutation.mutate({
                            id: a._id,
                            status: a.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                          })
                        }
                        className={`flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white transition ${
                          a.status === 'ACTIVE'
                            ? 'text-[#DC2626] hover:border-[#DC2626] hover:bg-[#FEF2F2]'
                            : 'text-[#16A34A] hover:border-[#16A34A] hover:bg-[#F0FDF4]'
                        }`}
                      >
                        {a.status === 'ACTIVE' ? (
                          <Ban className="h-3.5 w-3.5" />
                        ) : (
                          <RotateCcw className="h-3.5 w-3.5" />
                        )}
                      </button>
                      {!isSuper ? (
                        <button
                          type="button"
                          title="Delete Administrator"
                          aria-label={`Delete ${a.fullName}`}
                          disabled={deleteMutation.isPending}
                          onClick={() => {
                            if (
                              window.confirm(
                                `Permanently delete "${a.fullName}" (${a.email})? This cannot be undone.`,
                              )
                            ) {
                              deleteMutation.mutate(a._id);
                            }
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#FECACA] bg-white text-[#DC2626] transition hover:border-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
            {filteredAdmins.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center">
                  <p className="text-xs font-semibold text-[#101828]">No administrators found.</p>
                  <Button size="sm" className="mt-3 bg-[#FFCC00] text-[#101828]" onClick={openCreateDrawer}>
                    <Plus className="mr-1.5 h-3.5 w-3.5" /> Create First Admin
                  </Button>
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {/* Assign Lab & Agent Quick Cards */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#E4E7EC] bg-white p-5 lg:grid-cols-2">
        <div className="space-y-3">
          <h2 className="font-heading text-base font-bold text-[#101828]">Assign Laboratory to Admin</h2>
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

      {/* Create / Edit Admin Drawer */}
      <SideDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingAdmin ? `Edit Admin — ${editingAdmin.fullName}` : 'Provision Regional Administrator'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!editingAdmin && form.phone.replace(/\D/g, '').length !== 10) {
              toast.error('Please enter a valid 10-digit mobile number.');
              return;
            }
            if (form.assignedStates.length === 0) {
              toast.error('Please select at least one assigned state.');
              return;
            }
            saveMutation.mutate();
          }}
          className="space-y-4 text-xs pb-6"
        >
          {/* 1. Mobile Number FIRST */}
          <div>
            <label className="mb-1 block font-bold text-[#344054]">
              Mobile Number <span className="text-[#DC2626]">*</span>
            </label>
            <div className="flex">
              <span className="inline-flex h-10 items-center rounded-l-xl border border-r-0 border-[#E4E7EC] bg-[#F2F4F7] px-3 font-bold text-[#344054]">
                +91
              </span>
              <input
                required={!editingAdmin}
                maxLength={10}
                placeholder="10-digit mobile number"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))}
                className="h-10 w-full rounded-r-xl border border-[#E4E7EC] px-3 focus:border-[#FFCC00] focus:outline-none"
              />
            </div>
          </div>

          {/* 2. Full Name */}
          <div>
            <label className="mb-1 block font-bold text-[#344054]">
              Full Name <span className="text-[#DC2626]">*</span>
            </label>
            <input
              required
              placeholder="e.g. Rajesh Patel"
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
              className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3 focus:border-[#FFCC00] focus:outline-none"
            />
          </div>

          {/* 3. User ID / Email ID */}
          <div>
            <label className="mb-1 block font-bold text-[#344054]">
              User ID / Email ID <span className="text-[#DC2626]">*</span>
            </label>
            <input
              required
              disabled={Boolean(editingAdmin)}
              type="email"
              placeholder="admin@pathline.in"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3 disabled:bg-[#F2F4F7] disabled:text-[#667085] focus:border-[#FFCC00] focus:outline-none"
            />
          </div>

          {/* 4. Multi-Select States Dropdown with Checkboxes */}
          <div className="relative">
            <label className="mb-1 block font-bold text-[#344054]">
              Assigned States <span className="text-[#DC2626]">*</span>
            </label>
            <button
              type="button"
              onClick={() => setStateDropdownOpen((o) => !o)}
              className="flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border border-[#E4E7EC] bg-white px-3 py-2 text-left hover:border-[#FFCC00]"
            >
              <span className="truncate font-medium text-[#101828]">
                {form.assignedStates.length === 0
                  ? 'Select one or more states...'
                  : `${form.assignedStates.length} selected: ${form.assignedStates.join(', ')}`}
              </span>
              <ChevronDown className={`h-4 w-4 shrink-0 text-[#667085] transition ${stateDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {stateDropdownOpen ? (
              <div className="mt-1.5 rounded-xl border border-[#E4E7EC] bg-white p-2 shadow-lg">
                <input
                  type="search"
                  placeholder="Filter states..."
                  value={stateSearch}
                  onChange={(e) => setStateSearch(e.target.value)}
                  className="mb-2 h-8 w-full rounded-lg border border-[#E4E7EC] px-2.5 text-xs focus:border-[#FFCC00] focus:outline-none"
                />
                <div className="max-h-44 space-y-0.5 overflow-y-auto pr-1">
                  {filteredStates.map((st) => {
                    const checked = form.assignedStates.includes(st);
                    return (
                      <label
                        key={st}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 transition ${
                          checked ? 'bg-[#FFF4C2]/60 font-bold text-[#101828]' : 'hover:bg-[#F8FAFC] text-[#344054]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleState(st)}
                          className="h-3.5 w-3.5 accent-[#047857]"
                        />
                        <span>{st}</span>
                      </label>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => setStateDropdownOpen(false)}
                  className="mt-2 w-full rounded-lg bg-[#047857] py-1.5 text-[11px] font-bold text-white"
                >
                  Done ({form.assignedStates.length} states)
                </button>
              </div>
            ) : null}
          </div>

          {/* 5. Districts / Cities */}
          <div>
            <label className="mb-1 block font-bold text-[#344054]">
              Districts / Cities{' '}
              <span className="font-normal text-[#667085]">
                ({form.assignedCities.length} selected)
              </span>
            </label>
            {availableDistricts.length > 0 ? (
              <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-2.5">
                {availableDistricts.map((dist) => {
                  const checked = form.assignedCities.includes(dist);
                  return (
                    <button
                      key={dist}
                      type="button"
                      onClick={() => toggleDistrict(dist)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                        checked
                          ? 'border-[#16A34A] bg-[#F0FDF4] text-[#15803D]'
                          : 'border-[#E4E7EC] bg-white text-[#475467] hover:border-[#FFCC00]'
                      }`}
                    >
                      {checked ? <Check className="h-3 w-3" /> : null}
                      {dist}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2 text-[11px] text-[#667085]">
                Select state(s) above to choose districts/cities.
              </p>
            )}
            <div className="mt-2 flex gap-1.5">
              <input
                type="text"
                placeholder="Add another district/city..."
                value={customDistrict}
                onChange={(e) => setCustomDistrict(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomDistrict();
                  }
                }}
                className="h-8 flex-1 rounded-lg border border-[#E4E7EC] px-2.5 text-[11px]"
              />
              <button
                type="button"
                onClick={addCustomDistrict}
                className="h-8 rounded-lg border border-[#E4E7EC] bg-white px-3 text-[11px] font-bold text-[#101828] hover:bg-[#FFF9E5]"
              >
                + Add
              </button>
            </div>
          </div>

          {/* 6. Password with Show/Hide Toggle */}
          <div className="space-y-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3">
            {!editingAdmin ? (
              <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#344054]">
                <input
                  type="checkbox"
                  checked={form.sendInvite}
                  onChange={(e) => setForm((f) => ({ ...f, sendInvite: e.target.checked }))}
                  className="h-3.5 w-3.5 accent-[#047857]"
                />
                Send secure activation invite (Admin sets own password)
              </label>
            ) : null}

            {!form.sendInvite ? (
              <div>
                <label className="mb-1 block font-bold text-[#344054]">
                  {editingAdmin ? 'Reset Password (optional)' : 'Password'}{' '}
                  {!editingAdmin ? <span className="text-[#DC2626]">*</span> : null}
                </label>
                <div className="relative">
                  <input
                    required={!editingAdmin}
                    type={showPassword ? 'text' : 'password'}
                    minLength={8}
                    placeholder={editingAdmin ? 'Leave blank to keep current password' : 'Minimum 8 characters'}
                    value={form.password}
                    onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white pl-3 pr-10 focus:border-[#FFCC00] focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#101828]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          {/* 7. Master Management Permissions */}
          <div className="rounded-xl border border-[#F3DC9A] bg-[#FFFCF2] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 font-bold text-[#101828]">
                <SlidersHorizontal className="h-4 w-4 text-[#A16207]" />
                Master Management Access
              </p>
              <button
                type="button"
                onClick={() =>
                  setForm((f) => ({
                    ...f,
                    masterGroups: {
                      packages: !allMasterOn,
                      labs: !allMasterOn,
                      agents: !allMasterOn,
                      bookings: !allMasterOn,
                    },
                  }))
                }
                className="text-[11px] font-bold text-[#047857] hover:underline"
              >
                {allMasterOn ? 'Clear All' : 'Enable All'}
              </button>
            </div>
            <div className="space-y-2">
              {MASTER_PERMISSION_GROUPS.map((grp) => (
                <label
                  key={grp.key}
                  className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#E4E7EC] bg-white p-2.5"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(form.masterGroups[grp.key])}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        masterGroups: { ...f.masterGroups, [grp.key]: e.target.checked },
                      }))
                    }
                    className="mt-0.5 h-3.5 w-3.5 accent-[#047857]"
                  />
                  <span>
                    <span className="block font-bold text-[#101828]">{grp.label}</span>
                    <span className="block text-[10.5px] text-[#667085]">{grp.description}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* 8. Payment Settlement Management */}
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3.5">
            <input
              type="checkbox"
              checked={form.settlementEnabled}
              onChange={(e) => setForm((f) => ({ ...f, settlementEnabled: e.target.checked }))}
              className="mt-0.5 h-4 w-4 accent-[#1D4ED8]"
            />
            <span>
              <span className="flex items-center gap-1.5 font-bold text-[#1E3A8A]">
                <Wallet className="h-4 w-4" />
                Payment Settlement Management
              </span>
              <span className="mt-0.5 block text-[10.5px] text-[#3B82F6]">
                Allow viewing cash settlements, agent payout requests, finance ledger &amp; refunds.
              </span>
            </span>
          </label>

          {/* 9. Per-Admin Discount Permission & Max % */}
          <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3.5 space-y-2.5">
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={form.canGiveDiscount}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    canGiveDiscount: e.target.checked,
                    maxDiscountPercent: e.target.checked ? Math.max(f.maxDiscountPercent, 10) : 0,
                  }))
                }
                className="mt-0.5 h-4 w-4 accent-[#047857]"
              />
              <span>
                <span className="flex items-center gap-1.5 font-bold text-[#14532D]">
                  <Percent className="h-4 w-4" />
                  Allow Order Discount
                </span>
                <span className="mt-0.5 block text-[10.5px] text-[#15803D]">
                  Let this admin apply additional manual discount with mandatory remarks on bookings.
                </span>
              </span>
            </label>

            {form.canGiveDiscount ? (
              <div className="flex items-center gap-3 rounded-lg border border-[#BBF7D0] bg-white px-3 py-2">
                <label className="font-bold text-[#101828] whitespace-nowrap">
                  Max Discount Allowed (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={form.maxDiscountPercent}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      maxDiscountPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    }))
                  }
                  className="h-9 w-24 rounded-lg border border-[#D0D5DD] px-2.5 text-center text-sm font-extrabold text-[#047857] focus:border-[#047857] focus:outline-none"
                />
                <span className="text-[11px] font-semibold text-[#667085]">%</span>
              </div>
            ) : null}
          </div>

          <Button
            type="submit"
            disabled={saveMutation.isPending}
            className="h-11 w-full bg-[#047857] text-sm font-bold text-white hover:bg-[#065F46]"
          >
            {saveMutation.isPending
              ? 'Saving...'
              : editingAdmin
                ? 'Save Admin Changes'
                : form.sendInvite
                  ? 'Send Invitation'
                  : 'Create Admin Account'}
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