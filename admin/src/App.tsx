import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { Toaster } from 'sonner';
import {
  EnterpriseShell,
  NotificationCenter,
  WorkspaceSwitcher,
  type BreadcrumbItem,
} from '@pathline/shared-ui';
import {
  ADMIN_NAV_GROUPS,
  AdminGlobalSearchDrawer,
  AdminPortalProvider,
  AdminPortalWorkspace,
  PATHLINE_LOGO_URL,
  buildSuperAdminNavGroups,
  resolveSuperAdminActiveKey,
} from '@pathline/admin-portal';
import type { PortalAudience } from '@pathline/shared-types';
import { useAdminAuthStore, type AdminUser } from './stores/adminAuthStore';
import {
  AdminAuthCallbackPage,
  AdminLoginPage,
  AdminSsoBootstrapPage,
} from './pages/AdminLoginPage';
import { adminApi, adminClient, superAdminApi } from './services/adminApi';
import { getAuthPortalOrigin } from './config/portals';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } });

function UnifiedAdminShellLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const {
    user,
    accessToken,
    selectedStateFilter,
    selectedCityFilter,
    setSession,
    setRegionFilter,
    hasPermission,
    logout,
  } = useAdminAuthStore();
  const [restoringSession, setRestoringSession] = useState(!accessToken);
  const [cmdOpen, setCmdOpen] = useState(false);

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
    ? resolveSuperAdminActiveKey(location.pathname)
    : adminRelativePath.startsWith('labs/')
      ? 'labs'
      : adminRelativePath || 'dashboard';

  const navigateByKey = (key: string) => {
    const clean = key.replace(/^\//, '');
    if (isSuperAdmin) {
      if (clean.startsWith('labs/')) {
        navigate(`/super-admin/${clean}`);
        return;
      }
      if (!clean.startsWith('super/') && !clean.startsWith('super-admin/')) {
        navigate(`/super-admin/${clean}`);
        return;
      }
      navigate(`/${clean}`);
      return;
    }
    navigate(`${adminBasePath}/${clean.replace(/^admin\/[^/]+\//, '')}`);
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

  return (
    <AdminPortalProvider
      value={{
        adminApi,
        superAdminApi,
        user,
        selectedStateFilter,
        selectedCityFilter,
        setRegionFilter,
        hasPermission,
        onNavigate: navigateByKey,
      }}
    >
      <EnterpriseShell
        portalTitle={isSuperAdmin ? 'SUPER ADMIN' : `STATE ADMIN · ${assignedPrimaryState.toUpperCase()}`}
        brandLogo={
          <img
            src={PATHLINE_LOGO_URL}
            alt="Pathline Diagnostics"
            className="h-7 w-auto max-w-[138px] rounded-md bg-white px-1.5 py-0.5 object-contain"
          />
        }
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
              onClick={() => navigateByKey('tests?new=1')}
              className="hidden items-center gap-1 rounded-xl bg-[#0F766E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0D655E] lg:inline-flex"
            >
              + Add Test
            </button>
            <button
              type="button"
              onClick={() => navigateByKey('packages?new=1')}
              className="hidden items-center gap-1 rounded-xl bg-[#FFCC00] px-3 py-1.5 text-xs font-bold text-[#101828] hover:bg-[#F5B800] md:inline-flex"
            >
              + Add Package
            </button>
            <button
              type="button"
              onClick={() => navigateByKey(isSuperAdmin ? 'reports-quality' : 'reports')}
              className="hidden items-center gap-1 rounded-xl border border-[#E4E7EC] bg-white px-2.5 py-1.5 text-xs font-bold text-[#344054] hover:border-[#FFCC00] xl:inline-flex"
            >
              Reports Vault
            </button>
            <button
              type="button"
              onClick={() => navigateByKey('book-order')}
              className="hidden rounded-xl bg-[#101828] px-3 py-1.5 text-xs font-bold text-[#FFCC00] hover:bg-[#1F2937] sm:inline-block"
            >
              + Book Order
            </button>
          </div>
        }
      >
        <AdminPortalWorkspace
          routePath={`${isSuperAdmin ? location.pathname : adminRelativePath}${location.search}`}
        />
      </EnterpriseShell>

      <AdminGlobalSearchDrawer open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </AdminPortalProvider>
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
