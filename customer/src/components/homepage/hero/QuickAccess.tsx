import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  FlaskConical,
  HousePlus,
  MapPin,
  ShoppingCart,
  type LucideIcon,
} from 'lucide-react';
import { useAuthStore } from '../../../stores/authStore';
import { useCartStore } from '../../../stores/cartStore';
import { CollectionQuery } from '../CollectionQuery';

interface QuickAccessItem {
  label: string;
  icon: LucideIcon;
  to?: string;
}

export function QuickAccess({
  collectionOpen,
  onCollectionOpenChange,
}: {
  collectionOpen: boolean;
  onCollectionOpenChange: (open: boolean) => void;
}) {
  const signedIn = useAuthStore((s) => s.isAuthenticated && !!s.user);
  const cartCount = useCartStore((s) => s.items.length);
  const anchorRef = useRef<HTMLElement>(null);
  const [docked, setDocked] = useState(false);

  useEffect(() => {
    const el = anchorRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) setDocked(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const items: QuickAccessItem[] = [
    {
      label: 'Popular Tests',
      icon: FlaskConical,
      to: '/tests',
    },
    {
      label: 'Home Collection',
      icon: HousePlus,
    },
    {
      label: 'My Reports',
      icon: FileText,
      to: signedIn ? '/account/reports' : '/login?redirect=%2Faccount%2Freports',
    },
    {
      label: 'Nearby Labs',
      icon: MapPin,
      to: '/labs',
    },
  ];

  const railItems = [
    { label: 'My Cart', icon: ShoppingCart, to: '/cart', badge: cartCount },
    ...items.map((item) => ({ ...item, badge: 0 })),
  ];

  return (
    <>
      <aside
        ref={anchorRef}
        aria-label="Quick Access"
        className="absolute right-1 top-1/2 z-10 -translate-y-1/2 bg-transparent sm:right-3 lg:right-5"
      >
        <div className="qa-list-container grid grid-cols-1 gap-0.5 sm:gap-2 lg:gap-4">
          {items.map((item, index) => {
            const Icon = item.icon;
            const tileClasses =
              'group flex size-10 flex-col items-center justify-center gap-1 rounded-xl bg-transparent text-center transition hover:bg-white/40 focus-visible:ring-2 focus-visible:ring-amber-700 sm:size-12 lg:h-24 lg:w-24';
            const inner = (
              <>
                <span
                  style={{ '--qa-delay': `${index * 1.2}s` } as CSSProperties}
                  className="animate-qa-icon flex size-9 items-center justify-center rounded-full bg-transparent drop-shadow-[0_0_3px_white] lg:size-12"
                >
                  <Icon
                    className="size-6 text-[#AD7900] lg:size-8"
                    strokeWidth={2.4}
                    aria-hidden="true"
                  />
                </span>
                <span className="sr-only font-heading text-xs font-bold leading-tight text-slate-950 [text-shadow:0_0_3px_white,0_0_6px_white,0_0_9px_white] lg:not-sr-only">
                  {item.label}
                </span>
              </>
            );

            return item.to ? (
              <Link key={item.label} to={item.to} className={tileClasses}>
                {inner}
              </Link>
            ) : (
              <button
                key={item.label}
                type="button"
                onClick={() => onCollectionOpenChange(true)}
                className={tileClasses}
              >
                {inner}
              </button>
            );
          })}
        </div>
      </aside>

      {collectionOpen ? <CollectionQuery close={() => onCollectionOpenChange(false)} /> : null}

      {/* Docked quick-action rail (desktop, shown once hero scrolls out of view) */}
      <nav
        aria-label="Quick links"
        aria-hidden={!docked || undefined}
        className={`fixed right-0 top-1/2 z-[33] hidden -translate-y-1/2 flex-col gap-2 rounded-l-2xl border border-r-0 border-[#FFE58A] bg-white/95 p-2 shadow-[0_12px_36px_rgba(17,24,39,0.16)] backdrop-blur transition-all duration-300 lg:flex ${
          docked ? 'translate-x-0 opacity-100' : 'pointer-events-none translate-x-full opacity-0'
        }`}
      >
        {railItems.map((item) => {
          const Icon = item.icon;
          const tile =
            'group relative flex h-12 w-12 items-center justify-center rounded-xl border-2 border-dashed border-[#FFE58A] bg-[#FBF7EE] text-[#B88000] transition hover:border-solid hover:border-[#FFC400] hover:bg-[#FFC400] hover:text-[#111827] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC400]';
          const inner = (
            <>
              <Icon className="h-5 w-5" />
              {item.badge > 0 ? (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
                  {item.badge}
                </span>
              ) : null}
              <span className="pointer-events-none absolute right-full mr-3 whitespace-nowrap rounded-lg bg-[#111827] px-3 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg transition group-hover:opacity-100 group-focus-visible:opacity-100">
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
              onClick={() => onCollectionOpenChange(true)}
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
