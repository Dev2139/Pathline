import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  Eye,
  Pencil,
  Plus,
  Power,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, SideDrawer } from '@pathline/shared-ui';
import { useAdminPortal } from '../../context/AdminPortalContext.js';
import type { LabPerformanceRow } from '../../services/adminApi.js';

const LAB_TYPE_OPTIONS = [
  'Franchise Diagnostic Centre',
  'Processing Laboratory',
  'Regional Reference Laboratory',
  'National Reference Laboratory',
  'Collection Centre',
] as const;

const ACCREDITATION_OPTIONS = [
  { value: 'NABL', label: 'NABL' },
  { value: 'ISO_15189', label: 'ISO 15189' },
  { value: 'CAP', label: 'CAP' },
  { value: 'ILAC', label: 'ILAC' },
] as const;

const INDIA_STATES_AND_UTS = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
] as const;

const ACCREDITATION_LABELS: Record<string, string> = {
  NABL: 'NABL',
  ISO_15189: 'ISO 15189',
  CAP: 'CAP',
  ILAC: 'ILAC',
};

function normalizeLabAccreditations(list?: string[], legacy?: string): string[] {
  const allowed = new Set(['NABL', 'ISO_15189', 'CAP', 'ILAC']);
  const out = new Set<string>();
  for (const raw of list ?? []) {
    const key = raw.trim().toUpperCase().replace(/\s+/g, '_');
    if (allowed.has(key)) out.add(key);
  }
  if (out.size === 0 && legacy) {
    const key = legacy.trim().toUpperCase().replace(/\s+/g, '_');
    if (allowed.has(key)) out.add(key);
  }
  return Array.from(out);
}

type LabFormState = {
  dropReceiver?: LabPerformanceRow['dropReceiver'];
  brandName: string;
  name: string;
  laboratoryCode: string;
  laboratoryType: string;
  accreditations: string[];
  accreditationStatus: 'NABL' | 'ISO_15189' | 'CAP' | 'PENDING_VERIFICATION' | 'NOT_ACCREDITED';
  address: string;
  state: string;
  district: string;
  zoneTerritory: string;
  city: string;
  branchArea: string;
  primaryPincode: string;
  pincodes: string[];
  contactEmail: string;
  contactPhone: string;
  contactPersonName: string;
  contactPersonMobile: string;
  contactPersonDesignation: string;
  logoUrl: string;
};

function makeEmptyLabForm(defaultState: string): LabFormState {
  return {
    brandName: '',
    name: '',
    laboratoryCode: '',
    laboratoryType: 'Franchise Diagnostic Centre',
    accreditations: [],
    accreditationStatus: 'PENDING_VERIFICATION',
    address: '',
    state: defaultState,
    district: '',
    zoneTerritory: '',
    city: '',
    branchArea: '',
    primaryPincode: '',
    pincodes: [],
    contactEmail: '',
    contactPhone: '',
    contactPersonName: '',
    contactPersonMobile: '',
    contactPersonDesignation: '',
    logoUrl: '',
  };
}

