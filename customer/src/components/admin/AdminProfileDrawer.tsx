import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BadgeIndianRupee,
  CheckCircle2,
  Eye,
  EyeOff,
  History,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Monitor,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  User,
  UserRound,
  X,
} from 'lucide-react';
import type { AuthUserSummary } from '@pathline/shared-types';
import { toast } from 'sonner';
import { customerApiClient } from '../../services/marketplaceService';
import { useAuthStore, type CustomerUser } from '../../stores/authStore';

export type ProfileDrawerScope = 'admin' | 'super-admin' | 'agent';
type SettingsTab = 'personal' | 'access' | 'security' | 'preferences' | 'sessions';

const PREFS_KEY = 'pathline_admin_display_prefs_v1';

interface DisplayPrefs {
  rowsPerPage: 10 | 25 | 50 | 100;
  density: 'comfortable' | 'compact';
  autoRefresh: boolean;
  dateFormat: 'DD/MM/YYYY' | 'YYYY-MM-DD';
}

function readPrefs(): DisplayPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { rowsPerPage: 25, density: 'comfortable', autoRefresh: true, dateFormat: 'DD/MM/YYYY' };
    return { rowsPerPage: 25, density: 'comfortable', autoRefresh: true, dateFormat: 'DD/MM/YYYY', ...JSON.parse(raw) };
  } catch {
    return { rowsPerPage: 25, density: 'comfortable', autoRefresh: true, dateFormat: 'DD/MM/YYYY' };
  }
}

const ROLE_META: Record<
  ProfileDrawerScope,
  {
    accountLabel: string;
    roleBadge: string;
    closeAriaLabel: string;
    quickLinks: Array<{
      key: string;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
    }>;
  }
> = {
  admin: {
    accountLabel: 'Administrator Account',
    roleBadge: 'State Administrator',
    closeAriaLabel: 'Close administrator profile panel',
    quickLinks: [
      { key: 'activity-logs', label: 'Activity & Audit Logs', icon: History },
      { key: 'dashboard', label: 'Dashboard Overview', icon: LayoutDashboard },
    ],
  },
  'super-admin': {
    accountLabel: 'Super Administrator Account',
    roleBadge: 'Super Administrator',
    closeAriaLabel: 'Close super administrator profile panel',
    quickLinks: [
      { key: 'super/activity-logs', label: 'Audit Trail & Governance', icon: History },
      { key: 'dashboard', label: 'Executive Command Center', icon: LayoutDashboard },
    ],
  },
  agent: {
    accountLabel: 'Collection Partner Account',
    roleBadge: 'Collection Partner (Phlebotomist)',
    closeAriaLabel: 'Close collection partner profile panel',
    quickLinks: [
      { key: 'profile', label: 'Profile & Coverage PINs', icon: UserRound },
      { key: 'earnings', label: 'Earnings & Payouts', icon: BadgeIndianRupee },
    ],
  },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AD';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
}

function passwordStrength(pw: string): { label: string; width: string; color: string } {
  if (!pw) return { label: '', width: '0%', color: 'bg-[#E4E7EC]' };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { label: 'Weak', width: '25%', color: 'bg-[#EF4444]' };
  if (score === 2) return { label: 'Fair', width: '50%', color: 'bg-[#F59E0B]' };
  if (score === 3) return { label: 'Good', width: '75%', color: 'bg-[#10B981]' };
  return { label: 'Strong', width: '100%', color: 'bg-[#047857]' };
}

