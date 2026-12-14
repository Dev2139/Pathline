import React from 'react';
import { Navigate, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarCheck,
  CreditCard,
  FileText,
  HelpCircle,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Settings,
  User,
  Users,
} from 'lucide-react';
import { MainLayout } from './MainLayout';
import { useAuthStore } from '../stores/authStore';
import { marketplaceService } from '../services/marketplaceService';
import { toast } from 'sonner';

const ACCOUNT_NAV = [
  { to: '/account', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/account/bookings', label: 'My Bookings', icon: CalendarCheck },
  { to: '/account/reports', label: 'My Reports', icon: FileText },
  { to: '/account/patients', label: 'Family Members', icon: Users },
  { to: '/account/addresses', label: 'Saved Addresses', icon: MapPin },
  { to: '/account/payments', label: 'Payments & Invoices', icon: CreditCard },
  { to: '/account/notifications', label: 'Notifications', icon: Bell },
  { to: '/support', label: 'Support', icon: HelpCircle },
  { to: '/account/profile', label: 'Profile', icon: User },
  { to: '/account/settings', label: 'Account Settings', icon: Settings },
  { to: '/account/privacy', label: 'Privacy', icon: Lock },
];

export const AccountLayout: React.FC<{ children: React.ReactNode; title: string; subtitle?: string }> = ({
  children,
  title,
  subtitle,
}) => {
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
  const handleLogout = async () => {
    try {
      await marketplaceService.logoutCustomer();
      logout();
      navigate('/');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to sign out.');
    }
  };

  return (
    <MainLayout>
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-16">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[260px_1fr]">
          <aside className="rounded-2xl border border-[#E4E7EC] bg-white p-3 h-fit">
            <nav aria-label="Account navigation" className="flex flex-col gap-1">
              {ACCOUNT_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#FFF4C2] font-semibold text-[#101828]'
                          : 'text-[#344054] hover:bg-[#FFF9E5]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 text-[#A16207]" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="mt-2 flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#DC2626] hover:bg-[#FEF2F2]"
              >
                <LogOut className="h-4 w-4" />
                <span>Logout</span>
              </button>
            </nav>
          </aside>

          <section className="min-w-0 space-y-6">
            <div className="border-b border-[#E4E7EC] pb-4">
              <h1 className="text-2xl font-bold text-[#101828] sm:text-3xl">{title}</h1>
              {subtitle ? <p className="mt-1 text-sm text-[#667085]">{subtitle}</p> : null}
            </div>
            {children}
          </section>
        </div>
      </div>
    </MainLayout>
  );
};
