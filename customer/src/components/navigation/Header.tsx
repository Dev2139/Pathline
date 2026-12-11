import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  FileText,
  FlaskConical,
  Home,
  Menu,
  ShoppingCart,
  User,
  X,
} from 'lucide-react';
import { BrandMark } from '../common/BrandMark';
import { AnnouncementBar } from './AnnouncementBar';
import { SearchAutocomplete } from './SearchAutocomplete';
import { LocationModal } from '../location/LocationModal';
import { LocationSelector } from '../location/LocationSelector';
import { YellowButton } from '../ui/Primitives';
import { useCartStore } from '../../stores/cartStore';
import { useAuthStore } from '../../stores/authStore';

const SECONDARY_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/tests', label: 'Lab Tests' },
  { to: '/packages', label: 'Health Packages' },
  { to: '/labs', label: 'Partner Labs' },
  { to: '/compare', label: 'Compare Labs' },
  { to: '/prescription/upload', label: 'Upload Prescription' },
  { to: '/offers', label: 'Offers' },
  { to: '/support', label: 'Help & Support' },
];

export const Header: React.FC = () => {
  const navigate = useNavigate();
  const [locationOpen, setLocationOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const itemsCount = useCartStore((s) => s.items.length);
  const { isAuthenticated, user, logout } = useAuthStore();

  return (
    <>
      <AnnouncementBar />
      <header className="sticky top-0 z-30 border-b border-[#E4E7EC] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-8 lg:px-16">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E4E7EC] text-[#101828] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <BrandMark />
            <LocationSelector onOpen={() => setLocationOpen(true)} variant="desktop" />
          </div>

          <div className="hidden max-w-xl flex-1 lg:block">
            <SearchAutocomplete />
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/account/bookings"
              className="hidden items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-[#344054] hover:bg-[#FFF9E5] hover:text-[#101828] xl:inline-flex"
            >
              <CalendarCheck className="h-4 w-4 text-[#A16207]" />
              <span>My Bookings</span>
            </Link>
            <Link
              to="/account/reports"
              className="hidden items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-[#344054] hover:bg-[#FFF9E5] hover:text-[#101828] xl:inline-flex"
            >
              <FileText className="h-4 w-4 text-[#A16207]" />
              <span>My Reports</span>
            </Link>

            <Link
              to="/cart"
              aria-label={`Shopping cart with ${itemsCount} items`}
              className="relative flex h-11 items-center gap-2 rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm font-semibold text-[#101828] hover:border-[#FFCC00] hover:bg-[#FFF9E5]"
            >
              <ShoppingCart className="h-4 w-4" />
              <span className="hidden sm:inline">Cart</span>
              {itemsCount > 0 ? (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#FFCC00] px-1.5 text-xs font-bold text-[#101828]">
                  {itemsCount}
                </span>
              ) : null}
            </Link>

            {isAuthenticated && user ? (
              <div className="flex items-center gap-2">
                <YellowButton variant="outline" size="sm" onClick={() => navigate('/account')}>
                  <User className="h-4 w-4" />
                  <span className="hidden sm:inline">{user.name.split(' ')[0]}</span>
                </YellowButton>
                <button
                  type="button"
                  onClick={logout}
                  className="hidden text-xs font-medium text-[#667085] hover:text-[#DC2626] sm:inline"
                >
                  Logout
                </button>
              </div>
            ) : (
              <YellowButton size="sm" onClick={() => navigate('/login')}>
                Login / Sign Up
              </YellowButton>
            )}
          </div>
        </div>

        {/* Mobile location + search bar */}
        <div className="space-y-2 border-t border-[#E4E7EC] px-4 py-2.5 lg:hidden">
          <LocationSelector onOpen={() => setLocationOpen(true)} variant="mobile" />
          <SearchAutocomplete />
        </div>

        {/* Secondary desktop nav */}
        <nav
          aria-label="Primary categories"
          className="hidden border-t border-[#E4E7EC] bg-white lg:block"
        >
          <div className="mx-auto flex max-w-[1440px] items-center gap-1 px-8 py-1.5 lg:px-16">
            {SECONDARY_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  `rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#FFF4C2] font-semibold text-[#101828]'
                      : 'text-[#344054] hover:bg-[#FFF9E5] hover:text-[#101828]'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 flex w-80 max-w-[85vw] flex-col bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-4">
              <BrandMark />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#667085]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-4 flex flex-1 flex-col gap-1 overflow-y-auto">
              {SECONDARY_LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/'}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `rounded-xl px-4 py-3 text-sm font-medium ${
                      isActive ? 'bg-[#FFF4C2] font-semibold text-[#101828]' : 'text-[#344054]'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
            <div className="border-t border-[#E4E7EC] pt-4">
              <YellowButton
                className="w-full"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate(isAuthenticated ? '/account' : '/login');
                }}
              >
                {isAuthenticated ? 'My Account' : 'Login / Sign Up'}
              </YellowButton>
            </div>
          </div>
        </div>
      ) : null}

      {/* Mobile Sticky Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-[#E4E7EC] bg-white/95 py-1.5 backdrop-blur-sm lg:hidden"
      >
        {[
          { to: '/', label: 'Home', icon: Home },
          { to: '/tests', label: 'Tests', icon: FlaskConical },
          { to: '/account/bookings', label: 'Bookings', icon: CalendarCheck },
          { to: '/account/reports', label: 'Reports', icon: FileText },
          { to: '/account', label: 'Profile', icon: User },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  isActive ? 'font-bold text-[#A16207]' : 'text-[#667085]'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <LocationModal open={locationOpen} onClose={() => setLocationOpen(false)} />
    </>
  );
};