export const AdminProfileDrawer: React.FC<{
  user: CustomerUser;
  assignedState: string;
  portalScope?: ProfileDrawerScope;
  onNavigate: (key: string) => void;
  onLogout: () => void;
  onClose: () => void;
}> = ({ user, assignedState, portalScope = 'admin', onNavigate, onLogout, onClose }) => {
  const qc = useQueryClient();
  const setSession = useAuthStore((s) => s.setSession);
  const meta = ROLE_META[portalScope];

  const [activeTab, setActiveTab] = useState<SettingsTab>('personal');
  const [fullName, setFullName] = useState(user.name);
  const [email, setEmail] = useState(user.email ?? '');
  const [phone, setPhone] = useState((user.phone ?? '').replace(/\D/g, '').slice(-10));
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Cached live profile fetch so opening the drawer immediately hydrates latest details from DB.
  const { data: meData } = useQuery({
    queryKey: ['auth', 'me', user.id],
    queryFn: () => customerApiClient.get<{ user: AuthUserSummary }>('/auth/me'),
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });

  useEffect(() => {
    const live = meData?.user;
    if (!live) return;
    setFullName(live.fullName || user.name);
    setEmail(live.email ?? user.email ?? '');
    setPhone((live.phone ?? user.phone ?? '').replace(/\D/g, '').slice(-10));
  }, [meData, user.name, user.email, user.phone]);

  useEffect(() => {
    setFullName(user.name);
    setEmail(user.email ?? '');
    setPhone((user.phone ?? '').replace(/\D/g, '').slice(-10));
  }, [user.name, user.email, user.phone]);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [prefs, setPrefs] = useState<DisplayPrefs>(() => readPrefs());

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const baseName = meData?.user.fullName ?? user.name;
  const baseEmail = meData?.user.email ?? user.email ?? '';
  const basePhone = (meData?.user.phone ?? user.phone ?? '').replace(/\D/g, '').slice(-10);
  const normalizedPhone = phone.replace(/\D/g, '').slice(-10);
  const isDirtyProfile =
    fullName.trim() !== baseName.trim() ||
    email.trim().toLowerCase() !== baseEmail.trim().toLowerCase() ||
    normalizedPhone !== basePhone;
  const assignedStatesList =
    user.assignedStates && user.assignedStates.length > 0 ? user.assignedStates : [assignedState];
  const pwStrength = passwordStrength(newPassword);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();
    if (trimmedName.length < 2) {
      setProfileMsg({ type: 'err', text: 'Name must be at least 2 characters.' });
      return;
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setProfileMsg({ type: 'err', text: 'Enter a valid email address.' });
      return;
    }
    if (phone.trim() && !/^[6-9]\d{9}$/.test(normalizedPhone)) {
      setProfileMsg({ type: 'err', text: 'Enter a valid 10-digit Indian mobile number.' });
      return;
    }

    setSavingProfile(true);
    try {
      const res = await customerApiClient.patch<{ user: AuthUserSummary }>('/auth/me', {
        fullName: trimmedName,
        email: trimmedEmail || undefined,
        phone: normalizedPhone || undefined,
      });
      setSession({
        ...user,
        name: res.user.fullName,
        email: res.user.email ?? user.email,
        phone: res.user.phone ?? user.phone,
      });
      qc.setQueryData(['auth', 'me', user.id], res);
      if (portalScope === 'agent') {
        void qc.invalidateQueries({ queryKey: ['agent-dashboard'] });
        void qc.invalidateQueries({ queryKey: ['agent-profile'] });
      }
      setProfileMsg({ type: 'ok', text: 'Profile updated and saved across your account.' });
      toast.success('Profile updated');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to update profile.';
      setProfileMsg({ type: 'err', text: message });
      toast.error(message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);
    if (!currentPassword) {
      setPasswordMsg({ type: 'err', text: 'Enter your current password.' });
      return;
    }
    if (newPassword.length < 8) {
      setPasswordMsg({ type: 'err', text: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: 'err', text: 'New passwords do not match.' });
      return;
    }

    setSavingPassword(true);
    try {
      await customerApiClient.post('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMsg({ type: 'ok', text: 'Password updated securely.' });
      toast.success('Password updated');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to update password.';
      setPasswordMsg({ type: 'err', text: message });
      toast.error(message);
    } finally {
      setSavingPassword(false);
    }
  };

  const savePrefs = (next: DisplayPrefs) => {
    setPrefs(next);
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      toast.success('Display preferences saved.');
    } catch {
      // ignore storage quota errors
    }
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'personal', label: 'Personal Info', icon: User },
    { id: 'access', label: 'Access & Coverage', icon: MapPin },
    { id: 'security', label: 'Security', icon: KeyRound },
    { id: 'preferences', label: 'Preferences', icon: SlidersHorizontal },
    { id: 'sessions', label: 'Sessions', icon: Monitor },
  ];

  return (
    <div className="flex h-full flex-col bg-[#F8FAFC]">
      {/* Sticky Gradient Header */}
      <div className="border-b border-[#F3DC9A] bg-gradient-to-r from-[#FFFCF2] via-[#FFF9E5] to-[#ECFDF5] px-5 py-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#101828] font-heading text-lg font-extrabold text-[#FDEC00] shadow-md">
              {getInitials(user.name)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate font-heading text-lg font-extrabold text-[#101828]">
                  {user.name}
                </h2>
                <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#047857]">
                  Active
                </span>
              </div>
              <p className="text-xs font-semibold text-[#475467]">{meta.roleBadge}</p>
              <p className="truncate text-[11px] text-[#667085]">
                {user.email || user.phone || 'Authenticated Account'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={meta.closeAriaLabel}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E4E7EC] bg-white text-[#475467] transition hover:bg-[#F2F4F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Horizontal Tabs */}
        <nav aria-label="Account settings tabs" className="mt-4 flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-[#047857] text-white shadow-sm'
                    : 'bg-white/80 text-[#475467] hover:bg-white hover:text-[#101828]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Scrollable Tab Content */}
      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        {activeTab === 'personal' && (
          <form onSubmit={handleSaveName} className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
            <h3 className="text-sm font-extrabold text-[#101828]">Personal Information</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#344054] sm:col-span-2">
                Full Name
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm text-[#101828] focus:border-[#059669] focus:outline-none"
                />
              </label>
              <label className="block text-xs font-semibold text-[#344054]">
                Work Email
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@pathlinehealth.in"
                  className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs text-[#101828] focus:border-[#059669] focus:outline-none"
                />
              </label>
              <label className="block text-xs font-semibold text-[#344054]">
                Registered Mobile
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="10-digit mobile number"
                  className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs text-[#101828] focus:border-[#059669] focus:outline-none"
                />
              </label>
              <div>
                <p className="text-xs font-semibold text-[#344054]">Account Role</p>
                <p className="mt-1 rounded-xl border border-[#F2F4F7] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#101828]">
                  {meta.roleBadge}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#344054]">Administrator ID</p>
                <p className="mt-1 truncate rounded-xl border border-[#F2F4F7] bg-[#F8FAFC] px-3 py-2 font-mono text-[11px] text-[#475467]">
                  {user.id}
                </p>
              </div>
            </div>
            {profileMsg && (
              <p className={`rounded-xl px-3 py-2 text-xs font-medium ${profileMsg.type === 'ok' ? 'bg-[#ECFDF5] text-[#047857]' : 'bg-[#FEF2F2] text-[#DC2626]'}`}>
                {profileMsg.text}
              </p>
            )}
            <div className="flex justify-end gap-2">
              {isDirtyProfile && (
                <button
                  type="button"
                  onClick={() => {
                    setFullName(baseName);
                    setEmail(baseEmail);
                    setPhone(basePhone);
                    setProfileMsg(null);
                  }}
                  className="h-9 rounded-xl border border-[#E4E7EC] px-3.5 text-xs font-semibold text-[#667085]"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={savingProfile || !isDirtyProfile}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#047857] px-4 text-xs font-bold text-white transition hover:bg-[#065F46] disabled:opacity-50"
              >
                {savingProfile && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Changes
              </button>
            </div>
          </form>
        )}

        {activeTab === 'access' && (
          <div className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
            <h3 className="text-sm font-extrabold text-[#101828]">Administrative Access &amp; Coverage</h3>
            <div>
              <p className="text-xs font-semibold text-[#475467]">Assigned States ({assignedStatesList.length})</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {assignedStatesList.map((st) => (
                  <span key={st} className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-xs font-bold text-[#047857]">
                    <MapPin className="h-3.5 w-3.5" /> {st}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-[#667085]">
                Currently active dashboard filter: <strong>{assignedState}</strong>. Territory assignments can only be updated by a Super Admin.
              </p>
            </div>
            <div className="border-t border-[#F2F4F7] pt-3">
              <p className="text-xs font-semibold text-[#475467]">Quick Navigation</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {meta.quickLinks.map((ql) => {
                  const Icon = ql.icon;
                  return (
                    <button
                      key={ql.key}
                      type="button"
                      onClick={() => {
                        onNavigate(ql.key);
                        onClose();
                      }}
                      className="flex items-center gap-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2.5 text-left text-xs font-bold text-[#101828] hover:border-[#059669] hover:bg-[#ECFDF5]"
                    >
                      <Icon className="h-4 w-4 text-[#047857]" />
                      {ql.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'security' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
              <h3 className="text-sm font-extrabold text-[#101828]">Available Login Methods</h3>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <div className="flex items-center gap-2.5 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3 text-xs">
                  <KeyRound className="h-4 w-4 text-[#047857]" />
                  <div>
                    <p className="font-bold text-[#065F46]">Password Login</p>
                    <p className="text-[11px] text-[#047857]">Enabled independently</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3 text-xs">
                  <Smartphone className="h-4 w-4 text-[#1D4ED8]" />
                  <div>
                    <p className="font-bold text-[#1E3A8A]">Mobile OTP Login</p>
                    <p className="text-[11px] text-[#1D4ED8]">Linked to {basePhone || 'Not registered'}</p>
                  </div>
                </div>
              </div>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-3 rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
              <h3 className="text-sm font-extrabold text-[#101828]">Change Password</h3>
              <div className="relative">
                <input
                  type={showCurrent ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3 pr-9 text-sm"
                />
                <button type="button" onClick={() => setShowCurrent((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#667085]">
                  {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <div className="relative">
                <input
                  type={showNew ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 8 chars)"
                  className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3 pr-9 text-sm"
                />
                <button type="button" onClick={() => setShowNew((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#667085]">
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {newPassword && (
                <div className="space-y-1">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E4E7EC]">
                    <div className={`h-full transition-all ${pwStrength.color}`} style={{ width: pwStrength.width }} />
                  </div>
                  <p className="text-[11px] font-semibold text-[#475467]">Strength: {pwStrength.label}</p>
                </div>
              )}
              <div className="relative">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3 pr-9 text-sm"
                />
                <button type="button" onClick={() => setShowConfirm((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#667085]">
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {passwordMsg && (
                <p className={`rounded-xl px-3 py-2 text-xs font-medium ${passwordMsg.type === 'ok' ? 'bg-[#ECFDF5] text-[#047857]' : 'bg-[#FEF2F2] text-[#DC2626]'}`}>
                  {passwordMsg.text}
                </p>
              )}
              <button
                type="submit"
                disabled={savingPassword}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#047857] px-5 text-xs font-bold text-white hover:bg-[#065F46] disabled:opacity-50"
              >
                {savingPassword && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Update Password
              </button>
            </form>
          </div>
        )}

        {activeTab === 'preferences' && (
          <div className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
            <h3 className="text-sm font-extrabold text-[#101828]">Display &amp; Dashboard Preferences</h3>
            <p className="text-[11px] text-[#667085]">Saved locally on this device for your workspace.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#344054]">
                Default Rows Per Page
                <select
                  value={prefs.rowsPerPage}
                  onChange={(e) => savePrefs({ ...prefs, rowsPerPage: Number(e.target.value) as DisplayPrefs['rowsPerPage'] })}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm"
                >
                  <option value={10}>10 rows</option>
                  <option value={25}>25 rows</option>
                  <option value={50}>50 rows</option>
                  <option value={100}>100 rows</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-[#344054]">
                Table Density
                <select
                  value={prefs.density}
                  onChange={(e) => savePrefs({ ...prefs, density: e.target.value as DisplayPrefs['density'] })}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm"
                >
                  <option value="comfortable">Comfortable</option>
                  <option value="compact">Compact</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-[#344054]">
                Date Format
                <select
                  value={prefs.dateFormat}
                  onChange={(e) => savePrefs({ ...prefs, dateFormat: e.target.value as DisplayPrefs['dateFormat'] })}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm"
                >
                  <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                  <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                </select>
              </label>
              <label className="flex items-center gap-2 pt-5 text-xs font-semibold text-[#344054]">
                <input
                  type="checkbox"
                  checked={prefs.autoRefresh}
                  onChange={(e) => savePrefs({ ...prefs, autoRefresh: e.target.checked })}
                  className="accent-[#047857]"
                />
                Auto-refresh dashboard data
              </label>
            </div>
          </div>
        )}

        {activeTab === 'sessions' && (
          <div className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
            <h3 className="text-sm font-extrabold text-[#101828]">Current Active Session</h3>
            <div className="flex items-center gap-3 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3.5 text-xs">
              <ShieldCheck className="h-5 w-5 text-[#047857]" />
              <div>
                <p className="font-bold text-[#065F46]">This browser session is active</p>
                <p className="text-[11px] text-[#047857]">Authenticated as {user.email || user.phone}</p>
              </div>
              <CheckCircle2 className="ml-auto h-4 w-4 text-[#047857]" />
            </div>
            <p className="text-[11px] text-[#667085]">
              For full audit visibility, view recent sign-in logs from the Activity &amp; Audit Logs module.
            </p>
          </div>
        )}
      </div>

      {/* Sticky Footer Logout */}
      <div className="flex items-center justify-between border-t border-[#E4E7EC] bg-white px-5 py-3.5">
        <span className="text-[11px] font-medium text-[#667085]">Pathline {meta.accountLabel}</span>
        <button
          type="button"
          onClick={() => {
            onClose();
            onLogout();
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 text-xs font-bold text-[#DC2626] transition hover:bg-[#FEE2E2]"
        >
          <LogOut className="h-3.5 w-3.5" /> Logout
        </button>
      </div>
    </div>
  );
};
