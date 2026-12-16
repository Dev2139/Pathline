import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  FileCheck2,
  FileSpreadsheet,
  FlaskConical,
  HelpCircle,
  IndianRupee,
  LayoutDashboard,
  ListTodo,
  Microscope,
  Package,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  EnterpriseBadge,
  EnterpriseShell,
  NotificationCenter,
  SideDrawer,
  type BreadcrumbItem,
  type NavGroup,
} from '@pathline/shared-ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLabAuthStore } from '../../stores/labAuthStore';
import { labApi, labClient, type LabGlobalSearchResponse } from '../../services/labApi';
import { getAuthPortalOrigin } from '../../config/portals';
import {
  canRoleAccessLabSection,
  canRoleViewFinance,
  formatInr,
  formatLabStatus,
} from '../../utils/labFormatters';

export type LabNavTab =
  | 'dashboard'
  | 'worklist'
  | 'bookings'
  | 'samples'
  | 'processing'
  | 'results'
  | 'approvals'
  | 'published'
  | 'quality'
  | 'sla'
  | 'analytics'
  | 'settlements'
  | 'catalogue'
  | 'team'
  | 'profile'
  | 'grievances'
  | 'settings';

interface LabShellProps {
  activeTab: LabNavTab;
  onTabChange: (tab: LabNavTab) => void;
  title: string;
  badges?: {
    bookings?: number;
    samples?: number;
    approvals?: number;
    sla?: number;
    quality?: number;
  };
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
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<LabGlobalSearchResponse | null>(null);
  const [searching, setSearching] = useState(false);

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

  const handleSearch = async (val: string) => {
    setSearchQuery(val);
    if (val.trim().length < 2) {
      setSearchResults(null);
      return;
    }
    setSearching(true);
    try {
      const res = await labApi.globalSearch(val.trim());
      setSearchResults(res);
    } catch {
      setSearchResults(null);
    } finally {
      setSearching(false);
    }
  };

  const handleLogout = () => {
    void labClient.post('/auth/logout').catch(() => null);
    logout();
    window.location.href = `${getAuthPortalOrigin()}/login`;
  };

  const navGroups: NavGroup[] = useMemo(() => {
    const role = staff?.role;
    const groups: NavGroup[] = [
      {
        label: 'OVERVIEW',
        items: [
          { key: 'dashboard', label: 'Lab Overview', icon: LayoutDashboard },
          { key: 'worklist', label: 'Live Worklist', icon: ListTodo },
        ],
      },
      {
        label: 'LABORATORY OPERATIONS',
        items: [
          ...(canRoleAccessLabSection(role, 'bookings')
            ? [{ key: 'bookings', label: 'Incoming Bookings', icon: ClipboardList, badge: badges?.bookings || undefined }]
            : []),
          ...(canRoleAccessLabSection(role, 'samples')
            ? [{ key: 'samples', label: 'Sample Management', icon: FlaskConical, badge: badges?.samples || undefined }]
            : []),
          ...(canRoleAccessLabSection(role, 'processing')
            ? [{ key: 'processing', label: 'Test Processing', icon: Microscope }]
            : []),
          ...(canRoleAccessLabSection(role, 'results')
            ? [{ key: 'results', label: 'Result Entry', icon: FileSpreadsheet }]
            : []),
          ...(canRoleAccessLabSection(role, 'approvals')
            ? [{ key: 'approvals', label: 'Report Approvals', icon: ClipboardCheck, badge: badges?.approvals || undefined }]
            : []),
          { key: 'published', label: 'Published Reports', icon: FileCheck2 },
        ],
      },
      {
        label: 'QUALITY & PERFORMANCE',
        items: [
          { key: 'quality', label: 'Quality Control', icon: ShieldCheck, badge: badges?.quality || undefined },
          { key: 'sla', label: 'SLA & Escalations', icon: Clock, badge: badges?.sla || undefined },
          { key: 'analytics', label: 'Lab Analytics', icon: BarChart3 },
        ],
      },
      ...(canRoleViewFinance(role)
        ? [
            {
              label: 'FINANCE',
              items: [{ key: 'settlements', label: 'Earnings & Settlements', icon: IndianRupee }],
            },
          ]
        : []),
      {
        label: 'LAB MANAGEMENT',
        items: [
          { key: 'catalogue', label: 'Test Catalogue', icon: Package },
          ...(canRoleAccessLabSection(role, 'team')
            ? [{ key: 'team', label: 'Laboratory Team', icon: Users }]
            : []),
          { key: 'profile', label: 'Lab Profile', icon: Building2 },
          { key: 'grievances', label: 'Support & Grievances', icon: HelpCircle },
          ...(canRoleAccessLabSection(role, 'settings')
            ? [{ key: 'settings', label: 'Settings', icon: Settings }]
            : []),
        ],
      },
    ];
    return groups;
  }, [staff?.role, badges]);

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

