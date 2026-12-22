import React, { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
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
  ShieldCheck,
  User,
  UserRound,
  X,
} from 'lucide-react';
import type { AuthUserSummary } from '@pathline/shared-types';
import { toast } from 'sonner';
import { customerApiClient } from '../../services/marketplaceService';
import { useAuthStore, type CustomerUser } from '../../stores/authStore';

export type ProfileDrawerScope = 'admin' | 'super-admin' | 'agent';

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
      { key: 'dashboard', label: 'Control Tower Overview', icon: LayoutDashboard },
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

  const [fullName, setFullName] = useState(user.name);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setFullName(user.name);
  }, [user.name]);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    const trimmed = fullName.trim();
    if (trimmed.length < 2) {
      setProfileMsg({ type: 'err', text: 'Name must be at least 2 characters.' });
      return;
    }

    setSavingProfile(true);
    try {
      const res = await customerApiClient.patch<{ user: AuthUserSummary }>('/auth/me', {
        fullName: trimmed,
      });
      setSession({
        ...user,
        name: res.user.fullName,
      });
      if (portalScope === 'agent') {
        void qc.invalidateQueries({ queryKey: ['agent-dashboard'] });
        void qc.invalidateQueries({ queryKey: ['agent-profile'] });
      }
      setProfileMsg({ type: 'ok', text: 'Display name updated.' });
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
      setPasswordMsg({ type: 'err', text: 'Please enter your current password.' });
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
      const res = await customerApiClient.post<{
        changed: boolean;
        accessToken?: string;
        user?: AuthUserSummary;
      }>('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      if (res.user) {
        setSession(
          {
            ...user,
            name: res.user.fullName,
          },
          res.accessToken,
        );
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMsg({ type: 'ok', text: 'Password updated successfully.' });
      toast.success('Password changed');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to change password.';
      setPasswordMsg({ type: 'err', text: message });
      toast.error(message);
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#E4E7EC] px-6 py-5">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#FDE68A] bg-[#FFF8DF] font-heading text-sm font-extrabold text-[#A16207]">
            {getInitials(user.name)}
          </div>
          <div className="min-w-0">
            <h2 className="truncate font-heading text-lg font-extrabold text-[#101828]">
              {user.name}
            </h2>
            <p className="truncate text-xs text-[#667085]">
              {meta.accountLabel}
              {user.email ? ` • ${user.email}` : user.phone ? ` • ${user.phone}` : ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={meta.closeAriaLabel}
          className="rounded-xl border border-[#E4E7EC] p-2 text-[#667085] transition-colors hover:border-[#EAB308] hover:bg-[#FFF8DF] hover:text-[#101828]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
        {/* Account Overview Strip */}
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2] px-4 py-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#101828]">
            <ShieldCheck className="h-4 w-4 text-[#A16207]" />
            {meta.roleBadge}
          </span>
          <span className="text-[#D0D5DD]">•</span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[#475467]">
            <MapPin className="h-3.5 w-3.5 text-[#A16207]" />
            {assignedState}
          </span>
        </div>

        {/* 1. Edit Personal Name */}
        <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF8DF] text-[#A16207]">
              <User className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-heading text-sm font-bold text-[#101828]">Personal Details</h3>
              <p className="text-[11.5px] text-[#667085]">
                Update your display name shown across portal sessions and activity records.
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleSaveName(e)} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="admin-profile-fullname"
                className="mb-1 block text-xs font-semibold text-[#344054]"
              >
                Full Name
              </label>
              <input
                id="admin-profile-fullname"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 text-sm text-[#101828] focus:border-[#EAB308] focus:bg-white focus:outline-none"
              />
            </div>

            {user.email ? (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#344054]">
                  Work Email
                </label>
                <input
                  type="email"
                  disabled
                  value={user.email}
                  className="h-10 w-full cursor-not-allowed rounded-xl border border-[#E4E7EC] bg-[#F2F4F7] px-3 text-sm text-[#667085]"
                />
              </div>
            ) : null}

            {user.phone ? (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#344054]">
                  Registered Mobile
                </label>
                <input
                  type="text"
                  disabled
                  value={user.phone}
                  className="h-10 w-full cursor-not-allowed rounded-xl border border-[#E4E7EC] bg-[#F2F4F7] px-3 text-sm text-[#667085]"
                />
              </div>
            ) : null}

            {profileMsg ? (
              <p
                role="status"
                className={`flex items-center gap-1.5 text-xs font-semibold ${
                  profileMsg.type === 'ok' ? 'text-[#15803D]' : 'text-[#DC2626]'
                }`}
              >
                {profileMsg.type === 'ok' ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
                <span>{profileMsg.text}</span>
              </p>
            ) : null}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingProfile || fullName.trim() === user.name}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FFCC00] px-4 text-xs font-bold text-[#101828] transition hover:bg-[#F5B800] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingProfile ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                <span>{savingProfile ? 'Saving...' : 'Save Name'}</span>
              </button>
            </div>
          </form>
        </section>

        {/* 2. Change Password */}
        <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF8DF] text-[#A16207]">
              <KeyRound className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-heading text-sm font-bold text-[#101828]">Change Password</h3>
              <p className="text-[11.5px] text-[#667085]">
                Use at least 8 characters. Changing your password refreshes active sessions.
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleChangePassword(e)} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="admin-current-password"
                className="mb-1 block text-xs font-semibold text-[#344054]"
              >
                Current Password
              </label>
              <div className="relative">
                <input
                  id="admin-current-password"
                  type={showCurrent ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] pl-3 pr-10 text-sm text-[#101828] focus:border-[#EAB308] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                  onClick={() => setShowCurrent((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#101828]"
                >
                  {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="admin-new-password"
                  className="mb-1 block text-xs font-semibold text-[#344054]"
                >
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="admin-new-password"
                    type={showNew ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] pl-3 pr-10 text-sm text-[#101828] focus:border-[#EAB308] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={showNew ? 'Hide new password' : 'Show new password'}
                    onClick={() => setShowNew((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#101828]"
                  >
                    {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-confirm-password"
                  className="mb-1 block text-xs font-semibold text-[#344054]"
                >
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    id="admin-confirm-password"
                    type={showConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] pl-3 pr-10 text-sm text-[#101828] focus:border-[#EAB308] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    onClick={() => setShowConfirm((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#101828]"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            {passwordMsg ? (
              <p
                role="status"
                className={`flex items-center gap-1.5 text-xs font-semibold ${
                  passwordMsg.type === 'ok' ? 'text-[#15803D]' : 'text-[#DC2626]'
                }`}
              >
                {passwordMsg.type === 'ok' ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
                <span>{passwordMsg.text}</span>
              </p>
            ) : null}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingPassword}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#101828] px-4 text-xs font-bold text-white transition hover:bg-[#1D2939] disabled:opacity-50"
              >
                {savingPassword ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                <span>{savingPassword ? 'Updating...' : 'Update Password'}</span>
              </button>
            </div>
          </form>
        </section>

        {/* 3. Personal Quick Shortcuts */}
        <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-xs">
          <h3 className="font-heading text-sm font-bold text-[#101828]">Quick Account Actions</h3>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {meta.quickLinks.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate(item.key);
                  }}
                  className="flex items-center gap-2.5 rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] px-3.5 py-2.5 text-left text-xs font-semibold text-[#101828] transition hover:border-[#EAB308]"
                >
                  <Icon className="h-4 w-4 shrink-0 text-[#A16207]" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Footer Logout */}
      <div className="flex items-center justify-between border-t border-[#E4E7EC] bg-[#F8FAFC] px-6 py-4">
        <span className="text-xs text-[#667085]">Signed in as {user.name}</span>
        <button
          type="button"
          onClick={() => {
            onClose();
            onLogout();
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2 text-xs font-bold text-[#DC2626] transition hover:bg-[#FEE2E2]"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );
};
