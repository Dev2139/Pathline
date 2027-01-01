import {Agreements,ReviewQueue} from '../features/admin/Published';
import {Studio} from '../features/admin/Studio';
import {Oversight} from '../features/admin/Oversight';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  BookOpen,
  CalendarDays,
  CircleHelp,
  CircleUserRound,
  FileText,
  Headset,
  LayoutDashboard,
  PhoneCall,
  PlusCircle,
  Trophy,
  UserRoundPlus,
  Wallet,
} from 'lucide-react';
import {
  EnterpriseShell,
  NotificationCenter,
  WorkspaceSwitcher,
  type BreadcrumbItem,
  type NavGroup,
} from '@pathline/shared-ui';
import {
  ADMIN_NAV_GROUPS,
  AdminGlobalSearchDrawer,
  AdminPortalProvider,
  AdminPortalWorkspace,
  buildSuperAdminNavGroups,
  createAdminApi,
  createSuperAdminApi,
  preloadAllAdminPortalChunks,
  resolveSuperAdminActiveKey,
  type AdminUserSummary,
} from '@pathline/admin-portal';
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
import { agentPortalService, formatInr } from '../services/agentPortalService';
import { getPortalOrigin } from '../config/portals';
import { PATHLINE_LOGO_URL,SuperLogo,SUPER_LOGO } from '../components/common/BrandMark';
import { AdminProfileDrawer } from '../components/admin/AdminProfileDrawer';
import {
  WhatsAppIcon,
  buildAgentSupportLinks,
} from '../components/agent/AgentSupportActions';
import { CollectionAgentPortal } from './CollectionAgentPortal';

