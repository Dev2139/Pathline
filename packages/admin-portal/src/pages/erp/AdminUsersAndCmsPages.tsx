import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit3,
  Eye,
  Headphones,
  HelpCircle,
  Home,
  Images,
  Lock,
  MessageSquareQuote,
  Newspaper,
  Plus,
  Save,
  Scale,
  Search,
  Send,
  Star,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, EnterpriseBadge, SideDrawer } from '@pathline/shared-ui';
import { useAdminPortal } from '../../context/AdminPortalContext.js';
import type { AdminPatientRecord } from '../../services/adminApi.js';
import type { HeroSliderCmsItem } from '../../services/superAdminApi.js';
import { formatInr, formatIstDateTime } from '../../utils/formatters.js';

/* -------------------------------------------------------------------------- */
/* 1. Registered Patients Directory & Pay-at-Home Authorization               */
/* -------------------------------------------------------------------------- */

export const PatientsDirectoryErpPage: React.FC = () => {
  const { adminApi } = useAdminPortal();
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [editPatient, setEditPatient] = useState<AdminPatientRecord | null>(null);
  const [ordersPatient, setOrdersPatient] = useState<AdminPatientRecord | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    gender: 'Male' as 'Male' | 'Female' | 'Other',
    city: '',
    state: '',
    pincode: '',
    addressLine: '',
    payAtHomeAuthorized: false,
  });
  const [editForm, setEditForm] = useState({
    fullName: '',
    email: '',
    gender: 'Male' as 'Male' | 'Female' | 'Other',
  });

  const { data: patients = [], isLoading } = useQuery({
    queryKey: ['admin', 'patients', search],
    queryFn: () => adminApi.getPatients(search.trim() || undefined),
  });

  const { data: patientOrders = [], isLoading: loadingOrders } = useQuery({
    queryKey: ['admin', 'patient-orders', ordersPatient?._id],
    queryFn: () => adminApi.getPatientOrders(ordersPatient!._id),
    enabled: Boolean(ordersPatient?._id),
  });

  const payAtHomeMut = useMutation({
    mutationFn: ({ id, authorized }: { id: string; authorized: boolean }) =>
      adminApi.togglePayAtHome(id, authorized,window.prompt(authorized?"Confirm authorization by entering a reason":"Confirm revocation by entering a reason")?.trim()??""),
    onSuccess: (updated) => {
      toast.success(
        `${updated.fullName || updated.phone}: ${
          updated.payAtHomeAuthorized ? 'Pay at Home Authorised' : 'Restricted to Prepaid Only'
        }`,
      );
      void qc.invalidateQueries({ queryKey: ['admin', 'patients'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Authorization update failed'),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'SUSPENDED' }) =>
      adminApi.updatePatient(id, { status }),
    onSuccess: () => {
      toast.success('Patient account status updated');
      void qc.invalidateQueries({ queryKey: ['admin', 'patients'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Status update failed'),
  });

  const saveEditMut = useMutation({
    mutationFn: () =>
      adminApi.updatePatient(editPatient!._id, {
        fullName: editForm.fullName.trim(),
        email: editForm.email.trim(),
        gender: editForm.gender,
      }),
    onSuccess: () => {
      toast.success('Patient profile updated');
      setEditPatient(null);
      void qc.invalidateQueries({ queryKey: ['admin', 'patients'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Update failed'),
  });

  const createPatientMut = useMutation({
    mutationFn: () =>
      adminApi.createPatient({
        fullName: addForm.fullName.trim(),
        phone: addForm.phone.replace(/\D/g, '').slice(-10),
        email: addForm.email.trim() || undefined,
        gender: addForm.gender,
        city: addForm.city.trim() || undefined,
        state: addForm.state.trim() || undefined,
        pincode: addForm.pincode.replace(/\D/g, '').slice(0, 6) || undefined,
        addressLine: addForm.addressLine.trim() || undefined,
        payAtHomeAuthorized: addForm.payAtHomeAuthorized,
      }),
    onSuccess: (created) => {
      toast.success(`Patient ${created.fullName || created.phone} added successfully.`);
      setAddOpen(false);
      setAddForm({
        fullName: '',
        phone: '',
        email: '',
        gender: 'Male',
        city: '',
        state: '',
        pincode: '',
        addressLine: '',
        payAtHomeAuthorized: false,
      });
      void qc.invalidateQueries({ queryKey: ['admin', 'patients'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Could not add patient'),
  });

  const openEdit = (p: AdminPatientRecord) => {
    setEditPatient(p);
    setEditForm({
      fullName: p.fullName ?? '',
      email: p.email ?? '',
      gender: p.gender ?? 'Male',
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <Users className="h-6 w-6 text-[#1D4ED8]" />
            Registered Patients Directory
          </h1>
          <p className="text-xs text-[#667085]">
            View patient order spend, inspect historical orders, and authorize Pay-at-Home cash/UPI privileges.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-xl border border-[#E4E7EC] bg-white px-3 py-2 font-bold text-[#101828]">
            {patients.length} Registered
          </span>
          <span className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2 font-bold text-[#047857]">
            {patients.filter((p) => p.payAtHomeAuthorized).length} Pay-at-Home Approved
          </span>
          <Button
            size="sm"
            onClick={() => setAddOpen(true)}
            className="whitespace-nowrap bg-[#047857] font-bold text-white hover:bg-[#065F46]"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Patient
          </Button>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search patient name, phone, email, city or PIN..."
          className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white pl-9 pr-3 text-xs"
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[940px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="p-3.5">Patient &amp; Contact</th>
              <th className="p-3.5">Location &amp; Primary PIN</th>
              <th className="p-3.5">Orders Summary</th>
              <th className="p-3.5 text-right">Lifetime Spend</th>
              <th className="p-3.5">Pay At Home Status</th>
              <th className="p-3.5">Account</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-[#667085]">
                  Loading registered patients...
                </td>
              </tr>
            ) : (
              patients.map((p) => (
                <tr key={p._id} className="hover:bg-[#FFF9E5]/40">
                  <td className="p-3.5">
                    <p className="font-bold text-[#101828]">{p.fullName || 'Patient Account'}</p>
                    <p className="font-mono text-[11px] text-[#667085]">
                      {p.phone}
                      {p.email ? ` • ${p.email}` : ''}
                    </p>
                    {(p as { createdAt?: string }).createdAt ? (
                      <p className="mt-0.5 text-[10px] text-[#667085]">
                        Registered: {formatIstDateTime((p as { createdAt?: string }).createdAt)}
                      </p>
                    ) : null}
                  </td>
                  <td className="p-3.5 text-[#344054]">
                    {p.city || '—'}
                    {p.state ? `, ${p.state}` : ''}{' '}
                    {p.primaryPincode ? (
                      <span className="ml-1 rounded bg-[#EFF6FF] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1D4ED8]">
                        PIN {p.primaryPincode}
                      </span>
                    ) : null}
                  </td>
                  <td className="p-3.5">
                    <p className="font-bold text-[#101828]">{p.totalOrders} Total</p>
                    <p className="text-[11px] text-[#667085]">
                      {p.completedOrders} Completed • {p.pendingOrders} Active
                    </p>
                  </td>
                  <td className="p-3.5 text-right font-extrabold tabular-nums text-[#047857]">
                    {formatInr(p.totalSpentPaise)}
                  </td>
                  <td className="p-3.5">
                    <button
                      type="button"
                      disabled={payAtHomeMut.isPending}
                      onClick={() =>
                        payAtHomeMut.mutate({
                          id: p._id,
                          authorized: !p.payAtHomeAuthorized,
                        })
                      }
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                        p.payAtHomeAuthorized
                          ? 'bg-[#DCFCE7] text-[#15803D] ring-1 ring-[#16A34A]/30 hover:bg-[#BBF7D0]'
                          : 'bg-[#F1F5F9] text-[#475467] hover:bg-[#FFFBEB] hover:text-[#B45309]'
                      }`}
                    >
                      <Home className="h-3 w-3" />
                      {p.payAtHomeAuthorized ? 'Pay at Home Authorised' : 'Prepaid Only'}
                    </button>
                  </td>
                  <td className="p-3.5">
                    <EnterpriseBadge tone={p.status === 'ACTIVE' ? 'success' : 'error'}>
                      {p.status}
                    </EnterpriseBadge>
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setOrdersPatient(p)}
                        title="View Order History"
                        className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#E4E7EC] px-2.5 py-1 font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF]"
                      >
                        <Eye className="h-3 w-3 shrink-0" /> Orders
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        title="Edit Patient"
                        className="rounded-lg border border-[#E4E7EC] p-1.5 text-[#101828] hover:border-[#FFCC00] hover:bg-[#FFF9E5]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          statusMut.mutate({
                            id: p._id,
                            status: p.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                          })
                        }
                        title={p.status === 'ACTIVE' ? 'Suspend Account' : 'Unlock Account'}
                        className="rounded-lg border border-[#E4E7EC] p-1.5 text-[#475467] hover:bg-[#F8FAFC]"
                      >
                        {p.status === 'ACTIVE' ? (
                          <Lock className="h-3.5 w-3.5 text-[#DC2626]" />
                        ) : (
                          <Unlock className="h-3.5 w-3.5 text-[#047857]" />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add New Patient Drawer */}
      <SideDrawer
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Patient"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createPatientMut.mutate();
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-[#344054]">Full Name *</label>
              <input
                type="text"
                required
                minLength={2}
                value={addForm.fullName}
                onChange={(e) => setAddForm((f) => ({ ...f, fullName: e.target.value }))}
                placeholder="Patient full name"
                className="h-10 w-full rounded-xl border border-[#D0D5DD] px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#344054]">Mobile Number *</label>
              <input
                type="tel"
                inputMode="numeric"
                required
                maxLength={10}
                value={addForm.phone}
                onChange={(e) =>
                  setAddForm((f) => ({
                    ...f,
                    phone: e.target.value.replace(/\D/g, '').slice(0, 10),
                  }))
                }
                placeholder="10-digit mobile"
                className="h-10 w-full rounded-xl border border-[#D0D5DD] px-3"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-[#344054]">Email (Optional)</label>
              <input
                type="email"
                value={addForm.email}
                onChange={(e) => setAddForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="patient@example.com"
                className="h-10 w-full rounded-xl border border-[#D0D5DD] px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#344054]">Gender</label>
              <select
                value={addForm.gender}
                onChange={(e) =>
                  setAddForm((f) => ({
                    ...f,
                    gender: e.target.value as 'Male' | 'Female' | 'Other',
                  }))
                }
                className="h-10 w-full rounded-xl border border-[#D0D5DD] bg-white px-3"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-bold text-[#344054]">City</label>
              <input
                type="text"
                value={addForm.city}
                onChange={(e) => setAddForm((f) => ({ ...f, city: e.target.value }))}
                placeholder="City"
                className="h-10 w-full rounded-xl border border-[#D0D5DD] px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#344054]">State</label>
              <input
                type="text"
                value={addForm.state}
                onChange={(e) => setAddForm((f) => ({ ...f, state: e.target.value }))}
                placeholder="State"
                className="h-10 w-full rounded-xl border border-[#D0D5DD] px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#344054]">PIN Code</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={addForm.pincode}
                onChange={(e) =>
                  setAddForm((f) => ({
                    ...f,
                    pincode: e.target.value.replace(/\D/g, '').slice(0, 6),
                  }))
                }
                placeholder="6-digit PIN"
                className="h-10 w-full rounded-xl border border-[#D0D5DD] px-3"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-bold text-[#344054]">Address (Optional)</label>
            <input
              type="text"
              value={addForm.addressLine}
              onChange={(e) => setAddForm((f) => ({ ...f, addressLine: e.target.value }))}
              placeholder="House / Street / Landmark"
              className="h-10 w-full rounded-xl border border-[#D0D5DD] px-3"
            />
          </div>

          <label className="flex items-center gap-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2.5 font-semibold text-[#101828]">
            <input
              type="checkbox"
              checked={addForm.payAtHomeAuthorized}
              onChange={(e) =>
                setAddForm((f) => ({ ...f, payAtHomeAuthorized: e.target.checked }))
              }
              className="h-4 w-4 accent-[#047857]"
            />
            Authorize Pay-at-Home (Cash / UPI)
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={createPatientMut.isPending}
              className="bg-[#047857] font-bold text-white hover:bg-[#065F46]"
            >
              {createPatientMut.isPending ? 'Saving...' : 'Create Patient'}
            </Button>
          </div>
        </form>
      </SideDrawer>

      {/* Patient Orders Drawer */}
      <SideDrawer
        open={Boolean(ordersPatient)}
        onClose={() => setOrdersPatient(null)}
        title={`Order History — ${ordersPatient?.fullName || ordersPatient?.phone || ''}`}
      >
        {loadingOrders ? (
          <p className="text-xs text-[#667085]">Loading patient order history...</p>
        ) : patientOrders.length === 0 ? (
          <p className="text-xs text-[#667085]">No diagnostic orders found for this account.</p>
        ) : (
          <div className="space-y-2.5 text-xs">
            {patientOrders.map((o) => (
              <div key={o._id} className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-[#1D4ED8]">{o.bookingNumber}</span>
                  <EnterpriseBadge tone="info">{o.status}</EnterpriseBadge>
                </div>
                <p className="mt-1 font-semibold text-[#101828]">{o.testsSummary.join(', ')}</p>
                <p className="text-[#667085]">
                  {o.appointmentDate} ({o.appointmentSlot}) • {o.laboratoryName}
                </p>
                <p className="mt-1 font-bold text-[#047857]">{formatInr(o.totalPaise)}</p>
              </div>
            ))}
          </div>
        )}
      </SideDrawer>

      {/* Edit Patient SideDrawer */}
      <SideDrawer
        open={Boolean(editPatient)}
        onClose={() => setEditPatient(null)}
        title={`Edit Patient Profile — ${editPatient?.phone ?? ''}`}
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[#344054]">Full Name</label>
            <input
              value={editForm.fullName}
              onChange={(e) => setEditForm((f) => ({ ...f, fullName: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Email</label>
            <input
              type="email"
              value={editForm.email}
              onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Gender</label>
            <select
              value={editForm.gender}
              onChange={(e) =>
                setEditForm((f) => ({
                  ...f,
                  gender: e.target.value as 'Male' | 'Female' | 'Other',
                }))
              }
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <Button
            size="sm"
            className="w-full bg-[#FFCC00] font-bold text-[#101828]"
            disabled={saveEditMut.isPending}
            onClick={() => saveEditMut.mutate()}
          >
            Save Patient Details
          </Button>
        </div>
      </SideDrawer>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Patient Complaints & Unified Support Inquiries                          */
/* -------------------------------------------------------------------------- */

export const InquiriesAndComplaintsErpPage: React.FC<{
  mode: 'COMPLAINTS' | 'INQUIRIES';
}> = ({ mode }) => {
  const { adminApi } = useAdminPortal();
  const qc = useQueryClient();

  const [tab, setTab] = useState<'ALL' | 'PATIENT' | 'TECHNICIAN'>('ALL');
  const [search, setSearch] = useState('');

  const { data: tickets = [], isLoading: loadingTickets } = useQuery({
    queryKey: ['admin', 'support-tickets'],
    queryFn: adminApi.getTickets,
    enabled: mode === 'COMPLAINTS',
  });

  const { data: inquiries = [], isLoading: loadingInquiries } = useQuery({
    queryKey: ['admin', 'contact-inquiries'],
    queryFn: adminApi.getContactInquiries,
    enabled: mode === 'INQUIRIES',
  });

  const updateTicketMut = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
    }) => adminApi.updateSupportTicket(id, { status }),
    onSuccess: () => {
      toast.success('Ticket status updated');
      void qc.invalidateQueries({ queryKey: ['admin', 'support-tickets'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Update failed'),
  });

  const updateInquiryMut = useMutation({
    mutationFn: ({
      id,
      kind,
      status,
    }: {
      id: string;
      kind: 'CONTACT' | 'TICKET';
      status: string;
    }) => adminApi.updateContactInquiry(id, { kind, status }),
    onSuccess: () => {
      toast.success('Inquiry status updated');
      void qc.invalidateQueries({ queryKey: ['admin', 'contact-inquiries'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Update failed'),
  });

  const filteredInquiries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inquiries.filter((i) => {
      if (tab === 'PATIENT' && i.senderType !== 'PATIENT') return false;
      if (tab === 'TECHNICIAN' && i.senderType !== 'TECHNICIAN') return false;
      if (!q) return true;
      return (
        i.fullName.toLowerCase().includes(q) ||
        i.mobile.includes(q) ||
        i.subject.toLowerCase().includes(q) ||
        i.referenceNumber.toLowerCase().includes(q)
      );
    });
  }, [inquiries, tab, search]);

  if (mode === 'COMPLAINTS') {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <HelpCircle className="h-6 w-6 text-[#DC2626]" />
            Patient Grievance &amp; Query Resolution Desk
          </h1>
          <p className="text-xs text-[#667085]">
            Triage report delays, doorstep sample quality concerns, and refund requests within SLA.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 text-xs">
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
            <p className="font-bold text-[#667085]">TOTAL TICKETS</p>
            <p className="mt-1 font-heading text-2xl font-extrabold">{tickets.length}</p>
          </div>
          <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4">
            <p className="font-bold text-[#B91C1C]">OPEN</p>
            <p className="mt-1 font-heading text-2xl font-extrabold text-[#B91C1C]">
              {tickets.filter((t) => t.status === 'OPEN').length}
            </p>
          </div>
          <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-4">
            <p className="font-bold text-[#1D4ED8]">IN PROGRESS</p>
            <p className="mt-1 font-heading text-2xl font-extrabold text-[#1D4ED8]">
              {tickets.filter((t) => t.status === 'IN_PROGRESS').length}
            </p>
          </div>
          <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4">
            <p className="font-bold text-[#047857]">RESOLVED</p>
            <p className="mt-1 font-heading text-2xl font-extrabold text-[#047857]">
              {tickets.filter((t) => t.status === 'RESOLVED').length}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Ticket Ref</th>
                <th className="p-3.5">Patient / Requester</th>
                <th className="p-3.5">Category &amp; Subject</th>
                <th className="p-3.5">Priority</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {loadingTickets ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-[#667085]">
                    Loading tickets...
                  </td>
                </tr>
              ) : (
                tickets.map((t) => (
                  <tr key={t._id}>
                    <td className="p-3.5 font-mono font-bold text-[#1D4ED8]">{t.ticketNumber}</td>
                    <td className="p-3.5 font-bold text-[#101828]">{t.customerName}</td>
                    <td className="p-3.5">
                      <p className="font-semibold text-[#101828]">{t.subject}</p>
                      <p className="text-[11px] text-[#667085]">{t.category}</p>
                    </td>
                    <td className="p-3.5">
                      <EnterpriseBadge tone={t.priority === 'HIGH' ? 'error' : 'warning'}>
                        {t.priority}
                      </EnterpriseBadge>
                    </td>
                    <td className="p-3.5">
                      <EnterpriseBadge tone={t.status === 'RESOLVED' ? 'success' : 'warning'}>
                        {t.status}
                      </EnterpriseBadge>
                    </td>
                    <td className="p-3.5 text-right">
                      <select
                        value={t.status}
                        onChange={(e) =>
                          updateTicketMut.mutate({
                            id: t._id,
                            status: e.target.value as 'OPEN' | 'IN_PROGRESS' | 'RESOLVED',
                          })
                        }
                        className="h-8 rounded-lg border border-[#E4E7EC] px-2 text-xs font-semibold"
                      >
                        <option value="OPEN">OPEN</option>
                        <option value="IN_PROGRESS">IN PROGRESS</option>
                        <option value="RESOLVED">RESOLVED</option>
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <Headphones className="h-6 w-6 text-[#0284C7]" />
            Support &amp; Contact Messages
          </h1>
          <p className="text-xs text-[#667085]">
            Combined queue of patient website queries and technician Live Support Desk escalations.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[#E4E7EC] bg-white p-1 text-xs font-bold">
          {(['ALL', 'PATIENT', 'TECHNICIAN'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-lg px-3 py-1.5 ${
                tab === t ? 'bg-[#101828] text-white' : 'text-[#667085]'
              }`}
            >
              {t === 'ALL'
                ? `All (${inquiries.length})`
                : t === 'PATIENT'
                  ? 'Patient Website Inquiries'
                  : 'Technician Support Desk'}
            </button>
          ))}
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search ref #, name, phone or subject..."
          className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white pl-9 pr-3 text-xs"
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[860px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="p-3.5">Ref &amp; Source</th>
              <th className="p-3.5">Sender Details</th>
              <th className="p-3.5">Subject &amp; Message</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {loadingInquiries ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-[#667085]">
                  Loading inquiries...
                </td>
              </tr>
            ) : (
              filteredInquiries.map((inq) => (
                <tr key={inq._id}>
                  <td className="p-3.5">
                    <p className="font-mono font-bold text-[#1D4ED8]">{inq.referenceNumber}</p>
                    <EnterpriseBadge tone={inq.senderType === 'TECHNICIAN' ? 'warning' : 'info'}>
                      {inq.senderType}
                    </EnterpriseBadge>
                  </td>
                  <td className="p-3.5">
                    <p className="font-bold text-[#101828]">{inq.fullName}</p>
                    <p className="font-mono text-[11px] text-[#667085]">
                      {inq.mobile} • {inq.email}
                    </p>
                  </td>
                  <td className="p-3.5 max-w-md">
                    <p className="font-bold text-[#101828]">{inq.subject}</p>
                    <p className="text-[#475467]">{inq.message}</p>
                  </td>
                  <td className="p-3.5">
                    <EnterpriseBadge tone={inq.status === 'RESOLVED' ? 'success' : 'warning'}>
                      {inq.status}
                    </EnterpriseBadge>
                  </td>
                  <td className="p-3.5 text-right">
                    <select
                      value={inq.status}
                      onChange={(e) =>
                        updateInquiryMut.mutate({
                          id: inq._id,
                          kind: inq.kind,
                          status: e.target.value,
                        })
                      }
                      className="h-8 rounded-lg border border-[#E4E7EC] px-2 text-xs font-semibold"
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="NEW">NEW</option>
                      <option value="IN_PROGRESS">IN PROGRESS</option>
                      <option value="RESOLVED">RESOLVED</option>
                    </select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Website CMS: Hero Sliders, Testimonials, Settings, Policies & Blogs     */
/* -------------------------------------------------------------------------- */

export const WebsiteSlidersErpPage: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const qc = useQueryClient();

  const { data: serverSliders = [], isLoading } = useQuery({
    queryKey: ['super-admin', 'cms-sliders'],
    queryFn: superAdminApi.getCmsSliders,
  });

  const [items, setItems] = useState<HeroSliderCmsItem[] | null>(null);
  const current = items ?? serverSliders;

  const saveMut = useMutation({
    mutationFn: () =>
      superAdminApi.saveCmsSliders(
        current.map((s, idx) => ({ ...s, order: idx + 1 })),
      ),
    onSuccess: (saved) => {
      toast.success(`Published ${saved.length} homepage slider(s)`);
      setItems(null);
      void qc.invalidateQueries({ queryKey: ['super-admin', 'cms-sliders'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to save sliders'),
  });

  const addSlide = () => {
    const next: HeroSliderCmsItem = {
      id: `slide-${Date.now()}`,
      order: current.length + 1,
      tag: 'PREVENTIVE CARE',
      heading: 'Comprehensive Diagnostic Panels at Your Doorstep',
      description: 'NABL certified labs with 100% cold-chain sample transport.',
      ctaLabel: 'Book Now',
      ctaHref: '/packages',
      imageUrl: '',
      isActive: true,
    };
    setItems([...current, next]);
  };

  const move = (idx: number, dir: -1 | 1) => {
    const copy = [...current];
    const target = idx + dir;
    if (target < 0 || target >= copy.length) return;
    const temp = copy[idx]!;
    copy[idx] = copy[target]!;
    copy[target] = temp;
    setItems(copy);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <Images className="h-6 w-6 text-[#A16207]" />
            Homepage Hero Sliders CMS
          </h1>
          <p className="text-xs text-[#667085]">
            Configure promotional slider copy, CTA buttons, image assets, and active order.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={addSlide}>
            <Plus className="mr-1 h-4 w-4" /> Add Slide
          </Button>
          <Button
            size="sm"
            className="bg-[#FFCC00] font-bold text-[#101828]"
            disabled={saveMut.isPending}
            onClick={() => saveMut.mutate()}
          >
            <Save className="mr-1.5 h-3.5 w-3.5" /> Publish Sliders
          </Button>
        </div>
      </div>

      {isLoading ? (
        <p className="text-xs text-[#667085]">Loading CMS slider configuration...</p>
      ) : current.length === 0 ? (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center text-xs text-[#667085]">
          No custom CMS sliders configured yet. Click &ldquo;Add Slide&rdquo; to publish custom slides.
        </div>
      ) : (
        <div className="space-y-4">
          {current.map((s, idx) => (
            <div
              key={s.id}
              className="rounded-2xl border border-[#E4E7EC] bg-white p-5 text-xs shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-[#1D4ED8]">Slide #{idx + 1}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => move(idx, -1)}
                    className="rounded border border-[#E4E7EC] p-1 hover:bg-[#F8FAFC]"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(idx, 1)}
                    className="rounded border border-[#E4E7EC] p-1 hover:bg-[#F8FAFC]"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setItems(current.filter((_, i) => i !== idx))}
                    className="rounded border border-[#FECACA] p-1 text-[#DC2626] hover:bg-[#FEF2F2]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  value={s.tag}
                  onChange={(e) => {
                    const next = [...current];
                    next[idx] = { ...s, tag: e.target.value };
                    setItems(next);
                  }}
                  placeholder="Badge Tag"
                  className="h-9 rounded-xl border border-[#E4E7EC] px-3 font-bold"
                />
                <input
                  value={s.heading}
                  onChange={(e) => {
                    const next = [...current];
                    next[idx] = { ...s, heading: e.target.value };
                    setItems(next);
                  }}
                  placeholder="Main Slide Headline"
                  className="h-9 rounded-xl border border-[#E4E7EC] px-3 sm:col-span-2 font-bold"
                />
                <input
                  value={s.description}
                  onChange={(e) => {
                    const next = [...current];
                    next[idx] = { ...s, description: e.target.value };
                    setItems(next);
                  }}
                  placeholder="Description copy"
                  className="h-9 rounded-xl border border-[#E4E7EC] px-3 sm:col-span-3"
                />
                <input
                  value={s.ctaLabel}
                  onChange={(e) => {
                    const next = [...current];
                    next[idx] = { ...s, ctaLabel: e.target.value };
                    setItems(next);
                  }}
                  placeholder="CTA Label"
                  className="h-9 rounded-xl border border-[#E4E7EC] px-3"
                />
                <input
                  value={s.ctaHref}
                  onChange={(e) => {
                    const next = [...current];
                    next[idx] = { ...s, ctaHref: e.target.value };
                    setItems(next);
                  }}
                  placeholder="/packages"
                  className="h-9 rounded-xl border border-[#E4E7EC] px-3"
                />
                <label className="flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={s.isActive}
                    onChange={(e) => {
                      const next = [...current];
                      next[idx] = { ...s, isActive: e.target.checked };
                      setItems(next);
                    }}
                  />
                  Active on Homepage
                </label>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const TestimonialsErpPage: React.FC = () => {
  const { adminApi, superAdminApi } = useAdminPortal();
  const qc = useQueryClient();
  const [form, setForm] = useState({
    displayName: '',
    city: 'Ahmedabad',
    state: 'Gujarat',
    rating: 5,
    comment: '',
  });

  const { data: reviews = [], isLoading } = useQuery({
    queryKey: ['admin', 'reviews'],
    queryFn: adminApi.getReviewsList,
  });

  const addMut = useMutation({
    mutationFn: () => superAdminApi.createTestimonial(form),
    onSuccess: () => {
      toast.success('Verified patient testimonial published');
      setForm({ displayName: '', city: 'Ahmedabad', state: 'Gujarat', rating: 5, comment: '' });
      void qc.invalidateQueries({ queryKey: ['admin', 'reviews'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to add'),
  });

  const modMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'APPROVED' | 'REJECTED' | 'PENDING' }) =>
      adminApi.moderateReview(id, status),
    onSuccess: () => {
      toast.success('Moderation updated');
      void qc.invalidateQueries({ queryKey: ['admin', 'reviews'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Update failed'),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => superAdminApi.deleteTestimonial(id),
    onSuccess: () => {
      toast.success('Testimonial deleted');
      void qc.invalidateQueries({ queryKey: ['admin', 'reviews'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Delete failed'),
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
          <MessageSquareQuote className="h-6 w-6 text-[#A16207]" />
          Patient Testimonials &amp; Reviews
        </h1>
        <p className="text-xs text-[#667085]">
          Curate verified public reviews and control moderation visibility across the website.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#FDE68A] bg-[#FFFCF2] p-4 text-xs sm:grid-cols-6">
        <input
          value={form.displayName}
          onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
          placeholder="Patient Name"
          className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3"
        />
        <input
          value={form.city}
          onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
          placeholder="City"
          className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3"
        />
        <input
          type="number"
          min={1}
          max={5}
          value={form.rating}
          onChange={(e) => setForm((f) => ({ ...f, rating: Number(e.target.value) }))}
          className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3"
        />
        <input
          value={form.comment}
          onChange={(e) => setForm((f) => ({ ...f, comment: e.target.value }))}
          placeholder="Patient experience comment..."
          className="h-9 rounded-xl border border-[#E4E7EC] bg-white px-3 sm:col-span-2"
        />
        <Button
          size="sm"
          className="bg-[#FFCC00] font-bold text-[#101828]"
          disabled={!form.displayName.trim() || !form.comment.trim() || addMut.isPending}
          onClick={() => addMut.mutate()}
        >
          + Publish Review
        </Button>
      </div>

      <div className="space-y-3">
        {isLoading ? (
          <p className="text-xs text-[#667085]">Loading testimonials...</p>
        ) : (
          reviews.map((r) => (
            <div
              key={r._id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-4 text-xs"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-bold text-[#101828]">{r.displayName}</p>
                  <span className="text-[#667085]">
                    {r.city}, {r.state}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-[#D97706] font-bold">
                    <Star className="h-3.5 w-3.5 fill-[#FFCC00]" /> {r.rating}/5
                  </span>
                </div>
                <p className="mt-1 text-[#344054]">{r.comment}</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={r.moderationStatus}
                  onChange={(e) =>
                    modMut.mutate({
                      id: r._id,
                      status: e.target.value as 'APPROVED' | 'REJECTED' | 'PENDING',
                    })
                  }
                  className="h-8 rounded-lg border border-[#E4E7EC] px-2 font-bold"
                >
                  <option value="APPROVED">APPROVED</option>
                  <option value="PENDING">PENDING</option>
                  <option value="REJECTED">REJECTED</option>
                </select>
                <button
                  type="button"
                  onClick={() => delMut.mutate(r._id)}
                  className="rounded-lg border border-[#FECACA] p-1.5 text-[#DC2626] hover:bg-[#FEF2F2]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const SupportSettingsErpPage: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const qc = useQueryClient();

  const { data: settings = [], isLoading } = useQuery({
    queryKey: ['super-admin', 'settings'],
    queryFn: superAdminApi.getSettings,
  });

  const getVal = (key: string, fallback: string) =>
    settings.find((s) => s.key === key)?.value ?? fallback;

  const [form, setForm] = useState<{
    support_phone: string;
    support_whatsapp: string;
    support_email: string;
    agent_helpline: string;
    show_doctor_reviewer_section: string;
  } | null>(null);

  const values = form ?? {
    support_phone: getVal('support_phone', '+91 93112 72001'),
    support_whatsapp: getVal('support_whatsapp', '919311272001'),
    support_email: getVal('support_email', 'support@pathlinehealth.in'),
    agent_helpline: getVal('agent_helpline', '+91 93112 72009'),
    show_doctor_reviewer_section: getVal('show_doctor_reviewer_section', 'true'),
  };

  const saveMut = useMutation({
    mutationFn: () =>
      superAdminApi.updateSettings([
        { key: 'support_phone', category: 'SUPPORT', value: values.support_phone },
        { key: 'support_whatsapp', category: 'SUPPORT', value: values.support_whatsapp },
        { key: 'support_email', category: 'SUPPORT', value: values.support_email },
        { key: 'agent_helpline', category: 'SUPPORT', value: values.agent_helpline },
        {
          key: 'show_doctor_reviewer_section',
          category: 'CMS',
          value: values.show_doctor_reviewer_section,
        },
      ]),
    onSuccess: () => {
      toast.success('Support helplines & website display flags saved');
      setForm(null);
      void qc.invalidateQueries({ queryKey: ['super-admin', 'settings'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Update failed'),
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
          <Headphones className="h-6 w-6 text-[#0F766E]" />
          Support, WhatsApp &amp; Website Helpline Config
        </h1>
        <p className="text-xs text-[#667085]">
          Synchronizes customer callback lines, WhatsApp dispatch numbers, and technician helpline across all portals.
        </p>
      </div>

      {isLoading ? (
        <p className="text-xs text-[#667085]">Loading support settings...</p>
      ) : (
        <div className="max-w-2xl space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-6 text-xs shadow-sm">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-[#344054]">Customer Helpline Phone</label>
              <input
                value={values.support_phone}
                onChange={(e) => setForm({ ...values, support_phone: e.target.value })}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">WhatsApp Number (91...)</label>
              <input
                value={values.support_whatsapp}
                onChange={(e) => setForm({ ...values, support_whatsapp: e.target.value })}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Support Desk Email</label>
              <input
                value={values.support_email}
                onChange={(e) => setForm({ ...values, support_email: e.target.value })}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Technician 24/7 Helpline</label>
              <input
                value={values.agent_helpline}
                onChange={(e) => setForm({ ...values, agent_helpline: e.target.value })}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFCF2] p-3 font-semibold text-[#101828]">
            <input
              type="checkbox"
              checked={values.show_doctor_reviewer_section === 'true'}
              onChange={(e) =>
                setForm({
                  ...values,
                  show_doctor_reviewer_section: e.target.checked ? 'true' : 'false',
                })
              }
            />
            Display Doctor / Clinical Reviewer Credentials on Package Pages
          </label>

          <Button
            size="sm"
            className="bg-[#FFCC00] font-bold text-[#101828]"
            disabled={saveMut.isPending}
            onClick={() => saveMut.mutate()}
          >
            <CheckCircle2 className="mr-1.5 h-4 w-4" /> Save Support Configuration
          </Button>
        </div>
      )}
    </div>
  );
};

export const PoliciesCmsErpPage: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const qc = useQueryClient();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [changeSummary, setChangeSummary] = useState('');

  const { data: docs = [], isLoading } = useQuery({
    queryKey: ['super-admin', 'cms-policies'],
    queryFn: () => superAdminApi.cmsList('POLICY'),
  });

  const { data: detail } = useQuery({
    queryKey: ['super-admin', 'cms-doc', selectedId],
    queryFn: () => superAdminApi.cmsGet(selectedId!),
    enabled: Boolean(selectedId),
  });

  useEffect(() => {
    if (!selectedId && docs.length > 0) {
      setSelectedId(docs[0]!.id);
    }
  }, [docs, selectedId]);

  useEffect(() => {
    if (detail) {
      setTitle(detail.title);
      setContent(detail.draft?.content ?? detail.published?.content ?? '');
      setChangeSummary('');
    }
  }, [detail]);

  const updateMut = useMutation({
    mutationFn: () =>
      superAdminApi.cmsUpdate(selectedId!, {
        title: title.trim(),
        content,
        changeSummary: changeSummary.trim() || 'Updated policy draft',
      }),
    onSuccess: () => {
      toast.success('Policy draft saved');
      void qc.invalidateQueries({ queryKey: ['super-admin', 'cms-doc', selectedId] });
      void qc.invalidateQueries({ queryKey: ['super-admin', 'cms-policies'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Save failed'),
  });

  const publishMut = useMutation({
    mutationFn: () => superAdminApi.cmsPublish(selectedId!),
    onSuccess: () => {
      toast.success('Policy published to customer portal');
      void qc.invalidateQueries({ queryKey: ['super-admin', 'cms-doc', selectedId] });
      void qc.invalidateQueries({ queryKey: ['super-admin', 'cms-policies'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Publish failed'),
  });

  const createNewPolicy = useMutation({
    mutationFn: () =>
      superAdminApi.cmsCreate({
        title: 'Home Collection Cancellation & Refund Policy',
        type: 'POLICY',
        content: '<h2>Cancellation &amp; Refund Policy</h2><p>100% refund prior to phlebotomist dispatch.</p>',
      }),
    onSuccess: () => {
      toast.success('Policy document initialized');
      void qc.invalidateQueries({ queryKey: ['super-admin', 'cms-policies'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Create failed'),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <Scale className="h-6 w-6 text-[#1D4ED8]" />
            Policy &amp; Legal CMS
          </h1>
          <p className="text-xs text-[#667085]">
            Edit Privacy Policy, Terms &amp; Conditions, Refund Policy and publish immutable snapshots.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => createNewPolicy.mutate()}>
          <Plus className="mr-1 h-4 w-4" /> New Policy Document
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-2 rounded-2xl border border-[#E4E7EC] bg-white p-4 text-xs lg:col-span-4">
          {isLoading ? (
            <p className="text-[#667085]">Loading policy documents...</p>
          ) : docs.length === 0 ? (
            <p className="text-[#667085]">No policies created yet.</p>
          ) : (
            docs.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setSelectedId(d.id)}
                className={`w-full rounded-xl border p-3 text-left transition ${
                  selectedId === d.id
                    ? 'border-[#FFCC00] bg-[#FFF9E5]'
                    : 'border-[#E4E7EC] hover:bg-[#F8FAFC]'
                }`}
              >
                <p className="font-bold text-[#101828]">{d.title}</p>
                <p className="font-mono text-[10px] text-[#667085]">
                  /{d.slug} • v{d.publishedVersion ?? d.draftVersion ?? 1} ({d.status})
                </p>
              </button>
            ))
          )}
        </div>

        <div className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-5 text-xs shadow-sm lg:col-span-8">
          {selectedId && detail ? (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-[#344054]">Policy Document Title</label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#344054]">Change Summary</label>
                  <input
                    value={changeSummary}
                    onChange={(e) => setChangeSummary(e.target.value)}
                    placeholder="Revised cold-chain cancellation window"
                    className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-[#344054]">Content (Sanitized HTML)</label>
                <textarea
                  rows={12}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E4E7EC] p-3 font-mono"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={updateMut.isPending}
                  onClick={() => updateMut.mutate()}
                >
                  Save Draft Version
                </Button>
                <Button
                  size="sm"
                  className="bg-[#FFCC00] font-bold text-[#101828]"
                  disabled={publishMut.isPending}
                  onClick={() => publishMut.mutate()}
                >
                  <Send className="mr-1.5 h-3.5 w-3.5" /> Publish Live
                </Button>
              </div>
            </>
          ) : (
            <p className="text-[#667085]">Select or create a policy document to begin editing.</p>
          )}
        </div>
      </div>
    </div>
  );
};

export const HealthBlogsCmsErpPage: React.FC = () => {
  const { superAdminApi } = useAdminPortal();
  const qc = useQueryClient();

  const [newOpen, setNewOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'Preventive Health',
    author: 'Dr. Pathline Editorial Desk',
    summary: '',
    content: '',
    publish: true,
  });

  const { data: blogs = [], isLoading } = useQuery({
    queryKey: ['super-admin', 'cms-blogs'],
    queryFn: superAdminApi.getCmsBlogs,
  });

  const createMut = useMutation({
    mutationFn: () => superAdminApi.createCmsBlog(form),
    onSuccess: () => {
      toast.success('Health article published');
      setNewOpen(false);
      setForm({
        title: '',
        category: 'Preventive Health',
        author: 'Dr. Pathline Editorial Desk',
        summary: '',
        content: '',
        publish: true,
      });
      void qc.invalidateQueries({ queryKey: ['super-admin', 'cms-blogs'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to save blog'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => superAdminApi.deleteCmsBlog(id),
    onSuccess: () => {
      toast.success('Article removed');
      void qc.invalidateQueries({ queryKey: ['super-admin', 'cms-blogs'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Delete failed'),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <Newspaper className="h-6 w-6 text-[#0F766E]" />
            Health News &amp; Clinical Blogs CMS
          </h1>
          <p className="text-xs text-[#667085]">
            Publish preventive screening articles, seasonal diagnostics alerts, and biomarker guides.
          </p>
        </div>
        <Button
          size="sm"
          className="bg-[#FFCC00] font-bold text-[#101828]"
          onClick={() => setNewOpen(true)}
        >
          <Plus className="mr-1 h-4 w-4" /> Publish New Article
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {isLoading ? (
          <p className="text-xs text-[#667085]">Loading health articles...</p>
        ) : blogs.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center text-xs text-[#667085]">
            No health news articles published yet.
          </div>
        ) : (
          blogs.map((b) => (
            <div
              key={b._id}
              className="flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-white p-5 text-xs shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between">
                  <EnterpriseBadge tone={b.status === 'PUBLISHED' ? 'success' : 'warning'}>
                    {b.category} • {b.status}
                  </EnterpriseBadge>
                  <button
                    type="button"
                    onClick={() => deleteMut.mutate(b._id)}
                    className="rounded-lg border border-[#FECACA] p-1 text-[#DC2626] hover:bg-[#FEF2F2]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <h3 className="mt-2 font-heading text-base font-bold text-[#101828]">{b.title}</h3>
                <p className="mt-1 text-[#475467]">{b.summary}</p>
              </div>
              <p className="mt-3 text-[11px] text-[#667085]">
                By {b.author} {b.updatedAt ? `• ${formatIstDateTime(b.updatedAt)}` : ''}
              </p>
            </div>
          ))
        )}
      </div>

      <SideDrawer
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Publish Clinical Health Article"
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[#344054]">Headline Title</label>
            <input
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Why Annual HbA1c & Lipid Profiling Prevents Early Cardiac Risk"
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#344054]">Category</label>
              <input
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Clinical Author</label>
              <input
                value={form.author}
                onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Summary Excerpt</label>
            <textarea
              rows={2}
              value={form.summary}
              onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[#E4E7EC] p-3"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Article Body (HTML / Text)</label>
            <textarea
              rows={6}
              value={form.content}
              onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[#E4E7EC] p-3 font-mono"
            />
          </div>
          <Button
            size="sm"
            className="w-full bg-[#FFCC00] font-bold text-[#101828]"
            disabled={
              form.title.trim().length < 4 ||
              form.summary.trim().length < 4 ||
              form.content.trim().length < 10 ||
              createMut.isPending
            }
            onClick={() => createMut.mutate()}
          >
            {createMut.isPending ? 'Publishing...' : 'Publish Health Article'}
          </Button>
        </div>
      </SideDrawer>
    </div>
  );
};
