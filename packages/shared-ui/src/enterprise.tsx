import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { cn } from './index.js';

export interface NavGroup {
  label: string;
  collapsible?: boolean;
  items: Array<{
    key: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string | number;
  }>;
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
  headerRight?: React.ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  storageKey?: string;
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
  headerRight,
  breadcrumbs,
  storageKey = 'pathline_sidebar_collapsed',
  children,
}) => {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !storageKey) return false;
    try {
      return window.localStorage.getItem(storageKey) === '1';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem('pathline_theme_mode') === 'dark';
    } catch {
      return false;
    }
  });

  const toggleDarkMode = () => {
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenCommandPalette?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onOpenCommandPalette]);

  const sidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-[#111827] text-[#D0D5DD]">
      <div className="flex h-16 items-center justify-between border-b border-[#1F2937] px-3.5">
        <div className="flex items-center gap-2.5 overflow-hidden">
          {brandLogo ? (
            collapsed && !isMobile ? (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFCC00] font-extrabold text-[#101828]">
                P
              </span>
            ) : (
              <div className="flex min-w-0 flex-col justify-center">
                {brandLogo}
                <p className="mt-0.5 truncate text-[9px] font-bold uppercase tracking-wider text-[#FFCC00]">
                  {portalTitle}
                </p>
              </div>
            )
          ) : (
            <>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFCC00] font-extrabold text-[#101828]">
                +
              </span>
              {(!collapsed || isMobile) && (
                <div className="truncate leading-tight">
                  <p className="text-sm font-extrabold text-white">Pathline</p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#FFCC00]">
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
            className="rounded-lg p-1.5 text-[#98A2B3] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden rounded-lg p-1.5 text-[#98A2B3] hover:bg-[#1F2937] hover:text-white lg:inline-flex"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-4">
        {navGroups.map((group) => {
          const hasActive = group.items.some((item) => item.key === activeKey);
          const isGroupClosed = Boolean(closedGroups[group.label]) && !hasActive && !collapsed && !isMobile;
          return (
            <div key={group.label}>
              {(!collapsed || isMobile) && (
                <button
                  type="button"
                  onClick={() =>
                    setClosedGroups((prev) => ({
                      ...prev,
                      [group.label]: !prev[group.label],
                    }))
                  }
                  className="mb-1.5 flex w-full items-center justify-between px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-[#667085] hover:text-[#D0D5DD]"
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
                    return (
                      <button
                        key={item.key}
                        type="button"
                        title={collapsed && !isMobile ? item.label : undefined}
                        onClick={() => {
                          onSelectNav(item.key);
                          if (isMobile) setMobileOpen(false);
                        }}
                        className={cn(
                          'flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-colors',
                          active
                            ? 'bg-[#FFCC00] font-bold text-[#101828]'
                            : 'text-[#D0D5DD] hover:bg-[#1F2937] hover:text-white',
                        )}
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <Icon className="h-4 w-4 shrink-0" />
                          {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                        </span>
                        {(!collapsed || isMobile) && item.badge !== undefined ? (
                          <span
                            className={cn(
                              'ml-2 rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                              active ? 'bg-[#101828] text-[#FFCC00]' : 'bg-[#1F2937] text-[#FFCC00]',
                            )}
                          >
                            {item.badge}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-[#1F2937] p-3">
        <div className="flex items-center justify-between gap-2">
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{userName}</p>
              <p className="truncate text-[10px] text-[#98A2B3]">{userRole}</p>
            </div>
          )}
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            aria-label="Sign out"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#98A2B3] hover:bg-[#1F2937] hover:text-[#FFCC00]"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className={cn('flex min-h-screen', darkMode ? 'bg-[#0B1120] text-[#E4E7EC]' : 'bg-[#F8FAFC] text-[#344054]')}>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 transition-all duration-200 lg:block',
          collapsed ? 'w-[72px]' : 'w-[256px]',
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
            darkMode ? 'border-[#1F2937] bg-[#111827]' : 'border-[#E4E7EC] bg-white',
          )}
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg border border-[#E4E7EC] p-2 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className={cn(
                'flex items-center gap-2.5 rounded-xl border px-3 py-1.5 text-xs',
                darkMode
                  ? 'border-[#334155] bg-[#1E293B] text-[#94A3B8]'
                  : 'border-[#E4E7EC] bg-[#F8FAFC] text-[#667085] hover:border-[#FFCC00]',
              )}
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Search bookings, labs, tests...</span>
              <kbd className="rounded bg-[#E4E7EC]/70 px-1.5 py-0.5 text-[10px] font-semibold text-[#101828]">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            {headerRight}
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Toggle theme"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E4E7EC] hover:border-[#FFCC00]"
            >
              {darkMode ? <Sun className="h-4 w-4 text-[#FFCC00]" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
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
  tone?: 'yellow' | 'success' | 'info' | 'warning' | 'purple' | 'error';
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
    yellow: 'bg-[#FFF4C2] text-[#A16207]',
    success: 'bg-[#DCFCE7] text-[#15803D]',
    info: 'bg-[#DBEAFE] text-[#2563EB]',
    warning: 'bg-[#FEF3C7] text-[#D97706]',
    purple: 'bg-[#F3E8FF] text-[#7F56D9]',
    error: 'bg-[#FEE2E2] text-[#DC2626]',
  };
  const sparkStroke =
    tone === 'success'
      ? '#12B76A'
      : tone === 'info'
        ? '#2E90FA'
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
        'w-full rounded-2xl border border-[#E4E7EC] bg-white p-5 text-left shadow-sm transition-all',
        onClick && 'cursor-pointer hover:-translate-y-0.5 hover:border-[#FFC107] hover:shadow-md',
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
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
        tones[tone],
      )}
    >
      {children}
    </span>
  );
};

export const SideDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fixed inset-0 bg-black/45" onClick={onClose} />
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
