import React from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarCheck,
  CreditCard,
  FileText,
  FlaskConical,
  HelpCircle,
  LayoutDashboard,
  Lock,
  MapPin,
  PlusCircle,
  Settings,
  User,
  Users,
} from 'lucide-react';
import { EnterpriseShell, WorkspaceSwitcher, type NavGroup } from '@pathline/shared-ui';
import { resolveDashboardPath, type PortalAudience } from '@pathline/shared-types';
import { toast } from 'sonner';
import { useAuthStore } from '../stores/authStore';
import { marketplaceService } from '../services/marketplaceService';
import { getPortalOrigin } from '../config/portals';
import { PATHLINE_LOGO_URL } from '../components/common/BrandMark';

const CUSTOMER_NAV_GROUPS: NavGroup[] = [
  {
    label: 'OVERVIEW',
    items: [
      { key: '/account', label: 'Dashboard Overview', icon: LayoutDashboard },
      { key: '/account/bookings', label: 'My Bookings', icon: CalendarCheck },
      { key: '/account/reports', label: 'My Reports', icon: FileText },
    ],
  },
  {
    label: 'HEALTH & FAMILY',
    items: [
      { key: '/account/patients', label: 'Family Members', icon: Users },
      { key: '/account/addresses', label: 'Saved Addresses', icon: MapPin },
      { key: '/account/payments', label: 'Payments & Invoices', icon: CreditCard },
    ],
  },
  {
    label: 'ACCOUNT & SUPPORT',
    items: [
      { key: '/account/notifications', label: 'Notifications', icon: Bell },
      { key: '/account/profile', label: 'Profile', icon: User },
      { key: '/account/settings', label: 'Account Settings', icon: Settings },
      { key: '/account/privacy', label: 'Privacy', icon: Lock },
      { key: '/support', label: 'Help & Support', icon: HelpCircle },
    ],
  },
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
    ? CUSTOMER_NAV_GROUPS.flatMap((g) => g.items).find((item) =>
        item.key !== '/account' && location.pathname.startsWith(item.key),
      )?.key ?? '/account'
    : '/account';

  return (
    <EnterpriseShell
      portalTitle="PATIENT PORTAL"
      variant="admin-modern"
      collapsibleSidebar={false}
      showThemeToggle={false}
      profilePlacement="header"
      profileLabel="Patient Account"
      brandLogo={
        <Link
          to="/"
          aria-label="Go to Pathline Diagnostics homepage"
          title="Home"
          className="inline-flex cursor-pointer items-center rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FDEC00]"
        >
          <img
            src={PATHLINE_LOGO_URL}
            alt="Pathline Diagnostics"
            className="h-9 w-auto max-w-[162px] object-contain"
          />
        </Link>
      }
      userName={user.name}
      userRole="Patient Account"
      navGroups={CUSTOMER_NAV_GROUPS}
      activeKey={activeKey}
      onSelectNav={(key) => navigate(key)}
      headerLeft={
        <div className="min-w-0">
          <p className="truncate text-xs font-extrabold text-[#101828]">
            Welcome, {user.name}
          </p>
          <p className="truncate text-[10px] font-semibold text-[#667085]">
            {user.email || user.phone || 'Pathline Patient Portal'}
          </p>
        </div>
      }
      breadcrumbs={[
        { label: 'Patient Portal', onClick: () => navigate('/account') },
        { label: title },
      ]}
      storageKey="pathline_customer_shell_collapsed"
      onLogout={() => void handleLogout()}
      headerRight={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/tests')}
            className="hidden items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-bold text-[#344054] hover:border-[#FDEC00] sm:inline-flex"
          >
            <FlaskConical className="h-3.5 w-3.5 text-[#0F766E]" /> Browse Tests
          </button>
          <button
            type="button"
            onClick={() => navigate('/packages')}
            className="hidden items-center gap-1.5 rounded-xl bg-[#047857] px-3 py-1.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#065F46] sm:inline-flex"
          >
            <PlusCircle className="h-3.5 w-3.5" /> Book Package
          </button>
          {(user.portalScopes?.length ?? 0) > 1 ? (
            <WorkspaceSwitcher
              activeScope="customer"
              availableScopes={user.portalScopes ?? ['customer']}
              onSwitch={(scope) => void handleSwitchWorkspace(scope)}
            />
          ) : null}
        </div>
      }
    >
      <div className="space-y-5">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101828]">{title}</h1>
          {subtitle ? <p className="mt-1 text-xs text-[#667085]">{subtitle}</p> : null}
        </div>
        {children}
      </div>
    </EnterpriseShell>
  );
};
