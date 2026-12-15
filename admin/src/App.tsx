import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { Toaster } from 'sonner';
import {
  Activity,
  BarChart3,
  BookOpen,
  Building2,
  Calculator,
  CalendarCheck,
  CreditCard,
  FileText,
  FlaskConical,
  Globe2,
  HelpCircle,
  KeyRound,
  LayoutDashboard,
  MapPin,
  Package,
  PlusCircle,
  Radar,
  Server,
  Settings,
  ShieldAlert,
  TestTube,
  Truck,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import {
  EnterpriseShell,
  NotificationCenter,
  SideDrawer,
  WorkspaceSwitcher,
  type BreadcrumbItem,
  type NavGroup,
} from '@pathline/shared-ui';
import type { PortalAudience } from '@pathline/shared-types';
import { useAdminAuthStore, type AdminUser } from './stores/adminAuthStore';
import {
  AdminAuthCallbackPage,
  AdminLoginPage,
  AdminSsoBootstrapPage,
} from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import {
  AdminBookingsView,
  AdminCatalogueTestsView,
  AdminGenericListView,
  AdminReportsMetadataView,
} from './pages/AdminOperationsPages';
import { SuperAdminDashboardPage } from './pages/SuperAdminDashboardPage';
import {
  SuperAdminAdminsView,
  SuperAdminApprovalsView,
  SuperAdminLocationsFinanceView,
  SuperAdminSystemView,
} from './pages/SuperAdminGovernancePages';
import {
  SuperAdminAgentsNetworkPage,
  SuperAdminAuditLogsSearchPage,
  SuperAdminPlatformSettingsPage,
  SuperAdminReportsQualityPage,
  SuperAdminRolesPermissionsPage,
} from './pages/SuperAdminPlatformPages';
import {
  SuperAdminAnalyticsPage,
  SuperAdminControlTowerPage,
  SuperAdminPayoutsPage,
  SuperAdminPricingSimulatorPage,
  SuperAdminStateDetailPage,
  SuperAdminStatesPage,
} from './pages/SuperAdminStatesControlPages';
import {
  SuperAdminBiAnalyticsPage,
  SuperAdminBookingsWorkspacePage,
  SuperAdminGovernanceDirectoryPage,
  SuperAdminGrievancesPage,
  SuperAdminLiveCommandPage,
  SuperAdminReconciliationPage,
} from './pages/SuperAdminEnterprisePages';
import {
  PaginatedBookingsDirectoryView,
  StateActivityLogsPage,
  StateAgentsManagementView,
  StateAnalyticsPage,
  StateControlTowerPage,
  StateLaboratoryDetailPage,
  StateLabsListView,
  StateSettlementsPage,
  StateSupportTicketsView,
  StateTerritoriesPage,
} from './pages/StateAdminWorkspacePages';
import {
  EscalationsAndExtrasView,
  ManualBookingView,
  PhleboAreaRequestsView,
  PricingSlabsView,
} from './pages/ControlTowerModulesPage';
import { PackageManagementPage } from './pages/PackageManagementPage';
import { SuperAdminCatalogGovernancePage } from './pages/SuperAdminCatalogGovernancePage';
import { CollectionApplicationsPage } from './pages/CollectionApplicationsPage';
import { adminApi, adminClient } from './services/adminApi';
import { superAdminApi, type GlobalSearchResponse } from './services/superAdminApi';
import { formatInr, formatLifecycleStatus } from './utils/formatters';
import { getAuthPortalOrigin } from './config/portals';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } });

