import React, { useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Building2,
  CalendarCheck,
  Download,
  Globe2,
  IndianRupee,
  LayoutDashboard,
  MapPin,
  Radar,
  ShieldAlert,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Button,
  EnterpriseBadge,
  EnterpriseShell,
  KpiCard,
  NotificationCenter,
  SideDrawer,
  WorkspaceSwitcher,
  type BreadcrumbItem,
  type NavGroup,
} from '@pathline/shared-ui';
import {
  buildLabNavGroups,
  createLabApi,
  formatLabStatus,
  LAB_TAB_TITLES,
  LabGlobalSearchDrawer,
  LabPortalProvider,
  LabPortalWorkspace,
  pathToLabTab,
  type LabStaffSummary,
} from '@pathline/lab-portal';
import { resolveDashboardPath, type PortalAudience } from '@pathline/shared-types';
import { toast } from 'sonner';
import { useAuthStore } from '../stores/authStore';
import { customerApiClient, marketplaceService } from '../services/marketplaceService';
import { getPortalOrigin } from '../config/portals';

function formatInr(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round((paise || 0) / 100));
}

interface SuperAdminDashPayload {
  kpis: {
    totalBookings: number;
    completedBookings: number;
    grossBookingValuePaise: number;
    netPlatformRevenuePaise: number;
    activeLabs: number;
    pendingLabApprovals: number;
    activeAgents: number;
    pendingAgentApprovals: number;
    serviceableCities: number;
    serviceablePincodes: number;
  };
  recentAudit: Array<{ _id: string; actorEmail: string; action: string; summary: string; result: string }>;
}

interface StateRow {
  name: string;
  code: string;
  operationalStatus: string;
  activeCities: number;
  serviceablePincodes: number;
  activeLabs: number;
  activeAgents: number;
  totalBookings: number;
  revenuePaise: number;
  slaCompliancePct: number;
  openEscalations: number;
  assignedStateAdmins: Array<{ id: string; fullName: string; email: string }>;
}

interface BookingRow {
  _id: string;
  bookingNumber: string;
  patientName: string;
  state: string;
  city: string;
  pincode: string;
  laboratoryName: string;
  assignedAgentName?: string;
  status: string;
  totalPaise: number;
}

interface ControlTowerPayload {
  unassignedBookings: BookingRow[];
  failedCollections: BookingRow[];
  openEscalations: Array<{
    _id: string;
    escalationCode: string;
    bookingNumber: string;
    state: string;
    city: string;
    category: string;
    priority: string;
    description: string;
    status: string;
  }>;
}

interface StateAdminDashPayload {
  kpis: {
    totalBookings: number;
    pendingAssignments: number;
    activeCollections: number;
    inTransit: number;
    completedBookings: number;
    pendingReports: number;
    activeLabs: number;
    onlineAgents: number;
    slaBreachCount: number;
    authorizedRevenuePaise: number;
  };
  recentBookings: BookingRow[];
}

