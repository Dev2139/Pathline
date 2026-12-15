import React, { useEffect, useState } from 'react';
import {
  House,
  ClipboardList,
  PackageCheck,
  IndianRupee,
  UserRound,
  LogOut,
  WifiOff,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Bell,
  Compass,
  Menu,
  X,
} from 'lucide-react';
import { useAgentAuthStore } from '../../stores/agentAuthStore';
import { agentClient } from '../../services/agentApi';
import { getAuthPortalOrigin } from '../../config/portals';
import type { AgentLocationState } from '../../hooks/useAgentLocation';

export type AgentNavTab =
  | 'overview'
  | 'assignments'
  | 'service-area'
  | 'samples'
  | 'earnings'
  | 'notifications'
  | 'profile';

interface AgentShellProps {
  activeTab: AgentNavTab;
  onTabChange: (tab: AgentNavTab) => void;
  title: string;
  location: AgentLocationState;
  notificationCount: number;
  children: React.ReactNode;
}

const SIDEBAR_STORAGE_KEY = 'pathline-collection-sidebar-collapsed';

const NAV_GROUPS: Array<{
  group: string;
  items: Array<{ id: AgentNavTab; label: string; icon: React.ComponentType<{ className?: string }> }>;
}> = [
  {
    group: 'FIELD OPERATIONS',
    items: [
      { id: 'overview', label: 'Overview', icon: House },
      { id: 'assignments', label: 'Assignments', icon: ClipboardList },
      { id: 'service-area', label: 'Service Area', icon: Compass },
      { id: 'samples', label: 'Sample Custody', icon: PackageCheck },
    ],
  },
  {
    group: 'FINANCIAL MANAGEMENT',
    items: [{ id: 'earnings', label: 'Earnings', icon: IndianRupee }],
  },
  {
    group: 'ACCOUNT',
    items: [
      { id: 'notifications', label: 'Notifications', icon: Bell },
      { id: 'profile', label: 'My Profile', icon: UserRound },
    ],
  },
];

const MOBILE_TABS: Array<{ id: AgentNavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Home', icon: House },
  { id: 'assignments', label: 'Assignments', icon: ClipboardList },
  { id: 'samples', label: 'Custody', icon: PackageCheck },
  { id: 'earnings', label: 'Earnings', icon: IndianRupee },
  { id: 'profile', label: 'Profile', icon: UserRound },
];

export const PathlineLogoMark: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'md' }) => (
  <div
    className={`flex shrink-0 items-center justify-center rounded-xl bg-[#FFC700] text-[#101828] shadow-xs ${
      size === 'sm' ? 'h-9 w-9' : 'h-10 w-10'
    }`}
  >
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" strokeLinecap="round" />
    </svg>
  </div>
);