      <SideDrawer
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Laboratory Global Search (Ctrl + K)"
      >
        <div className="space-y-4 text-xs">
          <input
            type="search"
            autoFocus
            value={searchQuery}
            onChange={(e) => void handleSearch(e.target.value)}
            placeholder="Search booking #, sample barcode, report #, patient or test..."
            className="h-11 w-full rounded-xl border border-[#E5E7EB] px-3.5 text-sm outline-none focus:border-[#FFCC00]"
          />
          {searching ? <p className="text-[#667085]">Searching records for {staff?.laboratoryName}...</p> : null}
          {searchResults ? (
            <div className="space-y-3">
              {searchResults.bookings.map((b) => (
                <button
                  key={b._id}
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    onTabChange('bookings');
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-[#E5E7EB] p-3 text-left hover:border-[#FFCC00] hover:bg-[#FFFBEB]"
                >
                  <div>
                    <p className="font-bold text-[#101828]">Booking #{b.bookingNumber}</p>
                    <p className="text-[#667085]">{b.patientName} • {b.appointmentDate}</p>
                  </div>
                  <EnterpriseBadge tone="info">{formatLabStatus(b.status).label}</EnterpriseBadge>
                </button>
              ))}
              {searchResults.samples.map((s) => (
                <button
                  key={s._id}
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    onTabChange('samples');
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-[#E5E7EB] p-3 text-left hover:border-[#FFCC00] hover:bg-[#FFFBEB]"
                >
                  <div>
                    <p className="font-bold text-[#101828]">Sample {s.sampleCode}</p>
                    <p className="text-[#667085]">{s.sampleType} • Booking #{s.bookingNumber}</p>
                  </div>
                  <EnterpriseBadge tone="warning">{formatLabStatus(s.status).label}</EnterpriseBadge>
                </button>
              ))}
              {searchResults.reports.map((r) => (
                <button
                  key={r._id}
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    onTabChange(r.status === 'PUBLISHED' ? 'published' : 'approvals');
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-[#E5E7EB] p-3 text-left hover:border-[#FFCC00] hover:bg-[#FFFBEB]"
                >
                  <div>
                    <p className="font-bold text-[#101828]">
                      Report {r.reportNumber} (v{r.version})
                    </p>
                    <p className="text-[#667085]">{r.testName} • #{r.bookingNumber}</p>
                  </div>
                  <EnterpriseBadge tone={r.status === 'PUBLISHED' ? 'success' : 'yellow'}>
                    {formatLabStatus(r.status).label}
                  </EnterpriseBadge>
                </button>
              ))}
              {searchResults.tests.map((t) => (
                <button
                  key={t._id}
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    onTabChange('catalogue');
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-[#E5E7EB] p-3 text-left hover:border-[#FFCC00] hover:bg-[#FFFBEB]"
                >
                  <div>
                    <p className="font-bold text-[#101828]">{t.name}</p>
                    <p className="text-[#667085]">{t.code} • {t.sampleType}</p>
                  </div>
                  <strong className="text-[#101828]">{formatInr(t.pricePaise)}</strong>
                </button>
              ))}
              {searchResults.bookings.length === 0 &&
              searchResults.samples.length === 0 &&
              searchResults.reports.length === 0 &&
              searchResults.tests.length === 0 ? (
                <div className="flex items-center gap-2 rounded-xl border border-[#E5E7EB] p-4 text-[#667085]">
                  <ShieldAlert className="h-4 w-4 text-[#D97706]" />
                  No matching records found within {staff?.laboratoryName}.
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </SideDrawer>
    </>
  );
};
