import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  FileText,
  FileUp,
  HousePlus,
  MapPin,
  ShoppingCart,
  type LucideIcon,
} from 'lucide-react';
import { buildWhatsappContactUrl } from '../../../config/brand';
import { useAuthStore } from '../../../stores/authStore';
import { useCartStore } from '../../../stores/cartStore';
import { useLocationStore } from '../../../stores/locationStore';
import { WhatsAppIcon } from '../../agent/AgentSupportActions';
import { CollectionQuery } from '../CollectionQuery';
import { PrescriptionUploadModal } from '../PrescriptionUploadModal';

interface QuickAccessItem {
  label: string;
  icon: LucideIcon;
  to?: string;
  action?: 'collection' | 'prescription';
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
  const selectedState = useLocationStore((s) => s.selectedLocation?.state);
  const anchorRef = useRef<HTMLElement>(null);
  const [docked, setDocked] = useState(false);
  const [footerVisible, setFooterVisible] = useState(false);
  const [rxOpen, setRxOpen] = useState(false);

  useEffect(() => {
    const el = anchorRef.current?.closest('.home-hero');
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) setDocked(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Hide docked quick-action rail when the footer becomes visible
  useEffect(() => {
    const footer = document.querySelector('footer');
    if (!footer || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry) setFooterVisible(entry.isIntersecting);
      },
      { threshold: 0.01 },
    );
    obs.observe(footer);
    return () => obs.disconnect();
  }, []);

  const showRail = docked && !footerVisible;

  const items: QuickAccessItem[] = [
    {
      label: 'Home Collection',
      icon: HousePlus,
      action: 'collection',
    },
    {
      label: 'Upload Prescription',
      icon: FileUp,
      action: 'prescription',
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

  const whatsappUrl = docked ? buildWhatsappContactUrl(undefined, selectedState) : null;
  const railItems = [
    { label: 'My Cart', icon: ShoppingCart, to: '/cart', badge: cartCount, action: undefined },
    ...items.map((item) => ({ ...item, badge: 0 })),
  ];

  return (
    <>
      <aside
        ref={anchorRef}
        aria-label="Quick Access"
        className="hero-quick-access z-10 rounded-2xl border border-amber-200/80 bg-white/95 shadow-[0_5px_20px_rgba(40,50,68,0.10)]"
      >
        <div className="grid h-full grid-cols-4 divide-x divide-amber-100 md:grid-cols-1 md:grid-rows-4 md:divide-x-0 md:divide-y">
          {items.map((item) => {
            const Icon = item.icon;

            const tileClasses =
              'group flex min-w-0 flex-col items-center justify-center gap-1 px-1 text-center transition-colors hover:bg-amber-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500 md:first:rounded-t-2xl md:last:rounded-b-2xl';
            const inner = (
              <>
                <span className="flex items-center justify-center rounded-full">
                  <Icon
                    className="size-6 text-[#AD7900] lg:size-7"
                    strokeWidth={2.4}
                    aria-hidden="true"
                  />
                </span>
                <span className="font-heading text-[11px] font-bold leading-tight text-slate-900 lg:text-xs">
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
                onClick={() =>
                  item.action === 'prescription'
                    ? setRxOpen(true)
                    : onCollectionOpenChange(true)
                }
                className={tileClasses}
              >
                {inner}
              </button>
            );
          })}
        </div>
      </aside>

      {collectionOpen ? <CollectionQuery close={() => onCollectionOpenChange(false)} /> : null}
      {rxOpen ? <PrescriptionUploadModal close={() => setRxOpen(false)} /> : null}

      {/* Docked quick-action rail (desktop, shown once hero scrolls out of view) */}
      {typeof document !== 'undefined'
        ? createPortal(
            <nav
              aria-label="Quick links"
              aria-hidden={!showRail || undefined}
              className={`fixed right-0 top-1/2 z-[35] hidden -translate-y-1/2 flex-col gap-2 rounded-l-2xl border border-r-0 border-[#FFE58A] bg-white/95 p-2 shadow-[0_12px_36px_rgba(17,24,39,0.16)] backdrop-blur transition-all duration-300 lg:flex ${
                showRail ? 'translate-x-0 opacity-100' : 'pointer-events-none translate-x-full opacity-0'
              }`}
            >
              {railItems.map((item) => {
                const Icon = item.icon;
                const tile =
                  'group relative flex h-12 w-12 items-center justify-center rounded-xl border-2 border-dashed border-[#FFE58A] bg-[#FBF7EE] text-[#B88000] transition hover:border-solid hover:border-[#FDEC00] hover:bg-[#FDEC00] hover:text-[#111827] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FDEC00]';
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
                    onClick={() =>
                      item.action === 'prescription'
                        ? setRxOpen(true)
                        : onCollectionOpenChange(true)
                    }
                    className={tile}
                  >
                    {inner}
                  </button>
                );
              })}
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Chat on WhatsApp"
                  className="group relative flex size-12 items-center justify-center rounded-xl border border-green-200 bg-green-50 text-green-700 transition-colors hover:bg-green-600 hover:text-white focus-visible:ring-2 focus-visible:ring-green-600"
                >
                  <WhatsAppIcon className="size-6" />
                  <span className="pointer-events-none absolute right-full mr-3 whitespace-nowrap rounded-lg bg-[#111827] px-3 py-1.5 text-xs font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                    Chat on WhatsApp
                  </span>
                </a>
              )}
            </nav>,
            document.body,
          )
        : null}
    </>
  );
}