export const AgentShell: React.FC<AgentShellProps> = ({
  activeTab,
  onTabChange,
  title,
  location,
  notificationCount,
  children,
}) => {
  const { agent, logout } = useAgentAuthStore();
  const handleCentralLogout = () => {
    void agentClient.post('/auth/logout').catch(() => null);
    logout();
    window.location.href = `${getAuthPortalOrigin()}/login`;
  };
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      }
      return next;
    });
  };

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') setKeyboardOpen(true);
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
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const isAvailable = agent?.availability === 'ONLINE';

  return (
    <div className="flex min-h-screen bg-[#F7F8FA] text-[#101828]">
      {/* Desktop Sidebar */}
      <aside
        className={`relative hidden shrink-0 border-r border-[#E4E7EC] bg-white transition-[width] duration-200 ease-in-out lg:flex lg:flex-col lg:justify-between ${
          collapsed ? 'lg:w-[80px]' : 'lg:w-[264px]'
        }`}
      >
        {/* Boundary Toggle Button */}
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute -right-3.5 top-5 z-40 flex h-7 w-7 items-center justify-center rounded-full border border-[#E4E7EC] bg-white text-[#101828] shadow-sm transition hover:bg-[#FFF9E5]"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>

        <div>
          {/* Sidebar Brand Header */}
          <div
            className={`flex h-16 items-center border-b border-[#E4E7EC] ${
              collapsed ? 'justify-center px-2' : 'gap-3 px-4'
            }`}
          >
            <PathlineLogoMark />
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-[#101828]">Pathline</p>
                <p className="truncate text-[10px] font-bold uppercase tracking-wider text-[#A66A00]">
                  COLLECTION PARTNER
                </p>
              </div>
            )}
          </div>

          <nav className="space-y-4 p-3" aria-label="Sidebar Navigation">
            {NAV_GROUPS.map((grp) => (
              <div key={grp.group}>
                {!collapsed && (
                  <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-[#667085]">
                    {grp.group}
                  </p>
                )}
                <div className="space-y-1">
                  {grp.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <div key={item.id} className="group relative">
                        <button
                          type="button"
                          onClick={() => onTabChange(item.id)}
                          aria-current={active ? 'page' : undefined}
                          aria-label={item.label}
                          className={`flex h-11 w-full items-center rounded-xl text-sm font-semibold transition ${
                            collapsed ? 'justify-center px-0' : 'justify-between px-3'
                          } ${
                            active
                              ? 'bg-[#FFF5CC] text-[#101828] ring-1 ring-[#FFC700]'
                              : 'text-[#667085] hover:bg-[#FFF9E5] hover:text-[#101828]'
                          }`}
                        >
                          <span className="flex items-center gap-3 overflow-hidden">
                            <Icon className={`h-5 w-5 shrink-0 ${active ? 'text-[#A66A00]' : 'text-[#667085]'}`} />
                            {!collapsed && <span className="truncate">{item.label}</span>}
                          </span>
                          {!collapsed && item.id === 'notifications' && notificationCount > 0 && (
                            <span className="rounded-full bg-[#FFC700] px-1.5 py-0.5 text-[10px] font-bold text-[#101828]">
                              {notificationCount}
                            </span>
                          )}
                        </button>
                        {collapsed && (
                          <span
                            role="tooltip"
                            className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg bg-[#101828] px-2.5 py-1.5 text-xs font-semibold text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
                          >
                            {item.label}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        <div className="border-t border-[#E4E7EC] p-3">
          <div className="group relative">
            <button
              type="button"
              onClick={handleCentralLogout}
              aria-label="Logout"
              className={`flex h-11 w-full items-center rounded-xl text-sm font-semibold text-[#DC2626] transition hover:bg-red-50 ${
                collapsed ? 'justify-center px-0' : 'gap-3 px-3'
              }`}
            >
              <LogOut className="h-5 w-5 shrink-0" />
              {!collapsed && <span>Logout</span>}
            </button>
            {collapsed && (
              <span
                role="tooltip"
                className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg bg-[#101828] px-2.5 py-1.5 text-xs font-semibold text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
              >
                Logout
              </span>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[#E4E7EC] bg-white">
          {!isOnline && (
            <div className="flex items-center justify-center gap-2 bg-[#DC2626] px-4 py-1.5 text-xs font-semibold text-white">
              <WifiOff className="h-3.5 w-3.5" />
              <span>You are currently offline. Actions requiring server validation are paused.</span>
            </div>
          )}
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 lg:h-16 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open navigation menu"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E4E7EC] bg-white text-[#101828] lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="lg:hidden">
                <PathlineLogoMark size="sm" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-base font-bold text-[#101828] lg:text-lg">{title}</h1>
                <p className="flex items-center gap-1 truncate text-[11px] text-[#667085]">
                  <MapPin className="h-3 w-3 shrink-0 text-[#A66A00]" />
                  <span>
                    {agent?.city ?? 'Ahmedabad'} • {agent?.zone ?? 'Service Zone'}
                    {location.status === 'detected' ? ' (GPS Active)' : ''}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => onTabChange('notifications')}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#E4E7EC] bg-white text-[#101828] hover:bg-[#F7F8FA]"
              >
                <Bell className="h-4 w-4" />
                {notificationCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FFC700] px-1 text-[10px] font-bold text-[#101828]">
                    {notificationCount}
                  </span>
                )}
              </button>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                  isAvailable
                    ? 'bg-emerald-50 text-[#059669] ring-1 ring-emerald-200'
                    : 'bg-amber-50 text-[#D97706] ring-1 ring-amber-200'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${isAvailable ? 'bg-[#059669]' : 'bg-[#D97706]'}`} />
                <span className="hidden sm:inline">{isAvailable ? 'Available' : 'Offline'}</span>
              </span>

              <button
                type="button"
                onClick={() => onTabChange('profile')}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#101828] text-xs font-bold text-[#FFC700]"
                title={agent?.fullName}
              >
                {(agent?.fullName || 'CP')
                  .split(' ')
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 pb-24 lg:px-8 lg:py-6 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Slide-Out Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col justify-between bg-white p-4 shadow-xl">
            <div className="overflow-y-auto">
              <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-4">
                <div className="flex items-center gap-2.5">
                  <PathlineLogoMark size="sm" />
                  <div>
                    <p className="text-sm font-bold text-[#101828]">Pathline</p>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#A66A00]">
                      COLLECTION PARTNER
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-lg p-2 text-[#667085]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-4 space-y-4">
                {NAV_GROUPS.map((grp) => (
                  <div key={grp.group}>
                    <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-[#667085]">
                      {grp.group}
                    </p>
                    <div className="space-y-1">
                      {grp.items.map((item) => {
                        const Icon = item.icon;
                        const active = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              onTabChange(item.id);
                              setDrawerOpen(false);
                            }}
                            className={`flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold ${
                              active ? 'bg-[#FFF5CC] text-[#101828]' : 'text-[#667085]'
                            }`}
                          >
                            <Icon className="h-5 w-5 shrink-0" />
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCentralLogout}
              className="flex h-11 w-full items-center gap-3 rounded-xl border-t border-[#E4E7EC] px-3 pt-3 text-sm font-semibold text-[#DC2626]"
            >
              <LogOut className="h-5 w-5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      {!keyboardOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E4E7EC] bg-white pb-[env(safe-area-inset-bottom,0px)] lg:hidden"
        >
          <div className="grid h-16 grid-cols-5">
            {MOBILE_TABS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition ${
                    active ? 'text-[#101828]' : 'text-[#667085]'
                  }`}
                >
                  <div
                    className={`flex h-7 w-11 items-center justify-center rounded-full ${
                      active ? 'bg-[#FFF5CC] text-[#101828]' : ''
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};
