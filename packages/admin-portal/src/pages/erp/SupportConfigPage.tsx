import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Headset,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAdminPortal } from '../../context/AdminPortalContext.js';

interface SupportPhone {
  label: string;
  countryCode: string;
  number: string;
  department: string;
  hours: string;
  priority: number;
  isActive: boolean;
  isPrimary: boolean;
}

interface SupportWhatsapp {
  label: string;
  countryCode: string;
  number: string;
  welcomeMessage: string;
  customerMessage: string;
  agentMessage: string;
  hours: string;
  priority: number;
  isActive: boolean;
  isPrimary: boolean;
}

interface SupportEmail {
  label: string;
  email: string;
  department: string;
  priority: number;
  isActive: boolean;
  isPrimary: boolean;
}

interface SupportConfigRow {
  _id: string;
  name: string;
  scopeType: 'GLOBAL' | 'STATE' | 'DISTRICT' | 'CITY' | 'PINCODE';
  scopeValues: string[];
  priority: number;
  status: 'DRAFT' | 'PUBLISHED' | 'INACTIVE';
  phones: SupportPhone[];
  whatsapps: SupportWhatsapp[];
  emails: SupportEmail[];
  schedule?: {
    workingDays: string;
    openTime: string;
    closeTime: string;
    timezone: string;
    availableMessage: string;
    afterHoursMessage: string;
  };
  features?: {
    enableFloatingWidget: boolean;
    enableWhatsapp: boolean;
    enablePhone: boolean;
    enableEmail: boolean;
    enableCallback: boolean;
  };
  updatedAt?: string;
}

const DEPARTMENTS = [
  'Customer Support',
  'Booking Assistance',
  'Report Assistance',
  'Technical Support',
  'Collection Partner Support',
  'General Enquiries',
];

const emptyForm = (isSuper: boolean, defaultState: string) => ({
  name: '',
  scopeType: (isSuper ? 'GLOBAL' : 'STATE') as SupportConfigRow['scopeType'],
  scopeValuesText: isSuper ? '' : defaultState,
  priority: 10,
  status: 'PUBLISHED' as SupportConfigRow['status'],
  phones: [
    {
      label: 'Primary Support',
      countryCode: '+91',
      number: '',
      department: 'Customer Support',
      hours: '8:00 AM – 9:00 PM',
      priority: 10,
      isActive: true,
      isPrimary: true,
    },
  ] as SupportPhone[],
  whatsapps: [
    {
      label: 'WhatsApp Helpdesk',
      countryCode: '+91',
      number: '',
      welcomeMessage: 'Hello Pathline Support, I need assistance.',
      customerMessage: 'Hello, I have a question about booking a diagnostic test.',
      agentMessage: 'Hello, I am a collection partner requesting support.',
      hours: '8:00 AM – 9:00 PM',
      priority: 10,
      isActive: true,
      isPrimary: true,
    },
  ] as SupportWhatsapp[],
  emails: [
    {
      label: 'Customer Support',
      email: '',
      department: 'Customer Support',
      priority: 10,
      isActive: true,
      isPrimary: true,
    },
  ] as SupportEmail[],
  schedule: {
    workingDays: 'Monday – Sunday',
    openTime: '08:00',
    closeTime: '21:00',
    timezone: 'Asia/Kolkata',
    availableMessage: 'Our support desk is available to help.',
    afterHoursMessage: 'Leave a callback request and we will reach out during support hours.',
  },
  features: {
    enableFloatingWidget: true,
    enableWhatsapp: true,
    enablePhone: true,
    enableEmail: true,
    enableCallback: true,
  },
});

