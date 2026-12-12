import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  FlaskConical,
  FileCheck2,
  Package,
  IndianRupee,
  UserRound,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Building2,
} from 'lucide-react';
import { useLabAuthStore } from '../../stores/labAuthStore';

export type LabNavTab =
  | 'dashboard'
  | 'bookings'
  | 'samples'
  | 'reports'
  | 'catalogue'
  | 'settlements'
  | 'profile';

interface LabShellProps {
  activeTab: LabNavTab;
  onTabChange: (tab: LabNavTab) => void;
  title: string;
  children: React.ReactNode;
}

const NAV_GROUPS: Array<{
  group: string;
  items: Array<{ id: LabNavTab; label: string; icon: React.ComponentType<{ className?: string }> }>;
}> = [
  {
    group: 'OVERVIEW',
    items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    group: 'BOOKING OPERATIONS',
    items: [{ id: 'bookings', label: 'Incoming Requests', icon: ClipboardList }],
  },
  {
    group: 'LABORATORY OPERATIONS',
    items: [
      { id: 'samples', label: 'Sample Receiving', icon: FlaskConical },
      { id: 'reports', label: 'Reports & Results', icon: FileCheck2 },
    ],
  },
  {
    group: 'BUSINESS MANAGEMENT',
    items: [
      { id: 'catalogue', label: 'Tests & Packages', icon: Package },
      { id: 'settlements', label: 'Earnings & Settlements', icon: IndianRupee },
    ],
  },
  {
    group: 'ACCOUNT',
    items: [{ id: 'profile', label: 'Laboratory Profile', icon: UserRound }],
  },
];

const MOBILE_TABS: Array<{ id: LabNavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'bookings', label: 'Bookings', icon: ClipboardList },
  { id: 'samples', label: 'Samples', icon: FlaskConical },
  { id: 'reports', label: 'Reports', icon: FileCheck2 },
  { id: 'catalogue', label: 'More', icon: Package },
];

export const LabShell: React.FC<LabShellProps> = ({ activeTab, onTabChange, title, children }) => {
  const { staff, logout } = useLabAuthStore();
  const [collapsed, setCollapsed] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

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

  return (
    <div className="flex min-h-screen bg-[#F8F9FB] text-[#101828]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden border-r border-[#E5E7EB] bg-white lg:flex lg:flex-col lg:justify-between ${
          collapsed ? 'lg:w-[76px]' : 'lg:w-64'
        } transition-all duration-150`}
      >
        <div>
          <div className="flex h-16 items-center justify-between border-b border-[#E5E7EB] px-4">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFC700] text-[#101828]">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8v8M8 12h8" strokeLinecap="round" />
                </svg>
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#101828]">Pathline</p>
                  <p className="truncate text-[10px] font-bold uppercase tracking-wider text-[#A66A00]">
                    Laboratory Partner
                  </p>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="rounded-lg p-1.5 text-[#667085] hover:bg-[#F8F9FB] hover:text-[#101828]"
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          </div>

          <nav className="space-y-4 p-3">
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
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onTabChange(item.id)}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                          active
                            ? 'bg-[#FFF5CC] text-[#101828] ring-1 ring-[#FFC700]'
                            : 'text-[#667085] hover:bg-[#F8F9FB] hover:text-[#101828]'
                        }`}
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#A66A00]' : 'text-[#667085]'}`} />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        <div className="border-t border-[#E5E7EB] p-3">
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#DC2626] transition hover:bg-red-50"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-white">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 lg:h-16 lg:px-8">
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-[#101828] lg:text-lg">{title}</h1>
              <p className="flex items-center gap-1 truncate text-[11px] text-[#667085]">
                <Building2 className="h-3 w-3 shrink-0 text-[#A66A00]" />
                <span>{staff?.laboratoryName ?? 'Partner Laboratory'}</span>
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <span className="hidden rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-[#079669] ring-1 ring-emerald-200 sm:inline-flex">
                Accepting Bookings
              </span>
              <button
                type="button"
                onClick={() => onTabChange('profile')}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#101828] text-xs font-bold text-[#FFC700]"
                title={staff?.fullName}
              >
                {(staff?.fullName || 'LB')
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

      {/* Mobile Bottom Navigation */}
      {!keyboardOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E5E7EB] bg-white pb-[env(safe-area-inset-bottom,0px)] lg:hidden"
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
