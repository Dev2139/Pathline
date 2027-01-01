import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  User,
  X,
} from 'lucide-react';
import { cn } from './index.js';

export interface NavItem {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
  href?: string;
  target?: string;
  rel?: string;
  onClick?: () => void;
}

export interface NavGroup {
  label: string;
  collapsible?: boolean;
  items: NavItem[];
}

export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
}

export interface EnterpriseShellProps {
  portalTitle: string;
  brandLogo?: React.ReactNode;
  userName: string;
  userRole: string;
  navGroups: NavGroup[];
  activeKey: string;
  onSelectNav: (key: string) => void;
  onLogout: () => void;
  onOpenCommandPalette?: () => void;
  headerLeft?: React.ReactNode;
  headerRight?: React.ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  storageKey?: string;
  variant?: 'default' | 'admin-modern';
  collapsibleSidebar?: boolean;
  showThemeToggle?: boolean;
  profilePlacement?: 'sidebar' | 'header';
  profileLabel?: string;
  renderProfileDrawer?: (controls: { close: () => void }) => React.ReactNode;
  children: React.ReactNode;
}

export const EnterpriseShell: React.FC<EnterpriseShellProps> = ({
  portalTitle,
  brandLogo,
  userName,
  userRole,
  navGroups,
  activeKey,
  onSelectNav,
  onLogout,
  onOpenCommandPalette,
  headerLeft,
  headerRight,
  breadcrumbs,
  storageKey = 'pathline_sidebar_collapsed',
  variant = 'default',
  collapsibleSidebar = true,
  showThemeToggle = true,
  profilePlacement = 'sidebar',
  profileLabel = 'Administrator',
  renderProfileDrawer,
  children,
}) => {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (!collapsibleSidebar || typeof window === 'undefined' || !storageKey) return false;
    try {
      return window.localStorage.getItem(storageKey) === '1';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const profileDrawerRef = useRef<HTMLDivElement>(null);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (!showThemeToggle || typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem('pathline_theme_mode') === 'dark';
    } catch {
      return false;
    }
  });

  const isModernAdmin = variant === 'admin-modern';
  const effectiveCollapsed = collapsibleSidebar ? collapsed : false;
  const effectiveDarkMode = showThemeToggle ? darkMode : false;

  const toggleDarkMode = () => {
    if (!showThemeToggle) return;
    setDarkMode((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem('pathline_theme_mode', next ? 'dark' : 'light');
        } catch {
          // ignore
        }
      }
      return next;
    });
  };
  const [closedGroups, setClosedGroups] = useState<Record<string, boolean>>({});

  const toggleCollapsed = () => {
    if (!collapsibleSidebar) return;
    setCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined' && storageKey) {
        try {
          window.localStorage.setItem(storageKey, next ? '1' : '0');
        } catch {
          // ignore storage quota errors
        }
      }
      return next;
    });
  };

  const [navSearchQuery, setNavSearchQuery] = useState('');
  const [navSearchOpen, setNavSearchOpen] = useState(false);
  const [navSearchIdx, setNavSearchIdx] = useState(0);
  const navSearchRef = useRef<HTMLDivElement>(null);
  const navSearchInputRef = useRef<HTMLInputElement>(null);

  const searchableSections = React.useMemo(() => {
    const list: Array<{ key: string; label: string; group: string }> = [];
    for (const group of navGroups) {
      for (const item of group.items) {
        if (!list.some((x) => x.key === item.key)) {
          list.push({ key: item.key, label: item.label, group: group.label });
        }
      }
    }
    return list;
  }, [navGroups]);

  const filteredSections = React.useMemo(() => {
    const q = navSearchQuery.trim().toLowerCase();
    if (!q) return searchableSections.slice(0, 8);
    return searchableSections
      .filter(
        (s) =>
          s.label.toLowerCase().includes(q) ||
          s.group.toLowerCase().includes(q) ||
          s.key.toLowerCase().includes(q),
      )
      .slice(0, 10);
  }, [navSearchQuery, searchableSections]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        navSearchInputRef.current?.focus();
        setNavSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!navSearchOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (!navSearchRef.current?.contains(e.target as Node)) {
        setNavSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [navSearchOpen]);

  useEffect(() => {
    if (!profileOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const inTrigger = Boolean(profileRef.current?.contains(target));
      const inDrawer = Boolean(profileDrawerRef.current?.contains(target));
      if (!inTrigger && !inDrawer) {
        setProfileOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [profileOpen]);

  const sidebarContent = (isMobile: boolean) => (
    <div
      className={cn(
        'flex h-full flex-col',
        isModernAdmin
          ? 'border-r border-[#E4E7EC] bg-white text-[#344054]'
          : 'bg-[#111827] text-[#D0D5DD]',
      )}
    >
      <div
        className={cn(
          'flex h-16 items-center justify-between border-b px-4',
          isModernAdmin ? 'border-[#E4E7EC]' : 'border-[#1F2937]',
        )}
      >
        <div className="flex items-center gap-2.5 overflow-hidden">
          {brandLogo ? (
            effectiveCollapsed && !isMobile ? (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDEC00] font-extrabold text-[#101828]">
                P
              </span>
            ) : (
              <div className="flex min-w-0 flex-col justify-center">
                {brandLogo}
                {portalTitle ? (
                  <p
                    className={cn(
                      'mt-0.5 truncate text-[9.5px] font-bold uppercase tracking-[0.12em]',
                      isModernAdmin ? 'text-[#667085]' : 'text-[#FDEC00]',
                    )}
                  >
                    {portalTitle}
                  </p>
                ) : null}
              </div>
            )
          ) : (
            <>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDEC00] font-extrabold text-[#101828]">
                +
              </span>
              {(!effectiveCollapsed || isMobile) && (
                <div className="truncate leading-tight">
                  <p
                    className={cn(
                      'text-sm font-extrabold',
                      isModernAdmin ? 'text-[#101828]' : 'text-white',
                    )}
                  >
                    Pathline
                  </p>
                  <p
                    className={cn(
                      'text-[10px] font-semibold uppercase tracking-wider',
                      isModernAdmin ? 'text-[#667085]' : 'text-[#FDEC00]',
                    )}
                  >
                    {portalTitle}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
            className={cn(
              'rounded-lg p-1.5',
              isModernAdmin
                ? 'text-[#667085] hover:bg-[#F8FAFC] hover:text-[#101828]'
                : 'text-[#98A2B3] hover:text-white',
            )}
          >
            <X className="h-5 w-5" />
          </button>
        ) : collapsibleSidebar ? (
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={effectiveCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden rounded-lg p-1.5 text-[#98A2B3] hover:bg-[#1F2937] hover:text-white lg:inline-flex"
          >
            {effectiveCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        ) : null}
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
        {navGroups.map((group) => {
          const hasActive = group.items.some((item) => item.key === activeKey);
          const isGroupClosed =
            Boolean(closedGroups[group.label]) && !hasActive && !effectiveCollapsed && !isMobile;
          return (
            <div key={group.label}>
              {(!effectiveCollapsed || isMobile) && (
                <button
                  type="button"
                  onClick={() =>
                    setClosedGroups((prev) => ({
                      ...prev,
                      [group.label]: !prev[group.label],
                    }))
                  }
                  className={cn(
                    'mb-1.5 flex w-full items-center justify-between px-2.5 text-[10px] font-bold uppercase tracking-[0.12em] transition-colors',
                    isModernAdmin
                      ? 'text-[#98A2B3] hover:text-[#475467]'
                      : 'text-[#667085] hover:text-[#D0D5DD]',
                  )}
                >
                  <span>{group.label}</span>
                  {group.collapsible !== false ? (
                    <ChevronDown
                      className={cn(
                        'h-3 w-3 transition-transform',
                        isGroupClosed ? '-rotate-90' : 'rotate-0',
                      )}
                    />
                  ) : null}
                </button>
              )}
              {!isGroupClosed ? (
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = item.key === activeKey;
                    const itemClass = cn(
                      'group flex w-full items-center justify-between px-3 py-2 text-[12.5px] font-medium transition-colors',
                      isModernAdmin
                        ? active
                          ? 'rounded-r-lg border-l-[3px] border-[#FDEC00] bg-[#FFF8DF] font-semibold text-[#101828]'
                          : 'rounded-lg text-[#475467] hover:bg-[#F8FAFC] hover:text-[#101828]'
                        : active
                          ? 'rounded-xl bg-[#FDEC00] font-bold text-[#101828]'
                          : 'rounded-xl text-[#D0D5DD] hover:bg-[#1F2937] hover:text-white',
                    );
                    const inner = (
                      <>
                        <span className="flex items-center gap-2.5 truncate">
                          <Icon
                            className={cn(
                              'h-4 w-4 shrink-0 transition-colors',
                              isModernAdmin
                                ? active
                                  ? 'text-[#A16207]'
                                  : 'text-[#667085] group-hover:text-[#101828]'
                                : '',
                            )}
                          />
                          {(!effectiveCollapsed || isMobile) && (
                            <span className="truncate">{item.label}</span>
                          )}
                        </span>
                        {(!effectiveCollapsed || isMobile) && item.badge !== undefined ? (
                          <span
                            className={cn(
                              'ml-2 rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                              isModernAdmin
                                ? active
                                  ? 'bg-[#FEF3C7] text-[#92400E]'
                                  : 'bg-[#F2F4F7] text-[#475467]'
                                : active
                                  ? 'bg-[#101828] text-[#FDEC00]'
                                  : 'bg-[#1F2937] text-[#FDEC00]',
                            )}
                          >
                            {item.badge}
                          </span>
                        ) : null}
                      </>
                    );

                    if (item.href) {
                      return (
                        <a
                          key={item.key}
                          href={item.href}
                          target={item.target}
                          rel={item.rel}
                          title={effectiveCollapsed && !isMobile ? item.label : undefined}
                          onClick={() => {
                            if (isMobile) setMobileOpen(false);
                          }}
                          className={itemClass}
                        >
                          {inner}
                        </a>
                      );
                    }

                    return (
                      <button
                        key={item.key}
                        type="button"
                        title={effectiveCollapsed && !isMobile ? item.label : undefined}
                        onClick={() => {
                          if (item.onClick) {
                            item.onClick();
                          } else {
                            onSelectNav(item.key);
                          }
                          if (isMobile) setMobileOpen(false);
                        }}
                        className={itemClass}
                      >
                        {inner}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </nav>

      {profilePlacement === 'sidebar' ? (
        <div
          className={cn(
            'border-t p-3',
            isModernAdmin ? 'border-[#E4E7EC]' : 'border-[#1F2937]',
          )}
        >
          <div className="flex items-center justify-between gap-2">
            {(!effectiveCollapsed || isMobile) && (
              <div className="min-w-0">
                <p
                  className={cn(
                    'truncate text-xs font-semibold',
                    isModernAdmin ? 'text-[#101828]' : 'text-white',
                  )}
                >
                  {userName}
                </p>
                <p className="truncate text-[10px] text-[#98A2B3]">{userRole}</p>
              </div>
            )}
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              aria-label="Sign out"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#98A2B3] hover:bg-[#1F2937] hover:text-[#FDEC00]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );

  return (
    <div
      className={cn(
        'flex min-h-screen',
        effectiveDarkMode ? 'bg-[#0B1120] text-[#E4E7EC]' : 'bg-[#F8FAFC] text-[#344054]',
      )}
    >
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 transition-all duration-200 lg:block',
          effectiveCollapsed ? 'w-[72px]' : 'w-[256px]',
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-72 max-w-[85vw]">{sidebarContent(true)}</div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className={cn(
            'sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b px-4 sm:px-6',
            effectiveDarkMode ? 'border-[#1F2937] bg-[#111827]' : 'border-[#E4E7EC] bg-white',
          )}
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg border border-[#E4E7EC] p-2 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            {headerLeft}
            <div ref={navSearchRef} className="relative w-full max-w-xs sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
              <input
                ref={navSearchInputRef}
                type="text"
                value={navSearchQuery}
                onFocus={() => {
                  setNavSearchOpen(true);
                  setNavSearchIdx(0);
                }}
                onChange={(e) => {
                  setNavSearchQuery(e.target.value);
                  setNavSearchOpen(true);
                  setNavSearchIdx(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setNavSearchOpen(false);
                    navSearchInputRef.current?.blur();
                    return;
                  }
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setNavSearchOpen(true);
                    setNavSearchIdx((i) =>
                      filteredSections.length ? (i + 1) % filteredSections.length : 0,
                    );
                    return;
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setNavSearchOpen(true);
                    setNavSearchIdx((i) =>
                      filteredSections.length
                        ? (i - 1 + filteredSections.length) % filteredSections.length
                        : 0,
                    );
                    return;
                  }
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const match = filteredSections[navSearchIdx] ?? filteredSections[0];
                    if (match) {
                      onSelectNav(match.key);
                      setNavSearchQuery('');
                      setNavSearchOpen(false);
                      navSearchInputRef.current?.blur();
                    }
                  }
                }}
                placeholder="Search sections & pages..."
                aria-label="Search portal sections"
                className={cn(
                  'h-9 w-full rounded-xl border pl-9 pr-14 text-xs font-medium outline-none transition',
                  effectiveDarkMode
                    ? 'border-[#334155] bg-[#1E293B] text-white placeholder:text-[#94A3B8] focus:border-[#FDEC00]'
                    : 'border-[#E4E7EC] bg-[#F8FAFC] text-[#101828] placeholder:text-[#667085] focus:border-[#047857] focus:bg-white',
                )}
              />
              <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded bg-[#E4E7EC]/70 px-1.5 py-0.5 text-[10px] font-semibold text-[#101828] sm:inline">
                Ctrl K
              </kbd>

              {navSearchOpen ? (
                <div
                  role="listbox"
                  className={cn(
                    'absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-72 overflow-y-auto rounded-xl border p-1 shadow-xl',
                    effectiveDarkMode
                      ? 'border-[#334155] bg-[#1E293B]'
                      : 'border-[#E4E7EC] bg-white',
                  )}
                >
                  {filteredSections.length === 0 ? (
                    <p className="px-3 py-2.5 text-xs text-[#667085]">
                      No matching section found.
                    </p>
                  ) : (
                    filteredSections.map((section, idx) => (
                      <button
                        key={section.key}
                        type="button"
                        role="option"
                        aria-selected={idx === navSearchIdx}
                        onMouseEnter={() => setNavSearchIdx(idx)}
                        onClick={() => {
                          onSelectNav(section.key);
                          setNavSearchQuery('');
                          setNavSearchOpen(false);
                        }}
                        className={cn(
                          'flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition',
                          idx === navSearchIdx
                            ? 'bg-[#FFF9E5] font-bold text-[#101828]'
                            : effectiveDarkMode
                              ? 'text-[#E2E8F0] hover:bg-[#334155]'
                              : 'text-[#344054] hover:bg-[#F8FAFC]',
                        )}
                      >
                        <span className="truncate font-semibold">{section.label}</span>
                        <span className="shrink-0 rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-semibold text-[#64748B]">
                          {section.group}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {headerRight}
            {showThemeToggle ? (
              <button
                type="button"
                onClick={toggleDarkMode}
                aria-label="Toggle theme"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E4E7EC] hover:border-[#FDEC00]"
              >
                {effectiveDarkMode ? (
                  <Sun className="h-4 w-4 text-[#FDEC00]" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>
            ) : null}
            {profilePlacement === 'header' ? (
              <div ref={profileRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((open) => !open)}
                  aria-haspopup={renderProfileDrawer ? 'dialog' : 'menu'}
                  aria-expanded={profileOpen}
                  aria-label={`${profileLabel} profile menu`}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E7EC] bg-[#FFFCF2] text-[#101828] transition-colors hover:border-[#FDEC00] hover:bg-[#FFF8DF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FDEC00]"
                >
                  <User className="h-4 w-4 text-[#A16207]" />
                </button>
                {profileOpen && !renderProfileDrawer ? (
                  <div
                    role="menu"
                    aria-label={`${profileLabel} account options`}
                    className="absolute right-0 z-50 mt-2 w-56 rounded-xl border border-[#E4E7EC] bg-white p-1.5 shadow-[0_12px_32px_rgba(16,24,40,0.12)]"
                  >
                    <div className="border-b border-[#F2F4F7] px-3 py-2">
                      <p className="truncate text-xs font-bold text-[#101828]">{userName}</p>
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileOpen(false);
                        onLogout();
                      }}
                      className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-[#DC2626] transition-colors hover:bg-[#FEF2F2]"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Logout</span>
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </header>

        {profilePlacement === 'header' && renderProfileDrawer && profileOpen ? (
          <div
            className="fixed inset-0 z-50 flex justify-end"
            role="dialog"
            aria-modal="true"
            aria-label={`${profileLabel} profile workspace`}
          >
            <div
              className="fixed inset-0 bg-[#101828]/35 backdrop-blur-md transition-opacity"
              onClick={() => setProfileOpen(false)}
            />
            <div
              ref={profileDrawerRef}
              className="relative z-10 flex h-full w-full flex-col bg-white shadow-[-16px_0_48px_rgba(16,24,40,0.18)] md:w-1/2"
            >
              {renderProfileDrawer({ close: () => setProfileOpen(false) })}
            </div>
          </div>
        ) : null}

        <main data-admin={isModernAdmin || undefined} className="min-w-0 flex-1 p-4 sm:p-6">
          {breadcrumbs && breadcrumbs.length > 0 ? (
            <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-[#667085]">
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={`${crumb.label}-${idx}`}>
                  {idx > 0 ? <span className="text-[#CBD5E1]">/</span> : null}
                  {crumb.onClick ? (
                    <button
                      type="button"
                      onClick={crumb.onClick}
                      className="font-medium hover:text-[#101828] hover:underline"
                    >
                      {crumb.label}
                    </button>
                  ) : (
                    <span className="font-semibold text-[#101828]">{crumb.label}</span>
                  )}
                </React.Fragment>
              ))}
            </nav>
          ) : null}
          {children}
        </main>
      </div>
    </div>
  );
};

export const KpiCard: React.FC<{
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'yellow' | 'success' | 'info' | 'warning' | 'purple' | 'error' | 'teal' | 'indigo';
  deltaText?: string | null;
  deltaDirection?: 'up' | 'down' | 'flat';
  sparkline?: number[];
  tooltip?: string;
  onClick?: () => void;
}> = ({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'yellow',
  deltaText,
  deltaDirection = 'flat',
  sparkline,
  tooltip,
  onClick,
}) => {
  const toneClasses = {
    yellow: 'bg-[#FFF3BF] text-[#A16207]',
    success: 'bg-[#D1FAE5] text-[#047857]',
    info: 'bg-[#DBEAFE] text-[#1D4ED8]',
    warning: 'bg-[#FEF3C7] text-[#B45309]',
    purple: 'bg-[#EDE9FE] text-[#6D28D9]',
    error: 'bg-[#FFE4E6] text-[#BE123C]',
    teal: 'bg-[#CCFBF1] text-[#0F766E]',
    indigo: 'bg-[#E0E7FF] text-[#4338CA]',
  };
  const surfaceClasses = {
    yellow: 'border-[#FDE68A] bg-gradient-to-br from-[#FFFDF2] via-[#FFF9E5] to-white hover:border-[#F59E0B]',
    success: 'border-[#A7F3D0] bg-gradient-to-br from-[#F0FDF4] via-[#ECFDF5] to-white hover:border-[#10B981]',
    info: 'border-[#BFDBFE] bg-gradient-to-br from-[#EFF6FF] via-[#F0F9FF] to-white hover:border-[#3B82F6]',
    warning: 'border-[#FDE68A] bg-gradient-to-br from-[#FFFBEB] via-[#FEF3C7]/40 to-white hover:border-[#F59E0B]',
    purple: 'border-[#DDD6FE] bg-gradient-to-br from-[#F5F3FF] via-[#FAF5FF] to-white hover:border-[#8B5CF6]',
    error: 'border-[#FECDD3] bg-gradient-to-br from-[#FFF1F2] via-[#FEF2F2] to-white hover:border-[#F43F5E]',
    teal: 'border-[#99F6E4] bg-gradient-to-br from-[#F0FDFA] via-[#ECFEFF] to-white hover:border-[#14B8A6]',
    indigo: 'border-[#C7D2FE] bg-gradient-to-br from-[#EEF2FF] via-[#F5F7FF] to-white hover:border-[#6366F1]',
  };
  const sparkStroke =
    tone === 'success'
      ? '#12B76A'
      : tone === 'info'
        ? '#2E90FA'
        : tone === 'teal'
          ? '#0F766E'
          : tone === 'indigo'
            ? '#4338CA'
            : tone === 'purple'
              ? '#7F56D9'
              : tone === 'error'
                ? '#F04438'
                : '#FFC107';

  const sparkPoints = (() => {
    if (!sparkline || sparkline.length < 2) return null;
    const min = Math.min(...sparkline);
    const max = Math.max(...sparkline);
    const range = max - min || 1;
    return sparkline
      .map((val, idx) => {
        const x = (idx / (sparkline.length - 1)) * 64;
        const y = 20 - ((val - min) / range) * 16;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  })();

  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      title={tooltip}
      className={cn(
        'w-full rounded-2xl border p-5 text-left shadow-sm transition-all duration-200',
        surfaceClasses[tone],
        onClick && 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#667085]">{label}</p>
        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', toneClasses[tone])}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <div>
          <p className="font-heading text-2xl font-extrabold tabular-nums text-[#101828]">
            {value}
          </p>
          {deltaText ? (
            <p
              className={cn(
                'mt-1 text-[11px] font-bold',
                deltaDirection === 'up'
                  ? 'text-[#12B76A]'
                  : deltaDirection === 'down'
                    ? 'text-[#F04438]'
                    : 'text-[#667085]',
              )}
            >
              {deltaText}
            </p>
          ) : null}
        </div>
        {sparkPoints ? (
          <svg width="64" height="22" viewBox="0 0 64 22" className="shrink-0 overflow-visible" aria-hidden="true">
            <polyline fill="none" stroke={sparkStroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={sparkPoints} />
          </svg>
        ) : null}
      </div>
      {hint ? <p className="mt-1.5 text-xs text-[#667085]">{hint}</p> : null}
    </Wrapper>
  );
};

export const EnterpriseBadge: React.FC<{
  children: React.ReactNode;
  tone?: 'yellow' | 'success' | 'warning' | 'error' | 'info' | 'neutral';
}> = ({ children, tone = 'neutral' }) => {
  const tones = {
    yellow: 'bg-[#FFF4C2] text-[#A16207] border-[#FDE68A]',
    success: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
    warning: 'bg-[#FEF3C7] text-[#D97706] border-[#FDE68A]',
    error: 'bg-[#FEE2E2] text-[#DC2626] border-[#FECACA]',
    info: 'bg-[#DBEAFE] text-[#2563EB] border-[#BFDBFE]',
    neutral: 'bg-[#F8FAFC] text-[#344054] border-[#E4E7EC]',
  };
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-tight',
        tones[tone],
      )}
    >
      {children}
    </span>
  );
};

let activeSideDrawerCount = 0;

export const SideDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, children }) => {
  React.useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    activeSideDrawerCount += 1;
    document.body.style.overflow = 'hidden';
    return () => {
      activeSideDrawerCount = Math.max(0, activeSideDrawerCount - 1);
      if (activeSideDrawerCount === 0) {
        document.body.style.overflow = '';
      }
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-md" onClick={onClose} />
      <div className="relative z-10 flex h-full w-full max-w-[540px] flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E4E7EC] px-6 py-4">
          <h3 className="font-heading text-lg font-bold text-[#101828]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg p-1.5 text-[#667085] hover:bg-[#F8FAFC] hover:text-[#101828]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
};
