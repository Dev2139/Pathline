import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckSquare,
  Edit3,
  Eye,
  EyeOff,
  Headphones,
  Lock,
  Plus,
  ShieldCheck,
  TestTube2,
  Unlock,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, EnterpriseBadge, SideDrawer } from '@pathline/shared-ui';
import { useAdminPortal } from '../../context/AdminPortalContext.js';

type StaffType = 'LAB_USER' | 'SUPPORT_ADMIN';

const LAB_SECTIONS: Array<{ key: string; label: string }> = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'bookings', label: 'Patient Bookings' },
  { key: 'book-order', label: 'Book Patient Order' },
  { key: 'prescriptions', label: 'Prescriptions' },
  { key: 'labs', label: 'Partner Labs' },
  { key: 'agents', label: 'Technicians (Phlebo)' },
  { key: 'area-requests', label: 'Phlebo Area Requests' },
  { key: 'reports', label: 'Report Status & Delivery' },
  { key: 'categories', label: 'Categories' },
  { key: 'tests', label: 'Pathology Tests' },
  { key: 'packages', label: 'Health Packages' },
  { key: 'territories', label: 'Service PIN Zones' },
  { key: 'pricing-slabs', label: 'Pricing Slabs & Profits' },
  { key: 'payment-settlement', label: 'Payment Settlement' },
];

const SUPPORT_SECTIONS: Array<{ key: string; label: string }> = [
  { key: 'callbacks', label: 'Callback Requests' },
  { key: 'support', label: 'Patient Grievances & Queries' },
  { key: 'inquiries', label: 'Support & Inquiries' },
  { key: 'support-settings', label: 'Support & WhatsApp Config' },
  { key: 'patients', label: 'Registered Patients' },
  { key: 'troubleshooting', label: 'Field Troubleshooting' },
  { key: 'careers', label: 'Careers & Applications' },
  { key: 'activity-logs', label: 'Activity & Audit Logs' },
];

const ALL_SECTION_LABELS = new Map(
  [...LAB_SECTIONS, ...SUPPORT_SECTIONS].map((s) => [s.key, s.label]),
);

const DEFAULT_SECTIONS: Record<StaffType, string[]> = {
  LAB_USER: ['dashboard', 'bookings', 'labs', 'agents', 'area-requests', 'reports'],
  SUPPORT_ADMIN: ['callbacks', 'support', 'inquiries', 'patients', 'troubleshooting'],
};

