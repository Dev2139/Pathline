import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  ChevronDown,
  ChevronRight,
  FileText,
  FlaskConical,
  HelpCircle,
  Home,
  MapPin,
  Menu,
  Package,
  User,
  X,
} from 'lucide-react';
import { resolveDashboardPath } from '@pathline/shared-types';
import { BrandMark } from '../common/BrandMark';
import { getPortalOrigin } from '../../config/portals';
import { SearchAutocomplete } from './SearchAutocomplete';
import { LocationModal } from '../location/LocationModal';
import { LocationSelector } from '../location/LocationSelector';
import { CallbackModal } from '../support/CallbackModal';
import { YellowButton } from '../ui/Primitives';
import { useAuthStore } from '../../stores/authStore';
import { useLocationStore } from '../../stores/locationStore';
import { usePackages, useTests } from '../../hooks/useMarketplace';
import { marketplaceService } from '../../services/marketplaceService';
import { toast } from 'sonner';

export const Header: React.FC = () => {
  const navigate = useNavigate();
  const { modalOpen: locationOpen, setModalOpen: setLocationOpen } = useLocationStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [callbackOpen, setCallbackOpen] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [desktopMenu, setDesktopMenu] = useState<'tests' | 'packages' | null>(null);
  const [mobileTestsOpen, setMobileTestsOpen] = useState(true);
  const [mobilePackagesOpen, setMobilePackagesOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  const { user, isAuthenticated, logout } = useAuthStore();
  const isNonCustomerWorkspace = Boolean(user?.portalScope && user.portalScope !== 'customer');
  const workspaceTargetPath = user
    ? user.dashboardPath ||
      resolveDashboardPath(user.role, user.portalScope, {
        userId: user.id,
        laboratoryId: user.laboratoryId,
        collectionAgentId: user.collectionAgentId,
      })
    : '/account';

  const handleProfileOrWorkspaceClick = () => {
    if (!user || !isNonCustomerWorkspace || !user.portalScope) {
      navigate('/account');
      return;
    }
    const targetOrigin = getPortalOrigin(user.portalScope);
    if (typeof window !== 'undefined' && targetOrigin !== window.location.origin) {
      const ssoUrl = new URL('/auth/sso', targetOrigin);
      ssoUrl.searchParams.set('next', workspaceTargetPath);
      window.location.href = ssoUrl.toString();
      return;
    }
    navigate(workspaceTargetPath);
  };
  const { data: tests = [], isLoading: testsLoading } = useTests();
  const { data: packages = [], isLoading: packagesLoading } = usePackages();

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 48;
      setScrolled((prev) => (prev === next ? prev : next));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        setKeyboardOpen(true);
      }
    };
    const onFocusOut = () => setKeyboardOpen(false);
    window.addEventListener('focusin', onFocusIn);
    window.addEventListener('focusout', onFocusOut);
    return () => {
      window.removeEventListener('focusin', onFocusIn);
      window.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setDesktopMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDesktopMenu(null);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  const handleLogout = async () => {
    try {
      await marketplaceService.logoutCustomer();
      logout();
      toast.success('Signed out cleanly.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to sign out.');
      return;
    }
    navigate('/');
  };

  const handleProtectedNav = (targetPath: string) => {
    setDesktopMenu(null);
    setMobileMenuOpen(false);
    if (isAuthenticated && user) {
      navigate(targetPath);
    } else {
      navigate(`/login?redirect=${encodeURIComponent(targetPath)}`);
    }
  };

  return (
    <>
      <header
        data-scrolled={scrolled ? 'true' : 'false'}
        className={`sticky top-0 z-40 border-b transition-[background-color,box-shadow,border-color] duration-300 motion-reduce:transition-none ${
          scrolled
            ? 'border-[#E2DAC4] bg-white/95 shadow-[0_6px_22px_rgba(16,24,40,0.08)] backdrop-blur-md'
            : 'border-[#E8E3D7] bg-white shadow-[0_1px_3px_rgba(16,24,40,0.04)]'
        }`}
      >
        {/* Primary Navigation Row */}
        <div
          className={`mx-auto flex max-w-[1400px] items-center gap-1.5 px-2 transition-[padding] duration-300 sm:gap-3 sm:px-6 lg:px-10 motion-reduce:transition-none ${
            scrolled ? 'py-2' : 'py-3'
          }`}
        >
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E8E3D7] text-[#101828] lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <BrandMark />
          <LocationSelector onOpen={() => setLocationOpen(true)} variant="desktop" />

          <div className="hidden min-w-0 flex-1 justify-center px-6 lg:flex">
            <div className="w-full max-w-xl">
              <SearchAutocomplete />
            </div>
          </div>

          {isAuthenticated && user ? (
            <div className="ml-auto flex items-center gap-2 lg:ml-0">
              <button
                type="button"
                onClick={handleProfileOrWorkspaceClick}
                className="flex h-10 items-center gap-2 rounded-xl border border-[#E8E3D7] px-3 text-xs font-semibold text-[#101828] hover:border-[#FFC700] hover:bg-[#FFFCF3]"
              >
                <User className="h-4 w-4 text-[#946200]" />
                <span className="hidden sm:inline">
                  {isNonCustomerWorkspace ? `${user.name} · Workspace` : user.name}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="rounded-xl px-2.5 py-2 text-xs font-medium text-[#667085] hover:text-[#101828]"
              >
                Logout
              </button>
            </div>
          ) : (
            <YellowButton
              onClick={() => navigate('/login')}
              className="ml-auto h-10 shrink-0 whitespace-nowrap px-3 text-xs sm:px-4 sm:text-sm lg:ml-0"
            >
              <span className="sm:hidden">Login</span>
              <span className="hidden sm:inline">Login / Sign Up</span>
            </YellowButton>
          )}
        </div>

        {/* Mobile location + search bar */}
        <div className="space-y-2 border-t border-[#E8E3D7] px-4 py-2.5 lg:hidden">
          <LocationSelector onOpen={() => setLocationOpen(true)} variant="mobile" />
          <SearchAutocomplete />
        </div>

        {/* Desktop Secondary Navigation Row */}
        <nav
          ref={navRef}
          aria-label="Primary categories"
          className="relative hidden border-t border-[#E8E3D7] bg-[#FFFCF3] lg:block"
        >
          <div
            className={`mx-auto flex max-w-[1400px] items-center justify-between px-6 transition-[padding] duration-300 lg:px-10 motion-reduce:transition-none ${
              scrolled ? 'py-1' : 'py-1.5'
            }`}
          >
            <div className="flex items-center gap-1.5">
              {/* 1. Popular Tests (Mega Menu) */}
              <div
                onMouseEnter={() => setDesktopMenu('tests')}
                onMouseLeave={() => setDesktopMenu(null)}
              >
                <button
                  type="button"
                  aria-expanded={desktopMenu === 'tests'}
                  onClick={() => setDesktopMenu((m) => (m === 'tests' ? null : 'tests'))}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-semibold transition ${
                    desktopMenu === 'tests'
                      ? 'bg-[#FFF5CC] text-[#101828] ring-1 ring-[#FFC700]'
                      : 'text-[#101828] hover:bg-[#FFF5CC]/60'
                  }`}
                >
                  <span>Popular Tests</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#946200]" />
                </button>

                {desktopMenu === 'tests' && (
                  <div className="absolute left-6 right-6 top-full z-40 mx-auto max-w-[1280px] pt-1">
                    <div className="rounded-2xl border border-[#E8E3D7] bg-white p-6 shadow-2xl">
                      <div className="mb-3 flex items-center justify-between border-b border-[#E8E3D7] pb-2.5">
                        <span className="text-[11px] font-bold uppercase tracking-widest text-[#946200]">
                          POPULAR TESTS
                        </span>
                        <Link
                          to="/tests"
                          onClick={() => setDesktopMenu(null)}
                          className="text-xs font-bold text-[#101828] hover:text-[#946200]"
                        >
                          View All Lab Tests →
                        </Link>
                      </div>
                      {testsLoading ? (
                        <p className="py-4 text-xs text-[#667085]">Loading available tests...</p>
                      ) : tests.length === 0 ? (
                        <p className="py-4 text-xs text-[#667085]">No diagnostic tests currently available.</p>
                      ) : (
                        <div className="grid max-h-[360px] grid-cols-3 gap-x-6 gap-y-2 overflow-y-auto pr-2">
                          {tests.slice(0, 39).map((t) => (
                            <Link
                              key={t.id}
                              to={`/tests/${t.slug}`}
                              onClick={() => setDesktopMenu(null)}
                              className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-[#101828] transition hover:bg-[#FFFCF3] hover:text-[#946200]"
                            >
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FFC700]" />
                              <span className="truncate">{t.name}</span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Health Packages (Dropdown) */}
              <div
                className="relative"
                onMouseEnter={() => setDesktopMenu('packages')}
                onMouseLeave={() => setDesktopMenu(null)}
              >
                <button
                  type="button"
                  aria-expanded={desktopMenu === 'packages'}
                  onClick={() => setDesktopMenu((m) => (m === 'packages' ? null : 'packages'))}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-semibold transition ${
                    desktopMenu === 'packages'
                      ? 'bg-[#FFF5CC] text-[#101828] ring-1 ring-[#FFC700]'
                      : 'text-[#101828] hover:bg-[#FFF5CC]/60'
                  }`}
                >
                  <span>Health Packages</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#946200]" />
                </button>

                {desktopMenu === 'packages' && (
                  <div className="absolute left-0 top-full z-40 w-80 pt-1">
                    <div className="rounded-2xl border border-[#E8E3D7] bg-white p-4 shadow-2xl">
                      <div className="mb-2.5 flex items-center justify-between border-b border-[#E8E3D7] pb-2">
                        <span className="text-[11px] font-bold uppercase tracking-widest text-[#946200]">
                          HEALTH PACKAGES
                        </span>
                        <Link
                          to="/packages"
                          onClick={() => setDesktopMenu(null)}
                          className="text-xs font-bold text-[#101828] hover:text-[#946200]"
                        >
                          View All →
                        </Link>
                      </div>
                      {packagesLoading ? (
                        <p className="py-3 text-xs text-[#667085]">Loading packages...</p>
                      ) : packages.length === 0 ? (
                        <p className="py-3 text-xs text-[#667085]">No health packages available.</p>
                      ) : (
                        <div className="space-y-1">
                          {packages.slice(0, 8).map((p) => (
                            <Link
                              key={p.id}
                              to={`/packages/${p.slug}`}
                              onClick={() => setDesktopMenu(null)}
                              className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#101828] transition hover:bg-[#FFF5CC]/60"
                            >
                              <span className="flex items-center gap-2 truncate">
                                <Package className="h-3.5 w-3.5 shrink-0 text-[#946200]" />
                                <span className="truncate">{p.name}</span>
                              </span>
                              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#667085]" />
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Nearby Labs */}
              <NavLink
                to="/labs"
                className={({ isActive }) =>
                  `rounded-xl px-3.5 py-2 text-[13px] font-semibold transition ${
                    isActive
                      ? 'bg-[#FFF5CC] text-[#101828]'
                      : 'text-[#101828] hover:bg-[#FFF5CC]/60'
                  }`
                }
              >
                Nearby Labs
              </NavLink>

              {/* 4. My Bookings */}
              <button
                type="button"
                onClick={() => handleProtectedNav('/account/bookings')}
                className="rounded-xl px-3.5 py-2 text-[13px] font-semibold text-[#101828] transition hover:bg-[#FFF5CC]/60"
              >
                My Bookings
              </button>

              {/* 5. My Reports (Prominent Yellow CTA) */}
              <button
                type="button"
                onClick={() => handleProtectedNav('/account/reports')}
                className="ml-1 inline-flex items-center gap-1.5 rounded-xl bg-[#FFC700] px-4 py-2 text-xs font-bold text-[#101828] shadow-xs transition hover:bg-[#FFB800]"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>My Reports</span>
              </button>
            </div>

            {/* Help & Support on far right */}
            <Link
              to="/support"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#101828] hover:text-[#946207]"
            >
              <HelpCircle className="h-4 w-4 text-[#946200]" />
              <span>Help & Support</span>
            </Link>
          </div>
        </nav>
      </header>

      {/* Mobile Full-Screen Navigation Menu */}
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#FFFCF3] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          {/* Mobile Menu Header */}
          <div className="flex items-center justify-between border-b border-[#E8E3D7] bg-white px-4 py-3.5">
            <BrandMark onNavigate={() => setMobileMenuOpen(false)} />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-[#101828] hover:bg-[#FFF5CC]/50"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Scrollable Mobile Menu Content */}
          <div className="flex-1 space-y-3 overflow-y-auto p-4 pb-6">
            {/* 1. Popular Tests Accordion (Expanded by default) */}
            <div className="rounded-2xl border border-[#E8E3D7] bg-white">
              <button
                type="button"
                aria-expanded={mobileTestsOpen}
                onClick={() => setMobileTestsOpen((v) => !v)}
                className="flex w-full items-center justify-between px-4 py-3.5 text-left"
              >
                <span className="flex items-center gap-2.5 text-sm font-bold text-[#101828]">
                  <FlaskConical className="h-4 w-4 text-[#946200]" />
                  <span>Popular Tests</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-[#667085] transition-transform ${
                    mobileTestsOpen ? 'rotate-180 text-[#946200]' : ''
                  }`}
                />
              </button>
              {mobileTestsOpen && (
                <div className="border-t border-[#E8E3D7] px-4 py-3">
                  {testsLoading ? (
                    <p className="text-xs text-[#667085]">Loading tests...</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                      {tests.slice(0, 20).map((t) => (
                        <Link
                          key={t.id}
                          to={`/tests/${t.slug}`}
                          onClick={() => setMobileMenuOpen(false)}
                          className="flex items-start gap-1.5 py-1 text-xs font-medium text-[#101828]"
                        >
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FFC700]" />
                          <span className="leading-snug">{t.name}</span>
                        </Link>
                      ))}
                    </div>
                  )}
                  <Link
                    to="/tests"
                    onClick={() => setMobileMenuOpen(false)}
                    className="mt-3 inline-block text-xs font-bold text-[#946200]"
                  >
                    View All Lab Tests →
                  </Link>
                </div>
              )}
            </div>

            {/* 2. Health Packages Accordion */}
            <div className="rounded-2xl border border-[#E8E3D7] bg-white">
              <button
                type="button"
                aria-expanded={mobilePackagesOpen}
                onClick={() => setMobilePackagesOpen((v) => !v)}
                className="flex w-full items-center justify-between px-4 py-3.5 text-left"
              >
                <span className="flex items-center gap-2.5 text-sm font-bold text-[#101828]">
                  <Package className="h-4 w-4 text-[#946200]" />
                  <span>Health Packages</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-[#667085] transition-transform ${
                    mobilePackagesOpen ? 'rotate-180 text-[#946200]' : ''
                  }`}
                />
              </button>
              {mobilePackagesOpen && (
                <div className="flex flex-wrap gap-2 border-t border-[#E8E3D7] px-4 py-3">
                  {packages.slice(0, 6).map((p) => (
                    <Link
                      key={p.id}
                      to={`/packages/${p.slug}`}
                      onClick={() => setMobileMenuOpen(false)}
                      className="rounded-full border border-[#E8E3D7] bg-[#FFFCF3] px-3 py-1.5 text-xs font-semibold text-[#101828]"
                    >
                      {p.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* 3. Nearby Labs */}
            <Link
              to="/labs"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between rounded-2xl border border-[#E8E3D7] bg-white px-4 py-3.5 text-sm font-bold text-[#101828]"
            >
              <span className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 text-[#946200]" />
                <span>Nearby Labs</span>
              </span>
              <ChevronRight className="h-4 w-4 text-[#667085]" />
            </Link>

            {/* 4. Help & Support */}
            <Link
              to="/support"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between rounded-2xl border border-[#E8E3D7] bg-white px-4 py-3.5 text-sm font-bold text-[#101828]"
            >
              <span className="flex items-center gap-2.5">
                <HelpCircle className="h-4 w-4 text-[#946200]" />
                <span>Help &amp; Support</span>
              </span>
              <ChevronRight className="h-4 w-4 text-[#667085]" />
            </Link>

            {/* Account & Report Shortcuts (redirects to login when signed out) */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => handleProtectedNav('/account/bookings')}
                className="flex w-full items-center justify-between rounded-2xl border border-[#E8E3D7] bg-white px-4 py-3.5 text-sm font-bold text-[#101828]"
              >
                <span className="flex items-center gap-2.5">
                  <CalendarCheck className="h-4 w-4 text-[#946200]" />
                  <span>My Bookings</span>
                </span>
                <ChevronRight className="h-4 w-4 text-[#667085]" />
              </button>
              <button
                type="button"
                onClick={() => handleProtectedNav('/account/reports')}
                className="flex w-full items-center justify-between rounded-2xl border border-[#E8E3D7] bg-white px-4 py-3.5 text-sm font-bold text-[#101828]"
              >
                <span className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 text-[#946200]" />
                  <span>My Reports</span>
                </span>
                <ChevronRight className="h-4 w-4 text-[#667085]" />
              </button>
            </div>
          </div>

          {/* 5. Bottom Sticky Action */}
          <div className="border-t border-[#E8E3D7] bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
            {isAuthenticated && user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleProfileOrWorkspaceClick();
                }}
                className="h-12 w-full rounded-xl bg-[#FFC700] text-sm font-bold text-[#101828] shadow-sm"
              >
                {isNonCustomerWorkspace ? `Open Workspace (${user.name})` : `My Account (${user.name})`}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('/login');
                }}
                className="h-12 w-full rounded-xl bg-[#FFC700] text-sm font-bold text-[#101828] shadow-sm"
              >
                Login / Sign Up
              </button>
            )}
          </div>
        </div>
      ) : null}

      {/* Mobile Sticky Bottom Navigation (hidden when keyboard is open) */}
      {!keyboardOpen ? (
        <nav
          aria-label="Mobile quick navigation"
          className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-[#E8E3D7] bg-white/95 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm lg:hidden"
        >
          {[
            { to: '/', label: 'Home', icon: Home, protectedRoute: false },
            { to: '/tests', label: 'Tests', icon: FlaskConical, protectedRoute: false },
            { to: '/account/bookings', label: 'Bookings', icon: CalendarCheck, protectedRoute: true },
            { to: '/account/reports', label: 'Reports', icon: FileText, protectedRoute: true },
            { to: '/account', label: 'Profile', icon: User, protectedRoute: true },
          ].map((item) => {
            const Icon = item.icon;
            const target =
              item.protectedRoute && (!isAuthenticated || !user)
                ? `/login?redirect=${encodeURIComponent(item.to)}`
                : item.to;
            return (
              <NavLink
                key={item.to}
                to={target}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                    isActive && !target.startsWith('/login')
                      ? 'font-bold text-[#946200]'
                      : 'text-[#667085]'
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
