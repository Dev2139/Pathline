import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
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
  description: string;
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
      description: 'Explore available diagnostic tests.',
      icon: FlaskConical,
      to: '/tests',
    },
    {
      label: 'Home Collection',
      description: 'Sample collection at your doorstep.',
      icon: HousePlus,
    },
    {
      label: 'My Reports',
      description: 'View and download your reports.',
      icon: FileText,
      to: signedIn ? '/account/reports' : '/login?redirect=%2Faccount%2Freports',
    },
    {
      label: 'Nearby Labs',
      description: 'Find verified partner laboratories.',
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
        className="w-full bg-transparent"
      >
        <div>
          <h2 className="font-heading text-[22px] font-extrabold leading-tight tracking-tight text-[#111827] xl:text-[25px]">
            Your Health, Made Simpler.
          </h2>
          <p className="mt-1 text-[13.5px] leading-snug text-[#475569] xl:text-[14.5px]">
            Access essential diagnostic services, all in one place.
          </p>
        </div>

        <div className="qa-list-container mt-3 grid grid-cols-1 sm:grid-cols-2 sm:gap-x-6 lg:mt-4 lg:grid-cols-1 lg:gap-x-0">
          {items.map((item, index) => {
            const Icon = item.icon;
            const rowClasses =
              'group flex w-full items-center gap-3 border-b border-[#111827]/12 py-2.5 text-left transition-colors duration-200 last:border-b-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] sm:border-b sm:last:border-b lg:py-3 lg:last:border-b-0';
            const animStyle = { '--qa-delay': `${index * 1.2}s` } as CSSProperties;

            const inner = (
              <>
                <span
                  style={animStyle}
                  className="animate-qa-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFF4C2]/65 transition-transform duration-200 group-hover:scale-105 group-hover:bg-[#FFC400]/25"
                >
                  <Icon
                    className="h-[19px] w-[19px] text-[#B88000]"
                    strokeWidth={1.85}
                    aria-hidden="true"
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    style={animStyle}
                    className="animate-qa-title block font-heading text-[15.5px] font-bold leading-snug text-[#111827] transition-colors group-hover:text-[#B88000] xl:text-[16.5px]"
                  >
                    {item.label}
                  </span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-[#475569] xl:text-[13.5px]">
                    {item.description}
                  </span>
                </span>
                <ArrowRight
                  style={animStyle}
                  className="animate-qa-arrow h-4 w-4 shrink-0 text-[#475569] transition-all duration-200 group-hover:translate-x-1 group-hover:text-[#B88000]"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
              </>
            );

            return item.to ? (
              <Link key={item.label} to={item.to} className={rowClasses}>
                {inner}
              </Link>
            ) : (
              <button
                key={item.label}
                type="button"
                onClick={() => onCollectionOpenChange(true)}
                className={rowClasses}
              >
                {inner}
              </button>
            );
          })}
        </div>
      </aside>

      {collectionOpen ? (
        <CollectionQuery close={() => onCollectionOpenChange(false)} />
      ) : null}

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
