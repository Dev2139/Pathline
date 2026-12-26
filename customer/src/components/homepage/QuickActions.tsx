import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  FileText,
  FileUp,
  HousePlus,
  MapPin,
  ShieldCheck,
  ShoppingCart,
  type LucideIcon,
} from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { useCartStore } from '../../stores/cartStore';
import { CollectionQuery } from './CollectionQuery';
import { PrescriptionUploadModal } from './PrescriptionUploadModal';

interface Action {
  label: string;
  hint: string;
  integratedHint: string;
  icon: LucideIcon;
  to?: string;
}

function useQuickActionItems(signedIn: boolean): Action[] {
  return [
    {
      label: 'Home Collection',
      hint: 'Sample pickup at your door',
      integratedHint: 'Sample collection at your doorstep.',
      icon: HousePlus,
    },
    {
      label: 'Upload Prescription',
      hint: 'Upload PDF, image or photo',
      integratedHint: 'Send prescription to our team.',
      icon: FileUp,
    },
    {
      label: 'My Reports',
      hint: 'View & download reports',
      integratedHint: 'View and download your reports.',
      icon: FileText,
      to: signedIn ? '/account/reports' : '/login?redirect=%2Faccount%2Freports',
    },
    {
      label: 'Nearby Labs',
      hint: 'Verified partner labs',
      integratedHint: 'Find verified partner laboratories.',
      icon: MapPin,
      to: '/labs',
    },
  ];
}

