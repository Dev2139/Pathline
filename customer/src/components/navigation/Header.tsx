import { CatalogueMenu } from './CatalogueMenu';
import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { prefetchRouteModule } from '../../services/prefetchEngine';
import {
  CalendarCheck,
  ChevronDown,
  ChevronRight,
  LogOut,
  FileText,
  FlaskConical,
  Handshake,
  HelpCircle,
  Home,
  MapPin,
  Menu,
  Package,
  Phone,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { resolveDashboardPath } from '@pathline/shared-types';
import { BrandMark } from '../common/BrandMark';
import { getSupportContactForLocation } from '../../config/brand';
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

const PARTNER_LINKS = [
  {
    to: '/partner/collection',
    label: 'Collection Partner',
    hint: 'Join our sample collection network',
  },
  {
    to: '/partner/laboratory',
    label: 'Laboratory Partner',
    hint: 'Collaborate with Pathline Diagnostic Lab',
  },
];

export const Header: React.FC = () => {
  const navigate = useNavigate();
  const { modalOpen: locationOpen, setModalOpen: setLocationOpen } = useLocationStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [callbackOpen, setCallbackOpen] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [desktopMenu, setDesktopMenu] = useState<'tests' | 'packages' | 'partner' | null>(null);
  const [mobileTestsOpen, setMobileTestsOpen] = useState(true);
  const [mobilePackagesOpen, setMobilePackagesOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [profileMenuOpen]);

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
  const route = useLocation();
  useEffect(() => setDesktopMenu(null), [route]);
  const location = useLocationStore(s => s.selectedLocation);
  const supportContact = getSupportContactForLocation(location?.state);
  const { data: catalogue = [], isLoading: testsLoading } = useTests();
  const tests = catalogue.filter(test => !test.excludeFromMenu);
  const { data: allPackages = [], isLoading: allPackagesLoading } = usePackages();
  const { data: locPackages, isLoading: locPackagesLoading } = usePackages(
    location ? { city: location.cityName, pincode: location.pincode } : undefined,
  );
  const packages = locPackages && locPackages.length > 0 ? locPackages : allPackages;
  const packagesLoading = packages.length === 0 && (locPackagesLoading || allPackagesLoading);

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
    const onOpenLocation = () => setLocationOpen(true);
    window.addEventListener('pathline-open-location', onOpenLocation);
    return () => window.removeEventListener('pathline-open-location', onOpenLocation);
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
    navigate('/', { replace: true });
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
        {/* Solid orange top brand strip touching the header logo row */}
        <div className="h-2.5 w-full bg-[#F97316]" aria-hidden="true" />
        {/* Primary Navigation Row (white background) */}
        <div className="bg-white">
        <div
          className={`flex w-full items-center gap-2 pl-0 pr-3 transition-[padding] duration-300 sm:gap-3 sm:pr-5 lg:pr-7 motion-reduce:transition-none ${
            scrolled ? 'pb-1.5 pt-0' : 'pb-2 pt-0'
          }`}
        >
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E8E3D7] bg-white text-[#101828] lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <BrandMark className="self-start rounded-none" />
          <LocationSelector onOpen={() => setLocationOpen(true)} variant="desktop" />

          <div className="hidden min-w-0 flex-1 justify-center px-6 lg:flex">
            <div className="w-full max-w-xl">
              <SearchAutocomplete menuOpen={!!desktopMenu} onSearchOpen={() => setDesktopMenu(null)} />
            </div>
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-2 lg:ml-0">
            {/* NABL Accredited logo */}
            <div
              title="NABL Accredited Diagnostic Standards"
              className="hidden shrink-0 items-center justify-center pt-2 sm:inline-flex"
            >
              <img
                src="https://res.cloudinary.com/c4dq5vvw/image/upload/w_120,h_120,c_limit,q_auto,f_auto/v1798474397/WhatsApp_Image_2026-12-28_at_1.52.55_PM.jpg"
                alt="NABL Accredited"
                width={48}
                height={48}
                decoding="async"
                className="h-11 w-auto object-contain mix-blend-multiply md:h-12"
              />
            </div>

            {supportContact.telHref ? (
              <a
                href={supportContact.telHref}
                aria-label={`Call support ${supportContact.phone}`}
                className="flex shrink-0 items-center gap-2 text-[#101828]"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FDEC00] text-[#101828] shadow-sm transition hover:bg-[#F5E000]">
                  <Phone className="h-4 w-4 text-[#101828]" />
                </span>
                <span className="hidden text-sm font-bold xl:inline">{supportContact.phone}</span>
              </a>
            ) : null}
          </div>

          {isAuthenticated && user ? (
            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                title={user.name}
                aria-label={`Account menu (${user.name})`}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E8E3D7] bg-white text-[#946200] shadow-sm transition hover:border-[#FDEC00] hover:bg-[#FFF9E5]"
              >
                <span className="text-xs font-extrabold text-[#101828]">
                  {user.name
                    ? user.name
                        .split(' ')
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((part) => part[0]?.toUpperCase())
                        .join('')
                    : <User className="h-4.5 w-4.5 text-[#946200]" />}
                </span>
              </button>

              {profileMenuOpen ? (
                <div
                  role="menu"
                  aria-label="Profile actions"
                  className="absolute right-0 top-[calc(100%+8px)] z-[80] w-52 overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white py-1.5 shadow-[0_14px_38px_rgba(16,24,40,0.16)]"
                >
                  <div className="border-b border-[#F2F4F7] px-3.5 py-2">
                    <p className="truncate text-xs font-extrabold text-[#101828]">{user.name}</p>
                    <p className="truncate text-[10px] font-medium text-[#667085]">
                      {user.email || user.phone || 'Signed in'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      handleProfileOrWorkspaceClick();
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-semibold text-[#344054] transition hover:bg-[#FFF9E5] hover:text-[#101828]"
                  >
                    <User className="h-4 w-4 text-[#946200]" />
                    <span>My Profile</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      void handleLogout();
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-semibold text-[#DC2626] transition hover:bg-[#FEF2F2]"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Logout</span>
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <YellowButton
              variant="secondary"
              onClick={() => {
                const current = `${route.pathname}${route.search}`;
                const target =
                  /^\/(?:login|register|forgot-password|reset-password)(?:[/?#]|$)/.test(current) ||
                  current === '/'
                    ? '/login'
                    : `/login?redirect=${encodeURIComponent(current)}`;
                navigate(target);
              }}
              className="h-10 shrink-0 whitespace-nowrap bg-[#22C55E] hover:bg-[#16A34A] active:bg-[#15803D] px-3 text-xs text-white sm:px-4 sm:text-sm"
            >
              <span className="sm:hidden">Login</span>
              <span className="hidden sm:inline">Login / Sign Up</span>
            </YellowButton>
          )}
        </div>
        </div>

        {/* Mobile location + search bar */}
        <div className="space-y-2 border-t border-[#E8E3D7] px-4 py-2.5 lg:hidden">
          <LocationSelector onOpen={() => setLocationOpen(true)} variant="mobile" />
          <SearchAutocomplete menuOpen={!!desktopMenu} onSearchOpen={() => setDesktopMenu(null)} />
        </div>

        {/* Desktop Secondary Navigation Row */}
        <nav
          ref={navRef}
          aria-label="Primary categories"
          className="relative hidden border-t border-[#D6E7F5] bg-[#EAF5FF] lg:block"
        >
          <div
            className={`mx-auto flex max-w-[1440px] items-center justify-between px-3 transition-[padding] duration-300 sm:px-5 lg:px-7 motion-reduce:transition-none ${
              scrolled ? 'py-1' : 'py-1.5'
            }`}
          >
            <div className="flex items-center gap-1">
              <NavLink
                to="/"
                end
                aria-label="Home"
                title="Home"
                onClick={() => {
                  if (route.pathname === '/') {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                className={({ isActive }) =>
                  `inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                    isActive
                      ? 'bg-[#D6E7F5] text-[#0F172A] ring-1 ring-[#93C5FD]'
                      : 'text-[#0F172A] hover:bg-[#D6E7F5]/70'
                  }`
                }
              >
                <Home className="h-4 w-4" />
              </NavLink>

              {(['tests', 'packages'] as const).map(kind => (
                <div key={kind} className="-my-2 py-2"
                  onMouseEnter={() => {
                    setDesktopMenu(kind);
                    prefetchRouteModule(kind === 'tests' ? '/tests' : '/packages');
                  }}
                  onTouchStart={() => {
                    prefetchRouteModule(kind === 'tests' ? '/tests' : '/packages');
                  }}
                  onMouseLeave={() => setDesktopMenu(null)}
                  onBlur={event => {
                    if (!event.currentTarget.contains(event.relatedTarget)) setDesktopMenu(null);
                  }}>
                  <button type="button" aria-expanded={desktopMenu === kind}
                    onClick={() => setDesktopMenu(kind)}
                    className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-semibold text-[#0F172A] hover:bg-[#D6E7F5]/70 aria-expanded:bg-[#D6E7F5] aria-expanded:ring-1 aria-expanded:ring-[#93C5FD]">
                    {kind === 'tests' ? 'Popular Tests' : 'Health Packages'}
                    <ChevronDown className="h-3.5 w-3.5 text-[#0369A1]" />
                  </button>
                  {desktopMenu === kind && (
                    <CatalogueMenu kind={kind} tests={tests} packages={packages}
                      loading={kind === 'tests' ? testsLoading && tests.length === 0 : packagesLoading && packages.length === 0} />
                  )}
                </div>
              ))}

              {/* 3. Nearby Labs */}
              <NavLink
                to="/labs"
                onMouseEnter={() => prefetchRouteModule('/labs')}
                onTouchStart={() => prefetchRouteModule('/labs')}
                onFocus={() => prefetchRouteModule('/labs')}
                className={({ isActive }) =>
                  `rounded-xl px-3 py-2 text-[13px] font-semibold transition ${
                    isActive
                      ? 'bg-[#D6E7F5] text-[#0F172A]'
                      : 'text-[#0F172A] hover:bg-[#D6E7F5]/70'
                  }`
                }
              >
                Nearby Labs
              </NavLink>

              {/* 4. Careers */}
              <NavLink
                to="/careers"
                className={({ isActive }) =>
                  `rounded-xl px-3 py-2 text-[13px] font-semibold transition ${
                    isActive
                      ? 'bg-[#D6E7F5] text-[#0F172A]'
                      : 'text-[#0F172A] hover:bg-[#D6E7F5]/70'
                  }`
                }
              >
                Careers
              </NavLink>

              {/* 5. My Reports */}
              <button
                type="button"
                onClick={() => handleProtectedNav('/account/reports')}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-semibold text-[#0F172A] transition hover:bg-[#D6E7F5]/70"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>My Reports</span>
              </button>
            </div>

            <div className="flex items-center gap-3">
              {/* Partner with us dropdown */}
              <div
                className="relative -my-2 py-2"
                onMouseEnter={() => setDesktopMenu('partner')}
                onMouseLeave={() => setDesktopMenu(null)}
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) setDesktopMenu(null);
                }}
              >
                <button
                  type="button"
                  aria-expanded={desktopMenu === 'partner'}
                  aria-haspopup="true"
                  onClick={() => setDesktopMenu(desktopMenu === 'partner' ? null : 'partner')}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E8D9A8] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#101828] transition hover:border-[#FDEC00] aria-expanded:border-[#FDEC00] aria-expanded:bg-[#FFF5CC]"
                >
                  <Handshake className="h-4 w-4 text-[#946200]" />
                  <span>Partner with us</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-[#946200] transition-transform ${
                      desktopMenu === 'partner' ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {desktopMenu === 'partner' ? (
                  <div className="absolute right-0 top-full z-50 w-64 rounded-2xl border border-[#EFE6CC] bg-white p-2 shadow-[0_18px_40px_rgba(16,24,40,0.14)]">
                    <p className="px-3 pb-1 pt-2 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-[#946200]">
                      Network with Pathline
                    </p>
                    {PARTNER_LINKS.map((item) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setDesktopMenu(null)}
                        className="block rounded-xl px-3 py-2.5 transition hover:bg-[#FFF5CC]"
                      >
                        <span className="block text-[13px] font-semibold text-[#101828]">
                          {item.label}
                        </span>
                        <span className="block text-[11.5px] text-[#667085]">{item.hint}</span>
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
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
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FDEC00]" />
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

            {/* 5. Partner with us */}
            <div className="rounded-2xl border border-[#E8E3D7] bg-white px-4 py-3">
              <p className="flex items-center gap-2.5 text-sm font-bold text-[#101828]">
                <Handshake className="h-4 w-4 text-[#946200]" />
                <span>Partner with us</span>
              </p>
              <div className="mt-2 space-y-1">
                {PARTNER_LINKS.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-between rounded-xl px-2 py-2 text-[13px] font-semibold text-[#101828] hover:bg-[#FFF5CC]/60"
                  >
                    <span>{item.label}</span>
                    <ChevronRight className="h-4 w-4 text-[#667085]" />
                  </Link>
                ))}
              </div>
            </div>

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
                className="h-12 w-full rounded-xl bg-[#FDEC00] text-sm font-bold text-[#101828] shadow-sm"
              >
                {isNonCustomerWorkspace ? `Open Workspace (${user.name})` : `My Account (${user.name})`}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  const current = `${route.pathname}${route.search}`;
                  const target =
                    /^\/(?:login|register|forgot-password|reset-password)(?:[/?#]|$)/.test(current) ||
                    current === '/'
                      ? '/login'
                      : `/login?redirect=${encodeURIComponent(current)}`;
                  navigate(target);
                }}
                className="h-12 w-full rounded-xl bg-[#FDEC00] text-sm font-bold text-[#101828] shadow-sm"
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
