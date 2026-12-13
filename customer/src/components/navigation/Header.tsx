import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Building2,
  CalendarCheck,
  ChevronDown,
  FileText,
  FlaskConical,
  HelpCircle,
  Home,
  Menu,
  ShoppingCart,
  Truck,
  User,
  X,
} from 'lucide-react';
import { BrandMark } from '../common/BrandMark';
import { SearchAutocomplete } from './SearchAutocomplete';
import { LocationModal } from '../location/LocationModal';
import { LocationSelector } from '../location/LocationSelector';
import { CallbackModal } from '../support/CallbackModal';
import { YellowButton } from '../ui/Primitives';
import { useCartStore } from '../../stores/cartStore';
import { useAuthStore } from '../../stores/authStore';

const SECONDARY_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/tests', label: 'Popular Tests' },
  { to: '/packages', label: 'Health Packages' },
  { to: '/labs', label: 'Nearby Labs' },
  { to: '/account/bookings', label: 'My Bookings' },
  { to: '/account/reports', label: 'My Reports', prominent: true },
];

export const Header: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [locationOpen, setLocationOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [callbackOpen, setCallbackOpen] = useState(false);
  const [partnerOpen, setPartnerOpen] = useState(false);
  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  const isHome = location.pathname === '/';
  useEffect(() => {
    const openLocation = () => setLocationOpen(true);
    window.addEventListener('pathline-open-location', openLocation);
    return () => window.removeEventListener('pathline-open-location', openLocation);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolledPastHero(window.scrollY > 240);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') setKeyboardOpen(true);
    };
    const onFocusOut = () => setKeyboardOpen(false);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  const showHeaderSearch = !isHome || scrolledPastHero;

  const itemsCount = useCartStore((s) => s.items.length);
  const { isAuthenticated, user, logout } = useAuthStore();

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[#E4E7EC] bg-white shadow-[0_1px_3px_rgba(16,24,40,0.04)]">
        {/* Primary Navigation Row */}
        <div className="mx-auto flex max-w-[1400px] items-center gap-1.5 px-2 py-3 sm:gap-3 sm:px-6 lg:px-10">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E4E7EC] text-[#101828] lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <BrandMark />
          <LocationSelector onOpen={() => setLocationOpen(true)} variant="desktop" />

          {/* Large Search Bar occupying largest horizontal space (hidden on / until hero search scrolls out) */}
          <div className="hidden flex-1 lg:block">
            {showHeaderSearch ? <SearchAutocomplete /> : null}
          </div>

          {/* Partner With Us Dropdown */}
          <div className="relative hidden xl:block">
            <button
              type="button"
              onClick={() => setPartnerOpen((v) => !v)}
              aria-expanded={partnerOpen}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3.5 text-xs font-semibold text-[#344054] hover:border-[#FFCC00] hover:bg-[#FFF9E5]"
            >
              <span>Partner With Us</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#667085]" />
            </button>
            {partnerOpen ? (
              <div
                onMouseLeave={() => setPartnerOpen(false)}
                className="absolute right-0 top-full z-40 mt-1.5 w-64 rounded-2xl border border-[#E4E7EC] bg-white p-2 shadow-xl"
              >
                <Link
                  to="/partner/laboratory"
                  onClick={() => setPartnerOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-[#101828] hover:bg-[#FFF9E5]"
                >
                  <Building2 className="h-4 w-4 text-[#A16207]" /> Become a Laboratory Partner
                </Link>
                <Link
                  to="/partner/collection"
                  onClick={() => setPartnerOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-[#101828] hover:bg-[#FFF9E5]"
                >
                  <Truck className="h-4 w-4 text-[#A16207]" /> Become a Collection Partner
                </Link>
                <div className="my-1 border-t border-[#E4E7EC]" />
                <a
                  href="http://localhost:3004"
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-xl px-3 py-2 text-xs text-[#667085] hover:bg-[#F8FAFC] hover:text-[#101828]"
                >
                  Laboratory Partner Login →
                </a>
                <a
                  href="http://localhost:3003"
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-xl px-3 py-2 text-xs text-[#667085] hover:bg-[#F8FAFC] hover:text-[#101828]"
                >
                  Collection Partner Login →
                </a>
              </div>
            ) : null}
          </div>

          <Link
            to="/cart"
            aria-label={`Shopping cart with ${itemsCount} items`}
            className="relative ml-auto flex h-11 items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-2 text-sm font-semibold text-[#101828] hover:border-[#FFCC00] hover:bg-[#FFF9E5] sm:gap-2 sm:px-3.5 lg:ml-0"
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
            <YellowButton size="sm" onClick={() => navigate('/login')} className="shrink-0 whitespace-nowrap">
              <span className="sm:hidden">Login</span>
              <span className="hidden sm:inline">Login / Sign Up</span>
            </YellowButton>
          )}
        </div>

        {/* Mobile location + search bar */}
        <div className="space-y-2 border-t border-[#E4E7EC] px-4 py-2.5 lg:hidden">
          <LocationSelector onOpen={() => setLocationOpen(true)} variant="mobile" />
          <SearchAutocomplete />
        </div>

        {/* Secondary Navigation Row */}
        <nav
          aria-label="Primary categories"
          className="hidden border-t border-[#E4E7EC] bg-[#FFFDF7] lg:block"
        >
          <div className="mx-auto flex max-w-[1400px] items-center justify-between px-6 py-1.5 lg:px-10">
            <div className="flex items-center gap-1">
              {SECONDARY_LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/'}
                  className={({ isActive }) =>
                    link.prominent
                      ? `ml-1 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
                          isActive
                            ? 'bg-[#F5B800] text-[#101828]'
                            : 'bg-[#FFCC00] text-[#101828] hover:bg-[#F5B800]'
                        }`
                      : `rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors ${
                          isActive
                            ? 'border-b-2 border-[#FFCC00] bg-[#FFF4C2]/60 font-semibold text-[#101828]'
                            : 'text-[#344054] hover:bg-[#FFF9E5] hover:text-[#101828]'
                        }`
                  }
                >
                  {link.prominent ? <FileText className="h-3.5 w-3.5" /> : null}
                  {link.label}
                </NavLink>
              ))}
            </div>

            <Link
              to="/support"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#344054] hover:text-[#A16207]"
            >
              <HelpCircle className="h-3.5 w-3.5 text-[#A16207]" />
              <span>Help & Support</span>
            </Link>
          </div>
        </nav>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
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
              <Link
                to="/partner-with-us"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-4 py-3 text-sm font-medium text-[#344054]"
              >
                Partner With Us
              </Link>
              <Link
                to="/support"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-4 py-3 text-sm font-medium text-[#344054]"
              >
                Help & Support
              </Link>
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

      {/* Mobile Sticky Bottom Navigation (hidden when keyboard is open) */}
      {!keyboardOpen ? (
        <nav
          aria-label="Mobile quick navigation"
          className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-[#E4E7EC] bg-white/95 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm lg:hidden"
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
      ) : null}

      <LocationModal open={locationOpen} onClose={() => setLocationOpen(false)} />
      <CallbackModal open={callbackOpen} onClose={() => setCallbackOpen(false)} />
    </>
  );
};
