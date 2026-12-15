import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { Toaster } from 'sonner';
import {
  Activity,
  BookOpen,
  Building2,
  Calculator,
  CalendarCheck,
  CreditCard,
  FileText,
  Flag,
  FlaskConical,
  Gift,
  Globe2,
  HelpCircle,
  LayoutDashboard,
  MapPin,
  Package,
  PlusCircle,
  ShieldAlert,
  TestTube,
  Truck,
  UserCheck,
  Users,
} from 'lucide-react';
import { EnterpriseShell, SideDrawer, WorkspaceSwitcher, type NavGroup } from '@pathline/shared-ui';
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
  EscalationsAndExtrasView,
  ManualBookingView,
  PhleboAreaRequestsView,
  PricingSlabsView,
} from './pages/ControlTowerModulesPage';
import { PackageManagementPage } from './pages/PackageManagementPage';
import { SuperAdminCatalogGovernancePage } from './pages/SuperAdminCatalogGovernancePage';
import { CollectionApplicationsPage } from './pages/CollectionApplicationsPage';
import { adminApi, adminClient } from './services/adminApi';
import { getAuthPortalOrigin } from './config/portals';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } });

const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    label: 'CONTROL TOWER',
    items: [
      { key: 'dashboard', label: 'Regional Control Tower', icon: LayoutDashboard },
      { key: 'escalations', label: 'Escalations', icon: ShieldAlert },
    ],
  },
  {
    label: 'DIAGNOSTIC CATALOGUE',
    items: [
      { key: 'packages', label: 'Health Packages', icon: Package },
      { key: 'tests', label: 'Pathology Tests', icon: FlaskConical },
      { key: 'labs', label: 'Partner Laboratories', icon: Building2 },
    ],
  },
  {
    label: 'LOGISTICS & ORDERS',
    items: [
      { key: 'bookings', label: 'Patient Bookings', icon: CalendarCheck },
      { key: 'book-order', label: 'Book Patient Order', icon: PlusCircle },
      { key: 'collection-applications', label: 'Collection Partner Onboarding', icon: UserCheck },
      { key: 'agents', label: 'Phlebotomists', icon: Truck },
      { key: 'area-requests', label: 'Phlebo Area Requests', icon: MapPin },
      { key: 'samples', label: 'Sample Tracking', icon: TestTube },
    ],
  },
  {
    label: 'REPORTS, FINANCE & TOOLS',
    items: [
      { key: 'reports', label: 'Report Workflow', icon: FileText },
      { key: 'finance', label: 'Transactions', icon: CreditCard },
      { key: 'support', label: 'Patient Complaints', icon: HelpCircle },
      { key: 'troubleshooting', label: 'Troubleshooting Guide', icon: BookOpen },
    ],
  },
];

const SUPER_ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    label: 'GLOBAL CONTROL TOWER',
    items: [
      { key: 'super/dashboard', label: 'Executive Dashboard', icon: LayoutDashboard },
      { key: 'dashboard', label: 'Operations View', icon: Activity },
      { key: 'escalations', label: 'Escalations', icon: ShieldAlert },
    ],
  },
  {
    label: 'ADMINISTRATION',
    items: [
      { key: 'super/admins', label: 'Administrators & Regions', icon: Users },
      { key: 'super/approvals', label: 'Lab & Phlebo Approvals', icon: Building2 },
    ],
  },
  {
    label: 'CATALOGUE & PRICING',
    items: [
      { key: 'packages', label: 'Health Packages', icon: Package },
      { key: 'tests', label: 'Master Pathology Tests', icon: FlaskConical },
      { key: 'super/catalog-governance', label: 'Catalog Governance & Support', icon: ShieldAlert },
      { key: 'pricing-slabs', label: 'Pricing Slabs & Profits', icon: Calculator },
    ],
  },
  {
    label: 'LOGISTICS & ORDERS',
    items: [
      { key: 'bookings', label: 'All Patient Bookings', icon: CalendarCheck },
      { key: 'book-order', label: 'Book Patient Order', icon: PlusCircle },
      { key: 'collection-applications', label: 'Collection Partner Onboarding', icon: UserCheck },
      { key: 'agents', label: 'Phlebotomists', icon: Truck },
      { key: 'area-requests', label: 'Phlebo Area Requests', icon: MapPin },
      { key: 'samples', label: 'Sample Tracking', icon: TestTube },
      { key: 'reports', label: 'Report Workflow', icon: FileText },
    ],
  },
  {
    label: 'LOCATIONS, FINANCE & GROWTH',
    items: [
      { key: 'super/locations', label: 'Cities & PIN Zones', icon: Globe2 },
      { key: 'super/finance', label: 'Settlements & Coupons', icon: CreditCard },
      { key: 'rewards', label: 'Rewards, Wallets & Gifts', icon: Gift },
    ],
  },
  {
    label: 'PLATFORM MANAGEMENT',
    items: [
      { key: 'troubleshooting', label: 'Troubleshooting Guide', icon: BookOpen },
      { key: 'super/audit-logs', label: 'Activity & Audit Logs', icon: ShieldAlert },
      { key: 'super/feature-flags', label: 'Feature Flags', icon: Flag },
      { key: 'super/system-health', label: 'System Health', icon: Activity },
    ],
  },
];

function UnifiedAdminShellLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const { user, accessToken, selectedStateFilter, setSession, setRegionFilter, logout } = useAdminAuthStore();
  const [restoringSession, setRestoringSession] = useState(!accessToken);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [cmdResults, setCmdResults] = useState<{
    bookings: Array<{ _id: string; bookingNumber: string; customerName: string; status: string }>;
    labs: Array<{ _id: string; name: string; city: string }>;
    tests: Array<{ _id: string; code: string; name: string }>;
  } | null>(null);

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

  const isSuperAdmin = user.portalScope === 'super-admin';
  const navGroups = isSuperAdmin ? SUPER_ADMIN_NAV_GROUPS : ADMIN_NAV_GROUPS;
  const activeKey =
    location.pathname === '/super-admin/dashboard'
      ? 'super/dashboard'
      : location.pathname === '/admin/dashboard'
        ? 'dashboard'
        : location.pathname.replace(/^\//, '') || (isSuperAdmin ? 'super/dashboard' : 'dashboard');

  const regionBadge = isSuperAdmin
    ? 'Global Control Tower'
    : [...user.assignedStates, ...user.assignedCities, ...user.assignedPincodes].join(' · ') ||
      'Unassigned Region';

  const handleGlobalSearch = async (val: string) => {
    setCmdQuery(val);
    if (val.trim().length < 2) {
      setCmdResults(null);
      return;
    }
    const res = await adminApi.globalSearch(val.trim());
    setCmdResults(res);
  };

  return (
    <>
      <EnterpriseShell
        portalTitle={isSuperAdmin ? 'SUPER ADMIN' : `REGIONAL ADMIN`}
        userName={user.fullName}
        userRole={regionBadge}
        navGroups={navGroups}
        activeKey={activeKey}
        onSelectNav={(key) => navigate(`/${key}`)}
        onLogout={() => {
          void adminClient.post('/auth/logout').catch(() => null);
          logout();
          window.location.href = `${getAuthPortalOrigin()}/login`;
        }}
        onOpenCommandPalette={() => setCmdOpen(true)}
        headerRight={
          <div className="flex items-center gap-2">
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
                            : '/admin/dashboard',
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
                }}
                aria-label="Filter by state"
                className="h-9 rounded-xl border border-[#E4E7EC] bg-[#FFF9E5] px-2.5 text-xs font-semibold text-[#101828]"
              >
                <option value="ALL">All India</option>
                <option value="Gujarat">Gujarat</option>
                <option value="Maharashtra">Maharashtra</option>
                <option value="Karnataka">Karnataka</option>
                <option value="Delhi">Delhi</option>
              </select>
            ) : (
              <span className="hidden rounded-xl border border-[#FDE68A] bg-[#FFF9E5] px-3 py-1.5 text-xs font-bold text-[#A16207] sm:inline-block">
                {regionBadge}
              </span>
            )}
            <button
              type="button"
              onClick={() => navigate('/book-order')}
              className="hidden rounded-xl bg-[#FFCC00] px-3 py-1.5 text-xs font-bold text-[#101828] hover:bg-[#F5B800] md:inline-block"
            >
              + Book Order
            </button>
          </div>
        }
      >
        <Routes>
          <Route
            path="/dashboard"
            element={<AdminDashboardPage onNavigate={(k) => navigate(`/${k}`)} />}
          />
          <Route
            path="/admin/dashboard"
            element={<AdminDashboardPage onNavigate={(k) => navigate(`/${k}`)} />}
          />
          <Route path="/bookings" element={<AdminBookingsView />} />
          <Route path="/book-order" element={<ManualBookingView />} />
          <Route path="/collection-applications" element={<CollectionApplicationsPage />} />
          <Route path="/labs" element={<AdminGenericListView section="labs" />} />
          <Route path="/agents" element={<AdminGenericListView section="agents" />} />
          <Route path="/area-requests" element={<PhleboAreaRequestsView />} />
          <Route path="/samples" element={<AdminGenericListView section="samples" />} />
          <Route path="/tests" element={<AdminCatalogueTestsView />} />
          <Route path="/packages" element={<PackageManagementPage />} />
          <Route path="/pricing-slabs" element={<PricingSlabsView />} />
          <Route path="/reports" element={<AdminReportsMetadataView />} />
          <Route path="/finance" element={<AdminGenericListView section="finance" />} />
          <Route path="/support" element={<AdminGenericListView section="support" />} />
          <Route
            path="/escalations"
            element={<EscalationsAndExtrasView mode="escalations" />}
          />
          <Route
            path="/troubleshooting"
            element={<EscalationsAndExtrasView mode="troubleshooting" />}
          />
          <Route path="/rewards" element={<EscalationsAndExtrasView mode="rewards" />} />

          {/* Super Admin Routes — restricted by portalScope */}
          <Route
            path="/super/dashboard"
            element={
              isSuperAdmin ? (
                <SuperAdminDashboardPage onNavigate={(k) => navigate(`/${k}`)} />
              ) : (
                <Navigate to="/admin/dashboard" replace />
              )
            }
          />
          <Route
            path="/super-admin/dashboard"
            element={
              isSuperAdmin ? (
                <SuperAdminDashboardPage onNavigate={(k) => navigate(`/${k}`)} />
              ) : (
                <Navigate to="/admin/dashboard" replace />
              )
            }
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
                <SuperAdminSystemView mode="audit" />
              ) : (
                <Navigate to="/dashboard" replace />
              )
            }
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
            element={<Navigate to={isSuperAdmin ? '/super-admin/dashboard' : '/admin/dashboard'} replace />}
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
          placeholder="Search booking #, customer, lab, or test code..."
          className="h-11 w-full rounded-xl border border-[#E4E7EC] px-3.5 text-sm focus:border-[#FFCC00] focus:outline-none"
        />
        {cmdResults ? (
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