export const RoleWorkspacePortal: React.FC<{
  expectedScope: 'super-admin' | 'admin' | 'agent' | 'laboratory';
}> = ({ expectedScope }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams<{ id?: string }>();
  const qc = useQueryClient();
  const { isAuthenticated, user, accessToken, setSession, logout } = useAuthStore();

  const [stateDrawerOpen, setStateDrawerOpen] = useState(false);
  const [labSearchOpen, setLabSearchOpen] = useState(false);
  const [newStateForm, setNewStateForm] = useState({ name: '', code: '', slaAcceptanceMinutes: '10' });
  const [resolveTarget, setResolveTarget] = useState<{ id: string; code: string } | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');

  const { data: notifData } = useQuery({
    queryKey: ['workspace-notifications', user?.id],
    queryFn: () =>
      customerApiClient.get<{
        items: Array<{ _id: string; title: string; message: string; isRead: boolean; createdAt: string }>;
        unreadCount: number;
      }>('/notifications'),
    enabled: Boolean(isAuthenticated && accessToken),
    refetchInterval: 30_000,
  });

  const activeScope = user?.portalScope ?? 'customer';
  const entityId =
    expectedScope === 'laboratory'
      ? (user?.laboratoryId ?? user?.id ?? '')
      : expectedScope === 'agent'
        ? (user?.collectionAgentId ?? user?.id ?? '')
        : (user?.id ?? '');

  const normalizedSection = useMemo(() => {
    const clean = location.pathname.replace(/\/+$/, '');
    if (expectedScope === 'super-admin') {
      const rest = clean.replace(/^\/super-admin\/?/, '');
      return rest || 'dashboard';
    }
    const prefixRegex = new RegExp(`^/${expectedScope}/(?:[^/]+/)?`);
    const rest = clean.replace(prefixRegex, '');
    return rest || 'dashboard';
  }, [expectedScope, location.pathname]);

  // Queries for Super Admin
  const saDashQ = useQuery({
    queryKey: ['sa-ws', 'dashboard'],
    queryFn: () => customerApiClient.get<SuperAdminDashPayload>('/super-admin/dashboard'),
    enabled: Boolean(isAuthenticated && activeScope === 'super-admin' && expectedScope === 'super-admin'),
  });
  const saOverviewQ = useQuery({
    queryKey: ['sa-ws', 'overview'],
    queryFn: () =>
      customerApiClient.get<{
        kpis: {
          grossBookingValuePaise: number;
          netPlatformRevenuePaise: number;
          totalBookings: number;
          completedBookings: number;
          slaCompliancePct: number;
          activeStates: number;
          activeCities: number;
          serviceablePincodes: number;
        };
      }>('/super-admin/command-center/overview?preset=all'),
    enabled: Boolean(isAuthenticated && activeScope === 'super-admin' && expectedScope === 'super-admin'),
  });
  const saStatesQ = useQuery({
    queryKey: ['sa-ws', 'states'],
    queryFn: () => customerApiClient.get<StateRow[]>('/super-admin/states'),
    enabled: Boolean(isAuthenticated && activeScope === 'super-admin' && expectedScope === 'super-admin'),
  });
  const saTowerQ = useQuery({
    queryKey: ['sa-ws', 'control-tower'],
    queryFn: () => customerApiClient.get<ControlTowerPayload>('/super-admin/control-tower'),
    enabled: Boolean(isAuthenticated && activeScope === 'super-admin' && expectedScope === 'super-admin'),
  });
  const saAdminsQ = useQuery({
    queryKey: ['sa-ws', 'admins'],
    queryFn: () =>
      customerApiClient.get<Array<{ _id: string; fullName: string; email: string; role: string; assignedStates: string[]; status: string }>>(
        '/super-admin/admins',
      ),
    enabled: Boolean(isAuthenticated && activeScope === 'super-admin' && expectedScope === 'super-admin' && normalizedSection === 'admins'),
  });
  const saBookingsQ = useQuery({
    queryKey: ['sa-ws', 'bookings'],
    queryFn: () =>
      customerApiClient.get<{ items: BookingRow[]; pagination: { total: number } }>('/super-admin/bookings/paginated?limit=30'),
    enabled: Boolean(isAuthenticated && activeScope === 'super-admin' && expectedScope === 'super-admin' && normalizedSection === 'bookings'),
  });

  // Queries for State Admin
  const adminDashQ = useQuery({
    queryKey: ['admin-ws', 'dashboard', entityId],
    queryFn: () => customerApiClient.get<StateAdminDashPayload>('/admin/dashboard'),
    enabled: Boolean(isAuthenticated && activeScope === 'admin' && expectedScope === 'admin'),
  });
  const adminTerritoriesQ = useQuery({
    queryKey: ['admin-ws', 'territories'],
    queryFn: () =>
      customerApiClient.get<{
        cities: Array<{ _id: string; name: string; district?: string; isActive: boolean }>;
        areas: Array<{ _id: string; pincode: string; locality: string; cityName: string; coveringLabsCount: number; coveringAgentsCount: number }>;
      }>('/admin/territories'),
    enabled: Boolean(isAuthenticated && activeScope === 'admin' && expectedScope === 'admin'),
  });
  const adminLabsQ = useQuery({
    queryKey: ['admin-ws', 'labs'],
    queryFn: () =>
      customerApiClient.get<Array<{ _id: string; name: string; city: string; branchArea: string; verificationStatus: string; reportTurnaroundHours: number }>>(
        '/admin/labs',
      ),
    enabled: Boolean(isAuthenticated && activeScope === 'admin' && expectedScope === 'admin' && normalizedSection === 'labs'),
  });
  const adminAgentsQ = useQuery({
    queryKey: ['admin-ws', 'agents'],
    queryFn: () =>
      customerApiClient.get<Array<{ _id: string; fullName: string; city: string; zone: string; agentType: string; approvalStatus: string; availability: string }>>(
        '/admin/agents',
      ),
    enabled: Boolean(isAuthenticated && activeScope === 'admin' && expectedScope === 'admin' && normalizedSection === 'agents'),
  });
  const adminBookingsQ = useQuery({
    queryKey: ['admin-ws', 'bookings'],
    queryFn: () =>
      customerApiClient.get<{ items: BookingRow[] }>('/admin/bookings/paginated?limit=30'),
    enabled: Boolean(isAuthenticated && activeScope === 'admin' && expectedScope === 'admin' && normalizedSection === 'bookings'),
  });

  // Queries for Collection Agent
  const agentAssignQ = useQuery({
    queryKey: ['agent-ws', 'assignments'],
    queryFn: () =>
      customerApiClient.get<Array<{ _id: string; bookingNumber: string; patientName: string; addressSummary: string; status: string; appointmentSlot: string }>>(
        '/agent/assignments',
      ),
    enabled: Boolean(isAuthenticated && activeScope === 'agent' && expectedScope === 'agent'),
  });

  const labApi = useMemo(
    () =>
      createLabApi(
        customerApiClient,
        () => useAuthStore.getState().accessToken,
        import.meta.env.VITE_API_BASE_URL || '/api/v1',
      ),
    [],
  );

  // Queries for Laboratory
  const labOverviewQ = useQuery({
    queryKey: ['lab', 'overview-badges', entityId],
    queryFn: () => labApi.getOverview({ preset: 'all' }),
    enabled: Boolean(isAuthenticated && activeScope === 'laboratory' && expectedScope === 'laboratory'),
    refetchInterval: 45_000,
  });

  const saveStateMut = useMutation({
    mutationFn: () =>
      customerApiClient.post('/super-admin/states', {
        name: newStateForm.name.trim(),
        code: newStateForm.code.trim().toUpperCase(),
        operationalStatus: 'ACTIVE',
        slaAcceptanceMinutes: Number(newStateForm.slaAcceptanceMinutes) || 10,
      }),
    onSuccess: () => {
      toast.success(`Registered ${newStateForm.name}`);
      setStateDrawerOpen(false);
      setNewStateForm({ name: '', code: '', slaAcceptanceMinutes: '10' });
      void qc.invalidateQueries({ queryKey: ['sa-ws', 'states'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to save state'),
  });

  const sweepMut = useMutation({
    mutationFn: () => customerApiClient.post('/super-admin/sla/sweep', {}),
    onSuccess: () => {
      toast.success('SLA sweep executed');
      void qc.invalidateQueries({ queryKey: ['sa-ws', 'control-tower'] });
    },
  });

  const resolveEscMut = useMutation({
    mutationFn: () =>
      customerApiClient.patch(`/super-admin/escalations/${resolveTarget!.id}/resolve`, {
        resolutionNote: resolutionNote.trim(),
        status: 'RESOLVED',
      }),
    onSuccess: () => {
      setResolveTarget(null);
      setResolutionNote('');
      void qc.invalidateQueries({ queryKey: ['sa-ws', 'control-tower'] });
    },
  });

  if (!isAuthenticated || !user) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }

  // Enforce strict role separation: never render a different role workspace
  if (activeScope === 'customer') {
    return <Navigate to="/account" replace />;
  }

  if (activeScope !== expectedScope) {
    const correctPath = resolveDashboardPath(user.role, activeScope, {
      userId: user.id,
      laboratoryId: user.laboratoryId,
      collectionAgentId: user.collectionAgentId,
    });
    return <Navigate to={correctPath} replace />;
  }

  // Enforce /role/[id]/dashboard canonical structure for multi-instance roles
  if (expectedScope !== 'super-admin' && (!params.id || (entityId && params.id !== entityId))) {
    if (expectedScope === 'laboratory' && entityId) {
      const targetTab = normalizedSection === 'login' ? 'dashboard' : pathToLabTab(normalizedSection);
      return <Navigate to={`/laboratory/${entityId}/${targetTab}`} replace />;
    }
    const canonicalPath = resolveDashboardPath(user.role, activeScope, {
      userId: user.id,
      laboratoryId: user.laboratoryId,
      collectionAgentId: user.collectionAgentId,
    });
    return <Navigate to={canonicalPath} replace />;
  }

  const basePrefix =
    expectedScope === 'super-admin' ? '/super-admin' : `/${expectedScope}/${entityId}`;

  const labTab = pathToLabTab(normalizedSection);
  const labBadges = labOverviewQ.data
    ? {
        bookings: labOverviewQ.data.kpis.liveIncomingBookings,
        samples: labOverviewQ.data.kpis.samplesInProcessing,
        approvals: labOverviewQ.data.kpis.reportsAwaitingApproval,
        sla: labOverviewQ.data.kpis.overdueReportsCount,
        quality: labOverviewQ.data.kpis.criticalUnackCount,
      }
    : undefined;

  const navGroups: NavGroup[] =
    expectedScope === 'super-admin'
      ? [
          {
            label: 'OVERVIEW',
            items: [
              { key: 'dashboard', label: 'Executive Dashboard', icon: LayoutDashboard },
              { key: 'control-tower', label: 'Live SLA Control Tower', icon: Radar },
            ],
          },
          {
            label: 'GOVERNANCE & NETWORK',
            items: [
              { key: 'states', label: 'States & Territories', icon: Globe2 },
              { key: 'admins', label: 'State Admins', icon: Users },
              { key: 'bookings', label: 'All Bookings', icon: CalendarCheck },
            ],
          },
        ]
      : expectedScope === 'admin'
        ? [
            {
              label: 'STATE OPERATIONS',
              items: [
                { key: 'dashboard', label: 'State Dashboard', icon: LayoutDashboard },
                { key: 'territories', label: 'Cities & PINs', icon: MapPin },
                { key: 'labs', label: 'Laboratories', icon: Building2 },
                { key: 'agents', label: 'Collection Partners', icon: Truck },
                { key: 'bookings', label: 'State Bookings', icon: CalendarCheck },
              ],
            },
          ]
        : expectedScope === 'agent'
          ? [
              {
                label: 'FIELD OPERATIONS',
                items: [
                  { key: 'dashboard', label: 'Field Overview', icon: LayoutDashboard },
                  { key: 'assignments', label: 'Assignments', icon: Truck },
                ],
              },
            ]
          : buildLabNavGroups(user.role, labBadges);

  const handleWorkspaceSwitch = async (nextScope: PortalAudience) => {
    try {
      const res = await marketplaceService.switchWorkspace(nextScope);
      setSession(
        {
          id: res.user.portalScope === 'customer' ? (res.user.customerAccountId ?? res.user.id) : res.user.id,
          name: res.user.fullName,
          phone: res.user.phone ?? '',
          email: res.user.email,
          role: res.user.role,
          canonicalRole: res.user.canonicalRole,
          portalScope: res.user.portalScope,
          portalScopes: res.user.portalScopes,
          permissions: res.user.permissions,
          customerAccountId: res.user.customerAccountId,
          laboratoryId: res.user.laboratoryId,
          laboratoryName: res.user.laboratoryName,
          collectionAgentId: res.user.collectionAgentId,
          assignedStates: res.user.assignedStates,
          dashboardPath: res.user.dashboardPath,
        },
        res.accessToken,
      );
      if (res.user.portalScope === 'customer') {
        navigate('/account', { replace: true });
        return;
      }
      const targetOrigin = getPortalOrigin(res.user.portalScope);
      if (targetOrigin !== window.location.origin) {
        const ssoUrl = new URL('/auth/sso', targetOrigin);
        ssoUrl.searchParams.set('next', res.user.dashboardPath);
        window.location.replace(ssoUrl.toString());
        return;
      }
      navigate(res.user.dashboardPath, { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to switch workspace');
    }
  };

  const handleCsvExport = async (path: string, filename: string) => {
    const apiBase = import.meta.env.VITE_API_BASE_URL || '/api/v1';
    const resp = await fetch(`${apiBase}${path}`, {
      credentials: 'include',
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    });
    if (!resp.ok) {
      toast.error('CSV export failed');
      return;
    }
    const blob = await resp.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  const labName =
    labOverviewQ.data?.meta.laboratoryName || user.laboratoryName || 'LABORATORY PARTNER';
  const labOperationalStatus = labOverviewQ.data?.meta.operationalStatus ?? 'ACTIVE';

  const portalSubtitle =
    expectedScope === 'super-admin'
      ? 'SUPER ADMIN'
      : expectedScope === 'admin'
        ? `STATE ADMIN · ${(user.assignedStates?.[0] ?? 'REGION').toUpperCase()}`
        : expectedScope === 'agent'
          ? 'COLLECTION PARTNER'
          : labName;

  const breadcrumbs: BreadcrumbItem[] =
    expectedScope === 'laboratory'
      ? [
          { label: labName, onClick: () => navigate(`${basePrefix}/dashboard`) },
          { label: LAB_TAB_TITLES[labTab] },
        ]
      : [
          { label: portalSubtitle, onClick: () => navigate(`${basePrefix}/dashboard`) },
          { label: normalizedSection.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) },
        ];

  const dedicatedOrigin = getPortalOrigin(expectedScope);
  const labStaff: LabStaffSummary = {
    id: user.id,
    fullName: user.name,
    email: user.email ?? '',
    role: user.role ?? 'LAB_TECHNICIAN',
    laboratoryId: user.laboratoryId,
    laboratoryName: labOverviewQ.data?.meta.laboratoryName ?? user.laboratoryName,
  };

  return (
    <EnterpriseShell
      portalTitle={portalSubtitle}
      userName={user.name}
      userRole={
        expectedScope === 'admin'
          ? `State: ${user.assignedStates?.[0] ?? 'Assigned State'}`
          : expectedScope === 'super-admin'
            ? 'Global Control Tower'
            : expectedScope === 'laboratory'
              ? formatLabStatus(user.role).label
              : user.role ?? expectedScope
      }
      navGroups={navGroups}
      activeKey={expectedScope === 'laboratory' ? labTab : normalizedSection}
      onSelectNav={(key) => navigate(`${basePrefix}/${key}`)}
      onOpenCommandPalette={expectedScope === 'laboratory' ? () => setLabSearchOpen(true) : undefined}
      breadcrumbs={breadcrumbs}
      storageKey={`pathline_ws_${expectedScope}_collapsed`}
      onLogout={() => {
        void marketplaceService.logoutCustomer().finally(() => {
          logout();
          navigate('/login', { replace: true });
        });
      }}
      headerRight={
        <div className="flex items-center gap-2">
          {expectedScope === 'laboratory' ? (
            <span className="hidden items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-[#F6F8FA] px-2.5 py-1 text-[11px] font-semibold text-[#101828] sm:inline-flex">
              <Activity
                className={`h-3.5 w-3.5 ${
                  labOperationalStatus === 'ACTIVE' ? 'text-[#16A34A]' : 'text-[#D97706]'
                }`}
              />
              {labOperationalStatus === 'ACTIVE' ? 'Lab Operational' : 'Lab Paused'}
            </span>
          ) : null}
          <NotificationCenter
            items={notifData?.items ?? []}
            unreadCount={notifData?.unreadCount ?? 0}
            onMarkRead={(id) => {
              void customerApiClient.patch(`/notifications/${id}/read`).then(() => {
                void qc.invalidateQueries({ queryKey: ['workspace-notifications'] });
              });
            }}
            onMarkAllRead={() => {
              void customerApiClient.patch('/notifications/read-all').then(() => {
                void qc.invalidateQueries({ queryKey: ['workspace-notifications'] });
              });
            }}
          />
          {user.portalScopes && user.portalScopes.length > 1 ? (
            <WorkspaceSwitcher
              activeScope={activeScope}
              availableScopes={user.portalScopes}
              onSwitch={(scope) => void handleWorkspaceSwitch(scope)}
            />
          ) : null}
          {dedicatedOrigin !== window.location.origin ? (
            <a
              href={`${dedicatedOrigin}${basePrefix}/dashboard`}
              className="hidden rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] px-3 py-1.5 text-xs font-bold text-[#946200] hover:border-[#FFC700] md:inline-block"
            >
              Open Full Dedicated Portal →
            </a>
          ) : null}
        </div>
      }
    >
      {expectedScope === 'super-admin' ? (
        <div className="space-y-6">
          {normalizedSection === 'dashboard' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
                <div>
                  <span className="inline-flex rounded-full bg-[#FFF4C2] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#A16207]">
                    Company Owner Console
                  </span>
                  <h1 className="mt-1 font-heading text-2xl font-bold text-[#101828]">
                    Super Admin Executive Dashboard
                  </h1>
                  <p className="text-xs text-[#667085]">
                    Pan-India Pathline governance, active state monitoring, SLA compliance, and financial performance.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleCsvExport('/super-admin/export/bookings', 'pathline-bookings.csv')}
                  >
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                    Export Bookings CSV
                  </Button>
                  <Button size="sm" onClick={() => setStateDrawerOpen(true)}>
                    + Register State
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <KpiCard
                  label="Gross Booking Value (GBV)"
                  value={formatInr(saOverviewQ.data?.kpis.grossBookingValuePaise ?? saDashQ.data?.kpis.grossBookingValuePaise ?? 0)}
                  hint={`Net Platform Share ${formatInr(saOverviewQ.data?.kpis.netPlatformRevenuePaise ?? saDashQ.data?.kpis.netPlatformRevenuePaise ?? 0)}`}
                  icon={IndianRupee}
                  tone="success"
                />
                <KpiCard
                  label="Total Bookings"
                  value={saOverviewQ.data?.kpis.totalBookings ?? saDashQ.data?.kpis.totalBookings ?? 0}
                  hint={`${saOverviewQ.data?.kpis.completedBookings ?? saDashQ.data?.kpis.completedBookings ?? 0} completed`}
                  icon={CalendarCheck}
                  tone="yellow"
                />
                <KpiCard
                  label="Active States & Cities"
                  value={`${saOverviewQ.data?.kpis.activeStates ?? (saStatesQ.data ?? []).filter((s) => s.operationalStatus === 'ACTIVE').length} / ${saOverviewQ.data?.kpis.activeCities ?? saDashQ.data?.kpis.serviceableCities ?? 0}`}
                  hint={`${saOverviewQ.data?.kpis.serviceablePincodes ?? saDashQ.data?.kpis.serviceablePincodes ?? 0} serviceable PINs`}
                  icon={Globe2}
                  tone="info"
                />
                <KpiCard
                  label="SLA Compliance & Escalations"
                  value={`${saOverviewQ.data?.kpis.slaCompliancePct ?? 100}%`}
                  hint={`${saTowerQ.data?.openEscalations.length ?? 0} open escalations • ${saDashQ.data?.kpis.pendingLabApprovals ?? 0} pending labs`}
                  icon={ShieldAlert}
                  tone="warning"
                />
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <h2 className="font-heading text-base font-bold text-[#101828]">
                    State Performance & Governance Matrix
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigate(`${basePrefix}/states`)}
                    className="text-xs font-bold text-[#A16207] hover:underline"
                  >
                    Manage All States →
                  </button>
                </div>
                <table className="mt-4 w-full min-w-[700px] text-left text-xs">
                  <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
                    <tr>
                      <th className="py-2 pr-3">State</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">State Admins</th>
                      <th className="py-2 pr-3">Labs / Agents</th>
                      <th className="py-2 pr-3">Bookings</th>
                      <th className="py-2 pr-3">Revenue</th>
                      <th className="py-2">SLA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {(saStatesQ.data ?? []).map((st) => (
                      <tr key={st.code}>
                        <td className="py-2.5 pr-3 font-bold text-[#101828]">
                          {st.name} ({st.code})
                        </td>
                        <td className="py-2.5 pr-3">
                          <EnterpriseBadge tone={st.operationalStatus === 'ACTIVE' ? 'success' : 'warning'}>
                            {st.operationalStatus}
                          </EnterpriseBadge>
                        </td>
                        <td className="py-2.5 pr-3 text-[#475467]">
                          {st.assignedStateAdmins.length
                            ? st.assignedStateAdmins.map((a) => a.fullName).join(', ')
                            : 'Unassigned'}
                        </td>
                        <td className="py-2.5 pr-3">
                          {st.activeLabs} labs • {st.activeAgents} agents
                        </td>
                        <td className="py-2.5 pr-3 font-semibold">{st.totalBookings}</td>
                        <td className="py-2.5 pr-3 font-semibold">{formatInr(st.revenuePaise)}</td>
                        <td className="py-2.5">
                          <EnterpriseBadge tone={st.slaCompliancePct >= 95 ? 'success' : 'warning'}>
                            {st.slaCompliancePct}%
                          </EnterpriseBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}

          {normalizedSection === 'states' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="font-heading text-2xl font-bold text-[#101828]">States & Territories</h1>
                <Button size="sm" onClick={() => setStateDrawerOpen(true)}>
                  + Register State
                </Button>
              </div>
              <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
                    <tr>
                      <th className="py-2 pr-3">State</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Cities / PINs</th>
                      <th className="py-2 pr-3">Bookings</th>
                      <th className="py-2">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {(saStatesQ.data ?? []).map((st) => (
                      <tr key={st.code}>
                        <td className="py-3 pr-3 font-bold">{st.name} ({st.code})</td>
                        <td className="py-3 pr-3">
                          <EnterpriseBadge tone={st.operationalStatus === 'ACTIVE' ? 'success' : 'warning'}>
                            {st.operationalStatus}
                          </EnterpriseBadge>
                        </td>
                        <td className="py-3 pr-3">
                          {st.activeCities} cities • {st.serviceablePincodes} PINs
                        </td>
                        <td className="py-3 pr-3">{st.totalBookings}</td>
                        <td className="py-3">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              void customerApiClient
                                .patch(`/super-admin/states/${encodeURIComponent(st.code)}`, {
                                  operationalStatus: st.operationalStatus === 'ACTIVE' ? 'PAUSED' : 'ACTIVE',
                                })
                                .then(() => qc.invalidateQueries({ queryKey: ['sa-ws', 'states'] }));
                            }}
                          >
                            {st.operationalStatus === 'ACTIVE' ? 'Pause' : 'Activate'}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {normalizedSection === 'control-tower' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="font-heading text-2xl font-bold text-[#101828]">Live SLA Control Tower</h1>
                <Button size="sm" onClick={() => sweepMut.mutate()} disabled={sweepMut.isPending}>
                  {sweepMut.isPending ? 'Scanning...' : 'Run SLA Sweep'}
                </Button>
              </div>
              <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
                    <tr>
                      <th className="py-2 pr-3">Code</th>
                      <th className="py-2 pr-3">Booking</th>
                      <th className="py-2 pr-3">State / City</th>
                      <th className="py-2 pr-3">Description</th>
                      <th className="py-2">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {(saTowerQ.data?.openEscalations ?? []).map((esc) => (
                      <tr key={esc._id}>
                        <td className="py-2.5 pr-3 font-mono font-bold">{esc.escalationCode}</td>
                        <td className="py-2.5 pr-3 font-mono">{esc.bookingNumber}</td>
                        <td className="py-2.5 pr-3">{esc.state} / {esc.city}</td>
                        <td className="py-2.5 pr-3">{esc.description}</td>
                        <td className="py-2.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setResolveTarget({ id: esc._id, code: esc.escalationCode })}
                          >
                            Resolve
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {normalizedSection === 'admins' ? (
            <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5">
              <h1 className="font-heading text-xl font-bold text-[#101828]">State Administrators</h1>
              <table className="mt-4 w-full text-left text-xs">
                <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
                  <tr><th className="py-2 pr-3">Name</th><th className="py-2 pr-3">Email</th><th className="py-2 pr-3">Assigned States</th><th className="py-2">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {(saAdminsQ.data ?? []).map((ad) => (
                    <tr key={ad._id}>
                      <td className="py-2.5 pr-3 font-bold">{ad.fullName}</td>
                      <td className="py-2.5 pr-3">{ad.email}</td>
                      <td className="py-2.5 pr-3">{(ad.assignedStates ?? []).join(', ') || 'Global'}</td>
                      <td className="py-2.5"><EnterpriseBadge tone={ad.status === 'ACTIVE' ? 'success' : 'warning'}>{ad.status}</EnterpriseBadge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {normalizedSection === 'bookings' ? (
            <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5">
              <h1 className="font-heading text-xl font-bold text-[#101828]">Platform Bookings</h1>
              <table className="mt-4 w-full text-left text-xs">
                <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
                  <tr><th className="py-2 pr-3">Booking #</th><th className="py-2 pr-3">Patient</th><th className="py-2 pr-3">Location</th><th className="py-2 pr-3">Status</th><th className="py-2">Amount</th></tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {(saBookingsQ.data?.items ?? []).map((b) => (
                    <tr key={b._id}>
                      <td className="py-2.5 pr-3 font-mono font-bold">{b.bookingNumber}</td>
                      <td className="py-2.5 pr-3">{b.patientName}</td>
                      <td className="py-2.5 pr-3">{b.city}, {b.state}</td>
                      <td className="py-2.5 pr-3"><EnterpriseBadge tone="yellow">{b.status}</EnterpriseBadge></td>
                      <td className="py-2.5 font-semibold">{formatInr(b.totalPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      ) : null}

      {expectedScope === 'admin' ? (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
            <span className="inline-flex rounded-full bg-[#FFF4C2] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#A16207]">
              State Admin Workspace · {user.assignedStates?.[0] ?? 'Assigned State'}
            </span>
            <h1 className="mt-1 font-heading text-2xl font-bold text-[#101828]">
              State Operations Dashboard — {user.assignedStates?.[0] ?? 'Assigned State'}
            </h1>
            <p className="text-xs text-[#667085]">
              Isolated state operations for {user.assignedStates?.[0] ?? 'your assigned territory'} (Admin ID: {entityId}).
            </p>
          </div>

          {normalizedSection === 'dashboard' ? (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <KpiCard label="State Bookings" value={adminDashQ.data?.kpis.totalBookings ?? 0} icon={CalendarCheck} tone="yellow" />
                <KpiCard label="Authorized Revenue" value={formatInr(adminDashQ.data?.kpis.authorizedRevenuePaise ?? 0)} icon={IndianRupee} tone="success" />
                <KpiCard label="Active Labs" value={adminDashQ.data?.kpis.activeLabs ?? 0} icon={Building2} tone="info" />
                <KpiCard label="Online Partners" value={adminDashQ.data?.kpis.onlineAgents ?? 0} icon={Truck} tone="warning" />
              </div>
              <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5">
                <h2 className="font-heading text-base font-bold text-[#101828]">Recent State Bookings</h2>
                <table className="mt-4 w-full text-left text-xs">
                  <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
                    <tr><th className="py-2 pr-3">Booking #</th><th className="py-2 pr-3">City / PIN</th><th className="py-2 pr-3">Laboratory</th><th className="py-2">Status</th></tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {(adminDashQ.data?.recentBookings ?? []).map((b) => (
                      <tr key={b._id}>
                        <td className="py-2.5 pr-3 font-mono font-bold">{b.bookingNumber}</td>
                        <td className="py-2.5 pr-3">{b.city} ({b.pincode})</td>
                        <td className="py-2.5 pr-3">{b.laboratoryName}</td>
                        <td className="py-2.5"><EnterpriseBadge tone="yellow">{b.status}</EnterpriseBadge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}

          {normalizedSection === 'territories' ? (
            <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5">
              <h2 className="font-heading text-base font-bold text-[#101828]">
                Serviceable PIN Codes ({adminTerritoriesQ.data?.areas.length ?? 0})
              </h2>
              <table className="mt-4 w-full text-left text-xs">
                <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
                  <tr><th className="py-2 pr-3">PIN Code</th><th className="py-2 pr-3">Locality</th><th className="py-2 pr-3">City</th><th className="py-2">Coverage</th></tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {(adminTerritoriesQ.data?.areas ?? []).slice(0, 60).map((a) => (
                    <tr key={a._id}>
                      <td className="py-2 pr-3 font-mono font-bold">{a.pincode}</td>
                      <td className="py-2 pr-3">{a.locality}</td>
                      <td className="py-2 pr-3">{a.cityName}</td>
                      <td className="py-2">{a.coveringLabsCount} labs • {a.coveringAgentsCount} agents</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {normalizedSection === 'labs' ? (
            <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5">
              <h2 className="font-heading text-base font-bold text-[#101828]">Laboratories in State</h2>
              <table className="mt-4 w-full text-left text-xs">
                <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
                  <tr><th className="py-2 pr-3">Laboratory</th><th className="py-2 pr-3">City</th><th className="py-2">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {(adminLabsQ.data ?? []).map((l) => (
                    <tr key={l._id}>
                      <td className="py-2.5 pr-3 font-bold">{l.name}</td>
                      <td className="py-2.5 pr-3">{l.city} ({l.branchArea})</td>
                      <td className="py-2.5"><EnterpriseBadge tone="success">{l.verificationStatus}</EnterpriseBadge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {normalizedSection === 'agents' ? (
            <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5">
              <h2 className="font-heading text-base font-bold text-[#101828]">Collection Partners in State</h2>
              <table className="mt-4 w-full text-left text-xs">
                <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
                  <tr><th className="py-2 pr-3">Name</th><th className="py-2 pr-3">City</th><th className="py-2">Availability</th></tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {(adminAgentsQ.data ?? []).map((a) => (
                    <tr key={a._id}>
                      <td className="py-2.5 pr-3 font-bold">{a.fullName}</td>
                      <td className="py-2.5 pr-3">{a.city} ({a.zone})</td>
                      <td className="py-2.5"><EnterpriseBadge tone="info">{a.availability}</EnterpriseBadge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {normalizedSection === 'bookings' ? (
            <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white p-5">
              <h2 className="font-heading text-base font-bold text-[#101828]">State Bookings</h2>
              <table className="mt-4 w-full text-left text-xs">
                <thead className="border-b border-[#E4E7EC] text-[11px] uppercase text-[#667085]">
                  <tr><th className="py-2 pr-3">Booking #</th><th className="py-2 pr-3">Patient</th><th className="py-2 pr-3">City</th><th className="py-2">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {(adminBookingsQ.data?.items ?? []).map((b) => (
                    <tr key={b._id}>
                      <td className="py-2.5 pr-3 font-mono font-bold">{b.bookingNumber}</td>
                      <td className="py-2.5 pr-3">{b.patientName}</td>
                      <td className="py-2.5 pr-3">{b.city}</td>
                      <td className="py-2.5"><EnterpriseBadge tone="yellow">{b.status}</EnterpriseBadge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      ) : null}

      {expectedScope === 'agent' ? (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
            <h1 className="font-heading text-2xl font-bold text-[#101828]">
              Collection Partner Dashboard
            </h1>
            <p className="text-xs text-[#667085]">
              Active doorstep sample collection assignments for Partner ID: {entityId}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <KpiCard label="Assigned Visits" value={(agentAssignQ.data ?? []).length} icon={Truck} tone="yellow" />
            <KpiCard label="Active Collections" value={(agentAssignQ.data ?? []).filter((a) => !['COMPLETED', 'REPORT_PUBLISHED'].includes(a.status)).length} icon={Activity} tone="info" />
            <KpiCard label="Completed Handovers" value={(agentAssignQ.data ?? []).filter((a) => ['SAMPLE_RECEIVED', 'COMPLETED', 'REPORT_PUBLISHED'].includes(a.status)).length} icon={Wallet} tone="success" />
          </div>
        </div>
      ) : null}

      {expectedScope === 'laboratory' ? (
        <LabPortalProvider
          value={{
            api: labApi,
            staff: labStaff,
            onNavigate: (tab) => navigate(`${basePrefix}/${tab}`),
          }}
        >
          <LabPortalWorkspace activeTab={labTab} />
          <LabGlobalSearchDrawer open={labSearchOpen} onClose={() => setLabSearchOpen(false)} />
        </LabPortalProvider>
      ) : null}

      <SideDrawer open={stateDrawerOpen} onClose={() => setStateDrawerOpen(false)} title="Register Operating State">
        <div className="space-y-3 text-xs">
          <input
            placeholder="State Name (e.g., Maharashtra)"
            value={newStateForm.name}
            onChange={(e) => setNewStateForm((f) => ({ ...f, name: e.target.value }))}
            className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
          />
          <input
            placeholder="State Code (e.g., MH)"
            value={newStateForm.code}
            onChange={(e) => setNewStateForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
            className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
          />
          <input
            type="number"
            placeholder="Acceptance SLA (minutes)"
            value={newStateForm.slaAcceptanceMinutes}
            onChange={(e) => setNewStateForm((f) => ({ ...f, slaAcceptanceMinutes: e.target.value }))}
            className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
          />
          <Button
            className="w-full"
            disabled={saveStateMut.isPending || !newStateForm.name.trim() || !newStateForm.code.trim()}
            onClick={() => saveStateMut.mutate()}
          >
            Save State
          </Button>
        </div>
      </SideDrawer>

      <SideDrawer
        open={Boolean(resolveTarget)}
        onClose={() => setResolveTarget(null)}
        title={`Resolve Escalation ${resolveTarget?.code ?? ''}`}
      >
        <div className="space-y-3 text-xs">
          <textarea
            rows={4}
            placeholder="Resolution audit note..."
            value={resolutionNote}
            onChange={(e) => setResolutionNote(e.target.value)}
            className="w-full rounded-xl border border-[#E4E7EC] p-3"
          />
          <Button
            className="w-full"
            disabled={resolveEscMut.isPending || resolutionNote.trim().length < 3}
            onClick={() => resolveEscMut.mutate()}
          >
            Confirm Resolution
          </Button>
        </div>
      </SideDrawer>
    </EnterpriseShell>
  );
};
