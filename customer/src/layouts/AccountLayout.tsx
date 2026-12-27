import React from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Calculator,
  CalendarCheck,
  CreditCard,
  FileText,
  FlaskConical,
  HelpCircle,
  Home,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  PlusCircle,
  Settings,
  User,
  Users,
} from 'lucide-react';
import { WorkspaceSwitcher } from '@pathline/shared-ui';
import { resolveDashboardPath, type PortalAudience } from '@pathline/shared-types';
import { toast } from 'sonner';
import { MainLayout } from './MainLayout';
import { useAuthStore } from '../stores/authStore';
import { marketplaceService } from '../services/marketplaceService';
import { getPortalOrigin } from '../config/portals';

const PATIENT_TABS = [
  { key: '/account', label: 'Overview', icon: LayoutDashboard },
  { key: '/account/bookings', label: 'Bookings', icon: CalendarCheck },
  { key: '/account/reports', label: 'Reports', icon: FileText },
  { key: '/account/patients', label: 'Family', icon: Users },
  { key: '/account/addresses', label: 'Addresses', icon: MapPin },
  { key: '/account/payments', label: 'Payments', icon: CreditCard },
  { key: '/account/notifications', label: 'Alerts', icon: Bell },
  { key: '/account/profile', label: 'Profile', icon: User },
  { key: '/account/settings', label: 'Settings', icon: Settings },
  { key: '/account/privacy', label: 'Privacy', icon: Lock },
];

export const AccountLayout: React.FC<{
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}> = ({ children, title, subtitle }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user, logout } = useAuthStore();

  if (!isAuthenticated || !user) {
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`}
        replace
      />
    );
  }
  if (user.portalScope && user.portalScope !== 'customer') {
    const targetPath =
      user.dashboardPath ||
      resolveDashboardPath(user.role, user.portalScope, {
        userId: user.id,
        laboratoryId: user.laboratoryId,
        collectionAgentId: user.collectionAgentId,
      });
    const targetOrigin = getPortalOrigin(user.portalScope);
    if (typeof window !== 'undefined' && targetOrigin !== window.location.origin) {
      const ssoUrl = new URL('/auth/sso', targetOrigin);
      ssoUrl.searchParams.set('next', targetPath);
      window.location.replace(ssoUrl.toString());
      return null;
    }
    return <Navigate to={targetPath} replace />;
  }

  const handleLogout = async () => {
    try {
      await marketplaceService.logoutCustomer();
      logout();
      navigate('/', { replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to sign out.');
    }
  };

  const handleSwitchWorkspace = async (nextScope: PortalAudience) => {
    try {
      const res = await marketplaceService.switchWorkspace(nextScope);
      const targetOrigin = getPortalOrigin(res.user.portalScope);
      if (res.user.portalScope === 'customer') {
        navigate('/account');
        return;
      }
      if (targetOrigin === window.location.origin) {
        navigate(res.user.dashboardPath);
        return;
      }
      const ssoUrl = new URL('/auth/sso', targetOrigin);
      ssoUrl.searchParams.set('next', res.user.dashboardPath);
      window.location.href = ssoUrl.toString();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to switch workspace.');
    }
  };

  const activeKey = location.pathname.startsWith('/account/')
    ? PATIENT_TABS.find((item) => item.key !== '/account' && location.pathname.startsWith(item.key))
        ?.key ?? '/account'
    : '/account';

  const initials = (user.name || 'P')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <MainLayout>
      <div className="min-h-screen bg-gradient-to-b from-[#F0FDF4]/60 via-[#FFFCF2]/40 to-[#F8FAFC] pb-12">
        <div className="mx-auto max-w-[1280px] px-4 pt-5 sm:px-6 lg:px-8">
          {/* Friendly Patient Hero Banner (distinct from Admin/Super Admin/Phlebo sidebar UI) */}
          <div className="relative overflow-hidden rounded-3xl border border-[#BBF7D0]/80 bg-gradient-to-r from-[#047857] via-[#059669] to-[#0F766E] p-5 text-white shadow-md sm:p-7">
            <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#FDEC00]/20 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-white/10 blur-2xl" />

            <div className="relative flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#FDEC00] text-lg font-extrabold text-[#101828] shadow-sm sm:h-16 sm:w-16 sm:text-xl">
                  {initials}
                </div>
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FEF08A]">
                    <FlaskConical className="h-3 w-3" /> My Health Space
                  </span>
                  <h1 className="mt-1 truncate font-heading text-xl font-extrabold sm:text-2xl">
                    Hello, {user.name}
                  </h1>
                  <p className="truncate text-xs text-white/85">
                    {user.email || user.phone || 'Manage your bookings, reports, and family health records.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {user.portalScopes && user.portalScopes.length > 1 ? (
                  <WorkspaceSwitcher
                    activeScope={user.portalScope ?? 'customer'}
                    availableScopes={user.portalScopes}
                    onSwitch={handleSwitchWorkspace}
                  />
                ) : null}
                <Link
                  to="/health-calculators"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-extrabold text-[#047857] shadow-sm transition hover:bg-[#F0FDF4]"
                >
                  <Calculator className="h-3.5 w-3.5" /> Health Calculators
                </Link>
                <Link
                  to="/tests"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FDEC00] px-3.5 text-xs font-extrabold text-[#101828] shadow-sm transition hover:bg-[#F5E000]"
                >
                  <PlusCircle className="h-3.5 w-3.5" /> Book Test
                </Link>
                <Link
                  to="/support"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-semibold text-white transition hover:bg-white/20"
                >
                  <HelpCircle className="h-3.5 w-3.5" /> Help
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-semibold text-white transition hover:bg-[#DC2626] hover:border-[#DC2626]"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign Out
                </button>
              </div>
            </div>
          </div>

          {/* Horizontal Scrollable Pill Tab Bar (replaces admin-style left sidebar) */}
          <div className="mt-4 overflow-x-auto pb-1">
            <nav
              aria-label="Patient account navigation"
              className="inline-flex min-w-full gap-1.5 rounded-2xl border border-[#E2E8F0] bg-white p-1.5 shadow-sm"
            >
              <Link
                to="/"
                className="flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#475569] transition hover:bg-[#F1F5F9] hover:text-[#0F172A]"
              >
                <Home className="h-3.5 w-3.5" /> Home
              </Link>
              {PATIENT_TABS.map(({ key, label, icon: Icon }) => {
                const active = activeKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => navigate(key)}
                    className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition whitespace-nowrap ${
                      active
                        ? 'bg-[#047857] text-white shadow-sm'
                        : 'text-[#475569] hover:bg-[#F0FDF4] hover:text-[#047857]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Page Title & Content */}
          <div className="mt-5">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="font-heading text-xl font-extrabold text-[#0F172A] sm:text-2xl">
                  {title}
                </h2>
                {subtitle ? <p className="mt-0.5 text-xs text-[#64748B]">{subtitle}</p> : null}
              </div>
            </div>
            {children}
          </div>
        </div>
      </div>
    </MainLayout>
  );
};