export function IntegratedQuickAccess({
  onHomeCollectionClick,
  interactive = true,
  variant = 'desktop',
  className = '',
}: {
  onHomeCollectionClick: () => void;
  interactive?: boolean;
  variant?: 'desktop' | 'mobile';
  className?: string;
}) {
  const signedIn = useAuthStore((s) => s.isAuthenticated && !!s.user);
  const actions = useQuickActionItems(signedIn);
  const isMobile = variant === 'mobile';

  return (
    <div
      aria-label="Quick access services"
      className={`bg-transparent ${isMobile ? 'py-2' : 'w-full'} ${className}`}
    >
      <div className={isMobile ? 'px-1' : ''}>
        <span className="mb-2 block h-1 w-9 rounded-full bg-[#FDEC00]" />
        <h2
          className={`font-heading font-extrabold leading-tight tracking-tight text-[#101828] ${
            isMobile ? 'text-[18px]' : 'text-[18px] xl:text-[21px]'
          }`}
        >
          Your Health, Made Simpler.
        </h2>
        <p
          className={`mt-1 leading-snug text-[#475467] ${
            isMobile ? 'text-[12.5px]' : 'text-[12px] xl:text-[13px]'
          }`}
        >
          Access essential diagnostic services, all in one place.
        </p>
      </div>

      <div
        className={`divide-y divide-[#E8D8AD]/75 border-t border-[#E8D8AD]/75 ${
          isMobile ? 'mt-3 px-1' : 'mt-3.5'
        }`}
      >
        {actions.map((action) => {
          const Icon = action.icon;
          const rowClass = `group -mx-2 flex w-[calc(100%+1rem)] items-center gap-3.5 rounded-lg px-2 text-left transition-all duration-200 hover:bg-[#FFF5D1]/65 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FDEC00] ${
            isMobile ? 'py-2.5' : 'py-2.5 xl:py-3'
          }`;
          const content = (
            <>
              <Icon
                className={`shrink-0 text-[#B47B00] transition-transform duration-200 group-hover:scale-110 group-hover:text-[#8F5F00] ${
                  isMobile ? 'h-[19px] w-[19px]' : 'h-[19px] w-[19px] xl:h-5 xl:w-5'
                }`}
                strokeWidth={1.85}
              />
              <span className="min-w-0 flex-1">
                <span
                  className={`block font-heading font-bold leading-snug text-[#101828] transition-colors group-hover:text-[#8F5F00] ${
                    isMobile ? 'text-[13.5px]' : 'text-[13.5px] xl:text-[14.5px]'
                  }`}
                >
                  {action.label}
                </span>
                <span
                  className={`mt-0.5 block font-medium leading-snug text-[#667085] ${
                    isMobile ? 'text-[11.5px]' : 'text-[11.5px] xl:text-[12px]'
                  }`}
                >
                  {action.integratedHint}
                </span>
              </span>
              <ArrowRight
                className="h-4 w-4 shrink-0 text-[#98A2B3] transition-all duration-200 group-hover:translate-x-1 group-hover:text-[#8F5F00]"
                strokeWidth={1.85}
              />
            </>
          );

          return action.to ? (
            <Link
              key={action.label}
              to={action.to}
              tabIndex={interactive ? undefined : -1}
              className={rowClass}
            >
              {content}
            </Link>
          ) : (
            <button
              key={action.label}
              type="button"
              tabIndex={interactive ? undefined : -1}
              onClick={onHomeCollectionClick}
              className={rowClass}
            >
              {content}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function QuickActions({
  className = '',
  hideHeroCard = false,
  collectionOpen,
  onCollectionOpenChange,
}: {
  className?: string;
  hideHeroCard?: boolean;
  collectionOpen?: boolean;
  onCollectionOpenChange?: (open: boolean) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [rxOpen, setRxOpen] = useState(false);
  const open = collectionOpen ?? internalOpen;
  const setOpen = (next: boolean) => {
    setInternalOpen(next);
    onCollectionOpenChange?.(next);
  };
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const { pathname } = useLocation();
  const signedIn = useAuthStore((s) => s.isAuthenticated && !!s.user);
  const cartCount = useCartStore((s) => s.items.length);
  const cardRef = useRef<HTMLElement>(null);
  const [docked, setDocked] = useState(false);

  // Once the hero card scrolls away, dock the same actions as a rail on the right edge.
  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) setDocked(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const actions = useQuickActionItems(signedIn);

  const railItems = [
    { label: 'My Cart', icon: ShoppingCart, to: '/cart', badge: cartCount },
    ...actions.map((a) => ({ ...a, badge: 0 })),
  ];

  const highlightedTileClasses =
    'border-transparent bg-gradient-to-r from-[#101828] via-[#3B2F0B] to-[#A16207] text-white shadow-[0_10px_24px_rgba(16,24,40,0.3)] [clip-path:polygon(0_0,100%_0,100%_calc(100%-14px),calc(100%-14px)_100%,0_100%)]';
  const interactiveTileClasses =
    'border-dotted border-[#101828]/35 bg-white text-[#101828] hover:border-transparent hover:bg-gradient-to-r hover:from-[#101828] hover:via-[#3B2F0B] hover:to-[#A16207] hover:text-white hover:shadow-[0_10px_24px_rgba(16,24,40,0.3)] hover:[clip-path:polygon(0_0,100%_0,100%_calc(100%-14px),calc(100%-14px)_100%,0_100%)] focus-visible:border-transparent focus-visible:bg-gradient-to-r focus-visible:from-[#101828] focus-visible:via-[#3B2F0B] focus-visible:to-[#A16207] focus-visible:text-white focus-visible:shadow-[0_10px_24px_rgba(16,24,40,0.3)] focus-visible:[clip-path:polygon(0_0,100%_0,100%_calc(100%-14px),calc(100%-14px)_100%,0_100%)]';

  return (
    <>
      <section
        ref={cardRef}
        aria-label="Quick actions"
        aria-hidden={hideHeroCard || undefined}
        className={`rounded-[24px] border border-[#EFE6CC] bg-white p-4 shadow-[0_24px_60px_rgba(16,24,40,0.18)] transition-opacity duration-300 sm:p-4 xl:p-5 ${
          hideHeroCard ? 'pointer-events-none invisible opacity-0' : 'opacity-100'
        } ${className}`}
      >
        <p className="font-heading text-[15px] font-medium leading-snug text-[#344054] sm:text-[15.5px] xl:text-[16.5px]">
          Your Trusted Partner for Diagnostic Tests at Home
        </p>
        <h2 className="mt-1.5 flex items-center gap-1.5 font-heading text-[14px] font-extrabold text-[#A16207] sm:text-[14.5px] xl:text-[15.5px]">
          <ShieldCheck className="h-4 w-4 shrink-0 sm:h-[18px] sm:w-[18px]" /> Verified Partner Labs Network
        </h2>

        <div className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-1 lg:gap-3">
          {actions.map((action) => {
            const Icon = action.icon;
            const routePath = action.to?.split('?')[0];
            const isSelected =
              selectedLabel === action.label ||
              (action.label === 'Home Collection' && open) ||
              (!!routePath && pathname === routePath);
            const isHomeCollection = action.label === 'Home Collection';
            const tile = `group relative flex min-w-0 items-center gap-2.5 rounded-xl border-2 px-2.5 py-3 text-left transition-all duration-200 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FDEC00] sm:gap-3 sm:px-4 ${
              isHomeCollection
                ? 'border-[#7DD3FC] bg-[#E0F2FE] text-[#0369A1] hover:border-[#38BDF8] hover:bg-[#BAE6FD]'
                : isSelected
                  ? highlightedTileClasses
                  : interactiveTileClasses
            }`;
            const body = (
              <>
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors sm:h-10 sm:w-10 ${
                    isSelected
                      ? 'bg-[#FDEC00] text-[#101828]'
                      : 'bg-[#FFF1C2] text-[#A16207] group-hover:bg-[#FDEC00] group-hover:text-[#101828] group-focus-visible:bg-[#FDEC00] group-focus-visible:text-[#101828]'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12.5px] font-extrabold leading-tight sm:truncate sm:text-sm sm:uppercase sm:tracking-wide">
                    {action.label}
                  </span>
                  <span
                    className={`hidden truncate text-[11.5px] font-medium transition-colors sm:block ${
                      isSelected
                        ? 'text-white/70'
                        : 'text-[#667085] group-hover:text-white/70 group-focus-visible:text-white/70'
                    }`}
                  >
                    {action.hint}
                  </span>
                </span>
                <ArrowRight className="hidden h-4 w-4 shrink-0 transition-transform group-hover:translate-x-1 sm:block" />
              </>
            );
            return action.to ? (
              <Link
                key={action.label}
                to={action.to}
                tabIndex={hideHeroCard ? -1 : undefined}
                onClick={() => setSelectedLabel(action.label)}
                className={tile}
              >
                {body}
              </Link>
            ) : (
              <button
                key={action.label}
                type="button"
                aria-pressed={isSelected}
                tabIndex={hideHeroCard ? -1 : undefined}
                className={tile}
                onClick={() => {
                  setSelectedLabel(action.label);
                  if (action.label === 'Upload Prescription') {
                    setRxOpen(true);
                  } else {
                    setOpen(true);
                  }
                }}
              >
                {body}
              </button>
            );
          })}
        </div>
      </section>
      {open && (
        <CollectionQuery
          close={() => {
            setOpen(false);
            setSelectedLabel((curr) => (curr === 'Home Collection' ? null : curr));
          }}
        />
      )}
      {rxOpen && (
        <PrescriptionUploadModal
          close={() => {
            setRxOpen(false);
            setSelectedLabel((curr) => (curr === 'Upload Prescription' ? null : curr));
          }}
        />
      )}

      {/* Docked quick-action rail (desktop) */}
      <nav
        aria-label="Quick links"
        aria-hidden={!docked || undefined}
        className={`fixed right-0 top-1/2 z-[33] hidden -translate-y-1/2 flex-col gap-2 rounded-l-2xl border border-r-0 border-[#F3DC9A] bg-white/95 p-2 shadow-[0_12px_36px_rgba(16,24,40,0.16)] backdrop-blur transition-all duration-300 lg:flex ${
          docked ? 'translate-x-0 opacity-100' : 'pointer-events-none translate-x-full opacity-0'
        }`}
      >
        {railItems.map((item) => {
          const Icon = item.icon;
          const tile =
            'group relative flex h-12 w-12 items-center justify-center rounded-xl border-2 border-dashed border-[#F0D98A] bg-[#FFFCF2] text-[#A16207] transition hover:border-solid hover:border-[#FDEC00] hover:bg-[#FDEC00] hover:text-[#101828] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FDEC00]';
          const inner = (
            <>
              <Icon className="h-5 w-5" />
              {item.badge > 0 ? (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
                  {item.badge}
                </span>
              ) : null}
              <span className="pointer-events-none absolute right-full mr-3 whitespace-nowrap rounded-lg bg-[#101828] px-3 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg transition group-hover:opacity-100 group-focus-visible:opacity-100">
                {item.label}
              </span>
            </>
          );
          return item.to ? (
            <Link
              key={item.label}
              to={item.to}
              aria-label={item.label}
              tabIndex={docked ? undefined : -1}
              className={tile}
            >
              {inner}
            </Link>
          ) : (
            <button
              key={item.label}
              type="button"
              aria-label={item.label}
              tabIndex={docked ? undefined : -1}
              onClick={() => setOpen(true)}
              className={tile}
            >
              {inner}
            </button>
          );
        })}
      </nav>
    </>
  );
}