const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    label: 'OVERVIEW',
    items: [
      { key: 'dashboard', label: 'State Dashboard', icon: LayoutDashboard },
      { key: 'analytics', label: 'State Analytics', icon: BarChart3 },
      { key: 'control-tower', label: 'State Control Tower', icon: Radar },
    ],
  },
  {
    label: 'NETWORK MANAGEMENT',
    items: [
      { key: 'labs', label: 'Laboratories in State', icon: Building2 },
      { key: 'agents', label: 'Collection Partners', icon: Truck },
      { key: 'collection-applications', label: 'Partner Onboarding', icon: UserCheck },
      { key: 'territories', label: 'Cities & Service PINs', icon: MapPin },
      { key: 'area-requests', label: 'Phlebo Area Requests', icon: MapPin },
    ],
  },
  {
    label: 'DIAGNOSTIC MANAGEMENT',
    items: [
      { key: 'tests', label: 'Pathology Tests', icon: FlaskConical },
      { key: 'packages', label: 'Health Packages', icon: Package },
    ],
  },
  {
    label: 'BOOKING & LOGISTICS',
    items: [
      { key: 'bookings', label: 'State Bookings', icon: CalendarCheck },
      { key: 'bookings-directory', label: 'Paginated Directory', icon: CalendarCheck },
      { key: 'book-order', label: 'Manual Booking', icon: PlusCircle },
      { key: 'samples', label: 'Samples & Custody', icon: TestTube },
      { key: 'reports', label: 'Medical Reports', icon: FileText },
    ],
  },
  {
    label: 'FINANCE',
    items: [
      { key: 'settlements', label: 'State Settlements', icon: Wallet },
      { key: 'finance', label: 'Transactions', icon: CreditCard },
    ],
  },
  {
    label: 'SUPPORT & COMPLIANCE',
    items: [
      { key: 'support', label: 'Support Tickets', icon: HelpCircle },
      { key: 'escalations', label: 'Escalations', icon: ShieldAlert },
      { key: 'activity-logs', label: 'My Activity Logs', icon: Activity },
    ],
  },
  {
    label: 'ACCOUNT',
    items: [{ key: 'troubleshooting', label: 'Troubleshooting Guide', icon: BookOpen }],
  },
];

function buildSuperAdminNavGroups(counts?: {
  escalations?: number;
  approvals?: number;
  grievances?: number;
  settlements?: number;
}): NavGroup[] {
  return [
    {
      label: 'OVERVIEW',
      items: [
        { key: 'super-admin/dashboard', label: 'Executive Dashboard', icon: LayoutDashboard },
        {
          key: 'super/control-tower',
          label: 'Live SLA Control Tower',
          icon: Radar,
          badge: counts?.escalations && counts.escalations > 0 ? counts.escalations : undefined,
        },
        { key: 'super-admin/bi', label: 'Business Analytics', icon: BarChart3 },
      ],
    },
    {
      label: 'NETWORK & GOVERNANCE',
      items: [
        { key: 'super/states', label: 'States & Territories', icon: Globe2 },
        { key: 'super/admins', label: 'State Administrators', icon: Users },
        { key: 'super-admin/labs', label: 'Laboratory Network', icon: Building2 },
        { key: 'super/agents', label: 'Collection Agents', icon: Truck },
        {
          key: 'super/approvals',
          label: 'Lab Approvals',
          icon: UserCheck,
          badge: counts?.approvals && counts.approvals > 0 ? counts.approvals : undefined,
        },
      ],
    },
    {
      label: 'OPERATIONS',
      items: [
        { key: 'super-admin/bookings', label: 'All Bookings', icon: CalendarCheck },
        { key: 'super/reports-quality', label: 'Reports & Quality', icon: FileText },
        {
          key: 'super-admin/grievances',
          label: 'Patient Grievances',
          icon: HelpCircle,
          badge: counts?.grievances && counts.grievances > 0 ? counts.grievances : undefined,
        },
      ],
    },
    {
      label: 'FINANCE',
      items: [
        { key: 'super/payouts', label: 'Revenue & Finance', icon: Calculator },
        {
          key: 'super-admin/reconciliation',
          label: 'Settlements & Refunds',
          icon: CreditCard,
          badge: counts?.settlements && counts.settlements > 0 ? counts.settlements : undefined,
        },
      ],
    },
    {
      label: 'PLATFORM MANAGEMENT',
      items: [
        { key: 'super/roles', label: 'Roles & Permissions', icon: KeyRound },
        { key: 'super/audit-logs', label: 'Audit Logs', icon: ShieldAlert },
        { key: 'super-admin/system-health', label: 'System Health', icon: Server },
        { key: 'super/settings', label: 'Platform Settings', icon: Settings },
      ],
    },
  ];
}

function UnifiedAdminShellLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const { user, accessToken, selectedStateFilter, setSession, setRegionFilter, logout } = useAdminAuthStore();
  const [restoringSession, setRestoringSession] = useState(!accessToken);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [saCmdResults, setSaCmdResults] = useState<GlobalSearchResponse | null>(null);
  const [cmdResults, setCmdResults] = useState<{
    bookings: Array<{ _id: string; bookingNumber: string; customerName: string; status: string }>;
    labs: Array<{ _id: string; name: string; city: string }>;
    tests: Array<{ _id: string; code: string; name: string }>;
  } | null>(null);

  const isSuperAdmin = user?.portalScope === 'super-admin';

  const { data: notifData } = useQuery({
    queryKey: ['portal-notifications', user?.id],
    queryFn: () => adminApi.getNotifications(),
    enabled: Boolean(accessToken && user),
    refetchInterval: 30_000,
  });

  const { data: statesList = [] } = useQuery({
    queryKey: ['super-admin', 'states-nav'],
    queryFn: () => superAdminApi.getStates(),
    enabled: Boolean(accessToken && isSuperAdmin),
  });

  const { data: saSummaryBadges } = useQuery({
    queryKey: ['super-admin', 'sidebar-badges'],
    queryFn: async () => {
      const [dash, tower, grievances] = await Promise.all([
        superAdminApi.getDashboard().catch(() => null),
        superAdminApi.getControlTower().catch(() => null),
        superAdminApi.getGrievances().catch(() => null),
      ]);
      return {
        escalations: tower?.openEscalations.length ?? 0,
        approvals:
          (dash?.kpis.pendingLabApprovals ?? 0) + (dash?.kpis.pendingAgentApprovals ?? 0),
        grievances: grievances?.summary.openTickets ?? 0,
        settlements: 0,
      };
    },
    enabled: Boolean(accessToken && isSuperAdmin),
    refetchInterval: 45_000,
  });

  useEffect(() => {
    if (accessToken && user) {
      setRestoringSession(false);
      return;
    }
    let active = true;
    void adminClient
      .post<{ accessToken: string; user: AdminUser }>('/auth/refresh')
      .then((res) => {
        if (!active) return;
        if (['admin', 'super-admin'].includes(res.user.portalScope)) {
          setSession(res.accessToken, res.user);
        }
      })
      .catch(() => null)
      .finally(() => {
        if (active) setRestoringSession(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken, setSession, user]);

  if (restoringSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFCF2] text-xs font-semibold text-[#667085]">
        Restoring Pathline administrative session...
      </div>
    );
  }

  if (!accessToken || !user) {
    return <Navigate to="/login" replace />;
  }

  const navGroups = isSuperAdmin
    ? buildSuperAdminNavGroups(saSummaryBadges)
    : ADMIN_NAV_GROUPS;
  const adminBasePath = `/admin/${user.id}`;
  const adminRelativePath = !isSuperAdmin && location.pathname.startsWith('/admin/')
    ? location.pathname.replace(/^\/admin\/[^/]+\/?/, '')
    : location.pathname.replace(/^\//, '');
  const activeKey = isSuperAdmin
    ? location.pathname === '/super-admin/dashboard' || location.pathname === '/super/dashboard'
      ? 'super-admin/dashboard'
      : location.pathname.startsWith('/super/states/')
        ? 'super/states'
        : location.pathname.startsWith('/labs/')
          ? 'labs'
          : location.pathname.replace(/^\//, '') || 'super-admin/dashboard'
    : adminRelativePath.startsWith('labs/')
      ? 'labs'
      : adminRelativePath || 'dashboard';

  const navigateByKey = (key: string) => {
    if (isSuperAdmin) {
      navigate(`/${key.replace(/^\//, '')}`);
      return;
    }
    const cleanKey = key.replace(/^\//, '');
    navigate(`${adminBasePath}/${cleanKey}`);
  };

  const assignedPrimaryState = user.assignedStates[0] ?? 'Unassigned State';
  const regionBadge = isSuperAdmin
    ? 'Global Control Tower'
    : `State: ${assignedPrimaryState}${user.assignedCities.length ? ` · ${user.assignedCities.join(', ')}` : ''}`;

  const breadcrumbs: BreadcrumbItem[] = [
    {
      label: isSuperAdmin ? 'Super Admin' : `State Admin (${assignedPrimaryState})`,
      onClick: () => navigate(isSuperAdmin ? '/super-admin/dashboard' : `${adminBasePath}/dashboard`),
    },
    {
      label: activeKey
        .split('/')
        .map((seg) => seg.replace(/-/g, ' '))
        .map((seg) => seg.charAt(0).toUpperCase() + seg.slice(1))
        .join(' / '),
    },
  ];

  const handleGlobalSearch = async (val: string) => {
    setCmdQuery(val);
    if (val.trim().length < 2) {
      setCmdResults(null);
      setSaCmdResults(null);
      return;
    }
    if (isSuperAdmin) {
      const saRes = await superAdminApi.globalSearch(val.trim()).catch(() => null);
      setSaCmdResults(saRes);
      return;
    }
    const res = await adminApi.globalSearch(val.trim());
    setCmdResults(res);
  };

  return (
    <>
      <EnterpriseShell
        portalTitle={isSuperAdmin ? 'SUPER ADMIN' : `STATE ADMIN · ${assignedPrimaryState.toUpperCase()}`}
        userName={user.fullName}
        userRole={regionBadge}
        navGroups={navGroups}
        activeKey={activeKey}
        onSelectNav={navigateByKey}
        breadcrumbs={breadcrumbs}
        storageKey={isSuperAdmin ? 'pathline_sa_sidebar' : 'pathline_state_sidebar'}
        onLogout={() => {
          void adminClient.post('/auth/logout').catch(() => null);
          logout();
          window.location.href = `${getAuthPortalOrigin()}/login`;
        }}
        onOpenCommandPalette={() => setCmdOpen(true)}
        headerRight={
          <div className="flex items-center gap-2">
            <NotificationCenter
              items={notifData?.items ?? []}
              unreadCount={notifData?.unreadCount ?? 0}
              onMarkRead={(id) => {
                void adminApi.markNotificationRead(id).then(() => {
                  void qc.invalidateQueries({ queryKey: ['portal-notifications'] });
                });
              }}
              onMarkAllRead={() => {
                void adminApi.markAllNotificationsRead().then(() => {
                  void qc.invalidateQueries({ queryKey: ['portal-notifications'] });
                });
              }}
            />
            {user.portalScopes && user.portalScopes.length > 1 ? (
              <WorkspaceSwitcher
                activeScope={user.portalScope}
                availableScopes={user.portalScopes}
                onSwitch={(scope: PortalAudience) => {
                  void adminClient
                    .post<{ accessToken: string; user: AdminUser }>('/auth/switch-workspace', {
                      portalScope: scope,
                    })
                    .then((res) => {
                      if (['admin', 'super-admin'].includes(res.user.portalScope)) {
                        setSession(res.accessToken, res.user);
                        navigate(
                          res.user.portalScope === 'super-admin'
                            ? '/super-admin/dashboard'
                            : `/admin/${res.user.id}/dashboard`,
                        );
                      } else {
                        window.location.href = `${getAuthPortalOrigin()}/login`;
                      }
                    });
                }}
              />
            ) : null}
            {isSuperAdmin ? (
              <select
                value={selectedStateFilter}
                onChange={(e) => {
                  setRegionFilter(e.target.value, 'ALL');
                  void qc.invalidateQueries({ queryKey: ['admin'] });
                  void qc.invalidateQueries({ queryKey: ['super-admin'] });
                }}
                aria-label="Filter by state"
                className="h-9 rounded-xl border border-[#E4E7EC] bg-[#FFF9E5] px-2.5 text-xs font-semibold text-[#101828]"
              >
                <option value="ALL">All States ({statesList.length})</option>
                {statesList.map((st) => (
                  <option key={st.code} value={st.name}>
                    {st.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="hidden rounded-xl border border-[#FDE68A] bg-[#FFF9E5] px-3 py-1.5 text-xs font-bold text-[#A16207] sm:inline-block">
                {regionBadge}
              </span>
            )}
            <button
              type="button"
              onClick={() => navigateByKey('book-order')}
              className="hidden rounded-xl bg-[#FFCC00] px-3 py-1.5 text-xs font-bold text-[#101828] hover:bg-[#F5B800] md:inline-block"
            >
              + Book Order
            </button>
          </div>
        }
      >
        <Routes>
          {/* Parameterized State Admin Routes: /admin/:adminId/* */}
          <Route
            path="/admin/:adminId/dashboard"
            element={<AdminDashboardPage onNavigate={navigateByKey} />}
          />
          <Route path="/admin/:adminId/analytics" element={<StateAnalyticsPage />} />
          <Route path="/admin/:adminId/control-tower" element={<StateControlTowerPage />} />
          <Route path="/admin/:adminId/territories" element={<StateTerritoriesPage />} />
          <Route path="/admin/:adminId/labs" element={<StateLabsListView />} />
          <Route path="/admin/:adminId/labs/:id" element={<StateLaboratoryDetailPage />} />
          <Route path="/admin/:adminId/agents" element={<StateAgentsManagementView />} />
          <Route path="/admin/:adminId/bookings" element={<AdminBookingsView />} />
          <Route path="/admin/:adminId/bookings-directory" element={<PaginatedBookingsDirectoryView />} />
          <Route path="/admin/:adminId/book-order" element={<ManualBookingView />} />
          <Route path="/admin/:adminId/collection-applications" element={<CollectionApplicationsPage />} />
          <Route path="/admin/:adminId/area-requests" element={<PhleboAreaRequestsView />} />
          <Route path="/admin/:adminId/samples" element={<AdminGenericListView section="samples" />} />
          <Route path="/admin/:adminId/tests" element={<AdminCatalogueTestsView />} />
          <Route path="/admin/:adminId/packages" element={<PackageManagementPage />} />
          <Route path="/admin/:adminId/pricing-slabs" element={<PricingSlabsView />} />
          <Route path="/admin/:adminId/reports" element={<AdminReportsMetadataView />} />
          <Route path="/admin/:adminId/settlements" element={<StateSettlementsPage />} />
          <Route path="/admin/:adminId/finance" element={<AdminGenericListView section="finance" />} />
          <Route path="/admin/:adminId/support" element={<StateSupportTicketsView />} />
          <Route path="/admin/:adminId/activity-logs" element={<StateActivityLogsPage />} />
          <Route
            path="/admin/:adminId/escalations"
            element={<EscalationsAndExtrasView mode="escalations" />}
          />
          <Route
            path="/admin/:adminId/troubleshooting"
            element={<EscalationsAndExtrasView mode="troubleshooting" />}
          />
          <Route path="/admin/:adminId/rewards" element={<EscalationsAndExtrasView mode="rewards" />} />

          <Route
            path="/dashboard"
            element={
              isSuperAdmin ? (
                <Navigate to="/super-admin/dashboard" replace />
              ) : (
                <Navigate to={`${adminBasePath}/dashboard`} replace />
              )
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              isSuperAdmin ? (
                <AdminDashboardPage onNavigate={navigateByKey} />
              ) : (
                <Navigate to={`${adminBasePath}/dashboard`} replace />
              )
            }
          />
          <Route path="/analytics" element={<StateAnalyticsPage />} />
          <Route path="/control-tower" element={<StateControlTowerPage />} />
          <Route path="/territories" element={<StateTerritoriesPage />} />
          <Route path="/labs" element={<StateLabsListView />} />
          <Route path="/labs/:id" element={<StateLaboratoryDetailPage />} />
          <Route path="/agents" element={<StateAgentsManagementView />} />
          <Route path="/bookings" element={<AdminBookingsView />} />
          <Route path="/bookings-directory" element={<PaginatedBookingsDirectoryView />} />
          <Route path="/book-order" element={<ManualBookingView />} />
          <Route path="/collection-applications" element={<CollectionApplicationsPage />} />
          <Route path="/area-requests" element={<PhleboAreaRequestsView />} />
          <Route path="/samples" element={<AdminGenericListView section="samples" />} />
          <Route path="/tests" element={<AdminCatalogueTestsView />} />
          <Route path="/packages" element={<PackageManagementPage />} />
          <Route path="/pricing-slabs" element={<PricingSlabsView />} />
          <Route path="/reports" element={<AdminReportsMetadataView />} />
          <Route path="/settlements" element={<StateSettlementsPage />} />
          <Route path="/finance" element={<AdminGenericListView section="finance" />} />
          <Route path="/support" element={<StateSupportTicketsView />} />
          <Route path="/activity-logs" element={<StateActivityLogsPage />} />
          <Route
            path="/escalations"
            element={<EscalationsAndExtrasView mode="escalations" />}
          />
          <Route
            path="/troubleshooting"
            element={<EscalationsAndExtrasView mode="troubleshooting" />}
          />
          <Route path="/rewards" element={<EscalationsAndExtrasView mode="rewards" />} />

          {/* Super Admin Routes — restricted strictly by portalScope === 'super-admin' */}
          <Route
            path="/super/dashboard"
            element={
              isSuperAdmin ? (
                <Navigate to="/super-admin/dashboard" replace />
              ) : (
                <Navigate to={`${adminBasePath}/dashboard`} replace />
              )
            }
          />
          <Route
            path="/super-admin/dashboard"
            element={
              isSuperAdmin ? (
                <SuperAdminDashboardPage onNavigate={navigateByKey} />
              ) : (
                <Navigate to={`${adminBasePath}/dashboard`} replace />
              )
            }
          />
          <Route
            path="/super-admin/live"
            element={isSuperAdmin ? <SuperAdminLiveCommandPage /> : <Navigate to={`${adminBasePath}/dashboard`} replace />}
          />
          <Route
            path="/super-admin/bi"
            element={isSuperAdmin ? <SuperAdminBiAnalyticsPage /> : <Navigate to={`${adminBasePath}/dashboard`} replace />}
          />
          <Route
            path="/super-admin/bookings"
            element={isSuperAdmin ? <SuperAdminBookingsWorkspacePage /> : <Navigate to={`${adminBasePath}/dashboard`} replace />}
          />
          <Route
            path="/super-admin/reconciliation"
            element={isSuperAdmin ? <SuperAdminReconciliationPage /> : <Navigate to={`${adminBasePath}/dashboard`} replace />}
          />
          <Route
            path="/super-admin/refunds"
            element={isSuperAdmin ? <SuperAdminReconciliationPage /> : <Navigate to={`${adminBasePath}/dashboard`} replace />}
          />
          <Route
            path="/super-admin/grievances"
            element={isSuperAdmin ? <SuperAdminGrievancesPage /> : <Navigate to={`${adminBasePath}/dashboard`} replace />}
          />
          <Route
            path="/super-admin/labs"
            element={isSuperAdmin ? <SuperAdminGovernanceDirectoryPage mode="labs" /> : <Navigate to={`${adminBasePath}/dashboard`} replace />}
          />
          <Route
            path="/super-admin/security"
            element={isSuperAdmin ? <SuperAdminGovernanceDirectoryPage mode="security" /> : <Navigate to={`${adminBasePath}/dashboard`} replace />}
          />
          <Route
            path="/super-admin/system-health"
            element={isSuperAdmin ? <SuperAdminGovernanceDirectoryPage mode="health" /> : <Navigate to={`${adminBasePath}/dashboard`} replace />}
          />
          <Route
            path="/super-admin/reports-center"
            element={isSuperAdmin ? <SuperAdminGovernanceDirectoryPage mode="reports" /> : <Navigate to={`${adminBasePath}/dashboard`} replace />}
          />
          <Route
            path="/super/analytics"
            element={isSuperAdmin ? <SuperAdminAnalyticsPage /> : <Navigate to="/admin/dashboard" replace />}
          />
          <Route
            path="/super/control-tower"
            element={isSuperAdmin ? <SuperAdminControlTowerPage /> : <Navigate to="/admin/dashboard" replace />}
          />
          <Route
            path="/super/states"
            element={isSuperAdmin ? <SuperAdminStatesPage /> : <Navigate to="/admin/dashboard" replace />}
          />
          <Route
            path="/super/states/:code"
            element={isSuperAdmin ? <SuperAdminStateDetailPage /> : <Navigate to="/admin/dashboard" replace />}
          />
          <Route
            path="/super/pricing-simulator"
            element={isSuperAdmin ? <SuperAdminPricingSimulatorPage /> : <Navigate to="/admin/dashboard" replace />}
          />
          <Route
            path="/super/payouts"
            element={isSuperAdmin ? <SuperAdminPayoutsPage /> : <Navigate to="/admin/dashboard" replace />}
          />
          <Route
            path="/super/catalog-governance"
            element={
              isSuperAdmin ? (
                <SuperAdminCatalogGovernancePage />
              ) : (
                <Navigate to="/dashboard" replace />
              )
            }
          />
          <Route
            path="/super/admins"
            element={isSuperAdmin ? <SuperAdminAdminsView /> : <Navigate to="/dashboard" replace />}
          />
          <Route
            path="/super/approvals"
            element={
              isSuperAdmin ? <SuperAdminApprovalsView /> : <Navigate to="/dashboard" replace />
            }
          />
          <Route
            path="/super/locations"
            element={
              isSuperAdmin ? (
                <SuperAdminLocationsFinanceView tab="locations" />
              ) : (
                <Navigate to="/dashboard" replace />
              )
            }
          />
          <Route
            path="/super/finance"
            element={
              isSuperAdmin ? (
                <SuperAdminLocationsFinanceView tab="finance" />
              ) : (
                <Navigate to="/dashboard" replace />
              )
            }
          />
          <Route
            path="/super/audit-logs"
            element={
              isSuperAdmin ? (
                <SuperAdminAuditLogsSearchPage />
              ) : (
                <Navigate to="/dashboard" replace />
              )
            }
          />
          <Route
            path="/super/agents"
            element={isSuperAdmin ? <SuperAdminAgentsNetworkPage /> : <Navigate to={`${adminBasePath}/dashboard`} replace />}
          />
          <Route
            path="/super/reports-quality"
            element={isSuperAdmin ? <SuperAdminReportsQualityPage /> : <Navigate to={`${adminBasePath}/dashboard`} replace />}
          />
          <Route
            path="/super/roles"
            element={isSuperAdmin ? <SuperAdminRolesPermissionsPage /> : <Navigate to={`${adminBasePath}/dashboard`} replace />}
          />
          <Route
            path="/super/settings"
            element={isSuperAdmin ? <SuperAdminPlatformSettingsPage /> : <Navigate to={`${adminBasePath}/dashboard`} replace />}
          />
          <Route
            path="/super/feature-flags"
            element={
              isSuperAdmin ? (
                <SuperAdminSystemView mode="flags" />
              ) : (
                <Navigate to="/dashboard" replace />
              )
            }
          />
          <Route
            path="/super/system-health"
            element={
              isSuperAdmin ? (
                <SuperAdminSystemView mode="health" />
              ) : (
                <Navigate to="/dashboard" replace />
              )
            }
          />

          <Route
            path="*"
            element={
              <Navigate
                to={isSuperAdmin ? '/super-admin/dashboard' : `${adminBasePath}/dashboard`}
                replace
              />
            }
          />
        </Routes>
      </EnterpriseShell>

      <SideDrawer
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        title="Global Operations Search (Ctrl + K)"
      >
        <input
          type="search"
          autoFocus
          value={cmdQuery}
          onChange={(e) => void handleGlobalSearch(e.target.value)}
          placeholder={
            isSuperAdmin
              ? 'Search bookings, labs, states, admins, agents, tickets, settlements...'
              : 'Search booking #, customer, lab, or test code...'
          }
          className="h-11 w-full rounded-xl border border-[#E4E7EC] px-3.5 text-sm focus:border-[#FFCC00] focus:outline-none"
        />
        {isSuperAdmin && saCmdResults ? (
          <div className="mt-4 space-y-2.5 text-xs">
            {saCmdResults.bookings.map((b) => (
              <button
                key={b._id}
                type="button"
                onClick={() => {
                  setCmdOpen(false);
                  navigate('/super-admin/bookings');
                }}
                className="flex w-full justify-between rounded-lg border border-[#E4E7EC] p-2.5 hover:bg-[#FFF9E5]"
              >
                <strong>
                  Booking {b.bookingNumber} • {b.city}, {b.state} ({b.customerPhoneMasked})
                </strong>
                <span>{formatLifecycleStatus(b.status).label}</span>
              </button>
            ))}
            {saCmdResults.labs.map((l) => (
              <button
                key={l._id}
                type="button"
                onClick={() => {
                  setCmdOpen(false);
                  navigate('/super-admin/labs');
                }}
                className="flex w-full justify-between rounded-lg border border-[#E4E7EC] p-2.5 hover:bg-[#FFF9E5]"
              >
                <strong>Lab: {l.name}</strong>
                <span>{l.city}, {l.state}</span>
              </button>
            ))}
            {saCmdResults.states.map((st) => (
              <button
                key={st.code}
                type="button"
                onClick={() => {
                  setCmdOpen(false);
                  navigate(`/super/states/${st.code}`);
                }}
                className="flex w-full justify-between rounded-lg border border-[#E4E7EC] p-2.5 hover:bg-[#FFF9E5]"
              >
                <strong>State: {st.name} ({st.code})</strong>
                <span>{formatLifecycleStatus(st.operationalStatus).label}</span>
              </button>
            ))}
            {saCmdResults.agents.map((ag) => (
              <button
                key={ag._id}
                type="button"
                onClick={() => {
                  setCmdOpen(false);
                  navigate('/super/agents');
                }}
                className="flex w-full justify-between rounded-lg border border-[#E4E7EC] p-2.5 hover:bg-[#FFF9E5]"
              >
                <strong>Agent: {ag.fullName}</strong>
                <span>{ag.city} • {formatLifecycleStatus(ag.availability).label}</span>
              </button>
            ))}
            {saCmdResults.admins.map((ad) => (
              <button
                key={ad._id}
                type="button"
                onClick={() => {
                  setCmdOpen(false);
                  navigate('/super/admins');
                }}
                className="flex w-full justify-between rounded-lg border border-[#E4E7EC] p-2.5 hover:bg-[#FFF9E5]"
              >
                <strong>Admin: {ad.fullName}</strong>
                <span>{ad.email}</span>
              </button>
            ))}
            {saCmdResults.tickets.map((t) => (
              <button
                key={t._id}
                type="button"
                onClick={() => {
                  setCmdOpen(false);
                  navigate('/super-admin/grievances');
                }}
                className="flex w-full justify-between rounded-lg border border-[#E4E7EC] p-2.5 hover:bg-[#FFF9E5]"
              >
                <strong>Ticket {t.ticketNumber}: {t.subject}</strong>
                <span>{formatLifecycleStatus(t.status).label}</span>
              </button>
            ))}
            {saCmdResults.settlements.map((s) => (
              <button
                key={s._id}
                type="button"
                onClick={() => {
                  setCmdOpen(false);
                  navigate('/super-admin/reconciliation');
                }}
                className="flex w-full justify-between rounded-lg border border-[#E4E7EC] p-2.5 hover:bg-[#FFF9E5]"
              >
                <strong>Settlement {s.settlementRef}: {s.laboratoryName}</strong>
                <span>{formatInr(s.netPayablePaise)}</span>
              </button>
            ))}
          </div>
        ) : cmdResults ? (
          <div className="mt-4 space-y-3 text-xs">
            {cmdResults.bookings.map((b) => (
              <button
                key={b._id}
                type="button"
                onClick={() => {
                  setCmdOpen(false);
                  navigate('/bookings');
                }}
                className="flex w-full justify-between rounded-lg border border-[#E4E7EC] p-2.5 hover:bg-[#FFF9E5]"
              >
                <strong>
                  {b.bookingNumber} — {b.customerName}
                </strong>
                <span>{b.status}</span>
              </button>
            ))}
            {cmdResults.labs.map((l) => (
              <button
                key={l._id}
                type="button"
                onClick={() => {
                  setCmdOpen(false);
                  navigate(`/labs/${l._id}`);
                }}
                className="flex w-full justify-between rounded-lg border border-[#E4E7EC] p-2.5 hover:bg-[#FFF9E5]"
              >
                <strong>{l.name}</strong>
                <span>{l.city}</span>
              </button>
            ))}
            {cmdResults.tests.map((t) => (
              <button
                key={t._id}
                type="button"
                onClick={() => {
                  setCmdOpen(false);
                  navigate('/tests');
                }}
                className="flex w-full justify-between rounded-lg border border-[#E4E7EC] p-2.5 hover:bg-[#FFF9E5]"
              >
                <strong>
                  {t.code} — {t.name}
                </strong>
                <span>Test</span>
              </button>
            ))}
          </div>
        ) : null}
      </SideDrawer>
    </>
  );
}

export function App() {
  useEffect(() => {
    const socketUrl = (import.meta.env.VITE_API_BASE_URL || 'https://pathlinebackend.vercel.app/api/v1').replace(
      /\/api\/v1\/?$/,
      '',
    );
    if (socketUrl.includes('.vercel.app')) return undefined;
    const socket = io(socketUrl, { withCredentials: true });
    socket.on('booking:updated', () => {
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      void queryClient.invalidateQueries({ queryKey: ['super-admin'] });
    });
    socket.on('catalog:updated', () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tests'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'packages'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
      void queryClient.invalidateQueries({ queryKey: ['sa', 'settings'] });
    });
    socket.on('location:updated', () => {
      void queryClient.invalidateQueries({ queryKey: ['sa', 'cities'] });
    });
    return () => {
      socket.disconnect();
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <Toaster position="top-right" richColors />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<AdminLoginPage />} />
          <Route path="/auth/sso" element={<AdminSsoBootstrapPage />} />
          <Route path="/auth/callback" element={<AdminAuthCallbackPage />} />
          <Route path="/*" element={<UnifiedAdminShellLayout />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