export const LabsErpPage: React.FC = () => {
  const { user, adminApi, onNavigate } = useAdminPortal();
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [drawerMode, setDrawerMode] = useState<'NONE' | 'NEW' | 'EDIT' | 'VIEW'>('NONE');
  const [editingLab, setEditingLab] = useState<LabPerformanceRow | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [logoUploading, setLogoUploading] = useState(false);
  const [pinSearch, setPinSearch] = useState('');

  const { data: activeStates = [] } = useQuery({
    queryKey: ['admin', 'active-states',user.id,user.assignedStates],
    queryFn: () => adminApi.getActiveStates(),
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });
  const defaultState = activeStates.length===1?activeStates[0]!.name:'';

  const [form, setForm] = useState<LabFormState>(() => makeEmptyLabForm(defaultState));

  const { data: labs = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'lab-performance',user.id,user.assignedStates],
    queryFn: () => adminApi.getLabPerformance(),
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });

  const { data: territories } = useQuery({
    queryKey: ['admin', 'territories',user.id,user.assignedStates],
    queryFn: () => adminApi.getTerritories(),
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });

  const activeAreas = useMemo(
    () => (territories?.areas ?? []).filter((a) => a.isActive !== false),
    [territories?.areas],
  );

  const uniqueCities = useMemo(() => {
    const s = new Set<string>();
    labs.forEach((l) => {
      if (l.city) s.add(l.city);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [labs]);

  const filteredLabs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return labs.filter((l) => {
      if (cityFilter !== 'ALL' && l.city !== cityFilter) return false;
      const isLive = l.isActive !== false && l.verificationStatus === 'APPROVED';
      if (statusFilter === 'ACTIVE' && !isLive) return false;
      if (statusFilter === 'INACTIVE' && isLive) return false;
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        (l.laboratoryCode ?? '').toLowerCase().includes(q) ||
        l.city.toLowerCase().includes(q) ||
        (l.district ?? '').toLowerCase().includes(q) ||
        (l.primaryPincode ?? '').includes(q)
      );
    });
  }, [labs, search, cityFilter, statusFilter]);

  const filteredAreaOptions = useMemo(() => {
    const q = pinSearch.trim().toLowerCase();
    return activeAreas.filter(
      (a) =>
        !q ||
        a.pincode.includes(q) ||
        a.locality.toLowerCase().includes(q) ||
        a.cityName.toLowerCase().includes(q) ||
        (a.district ?? '').toLowerCase().includes(q),
    );
  }, [activeAreas, pinSearch]);

  const refreshLabs = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'lab-performance'] });
    void qc.invalidateQueries({ queryKey: ['admin', 'labs'] });
    void qc.invalidateQueries({ queryKey: ['admin', 'territories'] });
    void qc.invalidateQueries({queryKey:['admin','catalogue-coverage']});
  };

  const openCreate = () => {
    setEditingLab(null);
    setForm(makeEmptyLabForm(defaultState));
    setFormError(null);
    setPinSearch('');
    setDrawerMode('NEW');
  };

  const openEdit = (lab: LabPerformanceRow, mode: 'EDIT' | 'VIEW') => {
    setEditingLab(lab);
    setForm({
      brandName: lab.brandName || '',
      name: lab.name || '',
      laboratoryCode: lab.laboratoryCode || '',
      laboratoryType: lab.laboratoryType || 'Franchise Diagnostic Centre',
      accreditations: normalizeLabAccreditations(lab.accreditations, lab.accreditationStatus),
      accreditationStatus: lab.accreditationStatus || 'PENDING_VERIFICATION',
      address: lab.address || lab.branchArea || '',
      state: lab.state || defaultState,
      district: lab.district || '',
      zoneTerritory: lab.zoneTerritory || '',
      city: lab.city || '',
      branchArea: lab.branchArea || '',
      primaryPincode: lab.primaryPincode || lab.pincodes?.[0] || '',
      pincodes: Array.from(
        new Set([...(lab.primaryPincode ? [lab.primaryPincode] : []), ...(lab.pincodes ?? [])]),
      ),
      contactEmail: lab.contactEmail || '',
      contactPhone: lab.contactPhone || '',
      dropReceiver: lab.dropReceiver,
      contactPersonName: lab.contactPersonName || '',
      contactPersonMobile: lab.contactPersonMobile || '',
      contactPersonDesignation: lab.contactPersonDesignation || '',
      logoUrl: lab.logoUrl || '',
    });
    setFormError(null);
    setPinSearch('');
    setDrawerMode(mode);
  };

  const handlePrimaryPinChange = (pinValue: string) => {
    const cleaned = pinValue.replace(/\D/g, '').slice(0, 6);
    const match = activeAreas.find((a) => a.pincode === cleaned);
    setForm((prev) => ({
      ...prev,
      primaryPincode: cleaned,
      city: match?.cityName ?? prev.city,
      district: match?.district ?? prev.district,
      branchArea: prev.branchArea || match?.locality || '',
      pincodes:
        cleaned.length === 6
          ? Array.from(new Set([cleaned, ...prev.pincodes]))
          : prev.pincodes,
    }));
  };

  const toggleServicePin = (pin: string) => {
    setForm((prev) => {
      const exists = prev.pincodes.includes(pin);
      const next = exists ? prev.pincodes.filter((p) => p !== pin) : [...prev.pincodes, pin];
      const match = activeAreas.find((a) => a.pincode === pin);
      return {
        ...prev,
        pincodes: next,
        primaryPincode: prev.primaryPincode || (!exists ? pin : ''),
        city: prev.city || match?.cityName || '',
        district: prev.district || match?.district || '',
      };
    });
  };

  const handleLogoFile = async (file: File | undefined) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setFormError('Logo must be a PNG, JPG, or WebP file.');
      return;
    }
    if (file.size > 1_400_000) {
      setFormError('Logo image must be smaller than 1.4 MB.');
      return;
    }
    setFormError(null);
    setLogoUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      const uploaded = await adminApi.uploadLabLogo({ dataUrl, fileName: file.name });
      setForm((prev) => ({ ...prev, logoUrl: uploaded.logoUrl }));
      toast.success('Laboratory logo uploaded.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setLogoUploading(false);
    }
  };

  const saveMutation = useMutation({
    mutationFn: async (addAnother: boolean) => {
      if (!form.brandName.trim()) throw new Error('Brand name is required.');
      if (!form.name.trim()) throw new Error('Branch / Facility name is required.');
      if (!form.laboratoryCode.trim()) throw new Error('Unique Lab Code is required.');
      if (!form.address.trim()) throw new Error('Registered physical address is required.');
      if (!/^[1-9]\d{5}$/.test(form.primaryPincode.trim())) {
        throw new Error('A valid 6-digit primary PIN code is required.');
      }
      if (!form.city.trim()) {
        throw new Error('City is required (select a valid PIN to auto-fill city).');
      }

      const payload: Record<string, unknown> = {
        brandName: form.brandName.trim(),
        name: form.name.trim(),
        laboratoryCode: form.laboratoryCode.trim().toUpperCase(),
        laboratoryType: form.laboratoryType,
        accreditations: form.accreditations,
        accreditationStatus:
          form.accreditations.find((a) => ['NABL', 'ISO_15189', 'CAP'].includes(a)) ||
          'PENDING_VERIFICATION',
        address: form.address.trim(),
        branchArea: form.branchArea.trim() || form.address.trim().slice(0, 60),
        state: form.state || defaultState,
        district: form.district.trim() || undefined,
        zoneTerritory: form.zoneTerritory.trim() || undefined,
        city: form.city.trim(),
        primaryPincode: form.primaryPincode.trim(),
        pincodes: Array.from(new Set([form.primaryPincode.trim(), ...form.pincodes])),
        contactEmail: form.contactEmail.trim() || '',
        contactPhone: form.contactPhone.trim() || undefined,
        dropReceiver: form.dropReceiver,
        contactPersonName: form.contactPersonName.trim() || undefined,
        contactPersonMobile: form.contactPersonMobile.trim() || undefined,
        contactPersonDesignation: form.contactPersonDesignation.trim() || undefined,
        logoUrl: form.logoUrl || undefined,
      };

      if (drawerMode === 'EDIT' && editingLab) {
        await adminApi.updateLabDetails(editingLab._id, payload);
        return { addAnother: false, label: form.name.trim() };
      }

      await adminApi.createLab({
        ...payload,
        activateImmediately: true,
      });
      return { addAnother, label: form.name.trim() };
    },
    onSuccess: ({ addAnother, label }) => {
      refreshLabs();
      toast.success(
        drawerMode === 'EDIT'
          ? `Updated franchise branch "${label}".`
          : `Onboarded franchise branch "${label}" with centralized PATHLINE catalogue.`,
      );
      if (addAnother) {
        setEditingLab(null);
        setForm(makeEmptyLabForm(form.state || defaultState));
        setFormError(null);
      } else {
        setDrawerMode('NONE');
      }
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : 'Unable to save franchise laboratory.');
    },
  });

  const statusMutation = useMutation({
    mutationFn: async (lab: LabPerformanceRow) => {
      const nextDecision =
        lab.isActive !== false && lab.verificationStatus === 'APPROVED' ? 'SUSPENDED' : 'APPROVED';
      await adminApi.updateLabStatus(
        lab._id,
        nextDecision,
        nextDecision === 'SUSPENDED' ? 'Archived / paused by Admin' : 'Re-activated by Admin',
      );
      return nextDecision;
    },
    onSuccess: (decision) => {
      refreshLabs();
      toast.success(decision === 'APPROVED' ? 'Franchise laboratory activated.' : 'Franchise laboratory paused.');
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to update laboratory status.');
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#101828]">
            Partner Labs & Franchise Network
          </h1>
          <p className="text-xs text-[#667085]">
            Authorized PATHLINE diagnostic franchise branches. All active branches inherit the official central test and package catalogue automatically.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add Partner Laboratory
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E4E7EC] bg-white p-3.5 shadow-sm">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search branch, lab code, city, district, or PIN..."
            className="h-9 w-full rounded-lg border border-[#E4E7EC] pl-9 pr-3 text-xs focus:border-[#FFCC00] focus:outline-none"
          />
        </div>
        <select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="h-9 rounded-lg border border-[#E4E7EC] bg-white px-3 text-xs text-[#101828]"
        >
          <option value="ALL">All Cities</option>
          {uniqueCities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')}
          className="h-9 rounded-lg border border-[#E4E7EC] bg-white px-3 text-xs text-[#101828]"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active Franchises</option>
          <option value="INACTIVE">Suspended / Pending</option>
        </select>
      </div>

      {/* 9-column Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wide text-[#475569]">
              <tr>
                <th className="px-4 py-3">Brand &amp; Logo</th>
                <th className="px-4 py-3">Branch / Diagnostics Centre</th>
                <th className="px-4 py-3">Lab Code &amp; Type</th>
                <th className="px-4 py-3">State &amp; Territory PIN</th>
                <th className="px-4 py-3">Support Contact</th>
                <th className="px-4 py-3">Contact Person / Manager</th>
                <th className="px-4 py-3">Accreditation</th>
                <th className="px-4 py-3">Catalog Density</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-[#667085]">
                    Loading franchise laboratories...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-[#DC2626]">
                    Failed to load partner laboratories.{' '}
                    <button type="button" onClick={() => void refetch()} className="underline">
                      Retry
                    </button>
                  </td>
                </tr>
              ) : filteredLabs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-[#667085]">
                    No matching franchise laboratories found.
                  </td>
                </tr>
              ) : (
                filteredLabs.map((lab) => {
                  const isLive = lab.isActive !== false && lab.verificationStatus === 'APPROVED';
                  const accList = normalizeLabAccreditations(lab.accreditations, lab.accreditationStatus);
                  const visibleAccs = accList.slice(0, 2);
                  const extraAccCount = Math.max(0, accList.length - visibleAccs.length);

                  return (
                    <tr key={lab._id} className="hover:bg-[#FFFDF5]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          {lab.logoUrl ? (
                            <img
                              src={lab.logoUrl}
                              alt={lab.brandName || 'PATHLINE Diagnostics'}
                              className="h-8 w-8 rounded-lg border border-[#E4E7EC] object-contain bg-white p-0.5"
                            />
                          ) : (
                            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF6CC] text-[#8A5A00]">
                              <Building2 className="h-4 w-4" />
                            </span>
                          )}
                          <span className="font-semibold text-[#101828]">
                            {lab.brandName || 'PATHLINE Diagnostics'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#101828]">{lab.name}</p>
                        <p className="max-w-[220px] truncate text-[11px] text-[#667085]" title={lab.address || lab.branchArea}>
                          {lab.address || lab.branchArea || lab.city}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono text-[11px] font-semibold text-[#101828]">
                          {lab.laboratoryCode || '—'}
                        </p>
                        <p className="text-[11px] text-[#667085]">
                          {lab.laboratoryType || 'Franchise Diagnostic Centre'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#101828]">
                          {lab.city}, {lab.state}
                        </p>
                        <p className="text-[11px] text-[#667085]">
                          PIN {lab.primaryPincode || lab.pincodes?.[0] || '—'}
                          {(lab.pincodes?.length ?? 0) > 1 ? ` (+${(lab.pincodes?.length ?? 1) - 1} zones)` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-[#101828]">{lab.contactEmail || '—'}</p>
                        <p className="text-[11px] text-[#667085]">{lab.contactPhone || '—'}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#101828]">{lab.contactPersonName || '—'}</p>
                        <p className="text-[11px] text-[#667085]">
                          {[lab.contactPersonDesignation, lab.contactPersonMobile].filter(Boolean).join(' · ') || '—'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {accList.length === 0 ? (
                          <span className="text-[11px] text-[#98A2B3]">—</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {visibleAccs.map((code) => (
                              <span
                                key={code}
                                className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10.5px] font-semibold text-[#047857]"
                              >
                                <ShieldCheck className="h-3 w-3 shrink-0" />
                                {ACCREDITATION_LABELS[code] || code}
                              </span>
                            ))}
                            {extraAccCount > 0 ? (
                              <span
                                title={accList.map((c) => ACCREDITATION_LABELS[c] || c).join(', ')}
                                className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10.5px] font-bold text-[#475569]"
                              >
                                +{extraAccCount}
                              </span>
                            ) : null}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                            {lab.testsCatalogCount ?? 0} Tests
                          </span>
                          <span className="rounded-full bg-[#FEFCE8] px-2 py-0.5 text-[11px] font-semibold text-[#A16207]">
                            {lab.packagesCatalogCount ?? 0} Pkgs
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="View Branch Details"
                            aria-label={`View ${lab.name}`}
                            onClick={() => openEdit(lab, 'VIEW')}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E7EC] text-[#475569] hover:bg-[#F8FAFC] hover:text-[#101828]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Edit Franchise Laboratory"
                            aria-label={`Edit ${lab.name}`}
                            onClick={() => openEdit(lab, 'EDIT')}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E7EC] text-[#475569] hover:bg-[#FFF9E5] hover:text-[#8A5A00]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title={isLive ? 'Pause Franchise Branch' : 'Activate Franchise Branch'}
                            aria-label={isLive ? `Pause ${lab.name}` : `Activate ${lab.name}`}
                            disabled={statusMutation.isPending}
                            onClick={() => statusMutation.mutate(lab)}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E7EC] ${
                              isLive
                                ? 'text-[#059669] hover:bg-[#FEF2F2] hover:text-[#DC2626]'
                                : 'text-[#DC2626] hover:bg-[#ECFDF5] hover:text-[#059669]'
                            }`}
                          >
                            <Power className="h-3.5 w-3.5" />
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
      </div>

      {/* Add / Edit / View Drawer */}
      <SideDrawer
        open={drawerMode !== 'NONE'}
        onClose={() => setDrawerMode('NONE')}
        title={
          drawerMode === 'NEW'
            ? 'Add New Partner Laboratory'
            : drawerMode === 'EDIT'
              ? `Edit Partner Laboratory — ${editingLab?.name ?? ''}`
              : `Partner Laboratory Details — ${editingLab?.name ?? ''}`
        }
      >
        {drawerMode === 'VIEW' && editingLab ? (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#667085]">
                  {form.brandName}
                </p>
                <p className="text-base font-bold text-[#101828]">{form.name}</p>
                <p className="font-mono text-[11px] text-[#475569]">
                  {form.laboratoryCode || 'No Code'} · {form.laboratoryType}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => onNavigate(`labs/${editingLab._id}`)}>
                Open Full Branch Workspace
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E4E7EC] p-4">
              <div>
                <p className="text-[#667085]">Address</p>
                <p className="font-medium text-[#101828]">{form.address}</p>
              </div>
              <div>
                <p className="text-[#667085]">Location</p>
                <p className="font-medium text-[#101828]">
                  {[form.city, form.district, form.state, form.primaryPincode].filter(Boolean).join(', ')}
                </p>
              </div>
              <div>
                <p className="text-[#667085]">Support Contact</p>
                <p className="font-medium text-[#101828]">
                  {form.contactEmail || '—'} · {form.contactPhone || '—'}
                </p>
              </div>
              <div>
                <p className="text-[#667085]">Manager / Contact Person</p>
                <p className="font-medium text-[#101828]">
                  {form.contactPersonName || '—'} ({form.contactPersonDesignation || '—'}) · {form.contactPersonMobile || '—'}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-[#667085]">Covered PINs ({form.pincodes.length})</p>
                <p className="mt-1 font-mono text-[11px] text-[#101828]">
                  {form.pincodes.join(', ') || 'None assigned'}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDrawerMode('NONE')}>
                Close
              </Button>
              <Button onClick={() => setDrawerMode('EDIT')}>Edit Franchise</Button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate(false);
            }}
            className="space-y-4 text-xs"
          >
            {formError && (
              <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#DC2626]">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-[#334155]">
                  Diagnostics Centre Brand Name *
                </label>
                <input
                  required
                  value={form.brandName}
                  onChange={(e) => setForm({ ...form, brandName: e.target.value })}
                  placeholder="e.g., Partner Diagnostics Brand Name"
                  className="h-9 w-full rounded-lg border border-[#E4E7EC] bg-white px-3 text-xs text-[#101828] focus:border-[#FFCC00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#334155]">
                  Branch / Facility Name *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g., Pathline Dehradun Central Lab"
                  className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs focus:border-[#FFCC00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#334155]">
                  Unique Lab Code *
                </label>
                <input
                  required
                  value={form.laboratoryCode}
                  onChange={(e) => setForm({ ...form, laboratoryCode: e.target.value.toUpperCase() })}
                  placeholder="e.g., PL-UK-DDN01"
                  className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 font-mono text-xs uppercase focus:border-[#FFCC00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#334155]">
                  Laboratory Type *
                </label>
                <select
                  value={form.laboratoryType}
                  onChange={(e) => setForm({ ...form, laboratoryType: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#E4E7EC] bg-white px-3 text-xs"
                >
                  {LAB_TYPE_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 flex items-center justify-between font-semibold text-[#334155]">
                  <span>Accreditations (Optional)</span>
                  <span className="flex items-center gap-2 text-[10.5px] font-semibold">
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          accreditations: ACCREDITATION_OPTIONS.map((o) => o.value),
                        })
                      }
                      className="text-[#047857] hover:underline"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, accreditations: [] })}
                      className="text-[#64748B] hover:underline"
                    >
                      Clear All
                    </button>
                  </span>
                </label>
                <div className="rounded-lg border border-[#E4E7EC] bg-white p-2.5">
                  {form.accreditations.length > 0 ? (
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {form.accreditations.map((code) => (
                        <span
                          key={code}
                          className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#047857]"
                        >
                          {ACCREDITATION_LABELS[code] || code}
                          <button
                            type="button"
                            aria-label={`Remove ${ACCREDITATION_LABELS[code] || code}`}
                            onClick={() =>
                              setForm({
                                ...form,
                                accreditations: form.accreditations.filter((c) => c !== code),
                              })
                            }
                            className="ml-0.5 rounded-full text-[#047857] hover:text-[#DC2626]"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mb-2 text-[11px] text-[#98A2B3]">Select Accreditations</p>
                  )}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {ACCREDITATION_OPTIONS.map((opt) => {
                      const checked = form.accreditations.includes(opt.value);
                      return (
                        <label
                          key={opt.value}
                          className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                            checked
                              ? 'border-[#059669] bg-[#ECFDF5] text-[#065F46]'
                              : 'border-[#E4E7EC] bg-[#F8FAFC] text-[#334155] hover:border-[#059669]/50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setForm({
                                ...form,
                                accreditations: checked
                                  ? form.accreditations.filter((c) => c !== opt.value)
                                  : [...form.accreditations, opt.value],
                              })
                            }
                            className="h-3.5 w-3.5 accent-[#047857]"
                          />
                          <span>{opt.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#334155]">
                  Operational State *
                </label>
                <select
                  required
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#E4E7EC] bg-white px-3 text-xs"
                >
                  <option value="">Select state</option>
                  {Array.from(
                    new Set([
                      ...INDIA_STATES_AND_UTS,
                      ...activeStates.map((st) => st.name),
                    ]),
                  )
                    .sort((a, b) => a.localeCompare(b))
                    .map((stateName) => (
                      <option key={stateName} value={stateName}>
                        {stateName}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#334155]">
                  Primary 6-Digit PIN Code *
                </label>
                <input
                  required
                  value={form.primaryPincode}
                  onChange={(e) => handlePrimaryPinChange(e.target.value)}
                  placeholder="e.g., 248001"
                  maxLength={6}
                  className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 font-mono text-xs focus:border-[#FFCC00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#334155]">
                  City *
                </label>
                <input
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Auto-filled from PIN or enter city"
                  className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs focus:border-[#FFCC00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#334155]">District</label>
                <input
                  value={form.district}
                  onChange={(e) => setForm({ ...form, district: e.target.value })}
                  placeholder="e.g., Dehradun"
                  className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs focus:border-[#FFCC00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#334155]">Zone / Territory</label>
                <input
                  value={form.zoneTerritory}
                  onChange={(e) => setForm({ ...form, zoneTerritory: e.target.value })}
                  placeholder="e.g., Garhwal Central Zone"
                  className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs focus:border-[#FFCC00] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-[#334155]">
                  Registered Physical Address *
                </label>
                <textarea
                  required
                  rows={2}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Full street address, building, landmark..."
                  className="w-full rounded-lg border border-[#E4E7EC] p-2.5 text-xs focus:border-[#FFCC00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#334155]">Lab Support Email</label>
                <input
                  type="email"
                  value={form.contactEmail}
                  onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                  placeholder="branch@pathline.in"
                  className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs focus:border-[#FFCC00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#334155]">Support Contact Number</label>
                <input
                  value={form.contactPhone}
                  onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                  placeholder="+91-8755245919"
                  className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs focus:border-[#FFCC00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#334155]">Contact Person Name</label>
                <input
                  value={form.contactPersonName}
                  onChange={(e) => setForm({ ...form, contactPersonName: e.target.value })}
                  placeholder="Branch Manager Name"
                  className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs focus:border-[#FFCC00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#334155]">Contact Person Mobile</label>
                <input
                  value={form.contactPersonMobile}
                  onChange={(e) => setForm({ ...form, contactPersonMobile: e.target.value })}
                  placeholder="10-digit mobile"
                  className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs focus:border-[#FFCC00] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#334155]">Designation</label>
                <input
                  value={form.contactPersonDesignation}
                  onChange={(e) => setForm({ ...form, contactPersonDesignation: e.target.value })}
                  placeholder="e.g., Centre Head / Lab Manager"
                  className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs focus:border-[#FFCC00] focus:outline-none"
                />
              </div>
              <fieldset className="col-span-full rounded-xl border border-slate-200 p-3">
                <legend className="px-1 font-bold">Laboratory receipt OTP</legend>
                {!form.dropReceiver ? <button type="button" className="rounded-lg bg-slate-900 p-2 text-white"
                  onClick={()=>setForm({...form,dropReceiver:{name:'',mobile:'',staffId:'',designation:'',active:true}})}>Configure authorized receiver</button> :
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(['name','mobile','staffId','designation'] as const).map(field=>
                      <label key={field} className="font-semibold">
                        {{name:'Authorized Receiver Name',mobile:'Authorized Receiver Mobile Number',staffId:'Receiver Staff ID or Desk Code',designation:'Receiver Designation'}[field]}
                        <input required type={field==='mobile'?'tel':'text'} maxLength={{name:30,mobile:13,staffId:40,designation:80}[field]}
                          value={form.dropReceiver![field]} className="mt-1 h-10 w-full rounded-lg border px-3"
                          onChange={e=>setForm({...form,dropReceiver:{...form.dropReceiver!,[field]:e.target.value}})}/>
                      </label>)}
                    <label className="col-span-full flex items-center gap-2"><input type="checkbox" checked={form.dropReceiver.active}
                      onChange={e=>setForm({...form,dropReceiver:{...form.dropReceiver!,active:e.target.checked}})}/>
                      Receiver {form.dropReceiver.active?'active':'inactive'} (inactive blocks laboratory OTPs)
                    </label>
                    {!editingLab?.dropReceiver && <button type="button" onClick={()=>setForm({...form,dropReceiver:undefined})}>Use existing laboratory contact</button>}
                  </div>}
              </fieldset>
              <div>
                <label className="mb-1 block font-semibold text-[#334155]">
                  Laboratory Logo (PNG / JPG / WebP)
                </label>
                <div className="flex items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5 font-medium text-[#334155] hover:bg-[#F8FAFC]">
                    <Upload className="h-3.5 w-3.5" />
                    {logoUploading ? 'Uploading...' : 'Upload Logo'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => void handleLogoFile(e.target.files?.[0])}
                    />
                  </label>
                  {form.logoUrl && (
                    <div className="flex items-center gap-1.5">
                      <img
                        src={form.logoUrl}
                        alt="Preview"
                        className="h-8 w-8 rounded border border-[#E4E7EC] object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, logoUrl: '' })}
                        className="text-[#DC2626] hover:underline"
                        title="Remove Logo"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Serviceable PIN assignment */}
            <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="font-semibold text-[#101828]">
                  Serviceable PIN Codes ({form.pincodes.length} selected)
                </p>
                <div className="flex items-center gap-2">
                  {form.pincodes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, pincodes: [] }))}
                      className="text-[11px] font-semibold text-red-600 hover:underline"
                    >
                      Clear all
                    </button>
                  )}
                  <input
                    type="search"
                    value={pinSearch}
                    onChange={(e) => setPinSearch(e.target.value)}
                    placeholder="Filter PIN or area..."
                    className="h-7 w-44 rounded border border-[#E4E7EC] bg-white px-2 text-[11px]"
                  />
                </div>
              </div>
              {form.pincodes.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {form.pincodes.map((pin) => {
                    const known = filteredAreaOptions.some((a) => a.pincode === pin);
                    return (
                      <span
                        key={pin}
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                          known
                            ? 'border-blue-200 bg-blue-50 text-blue-800'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                        }`}
                        title={known ? 'Active service PIN' : 'Not in active PIN list — click × to remove'}
                      >
                        {pin}
                        <button
                          type="button"
                          onClick={() => toggleServicePin(pin)}
                          aria-label={`Remove PIN ${pin}`}
                          className="ml-0.5 leading-none text-current hover:text-red-600"
                        >
                          ×
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
              <div className="max-h-36 overflow-y-auto rounded border border-[#E4E7EC] bg-white p-2">
                {filteredAreaOptions.length === 0 ? (
                  <p className="py-2 text-center text-[11px] text-[#667085]">
                    No active approved PIN zones match filter.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                    {filteredAreaOptions.slice(0, 100).map((area) => {
                      const checked = form.pincodes.includes(area.pincode);
                      return (
                        <label
                          key={area._id}
                          className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 hover:bg-[#FFFDF5]"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleServicePin(area.pincode)}
                          />
                          <span className="font-mono font-semibold text-[#101828]">{area.pincode}</span>
                          <span className="truncate text-[11px] text-[#667085]">
                            {area.locality} ({area.cityName})
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E4E7EC] pt-3">
              <Button type="button" variant="outline" onClick={() => setDrawerMode('NONE')}>
                Cancel
              </Button>
              {drawerMode === 'NEW' && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={saveMutation.isPending}
                  onClick={() => saveMutation.mutate(true)}
                >
                  Save &amp; Add Another Branch
                </Button>
              )}
              <Button type="submit" disabled={saveMutation.isPending || logoUploading}>
                {saveMutation.isPending ? 'Saving...' : 'Save Laboratory'}
              </Button>
            </div>
          </form>
        )}
      </SideDrawer>
    </div>
  );
};
