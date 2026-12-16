import React, { useMemo, useState } from 'react';
import { Activity } from 'lucide-react';
import {
  EnterpriseShell,
  NotificationCenter,
  type BreadcrumbItem,
  type NavGroup,
} from '@pathline/shared-ui';
import {
  buildLabNavGroups,
  formatLabStatus,
  LabGlobalSearchDrawer,
  type LabNavBadges,
  type LabNavTab,
} from '@pathline/lab-portal';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLabAuthStore } from '../../stores/labAuthStore';
import { labApi, labClient } from '../../services/labApi';
import { getAuthPortalOrigin } from '../../config/portals';

export type { LabNavTab };

interface LabShellProps {
  activeTab: LabNavTab;
  onTabChange: (tab: LabNavTab) => void;
  title: string;
  badges?: LabNavBadges;
  operationalStatus?: string;
  children: React.ReactNode;
}

export const LabShell: React.FC<LabShellProps> = ({
  activeTab,
  onTabChange,
  title,
  badges,
  operationalStatus = 'ACTIVE',
  children,
}) => {
  const { staff, logout } = useLabAuthStore();
  const qc = useQueryClient();
  const [searchOpen, setSearchOpen] = useState(false);

  const notifQ = useQuery({
    queryKey: ['lab', 'notifications'],
    queryFn: () => labApi.getNotifications(),
    enabled: Boolean(staff),
    refetchInterval: 45_000,
  });

  const markReadMut = useMutation({
    mutationFn: (id: string) => labApi.markNotificationRead(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['lab', 'notifications'] }),
  });

  const markAllReadMut = useMutation({
    mutationFn: () => labApi.markAllNotificationsRead(),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['lab', 'notifications'] }),
  });

  const handleLogout = () => {
    void labClient.post('/auth/logout').catch(() => null);
    logout();
    window.location.href = `${getAuthPortalOrigin()}/login`;
  };

  const navGroups: NavGroup[] = useMemo(
    () => buildLabNavGroups(staff?.role, badges),
    [staff?.role, badges],
  );

  const breadcrumbs: BreadcrumbItem[] = [
    { label: staff?.laboratoryName || 'Pathline Lab', onClick: () => onTabChange('dashboard') },
    { label: title },
  ];

  return (
    <>
      <EnterpriseShell
        portalTitle={staff?.laboratoryName || 'LABORATORY PARTNER'}
        userName={staff?.fullName || 'Laboratory Staff'}
        userRole={formatLabStatus(staff?.role).label}
        navGroups={navGroups}
        activeKey={activeTab}
        onSelectNav={(k) => onTabChange(k as LabNavTab)}
        onLogout={handleLogout}
        onOpenCommandPalette={() => setSearchOpen(true)}
        breadcrumbs={breadcrumbs}
        storageKey="pathline_lab_sidebar_collapsed"
        headerRight={
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F6F8FA] px-2.5 py-1 text-[11px] font-semibold text-[#101828] sm:inline-flex">
              <Activity
                className={`h-3.5 w-3.5 ${
                  operationalStatus === 'ACTIVE' ? 'text-[#16A34A]' : 'text-[#D97706]'
                }`}
              />
              {operationalStatus === 'ACTIVE' ? 'Lab Operational' : 'Lab Paused'}
            </span>
            <NotificationCenter
              items={notifQ.data?.items ?? []}
              unreadCount={notifQ.data?.unreadCount ?? 0}
              onMarkRead={(id) => markReadMut.mutate(id)}
              onMarkAllRead={() => markAllReadMut.mutate()}
            />
          </div>
        }
      >
        {children}
      </EnterpriseShell>

      <LabGlobalSearchDrawer open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
};