export const AdminStaffAccessPage: React.FC = () => {
  const { adminApi } = useAdminPortal();
  const qc = useQueryClient();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [staffType, setStaffType] = useState<StaffType>('LAB_USER');
  const [selectedSections, setSelectedSections] = useState<string[]>(DEFAULT_SECTIONS.LAB_USER);

  const { data: staff = [], isLoading } = useQuery({
    queryKey: ['admin', 'staff'],
    queryFn: () => adminApi.getStaff(),
  });

  const resetForm = (nextType: StaffType = 'LAB_USER') => {
    setEditingId(null);
    setFullName('');
    setEmail('');
    setPhone('');
    setPassword('');
    setShowPassword(false);
    setStaffType(nextType);
    setSelectedSections(DEFAULT_SECTIONS[nextType]);
  };

  const openCreate = (preset: StaffType) => {
    resetForm(preset);
    setDrawerOpen(true);
  };

  const openEdit = (member: (typeof staff)[number]) => {
    const type: StaffType = member.staffType === 'SUPPORT_ADMIN' ? 'SUPPORT_ADMIN' : 'LAB_USER';
    setEditingId(member._id);
    setFullName(member.fullName);
    setEmail(member.email ?? '');
    setPhone(member.phone ?? '');
    setPassword('');
    setStaffType(type);
    setSelectedSections(member.allowedSections ?? DEFAULT_SECTIONS[type]);
    setDrawerOpen(true);
  };

  const toggleSection = (key: string) => {
    setSelectedSections((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const saveMut = useMutation({
    mutationFn: () => {
      if (editingId) {
        return adminApi.updateStaff(editingId, {
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.replace(/\D/g, '').slice(-10) || '',
          ...(password.trim().length >= 6 ? { password: password.trim() } : {}),
          staffType,
          allowedSections: selectedSections,
        });
      }
      return adminApi.createStaff({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.replace(/\D/g, '').slice(-10) || undefined,
        password,
        staffType,
        allowedSections: selectedSections,
      });
    },
    onSuccess: () => {
      toast.success(
        editingId
          ? 'Staff user ID, password & section access updated successfully.'
          : 'Staff user created with selected portal access.',
      );
      setDrawerOpen(false);
      resetForm();
      void qc.invalidateQueries({ queryKey: ['admin', 'staff'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to save staff user.'),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'SUSPENDED' }) =>
      adminApi.updateStaff(id, { status }),
    onSuccess: () => {
      toast.success('Staff account status updated.');
      void qc.invalidateQueries({ queryKey: ['admin', 'staff'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Status update failed.'),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
            <ShieldCheck className="h-6 w-6 text-[#047857]" />
            Team &amp; Staff Access
          </h1>
          <p className="text-xs text-[#667085]">
            Create Lab Operations Users and Support Admins with access only to the sections you
            assign. Same portal UI, focused workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={() => openCreate('LAB_USER')}
            className="whitespace-nowrap bg-[#047857] font-bold text-white hover:bg-[#065F46]"
          >
            <TestTube2 className="mr-1.5 h-3.5 w-3.5" /> Add Lab User
          </Button>
          <Button
            size="sm"
            onClick={() => openCreate('SUPPORT_ADMIN')}
            className="whitespace-nowrap bg-[#101828] font-bold text-[#FDEC00] hover:bg-[#1F2937]"
          >
            <Headphones className="mr-1.5 h-3.5 w-3.5" /> Add Support Admin
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="p-3.5">Name &amp; Login</th>
              <th className="p-3.5">Role Type</th>
              <th className="p-3.5">Allowed Sections</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {isLoading ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-[#667085]">
                  Loading team members...
                </td>
              </tr>
            ) : staff.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-[#667085]">
                  No Lab Users or Support Admins created yet. Click <strong>Add Lab User</strong> or{' '}
                  <strong>Add Support Admin</strong> to delegate specific sections.
                </td>
              </tr>
            ) : (
              staff.map((m) => (
                <tr key={m._id} className="hover:bg-[#FFF9E5]/40">
                  <td className="p-3.5">
                    <p className="font-bold text-[#101828]">{m.fullName}</p>
                    <p className="font-mono text-[11px] text-[#667085]">
                      {m.email}
                      {m.phone ? ` • ${m.phone}` : ''}
                    </p>
                  </td>
                  <td className="whitespace-nowrap p-3.5">
                    <EnterpriseBadge tone={m.staffType === 'LAB_USER' ? 'info' : 'warning'}>
                      {m.staffType === 'LAB_USER' ? 'Lab Operations User' : 'Support Admin'}
                    </EnterpriseBadge>
                  </td>
                  <td className="p-3.5">
                    <div className="flex max-w-[400px] flex-wrap gap-1">
                      {(m.allowedSections ?? []).map((key) => (
                        <span
                          key={key}
                          className="whitespace-nowrap rounded-md border border-[#E4E7EC] bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-semibold text-[#344054]"
                        >
                          {ALL_SECTION_LABELS.get(key) ?? key}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="whitespace-nowrap p-3.5">
                    <EnterpriseBadge tone={m.status === 'ACTIVE' ? 'success' : 'error'}>
                      {m.status}
                    </EnterpriseBadge>
                  </td>
                  <td className="whitespace-nowrap p-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(m)}
                        title="Edit Access"
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E4E7EC] px-2.5 text-[11px] font-bold text-[#101828] hover:border-[#047857] hover:text-[#047857]"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Access
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          statusMut.mutate({
                            id: m._id,
                            status: m.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                          })
                        }
                        title={m.status === 'ACTIVE' ? 'Suspend User' : 'Activate User'}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E7EC] hover:bg-[#F8FAFC]"
                      >
                        {m.status === 'ACTIVE' ? (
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

      <SideDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'Edit Staff Section Access' : 'Add Staff User'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (selectedSections.length === 0) {
              toast.error('Select at least 1 section for this user.');
              return;
            }
            saveMut.mutate();
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="mb-1.5 block font-bold text-[#344054]">Staff Type</label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'LAB_USER', label: 'Lab Operations User', icon: TestTube2 },
                  { id: 'SUPPORT_ADMIN', label: 'Support Admin', icon: Headphones },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setStaffType(id);
                    if (!editingId) setSelectedSections(DEFAULT_SECTIONS[id]);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 font-bold transition ${
                    staffType === id
                      ? 'border-[#047857] bg-[#ECFDF5] text-[#047857]'
                      : 'border-[#E4E7EC] bg-white text-[#475467]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-[#344054]">Full Name *</label>
              <input
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Staff full name"
                className="h-10 w-full rounded-xl border border-[#D0D5DD] px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#344054]">Mobile Number</label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="10-digit mobile"
                className="h-10 w-full rounded-xl border border-[#D0D5DD] px-3"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-[#344054]">
                Login Email / User ID *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@pathlinehealth.in"
                className="h-10 w-full rounded-xl border border-[#D0D5DD] px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#344054]">
                {editingId ? 'New Password (optional)' : 'Password *'}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required={!editingId}
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={editingId ? 'Leave blank to keep current' : 'Min 6 characters'}
                  className="h-10 w-full rounded-xl border border-[#D0D5DD] px-3 pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-2.5 text-[#667085]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3.5">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 font-bold text-[#101828]">
                <CheckSquare className="h-4 w-4 text-[#047857]" />
                Select Allowed Sections ({selectedSections.length})
              </p>
              <button
                type="button"
                onClick={() => setSelectedSections(DEFAULT_SECTIONS[staffType])}
                className="text-[11px] font-bold text-[#047857] hover:underline"
              >
                Use preset
              </button>
            </div>

            <div>
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#667085]">
                Lab &amp; Operations Sections
              </p>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {LAB_SECTIONS.map((s) => (
                  <label
                    key={s.key}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#E4E7EC] bg-white px-2.5 py-2 font-medium text-[#101828] hover:border-[#047857]"
                  >
                    <input
                      type="checkbox"
                      checked={selectedSections.includes(s.key)}
                      onChange={() => toggleSection(s.key)}
                      className="h-3.5 w-3.5 accent-[#047857]"
                    />
                    {s.label}
                  </label>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#667085]">
                Support &amp; Grievance Sections
              </p>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {SUPPORT_SECTIONS.map((s) => (
                  <label
                    key={s.key}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#E4E7EC] bg-white px-2.5 py-2 font-medium text-[#101828] hover:border-[#047857]"
                  >
                    <input
                      type="checkbox"
                      checked={selectedSections.includes(s.key)}
                      onChange={() => toggleSection(s.key)}
                      className="h-3.5 w-3.5 accent-[#047857]"
                    />
                    {s.label}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={() => setDrawerOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={saveMut.isPending}
              className="bg-[#047857] font-bold text-white hover:bg-[#065F46]"
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              {saveMut.isPending
                ? 'Saving...'
                : editingId
                  ? 'Save Access'
                  : 'Create Staff User'}
            </Button>
          </div>
        </form>
      </SideDrawer>
    </div>
  );
};