export const RoleWorkspacePortal: React.FC<{
  expectedScope: 'super-admin' | 'admin' | 'agent' | 'laboratory';
}> = ({ expectedScope }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams<{ id?: string }>();
  const qc = useQueryClient();
  const { isAuthenticated, user, accessToken, setSession, logout } = useAuthStore();

  const [cmdOpen, setCmdOpen] = useState(false);
  const [agentSupportModalOpen, setAgentSupportModalOpen] = useState(false);
  const [selectedStateFilter, setSelectedStateFilter] = useState('ALL');
  const [selectedCityFilter, setSelectedCityFilter] = useState('ALL');
  const regionFilterRef = useRef({ state: 'ALL', city: 'ALL' });
  regionFilterRef.current = { state: selectedStateFilter, city: selectedCityFilter };

  const apiBase = import.meta.env.VITE_API_BASE_URL || '/api/v1';
  const activeScope = user?.portalScope ?? 'customer';
  const entityId =
    expectedScope === 'laboratory'
      ? (user?.laboratoryId ?? user?.id ?? '')
      : expectedScope === 'agent'
        ? (user?.collectionAgentId ?? user?.id ?? '')
        : (user?.id ?? '');

  const { data: notifData } = useQuery({
    queryKey: ['workspace-notifications', user?.id],
    queryFn: () =>
      customerApiClient.get<{
        items: Array<{ _id: string; title: string; message: string; isRead: boolean; createdAt: string }>;
        unreadCount: number;
      }>('/notifications'),
    enabled: Boolean(isAuthenticated && accessToken && activeScope !== 'agent'),
    staleTime: 25_000,
    refetchInterval: 45_000,
  });

  const agentHeaderDashQ = useQuery({
    queryKey: ['agent-dashboard', `/collection/${entityId}`],
    retry: false,
    queryFn: () => agentPortalService.getDashboard(),
    enabled: Boolean(isAuthenticated && accessToken && activeScope === 'agent' && expectedScope === 'agent'),
    staleTime: 25_000,
  });

  const agentHeaderNotifQ = useQuery({
    queryKey: ['agent-notifications', `/collection/${entityId}`],
    retry: false,
    queryFn: () => agentPortalService.getNotifications(),
    enabled: Boolean(isAuthenticated && accessToken && activeScope === 'agent' && expectedScope === 'agent'),
    staleTime: 25_000,
  });

  const normalizedSection = useMemo(() => {
    const clean = location.pathname.replace(/\/+$/, '');
    if (expectedScope === 'super-admin') {
      return clean.replace(/^\//, '') || 'super-admin/dashboard';
    }
    const urlPrefix = expectedScope === 'agent' ? 'collection' : expectedScope;
    const prefixRegex = new RegExp(`^/${urlPrefix}/(?:[^/]+/)?`, 'i');
    const rest = clean.replace(prefixRegex, '').replace(/^\/+/, '');
    if (expectedScope === 'admin' && ['analytics','control-tower'].includes(rest)) return 'dashboard';
    return rest || 'dashboard';
  }, [expectedScope, location.pathname]);

  const { adminApi, superAdminApi } = useMemo(() => {
    const aApi = createAdminApi({
      client: customerApiClient,
      getToken: () => useAuthStore.getState().accessToken,
      getRegionFilter: () => regionFilterRef.current,
      baseUrl: apiBase,
    });
    const saApi = createSuperAdminApi({
      client: customerApiClient,
      adminApi: aApi,
    });
    return { adminApi: aApi, superAdminApi: saApi };
  }, [apiBase]);

  const statesListQ = useQuery({
    queryKey: ['super-admin', 'states-nav'],
    queryFn: () => superAdminApi.getStates(),
    enabled: Boolean(isAuthenticated && activeScope === 'super-admin' && expectedScope === 'super-admin'),
  });

  const saSummaryBadgesQ = useQuery({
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
    enabled: Boolean(isAuthenticated && activeScope === 'super-admin' && expectedScope === 'super-admin'),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const labApi = useMemo(
    () =>
      createLabApi(
        customerApiClient,
        () => useAuthStore.getState().accessToken,
        apiBase,
      ),
    [apiBase],
  );

  // Queries for Laboratory
  const labOverviewQ = useQuery({
    queryKey: ['lab', 'overview-badges', entityId],
    queryFn: () => labApi.getOverview({ preset: 'all' }),
    enabled: Boolean(isAuthenticated && activeScope === 'laboratory' && expectedScope === 'laboratory'),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  // Single consolidated bootstrap + 0ms sessionStorage hydration: ZERO loading flash on revisit/refresh
  const prefetchedPortalRef = useRef<string>('');
  useEffect(() => {
    if (!isAuthenticated || !accessToken || !user?.id) return;
    if (expectedScope !== 'admin' && expectedScope !== 'super-admin') return;
    if (activeScope !== expectedScope) return;
    const key = `${expectedScope}:${user.id}`;
    if (prefetchedPortalRef.current === key) return;
    prefetchedPortalRef.current = key;

    // Immediately preload all lazy JS chunks for Admin / Staff / Super Admin so switching tabs has zero spinner
    preloadAllAdminPortalChunks(expectedScope);

    const storageKey = `pathline_admin_bootstrap_v1:${user.id}`;
    const dashStorageKey = `pathline_admin_dashboard_v1:${user.id}`;

    const hydrateBundle = (bundle: {
      bookings?: unknown[];
      agents?: unknown[];
      labs?: unknown[];
      reports?: unknown[];
      callbacks?: unknown[];
      categories?: unknown[];
      tests?: unknown[];
      packages?: unknown[];
      supportTickets?: unknown[];
      contactInquiries?: unknown[];
      patients?: unknown[];
      troubleshooting?: unknown[];
      staff?: unknown[];
    }) => {
      const setIfPresent = (queryKey: readonly unknown[], value: unknown) => {
        if (value !== undefined) qc.setQueryData(queryKey, value);
      };
      setIfPresent(['admin', 'bookings', 'directory', 'ALL'], bundle.bookings);
      setIfPresent(['admin', 'bookings', 'awaiting-reports'], bundle.bookings);
      setIfPresent(['admin', 'agents'], bundle.agents);
      setIfPresent(['admin', 'labs'], bundle.labs);
      setIfPresent(['admin', 'labs', user.id, user.assignedStates], bundle.labs);
      setIfPresent(['admin', 'reports'], bundle.reports);
      setIfPresent(['admin', 'callbacks'], bundle.callbacks);
      setIfPresent(['admin', 'categories'], bundle.categories);
      setIfPresent(['admin', 'categories', user.id, user.assignedStates], bundle.categories);
      setIfPresent(['admin', 'tests'], bundle.tests);
      setIfPresent(['admin', 'tests', user.id, user.assignedStates], bundle.tests);
      setIfPresent(['admin', 'packages'], bundle.packages);
      setIfPresent(['admin', 'packages', user.id, user.assignedStates], bundle.packages);
      setIfPresent(['admin', 'support-tickets'], bundle.supportTickets);
      setIfPresent(['admin', 'contact-inquiries'], bundle.contactInquiries);
      setIfPresent(['admin', 'patients', ''], bundle.patients);
      setIfPresent(['admin', 'troubleshooting-all'], bundle.troubleshooting);
      setIfPresent(['admin', 'staff'], bundle.staff);
    };

    // 1. Instant 0ms restore from sessionStorage before network responds
    try {
      const cachedBundle = window.sessionStorage.getItem(storageKey);
      if (cachedBundle) hydrateBundle(JSON.parse(cachedBundle));
      const cachedDash = window.sessionStorage.getItem(dashStorageKey);
      if (cachedDash) {
        qc.setQueryData(['admin', 'dashboard', user.id, 'ALL', 'ALL'], JSON.parse(cachedDash));
      }
    } catch {
      // ignore corrupted session cache
    }

    // 2. Refresh dashboard summary silently & persist
    void adminApi
      .getDashboard()
      .then((dash) => {
        qc.setQueryData(['admin', 'dashboard', user.id, 'ALL', 'ALL'], dash);
        try {
          window.sessionStorage.setItem(dashStorageKey, JSON.stringify(dash));
        } catch {
          // ignore quota errors
        }
      })
      .catch(() => undefined);

    // 3. Single consolidated bootstrap call refreshes ALL sidebar sections at once & persists
    void customerApiClient
      .get<{
        bookings: unknown[];
        agents: unknown[];
        labs: unknown[];
        reports: unknown[];
        callbacks: unknown[];
        categories: unknown[];
        tests: unknown[];
        packages: unknown[];
        supportTickets: unknown[];
        contactInquiries: unknown[];
        patients: unknown[];
      }>('/admin/bootstrap')
      .then((bundle) => {
        if (!bundle) return;
        hydrateBundle(bundle);
        try {
          window.sessionStorage.setItem(storageKey, JSON.stringify(bundle));
        } catch {
          // ignore quota errors
        }
      })
      .catch(() => undefined);

    // 4. Prefetch remaining ERP sections in parallel so clicking any sidebar item is instant
    const prefetchStale = 5 * 60_000;
    void qc.prefetchQuery({
      queryKey: ['admin', 'active-states', user.id, user.assignedStates],
      queryFn: () => adminApi.getActiveStates(),
      staleTime: prefetchStale,
    });
    void qc.prefetchQuery({
      queryKey: ['admin', 'lab-performance', user.id, user.assignedStates],
      queryFn: () => adminApi.getLabPerformance(),
      staleTime: prefetchStale,
    });
    void qc.prefetchQuery({
      queryKey: ['admin', 'territories', user.id, user.assignedStates],
      queryFn: () => adminApi.getTerritories(),
      staleTime: prefetchStale,
    });
    void qc.prefetchQuery({
      queryKey: ['admin', 'territories'],
      queryFn: () => adminApi.getTerritories(),
      staleTime: prefetchStale,
    });
    void qc.prefetchQuery({
      queryKey: ['admin', 'pricing-config'],
      queryFn: () => adminApi.getPricingConfig(),
      staleTime: prefetchStale,
    });
    void qc.prefetchQuery({
      queryKey: ['admin', 'collection-fee-policy'],
      queryFn: () => adminApi.getCollectionFeePolicy(),
      staleTime: prefetchStale,
    });
    void qc.prefetchQuery({
      queryKey: ['admin', 'order-builder-options'],
      queryFn: () => adminApi.getOrderBuilderOptions(),
      staleTime: prefetchStale,
    });
    void qc.prefetchQuery({
      queryKey: ['admin', 'discount-limit'],
      queryFn: () => adminApi.getAdminDiscountLimit(),
      staleTime: prefetchStale,
    });
    void qc.prefetchQuery({
      queryKey: ['admin-support-configs', user.id],
      queryFn: () => customerApiClient.get<unknown[]>('/support-config/admin'),
      staleTime: prefetchStale,
    });
    void qc.prefetchQuery({
      queryKey: ['admin', 'policies'],
      queryFn: () => customerApiClient.get<unknown[]>('/admin/policies'),
      staleTime: prefetchStale,
    });

    if (expectedScope === 'super-admin') {
      void qc.prefetchQuery({
        queryKey: ['super-admin', 'states-nav'],
        queryFn: () => superAdminApi.getStates(),
        staleTime: 5 * 60_000,
      });
    }
  }, [isAuthenticated, accessToken, user?.id, expectedScope, activeScope, adminApi, superAdminApi, qc]);

  // Always refresh allowedSections/staffType from /auth/me so permission changes take effect immediately
  const syncedMeRef = useRef<string>('');
  useEffect(() => {
    if (!isAuthenticated || !accessToken || !user?.id || expectedScope !== 'admin') return;
    if (syncedMeRef.current === user.id) return;
    syncedMeRef.current = user.id;
    void customerApiClient
      .get<{ user?: { allowedSections?: string[]; staffType?: 'LAB_USER' | 'SUPPORT_ADMIN'; role?: string } }>('/auth/me')
      .then((res) => {
        const fresh = res?.user;
        if (!fresh) return;
        const current = useAuthStore.getState().user;
        if (!current) return;
        const prevKey = JSON.stringify(current.allowedSections ?? []);
        const nextKey = JSON.stringify(fresh.allowedSections ?? []);
        if (prevKey !== nextKey || current.staffType !== fresh.staffType || (fresh.role && current.role !== fresh.role)) {
          setSession(
            {
              ...current,
              role: fresh.role ?? current.role,
              staffType: fresh.staffType,
              allowedSections: fresh.allowedSections,
            },
            useAuthStore.getState().accessToken ?? accessToken,
          );
        }
      })
      .catch(() => undefined);
  }, [isAuthenticated, accessToken, user?.id, expectedScope, setSession]);

  const isRestrictedStaff = Boolean(
    user?.staffType ||
      user?.role === 'lab-ops-staff' ||
      user?.role === 'support-admin' ||
      (user?.allowedSections && user.allowedSections.length > 0),
  );

  const allowedSectionSet = useMemo(
    () =>
      new Set(
        (user?.allowedSections ?? [])
          .map((s) => s.trim().toLowerCase())
          .filter((s) => s && s !== 'staff-access'),
      ),
    [user?.allowedSections],
  );

  const filteredAdminNavGroups: NavGroup[] = isRestrictedStaff
    ? ADMIN_NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter(
          (item) => item.key !== 'staff-access' && allowedSectionSet.has(item.key.toLowerCase()),
        ),
      })).filter((group) => group.items.length > 0)
    : ADMIN_NAV_GROUPS;

  const firstAllowedAdminSection = filteredAdminNavGroups[0]?.items[0]?.key ?? 'dashboard';

  // Route guard: if a restricted staff user lands on an unauthorized section, redirect to first allowed section
  useEffect(() => {
    if (!isAuthenticated || !user || activeScope !== expectedScope) return;
    if (expectedScope !== 'admin' || !isRestrictedStaff || !entityId) return;
    if (allowedSectionSet.size === 0) return;
    const currentKey = normalizedSection.toLowerCase();
    if (!allowedSectionSet.has(currentKey)) {
      navigate(`/admin/${entityId}/${firstAllowedAdminSection}`, { replace: true });
    }
  }, [isAuthenticated, user, activeScope, expectedScope, isRestrictedStaff, entityId, normalizedSection, allowedSectionSet, firstAllowedAdminSection, navigate]);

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
    expectedScope === 'super-admin'
      ? '/super-admin'
      : expectedScope === 'agent'
        ? `/collection/${entityId}`
        : `/${expectedScope}/${entityId}`;

  const navigateAdminPortal = (pathOrKey: string) => {
    const raw = pathOrKey.replace(/^\//, '');
    if (expectedScope === 'super-admin') {
      if (raw.startsWith('labs/')) {
        navigate(`/super-admin/${raw}`);
        return;
      }
      if (!raw.startsWith('super/') && !raw.startsWith('super-admin/')) {
        navigate(`/super-admin/${raw}`);
        return;
      }
      navigate(`/${raw}`);
      return;
    }
    if(!window.dispatchEvent(new Event('pathline:admin-navigation',{cancelable:true})))return;
    const cleanAdminSection = raw.replace(/^admin\/[^/]+\//, '');
    navigate(`/admin/${entityId}/${cleanAdminSection}`);
  };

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

  const agentSupportLinks = buildAgentSupportLinks(agentHeaderDashQ.data?.support);

  const openQuickSop = () => {
    const pdfUrl = agentHeaderDashQ.data?.support?.primarySopPdfUrl?.trim();
    if (pdfUrl && /^https?:\/\//i.test(pdfUrl)) {
      window.open(pdfUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    navigate(`${basePrefix}/documents?quickSop=1`);
  };

  const navGroups: NavGroup[] =
    expectedScope === 'super-admin'
      ? buildSuperAdminNavGroups(saSummaryBadgesQ.data)
      : expectedScope === 'admin'
        ? filteredAdminNavGroups
        : expectedScope === 'agent'
          ? [
              {
                label: 'FIELD OPERATIONS',
                items: [
                  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
                  {
                    key: 'assignments',
                    label: 'Patient Queue',
                    icon: CalendarDays,
                    badge: agentHeaderDashQ.data?.summary.pending || undefined,
                  },
                  {
                    key: 'register-order',
                    label: 'Register & Book Order',
                    icon: UserRoundPlus,
                  },
                ],
              },
              {
                label: 'REWARDS & WALLET',
                items: [
                  { key: 'earnings', label: 'Earnings & Payouts', icon: Wallet },
                  ...(agentHeaderDashQ.data?.profile.showAwardsSection === false
                    ? []
                    : [{ key: 'awards', label: 'Awards & 3-Tier Milestones', icon: Trophy }]),
                ],
              },
              {
                label: 'GUIDELINES & ACCOUNT',
                items: [
                  { key: 'documents', label: 'SOP Documents', icon: BookOpen },
                  { key: 'profile', label: 'Profile & Coverage PINs', icon: CircleUserRound },
                ],
              },
              {
                label: 'QUICK RESOURCES',
                items: [
                  { key: 'faq', label: 'FAQ Guide', icon: CircleHelp },
                  {
                    key: 'support',
                    label: 'Live Support Desk',
                    icon: Headset,
                    onClick: () => setAgentSupportModalOpen(true),
                  },
                ],
              },
              {
                label: '24/7 HELPLINES',
                items: [
                  {
                    key: 'call-helpline',
                    label: 'Call Helpline',
                    icon: PhoneCall,
                    href: agentSupportLinks.telHref || undefined,
                  },
                  {
                    key: 'whatsapp-support',
                    label: 'WhatsApp Support',
                    icon: WhatsAppIcon,
                    href: agentSupportLinks.whatsappHref || undefined,
                    target: '_blank',
                    rel: 'noopener noreferrer',
                  },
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
          allowedSections: res.user.allowedSections,
          staffType: res.user.staffType,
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

  const labName =
    labOverviewQ.data?.meta.laboratoryName || user.laboratoryName || 'LABORATORY PARTNER';
  const labOperationalStatus = labOverviewQ.data?.meta.operationalStatus ?? 'ACTIVE';
  const assignedPrimaryState = user.assignedStates?.[0] ?? 'Assigned State';

  const portalSubtitle =
    expectedScope === 'super-admin'
      ? 'SUPER ADMIN'
      : expectedScope === 'admin'
        ? 'STATE ADMIN'
        : expectedScope === 'agent'
          ? 'COLLECTION PARTNER'
          : labName;

  const saActiveKey = resolveSuperAdminActiveKey(location.pathname);

  const breadcrumbs: BreadcrumbItem[] =
    expectedScope === 'laboratory'
      ? [
          { label: labName, onClick: () => navigate(`${basePrefix}/dashboard`) },
          { label: LAB_TAB_TITLES[labTab] },
        ]
      : expectedScope === 'super-admin'
        ? [
            { label: 'Super Admin', onClick: () => navigate('/super-admin/dashboard') },
            {
              label: saActiveKey
                .split('/')
                .map((seg) => seg.replace(/-/g, ' '))
                .map((seg) => seg.charAt(0).toUpperCase() + seg.slice(1))
                .join(' / '),
            },
          ]
        : [
            {
              label: expectedScope === 'admin' ? 'Admin' : portalSubtitle,
              onClick: () => navigate(`${basePrefix}/dashboard`),
            },
            {
              label:
                expectedScope === 'agent'
                  ? ({
                      dashboard: 'Dashboard',
                      assignments: 'Patient Queue',
                      'register-order': 'Register & Book Order',
                      earnings: 'Earnings & Payouts',
                      awards: 'Awards & 3-Tier Milestones',
                      documents: 'SOP Documents',
                      profile: 'Profile & Coverage PINs',
                      faq: 'FAQ Guide',
                      support: 'Live Support Desk',
                      notifications: 'Notifications',
                      history: 'Completed History',
                      routes: 'Route Planner',
                      samples: 'Sample Custody',
                      handover: 'Lab Handover',
                    }[normalizedSection.split('/')[0] ?? 'dashboard'] ?? 'Dashboard')
                  : normalizedSection.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
            },
          ];

  const dedicatedOrigin = getPortalOrigin(expectedScope);

  const adminUserSummary: AdminUserSummary = {
    id: user.id,
    email: user.email ?? '',
    fullName: user.name,
    role: user.role ?? (expectedScope === 'super-admin' ? 'SUPER_ADMIN' : 'STATE_ADMIN'),
    portalScope: expectedScope === 'super-admin' ? 'super-admin' : 'admin',
    portalScopes: user.portalScopes,
    scopeType: expectedScope === 'super-admin' ? 'GLOBAL' : 'REGIONAL',
    assignedStates: user.assignedStates ?? [],
    assignedCities: [],
    assignedPincodes: [],
    permissions: user.permissions ?? (expectedScope === 'super-admin' ? ['*'] : []),
    assignedRegions: user.assignedStates ?? [],
  };

  const labStaff: LabStaffSummary = {
    id: user.id,
    fullName: user.name,
    email: user.email ?? '',
    role: user.role ?? 'LAB_TECHNICIAN',
    laboratoryId: user.laboratoryId,
    laboratoryName: labOverviewQ.data?.meta.laboratoryName ?? user.laboratoryName,
  };

  const isAdminScope = expectedScope === 'super-admin' || expectedScope === 'admin';
  const isModernWorkspaceShell =
    expectedScope === 'admin' || expectedScope === 'super-admin' || expectedScope === 'agent';

  const drawerScope = expectedScope === 'laboratory' ? undefined : expectedScope;
  const drawerLocationBadge =
    expectedScope === 'super-admin'
      ? 'Global Control Tower'
      : expectedScope === 'agent'
        ? agentHeaderDashQ.data?.profile.city && agentHeaderDashQ.data?.profile.state
          ? `${agentHeaderDashQ.data.profile.city}, ${agentHeaderDashQ.data.profile.state}`
          : user.assignedStates?.[0] || 'Field Operations'
        : assignedPrimaryState;
  const profileAriaPrefix =
    expectedScope === 'super-admin'
      ? 'Super Administrator'
      : expectedScope === 'agent'
        ? 'Collection Partner'
        : 'Administrator';

  const handleWorkspaceLogout = () => {
    void marketplaceService
      .logoutCustomer()
      .catch(() => undefined)
      .finally(() => {
        logout();
        navigate('/', { replace: true });
      });
  };

  const shellContent = (
    <EnterpriseShell
      portalTitle={portalSubtitle}
      variant={isModernWorkspaceShell ? 'admin-modern' : 'default'}
      collapsibleSidebar={expectedScope==='super-admin'||!isModernWorkspaceShell}
      showThemeToggle={!isModernWorkspaceShell}
      profilePlacement={isModernWorkspaceShell ? 'header' : 'sidebar'}
      profileLabel={profileAriaPrefix}
      renderProfileDrawer={
        drawerScope
          ? ({ close }) => (
              <AdminProfileDrawer
                user={user}
                assignedState={drawerLocationBadge}
                portalScope={drawerScope}
                onNavigate={(key) => {
                  if (isAdminScope) {
                    navigateAdminPortal(key);
                    return;
                  }
                  navigate(`${basePrefix}/${key}`);
                }}
                onLogout={handleWorkspaceLogout}
                onClose={close}
              />
            )
          : undefined
      }
      brandLogo={
        <Link
          to="/"
          aria-label="Go to Pathline Diagnostics homepage"
          title="Home"
          className="inline-flex cursor-pointer items-center rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FDEC00]"
        >
          {expectedScope==='super-admin'?<SuperLogo/>:
            <img
              src={PATHLINE_LOGO_URL}
              alt="Pathline Diagnostics"
              className={
                isModernWorkspaceShell
                  ? 'h-9 w-auto max-w-[162px] object-contain'
                  : 'h-9 w-auto max-w-[162px] rounded-md bg-white px-1.5 py-0.5 object-contain'
              }
            />
          }
        </Link>
      }
      userName={user.name}
      userRole={
        expectedScope === 'admin'
          ? `State: ${assignedPrimaryState}`
          : expectedScope === 'super-admin'
            ? 'Global Control Tower'
            : expectedScope === 'laboratory'
              ? formatLabStatus(user.role).label
              : user.role ?? expectedScope
      }
      navGroups={navGroups}
      activeKey={
        expectedScope === 'laboratory'
          ? labTab
          : expectedScope === 'super-admin'
            ? saActiveKey
            : expectedScope === 'agent'
              ? normalizedSection.startsWith('assignments/') ||
                ['routes', 'samples', 'handover', 'history'].includes(normalizedSection)
                ? 'assignments'
                : normalizedSection === 'performance'
                  ? 'awards'
                  : normalizedSection
              : normalizedSection.startsWith('catalog/') ? normalizedSection.split('/')[1] ?? 'dashboard' : normalizedSection.startsWith('labs/')
                ? 'labs'
                : normalizedSection
      }
      onSelectNav={(key) => {
        if (isAdminScope) {
          navigateAdminPortal(key);
          return;
        }
        navigate(`${basePrefix}/${key}`);
      }}
      onOpenCommandPalette={
        expectedScope === 'laboratory' || isAdminScope ? () => setCmdOpen(true) : undefined
      }
      headerLeft={
        expectedScope === 'agent' ? (
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold text-[#101828]">
              Welcome, {agentHeaderDashQ.data?.profile.name ?? user.name}
            </p>
            <p className="truncate text-[10px] font-semibold text-[#667085]">
              {agentHeaderDashQ.data?.profile.employeeCode ?? 'AGENT'} •{' '}
              {agentHeaderDashQ.data?.profile.agentType === 'COURIER'
                ? 'Specimen Courier'
                : 'Phlebotomist / Collection Partner'}
            </p>
          </div>
        ) : undefined
      }
      breadcrumbs={
        expectedScope === 'agent' ||
        (expectedScope === 'admin' && location.pathname.endsWith('/dashboard'))
          ? []
          : breadcrumbs
      }
      storageKey={`pathline_ws_${expectedScope}_collapsed`}
      onLogout={handleWorkspaceLogout}
      headerRight={
        <div className="flex flex-wrap items-center gap-2">
          {expectedScope === 'agent' ? (
            <>
              <button
                type="button"
                onClick={() => navigate(`${basePrefix}/register-order`)}
                className="hidden items-center gap-1.5 rounded-xl bg-[#101828] px-3 py-1.5 text-xs font-extrabold text-[#FDEC00] hover:bg-[#1F2937] sm:inline-flex"
              >
                <PlusCircle className="h-3.5 w-3.5" /> Book Test / Package
              </button>
              {agentSupportLinks.telHref ? (
                <a
                  href={agentSupportLinks.telHref}
                  title={`Call Support (${agentSupportLinks.displayPhone})`}
                  className="hidden items-center gap-1 rounded-xl border border-[#E4E7EC] bg-white px-2.5 py-1.5 text-xs font-bold text-[#344054] hover:border-[#FDEC00] lg:inline-flex"
                >
                  <PhoneCall className="h-3.5 w-3.5 text-[#0F766E]" /> Call
                </a>
              ) : null}
              {agentSupportLinks.whatsappHref ? (
                <a
                  href={agentSupportLinks.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="WhatsApp Support"
                  className="hidden items-center gap-1 rounded-xl border border-[#BBF7D0] bg-[#ECFDF5] px-2.5 py-1.5 text-xs font-bold text-[#15803D] hover:bg-[#DCFCE7] lg:inline-flex"
                >
                  <WhatsAppIcon className="h-3.5 w-3.5" /> WhatsApp
                </a>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  const currentAvail = agentHeaderDashQ.data?.profile.availability ?? 'OFFLINE';
                  const nextAvail = currentAvail === 'ONLINE' ? 'OFFLINE' : 'ONLINE';
                  void agentPortalService
                    .setAvailability(nextAvail)
                    .then(() => {
                      toast.success(
                        nextAvail === 'ONLINE'
                          ? 'You are Online & Ready for Pickups'
                          : 'Switched status to Offline',
                      );
                      void qc.invalidateQueries({ queryKey: ['agent-dashboard'] });
                      void qc.invalidateQueries({ queryKey: ['agent-offers'] });
                      void qc.invalidateQueries({ queryKey: ['agent-profile'] });
                    })
                    .catch((err) =>
                      toast.error(err instanceof Error ? err.message : 'Unable to update status'),
                    );
                }}
                title={
                  agentHeaderDashQ.data?.profile.dispatchEligible === false &&
                  agentHeaderDashQ.data?.profile.availability === 'ONLINE'
                    ? 'Dispatch requires approved KYC and qualification'
                    : undefined
                }
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold ${
                  agentHeaderDashQ.data?.profile.availability === 'ONLINE'
                    ? agentHeaderDashQ.data?.profile.dispatchEligible === false
                      ? 'bg-[#FEF3C7] text-[#B45309]'
                      : 'bg-[#DCFCE7] text-[#15803D]'
                    : 'border border-[#E4E7EC] bg-[#F8FAFC] text-[#475467]'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    agentHeaderDashQ.data?.profile.availability === 'ONLINE'
                      ? agentHeaderDashQ.data?.profile.dispatchEligible === false
                        ? 'bg-[#D97706]'
                        : 'bg-[#16A34A]'
                      : 'bg-[#94A3B8]'
                  }`}
                />
                {agentHeaderDashQ.data?.profile.availability === 'ONLINE'
                  ? agentHeaderDashQ.data?.profile.dispatchEligible === false
                    ? 'Online (Ineligible)'
                    : 'Ready for Pickups'
                  : 'Go Online'}
              </button>
              <button
                type="button"
                onClick={() => navigate(`${basePrefix}/earnings`)}
                className="inline-flex items-center gap-1 rounded-xl border border-[#FDE68A] bg-[#FDEC00] px-3 py-1.5 text-xs font-extrabold text-[#101828]"
              >
                <Wallet className="h-3.5 w-3.5" />
                {formatInr(agentHeaderDashQ.data?.profile.walletBalancePaise ?? 0)}
              </button>
              <button
                type="button"
                onClick={() => navigate(`${basePrefix}/documents`)}
                className="hidden items-center gap-1 rounded-xl border border-[#E4E7EC] bg-white px-2.5 py-1.5 text-xs font-bold text-[#344054] hover:border-[#FDEC00] md:inline-flex"
              >
                <BookOpen className="h-3.5 w-3.5 text-[#0F766E]" /> SOP Guide
              </button>
            </>
          ) : null}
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
            items={
              expectedScope === 'agent'
                ? (agentHeaderNotifQ.data ?? []).map((n) => ({
                    _id: n.id,
                    title: n.title,
                    message: n.message,
                    isRead: n.isRead,
                    createdAt: n.timestamp,
                  }))
                : (notifData?.items ?? [])
            }
            unreadCount={
              expectedScope === 'agent'
                ? (agentHeaderNotifQ.data ?? []).filter((n) => !n.isRead).length
                : (notifData?.unreadCount ?? 0)
            }
            onMarkRead={(id) => {
              if (expectedScope === 'agent') {
                void agentPortalService.markNotificationRead(id).then(() => {
                  void qc.invalidateQueries({ queryKey: ['agent-notifications'] });
                });
                return;
              }
              void customerApiClient.patch(`/notifications/${id}/read`).then(() => {
                void qc.invalidateQueries({ queryKey: ['workspace-notifications'] });
              });
            }}
            onMarkAllRead={() => {
              if (expectedScope === 'agent') {
                void agentPortalService.markAllNotificationsRead().then(() => {
                  void qc.invalidateQueries({ queryKey: ['agent-notifications'] });
                });
                return;
              }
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
          {expectedScope === 'super-admin' ? (
            <select
              value={selectedStateFilter}
              onChange={(e) => {
                setSelectedStateFilter(e.target.value);
                setSelectedCityFilter('ALL');
                void qc.invalidateQueries({ queryKey: ['admin'] });
                void qc.invalidateQueries({ queryKey: ['super-admin'] });
              }}
              aria-label="Filter by state"
              className="h-9 rounded-xl border border-[#E4E7EC] bg-[#FFF9E5] px-2.5 text-xs font-semibold text-[#101828]"
            >
              <option value="ALL">All States ({(statesListQ.data ?? []).length})</option>
              {(statesListQ.data ?? []).map((st) => (
                <option key={st.code} value={st.name}>
                  {st.name}
                </option>
              ))}
            </select>
          ) : null}
          {expectedScope === 'admin' ? (
            <span className="hidden rounded-xl border border-[#FDE68A] bg-[#FFF9E5] px-3 py-1.5 text-xs font-bold text-[#A16207] sm:inline-block">
              State: {assignedPrimaryState}
            </span>
          ) : null}
          {isAdminScope ? (
            <>
              {!isRestrictedStaff || allowedSectionSet.has('tests') ? (
                <button
                  type="button"
                  onClick={() => navigateAdminPortal('tests?new=1')}
                  className="hidden items-center gap-1 rounded-xl bg-[#0F766E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0D655E] lg:inline-flex"
                >
                  + Add Test
                </button>
              ) : null}
              {!isRestrictedStaff || allowedSectionSet.has('packages') ? (
                <button
                  type="button"
                  onClick={() => navigateAdminPortal('packages?new=1')}
                  className="hidden items-center gap-1 rounded-xl bg-[#FDEC00] px-3 py-1.5 text-xs font-bold text-[#101828] hover:bg-[#F5B800] md:inline-flex"
                >
                  + Add Package
                </button>
              ) : null}
              {!isRestrictedStaff || allowedSectionSet.has('reports') ? (
                <button
                  type="button"
                  onClick={() => navigateAdminPortal(expectedScope === 'super-admin' ? 'reports-quality' : 'reports')}
                  className="hidden items-center gap-1 rounded-xl border border-[#E4E7EC] bg-white px-2.5 py-1.5 text-xs font-bold text-[#344054] hover:border-[#FDEC00] xl:inline-flex"
                >
                  Reports Vault
                </button>
              ) : null}
              {!isRestrictedStaff || allowedSectionSet.has('book-order') ? (
                <button
                  type="button"
                  onClick={() => navigateAdminPortal('book-order')}
                  className="hidden rounded-xl bg-[#101828] px-3 py-1.5 text-xs font-bold text-[#FDEC00] hover:bg-[#1F2937] sm:inline-block"
                >
                  + Book Order
                </button>
              ) : null}
            </>
          ) : null}
          {dedicatedOrigin !== window.location.origin ? (
            <a
              href={`${dedicatedOrigin}${basePrefix}/dashboard`}
              className="hidden rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] px-3 py-1.5 text-xs font-bold text-[#946200] hover:border-[#FDEC00] md:inline-block"
            >
              Open Full Dedicated Portal →
            </a>
          ) : null}
        </div>
      }
    >
      {expectedScope==='admin' && user.permissions?.includes('legal.approve') && <ReviewQueue/>}
      {expectedScope!=='super-admin' && <Agreements audience={expectedScope==='laboratory'?'lab':expectedScope}/>}
      {expectedScope==='super-admin'&&/^(super-admin|super)\/(website-sliders|studio|policies|training|compliance|media)$/.test(normalizedSection)?
        <Studio key={normalizedSection} section={normalizedSection.split('/')[1]!}/>:
        expectedScope==='super-admin'&&/^(super-admin|super)\/(ledger|monitor|delivery)$/.test(normalizedSection)?
        <Oversight key={normalizedSection} section={normalizedSection.split('/')[1]!}/>:
        isAdminScope ? (
        <AdminPortalWorkspace
          routePath={`${expectedScope === 'super-admin' ? location.pathname : normalizedSection}${location.search}`}
        />
      ) : null}

      {expectedScope === 'agent' ? (
        <CollectionAgentPortal
          basePrefix={basePrefix}
          supportModalOpen={agentSupportModalOpen}
          onOpenSupportModal={() => setAgentSupportModalOpen(true)}
          onCloseSupportModal={() => setAgentSupportModalOpen(false)}
        />
      ) : null}

      {expectedScope === 'laboratory' ? (
        <LabPortalWorkspace activeTab={labTab} />
      ) : null}
    </EnterpriseShell>
  );

  if (expectedScope === 'laboratory') {
    return (
      <LabPortalProvider
        value={{
          api: labApi,
          staff: labStaff,
          onNavigate: (tab) => navigate(`${basePrefix}/${tab}`),
        }}
      >
        {shellContent}
        <LabGlobalSearchDrawer open={cmdOpen} onClose={() => setCmdOpen(false)} />
      </LabPortalProvider>
    );
  }

  if (isAdminScope) {
    return (
      <AdminPortalProvider
        value={{
          brandLogoUrl:expectedScope==='super-admin'?SUPER_LOGO:PATHLINE_LOGO_URL,
          adminApi,
          superAdminApi,
          user: adminUserSummary,
          selectedStateFilter,
          selectedCityFilter,
          setRegionFilter: (s, c) => {
            setSelectedStateFilter(s);
            setSelectedCityFilter(c);
          },
          hasPermission: (perm) => {
            const perms = adminUserSummary.permissions ?? [];
            return perms.includes('*') || perms.includes(perm);
          },
          onNavigate: navigateAdminPortal,
        }}
      >
        {shellContent}
        <AdminGlobalSearchDrawer open={cmdOpen} onClose={() => setCmdOpen(false)} />
      </AdminPortalProvider>
    );
  }

  return shellContent;
};