export const SupportConfigPage: React.FC = () => {
  const { user } = useAdminPortal();
  const isSuper = user?.portalScope === 'super-admin';
  const defaultState = user?.assignedStates?.[0] || 'Gujarat';
  const qc = useQueryClient();

  const configuredBase = (
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL ??
    ''
  ).trim();
  const apiBase =
    configuredBase ||
    (typeof window !== 'undefined' && window.location.hostname === 'localhost'
      ? 'http://localhost:5000/api/v1'
      : 'https://pathline-five.vercel.app/api/v1');

  const requestJson = async <T,>(path: string, init?: RequestInit): Promise<T> => {
    const token =
      typeof window !== 'undefined'
        ? window.localStorage.getItem('pathline_customer_access_token') ||
          window.sessionStorage.getItem('pathline_customer_access_token')
        : null;
    const resp = await fetch(`${apiBase}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers ?? {}),
      },
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(json?.message || `Request failed (${resp.status})`);
    return (json?.data ?? json) as T;
  };

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(() => emptyForm(isSuper, defaultState));
  const [testPin, setTestPin] = useState('');
  const [testResult, setTestResult] = useState<{
    matchedScope: string;
    isFallback: boolean;
    location: { city?: string; district?: string; state?: string; pincode?: string };
    config: { name: string; phones: SupportPhone[]; whatsapps: SupportWhatsapp[]; emails: SupportEmail[] } | null;
  } | null>(null);

  const configsQ = useQuery({
    queryKey: ['admin-support-configs', user.id],
    queryFn: () => requestJson<SupportConfigRow[]>('/support-config/admin'),
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });

  const configs = configsQ.data ?? [];

  const stats = useMemo(() => {
    const phones = configs.reduce((acc, c) => acc + c.phones.filter((p) => p.isActive).length, 0);
    const whatsapps = configs.reduce((acc, c) => acc + c.whatsapps.filter((w) => w.isActive).length, 0);
    const emails = configs.reduce((acc, c) => acc + c.emails.filter((e) => e.isActive).length, 0);
    const active = configs.filter((c) => c.status === 'PUBLISHED').length;
    const pinScopes = configs
      .filter((c) => c.scopeType === 'PINCODE')
      .reduce((acc, c) => acc + c.scopeValues.length, 0);
    return { phones, whatsapps, emails, active, pinScopes };
  }, [configs]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name.trim(),
        scopeType: form.scopeType,
        scopeValues:
          form.scopeType === 'GLOBAL'
            ? []
            : form.scopeValuesText
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
        priority: Number(form.priority) || 10,
        status: form.status,
        phones: form.phones.filter((p) => p.number.trim()),
        whatsapps: form.whatsapps.filter((w) => w.number.trim()),
        emails: form.emails.filter((e) => e.email.trim()),
        schedule: form.schedule,
        features: form.features,
      };
      if (editingId) {
        return requestJson(`/support-config/admin/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      }
      return requestJson('/support-config/admin', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      toast.success(editingId ? 'Support configuration updated.' : 'Support configuration created.');
      void qc.invalidateQueries({ queryKey: ['admin-support-configs'] });
      setDrawerOpen(false);
      setEditingId(null);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Unable to save configuration.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => requestJson(`/support-config/admin/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Configuration deleted.');
      void qc.invalidateQueries({ queryKey: ['admin-support-configs'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Delete failed.'),
  });

  const runPinTest = async () => {
    if (!/^\d{6}$/.test(testPin.trim())) {
      toast.error('Enter a valid 6-digit PIN code to test resolution.');
      return;
    }
    try {
      const res = await requestJson<typeof testResult>(
        `/support-config/resolve?pincode=${encodeURIComponent(testPin.trim())}`,
      );
      setTestResult(res);
    } catch {
      toast.error('Unable to resolve support configuration for this PIN.');
    }
  };

  const openEdit = (row: SupportConfigRow) => {
    setEditingId(row._id);
    setForm({
      name: row.name,
      scopeType: row.scopeType,
      scopeValuesText: (row.scopeValues ?? []).join(', '),
      priority: row.priority,
      status: row.status,
      phones: row.phones.length ? row.phones : emptyForm(isSuper, defaultState).phones,
      whatsapps: row.whatsapps.length ? row.whatsapps : emptyForm(isSuper, defaultState).whatsapps,
      emails: row.emails.length ? row.emails : emptyForm(isSuper, defaultState).emails,
      schedule: row.schedule ?? emptyForm(isSuper, defaultState).schedule,
      features: row.features ?? emptyForm(isSuper, defaultState).features,
    });
    setDrawerOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101828]">
            Dynamic Support &amp; WhatsApp Configuration
          </h1>
          <p className="text-xs text-[#667085]">
            Manage customer and collection partner support channels across your assigned service territories.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingId(null);
            setForm(emptyForm(isSuper, defaultState));
            setDrawerOpen(true);
          }}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#047857] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#065F46]"
        >
          <Plus className="h-4 w-4" /> Create Configuration
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: 'Active Numbers', val: stats.phones, icon: Phone, cls: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]' },
          { label: 'WhatsApp Channels', val: stats.whatsapps, icon: MessageCircle, cls: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]' },
          { label: 'Official Emails', val: stats.emails, icon: Mail, cls: 'bg-[#F5F3FF] border-[#DDD6FE] text-[#6D28D9]' },
          { label: 'Active Territories', val: stats.active, icon: Globe, cls: 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]' },
          { label: 'Exact PIN Scopes', val: stats.pinScopes, icon: MapPin, cls: 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F766E]' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className={`rounded-2xl border p-4 ${item.cls}`}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wide">{item.label}</span>
                <Icon className="h-4 w-4" />
              </div>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#101828]">{item.val}</p>
            </div>
          );
        })}
      </div>

      {/* Live PIN Code Resolver Preview */}
      <div className="rounded-2xl border border-[#A7F3D0] bg-gradient-to-r from-[#ECFDF5] via-white to-[#FFFCF2] p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#065F46]">
            <Headset className="h-4 w-4" /> Test PIN Code Resolution:
          </div>
          <div className="relative flex items-center gap-2">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#667085]" />
            <input
              type="text"
              maxLength={6}
              value={testPin}
              onChange={(e) => setTestPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="Enter 6-digit PIN"
              className="h-9 w-44 rounded-lg border border-[#E4E7EC] bg-white pl-8 pr-2 text-xs"
            />
            <button
              type="button"
              onClick={() => void runPinTest()}
              className="h-9 rounded-lg bg-[#047857] px-3.5 text-xs font-bold text-white hover:bg-[#065F46]"
            >
              Resolve
            </button>
          </div>
        </div>
        {testResult ? (
          <div className="mt-3 rounded-xl border border-[#E4E7EC] bg-white p-3 text-xs">
            <p className="font-bold text-[#101828]">
              Matched: <span className="text-[#047857]">{testResult.config?.name || 'Default fallback'}</span> ({testResult.matchedScope})
              {testResult.isFallback ? ' • Fallback used' : ''}
            </p>
            <p className="text-[11px] text-[#667085]">
              Location: {[testResult.location.city, testResult.location.state, testResult.location.pincode].filter(Boolean).join(', ')}
            </p>
          </div>
        ) : null}
      </div>

      {/* Configurations Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#475467]">
            <tr>
              <th className="px-4 py-3">Configuration</th>
              <th className="px-4 py-3">Territory</th>
              <th className="px-4 py-3">Primary Phone</th>
              <th className="px-4 py-3">Primary WhatsApp</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {configs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-[#667085]">
                  No support configurations yet. Click &ldquo;Create Configuration&rdquo; to add your first regional or global support setup.
                </td>
              </tr>
            ) : (
              configs.map((row) => {
                const primaryPhone = row.phones.find((p) => p.isPrimary) || row.phones[0];
                const primaryWa = row.whatsapps.find((w) => w.isPrimary) || row.whatsapps[0];
                return (
                  <tr key={row._id} className="hover:bg-[#FFFDF5]">
                    <td className="px-4 py-3 font-bold text-[#101828]">{row.name}</td>
                    <td className="px-4 py-3">
                      <span className="whitespace-nowrap rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10.5px] font-bold text-[#1D4ED8]">
                        {row.scopeType}
                      </span>
                      {row.scopeValues.length > 0 ? (
                        <span className="ml-1.5 text-[11px] text-[#667085]">
                          {row.scopeValues.slice(0, 3).join(', ')}
                          {row.scopeValues.length > 3 ? ` +${row.scopeValues.length - 3}` : ''}
                        </span>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono">
                      {primaryPhone ? `${primaryPhone.countryCode} ${primaryPhone.number}` : '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono">
                      {primaryWa ? `${primaryWa.countryCode} ${primaryWa.number}` : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                          row.status === 'PUBLISHED'
                            ? 'bg-[#DCFCE7] text-[#047857]'
                            : row.status === 'DRAFT'
                              ? 'bg-[#FEF3C7] text-[#B45309]'
                              : 'bg-[#F1F5F9] text-[#64748B]'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(row)}
                          className="rounded-lg border border-[#E4E7EC] p-1.5 text-[#344054] hover:bg-[#FFF9E5]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Delete "${row.name}"?`)) {
                              deleteMutation.mutate(row._id);
                            }
                          }}
                          className="rounded-lg border border-[#FECACA] p-1.5 text-[#DC2626] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Drawer */}
      {drawerOpen ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E4E7EC] px-5 py-4">
              <h2 className="font-heading text-lg font-extrabold text-[#101828]">
                {editingId ? 'Edit Support Configuration' : 'New Support Configuration'}
              </h2>
              <button type="button" onClick={() => setDrawerOpen(false)} className="rounded-lg p-1.5 hover:bg-[#F2F4F7]">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block font-semibold text-[#344054] sm:col-span-2">
                  Configuration Name *
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Gujarat Regional Support"
                    className="mt-1 h-9 w-full rounded-lg border border-[#E4E7EC] px-3"
                  />
                </label>
                <label className="block font-semibold text-[#344054]">
                  Territory Scope
                  <select
                    value={form.scopeType}
                    onChange={(e) => setForm({ ...form, scopeType: e.target.value as SupportConfigRow['scopeType'] })}
                    className="mt-1 h-9 w-full rounded-lg border border-[#E4E7EC] bg-white px-2.5"
                  >
                    {isSuper && <option value="GLOBAL">Global Default</option>}
                    <option value="STATE">State</option>
                    <option value="DISTRICT">District</option>
                    <option value="CITY">City</option>
                    <option value="PINCODE">Exact PIN Codes</option>
                  </select>
                </label>
                <label className="block font-semibold text-[#344054]">
                  Status
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as SupportConfigRow['status'] })}
                    className="mt-1 h-9 w-full rounded-lg border border-[#E4E7EC] bg-white px-2.5"
                  >
                    <option value="PUBLISHED">Published</option>
                    <option value="DRAFT">Draft</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </label>
                {form.scopeType !== 'GLOBAL' && (
                  <label className="block font-semibold text-[#344054] sm:col-span-2">
                    Scope Values (comma-separated {form.scopeType.toLowerCase()}s)
                    <input
                      value={form.scopeValuesText}
                      onChange={(e) => setForm({ ...form, scopeValuesText: e.target.value })}
                      placeholder={form.scopeType === 'PINCODE' ? '380009, 380015' : 'Gujarat, Uttarakhand'}
                      className="mt-1 h-9 w-full rounded-lg border border-[#E4E7EC] px-3"
                    />
                  </label>
                )}
              </div>

              {/* Dynamic Phone Rows */}
              <div className="space-y-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#101828]">Support Phone Numbers</span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        phones: [
                          ...form.phones,
                          { label: 'Booking Help', countryCode: '+91', number: '', department: 'Booking Assistance', hours: '8:00 AM – 9:00 PM', priority: 5, isActive: true, isPrimary: false },
                        ],
                      })
                    }
                    className="font-bold text-[#047857] hover:underline"
                  >
                    + Add Another Number
                  </button>
                </div>
                {form.phones.map((phone, idx) => (
                  <div key={idx} className="grid grid-cols-1 gap-2 rounded-lg bg-white p-2.5 sm:grid-cols-3">
                    <input
                      placeholder="Label"
                      value={phone.label}
                      onChange={(e) => {
                        const next = [...form.phones];
                        next[idx] = { ...phone, label: e.target.value };
                        setForm({ ...form, phones: next });
                      }}
                      className="h-8 rounded-lg border border-[#E4E7EC] px-2"
                    />
                    <input
                      placeholder="10-digit number"
                      value={phone.number}
                      onChange={(e) => {
                        const next = [...form.phones];
                        next[idx] = { ...phone, number: e.target.value };
                        setForm({ ...form, phones: next });
                      }}
                      className="h-8 rounded-lg border border-[#E4E7EC] px-2"
                    />
                    <select
                      value={phone.department}
                      onChange={(e) => {
                        const next = [...form.phones];
                        next[idx] = { ...phone, department: e.target.value };
                        setForm({ ...form, phones: next });
                      }}
                      className="h-8 rounded-lg border border-[#E4E7EC] bg-white px-2"
                    >
                      {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                ))}
              </div>

              {/* Dynamic WhatsApp Rows */}
              <div className="space-y-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/60 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#065F46]">WhatsApp Business Channels</span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        whatsapps: [
                          ...form.whatsapps,
                          { label: 'WhatsApp Desk', countryCode: '+91', number: '', welcomeMessage: 'Hello Pathline Support.', customerMessage: 'Hello, I need help.', agentMessage: 'Hello, partner support.', hours: '8:00 AM – 9:00 PM', priority: 5, isActive: true, isPrimary: false },
                        ],
                      })
                    }
                    className="font-bold text-[#047857] hover:underline"
                  >
                    + Add WhatsApp
                  </button>
                </div>
                {form.whatsapps.map((wa, idx) => {
                  const cleanDigits = `${wa.countryCode}${wa.number}`.replace(/\D/g, '');
                  return (
                    <div key={idx} className="space-y-2 rounded-lg bg-white p-2.5">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          placeholder="Label"
                          value={wa.label}
                          onChange={(e) => {
                            const next = [...form.whatsapps];
                            next[idx] = { ...wa, label: e.target.value };
                            setForm({ ...form, whatsapps: next });
                          }}
                          className="h-8 rounded-lg border border-[#E4E7EC] px-2"
                        />
                        <input
                          placeholder="WhatsApp number"
                          value={wa.number}
                          onChange={(e) => {
                            const next = [...form.whatsapps];
                            next[idx] = { ...wa, number: e.target.value };
                            setForm({ ...form, whatsapps: next });
                          }}
                          className="h-8 rounded-lg border border-[#E4E7EC] px-2"
                        />
                      </div>
                      {cleanDigits.length >= 10 && (
                        <a
                          href={`https://wa.me/${cleanDigits}?text=${encodeURIComponent(wa.welcomeMessage)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#047857] hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" /> Test WhatsApp Link
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Official Support Emails */}
              <div className="space-y-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#101828]">Official Support Emails</span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        emails: [
                          ...form.emails,
                          { label: 'Grievance Desk', email: '', department: 'General Enquiries', priority: 5, isActive: true, isPrimary: false },
                        ],
                      })
                    }
                    className="font-bold text-[#047857] hover:underline"
                  >
                    + Add Email
                  </button>
                </div>
                {form.emails.map((em, idx) => (
                  <div key={idx} className="grid grid-cols-1 gap-2 rounded-lg bg-white p-2.5 sm:grid-cols-2">
                    <input
                      placeholder="Label"
                      value={em.label}
                      onChange={(e) => {
                        const next = [...form.emails];
                        next[idx] = { ...em, label: e.target.value };
                        setForm({ ...form, emails: next });
                      }}
                      className="h-8 rounded-lg border border-[#E4E7EC] px-2"
                    />
                    <input
                      type="email"
                      placeholder="support@pathline.in"
                      value={em.email}
                      onChange={(e) => {
                        const next = [...form.emails];
                        next[idx] = { ...em, email: e.target.value };
                        setForm({ ...form, emails: next });
                      }}
                      className="h-8 rounded-lg border border-[#E4E7EC] px-2"
                    />
                  </div>
                ))}
              </div>

              {/* Schedule & Channel Toggles */}
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#E4E7EC] bg-white p-3.5 sm:grid-cols-3">
                {(
                  [
                    ['enableFloatingWidget', 'Floating Widget'],
                    ['enablePhone', 'Telephone Support'],
                    ['enableWhatsapp', 'WhatsApp Support'],
                    ['enableEmail', 'Email Support'],
                    ['enableCallback', 'Callback Requests'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2 font-semibold text-[#344054]">
                    <input
                      type="checkbox"
                      checked={Boolean(form.features[key])}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          features: { ...form.features, [key]: e.target.checked },
                        })
                      }
                      className="accent-[#047857]"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-[#667085]">
                <Clock className="h-3.5 w-3.5" />
                Hours: {form.schedule.workingDays}, {form.schedule.openTime}–{form.schedule.closeTime} ({form.schedule.timezone})
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#E4E7EC] bg-white px-5 py-3.5">
              <button type="button" onClick={() => setDrawerOpen(false)} className="h-9 rounded-xl border border-[#E4E7EC] px-4 text-xs font-semibold text-[#667085]">
                Cancel
              </button>
              <button
                type="button"
                disabled={saveMutation.isPending || !form.name.trim()}
                onClick={() => saveMutation.mutate()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#047857] px-5 text-xs font-bold text-white hover:bg-[#065F46] disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {saveMutation.isPending ? 'Saving...' : 'Save Configuration'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
