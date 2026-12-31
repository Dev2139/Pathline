import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight, Headset, PhoneCall } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { BRAND, buildWhatsappContactUrl } from '../../config/brand';
import { useOptionalCookieConsent } from '../../context/CookieConsentContext';
import { trackAnalyticsEvent } from '../../services/analyticsService';
import { useAuthStore } from '../../stores/authStore';
import { useResolvedSupportContact } from '../../hooks/useResolvedSupportContact';

export const FLOATING_CONTACT_STORAGE_KEY = 'pathline_contact_widget_state';
export const AUTO_COLLAPSE_DELAY_MS = 5000;

interface StoredContactWidgetState {
  expanded: boolean;
  initialized: boolean;
}

const EXCLUDED_ROUTE_PREFIXES = [
  '/super-admin',
  '/super',
  '/admin',
  '/laboratory',
  '/collection',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/accept-invitation',
  '/checkout',
  '/booking',
];

const ELEVATED_MOBILE_PREFIXES = ['/packages/', '/tests/', '/partner/laboratory'];

function readInitialExpandedState(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.sessionStorage.getItem(FLOATING_CONTACT_STORAGE_KEY);
    if (!raw) {
      const initial: StoredContactWidgetState = { expanded: true, initialized: true };
      window.sessionStorage.setItem(FLOATING_CONTACT_STORAGE_KEY, JSON.stringify(initial));
      return true;
    }
    const parsed = JSON.parse(raw) as Partial<StoredContactWidgetState>;
    return typeof parsed.expanded === 'boolean' ? parsed.expanded : true;
  } catch {
    return true;
  }
}

function persistExpandedState(expanded: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    const next: StoredContactWidgetState = { expanded, initialized: true };
    window.sessionStorage.setItem(FLOATING_CONTACT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private-mode restriction errors cleanly
  }
}

const WhatsAppGlyph: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.82 14.07c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.83-.11-.42-.13-.96-.31-1.66-.61-2.92-1.26-4.82-4.21-4.96-4.4-.15-.19-1.19-1.58-1.19-3.02 0-1.44.75-2.15 1.02-2.44.27-.29.59-.36.79-.36.2 0 .4 0 .57.01.18.01.43-.07.67.51.25.6.85 2.07.92 2.22.07.15.12.32.02.52-.1.19-.15.31-.3.48-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.77 1.27 1.65 2.05 1.13 1.01 2.09 1.33 2.38 1.48.29.15.46.12.63-.07.17-.2.73-.85.92-1.14.19-.29.39-.24.65-.15.27.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.7-.17 1.38z" />
  </svg>
);

export function shouldShowFloatingContactWidget(
  pathname: string,
  portalScope?: string | null,
): boolean {
  const isExcludedRoute = EXCLUDED_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  const isInternalPortalUser = Boolean(portalScope && portalScope !== 'customer');
  return !isExcludedRoute && !isInternalPortalUser;
}

export const FloatingContactWidget: React.FC = () => {
  const { pathname } = useLocation();
  const user = useAuthStore((s) => s.user);
  const consentCtx = useOptionalCookieConsent();

  const [expanded, setExpanded] = useState<boolean>(() => pathname === '/' || pathname.startsWith('/track/') ? false : readInitialExpandedState());
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [footerVisible, setFooterVisible] = useState(false);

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
  }, [pathname]);

  const widgetRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const isInteractingRef = useRef(false);

  const { whatsappUrl, telHref } = useResolvedSupportContact();
  const hasContactChannels = Boolean(whatsappUrl || telHref);

  const shouldRender =
    hasContactChannels && shouldShowFloatingContactWidget(pathname, user?.portalScope);

  const clearCollapseTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const scheduleAutoCollapse = useCallback(() => {
    clearCollapseTimer();
    if (!shouldRender || isInteractingRef.current) return;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      if (isInteractingRef.current) return;
      if (
        typeof document !== 'undefined' &&
        widgetRef.current &&
        widgetRef.current.contains(document.activeElement)
      ) {
        return;
      }
      setExpanded(false);
      persistExpandedState(false);
      trackAnalyticsEvent('contact_widget_auto_collapsed');
    }, AUTO_COLLAPSE_DELAY_MS);
  }, [clearCollapseTimer, shouldRender]);

  useEffect(() => {
    if (!shouldRender || !expanded) {
      clearCollapseTimer();
      return clearCollapseTimer;
    }
    scheduleAutoCollapse();
    return clearCollapseTimer;
  }, [clearCollapseTimer, expanded, scheduleAutoCollapse, shouldRender]);

  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') &&
        !widgetRef.current?.contains(target)
      ) {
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

  if (!shouldRender) {
    return null;
  }

  const handleManualToggle = () => {
    const next = !expanded;
    clearCollapseTimer();
    setExpanded(next);
    persistExpandedState(next);
    if (next) {
      trackAnalyticsEvent('contact_widget_expanded');
      if (!isInteractingRef.current) {
        scheduleAutoCollapse();
      }
    } else {
      trackAnalyticsEvent('contact_widget_collapsed');
    }
  };

  // Home page has the sticky callback bar above the bottom navigation.
  const hasElevatedMobileBar =
    pathname === '/' || ELEVATED_MOBILE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const bannerVisible = Boolean(consentCtx?.bannerVisible && !consentCtx?.preferencesOpen);

  // Offset widget cleanly above mobile bottom navigation, detail-page sticky bars, or cookie banner
  const positionClass = bannerVisible
    ? 'hidden lg:flex lg:bottom-28 lg:right-6'
    : keyboardOpen
      ? 'hidden lg:flex lg:bottom-7 lg:right-6'
      : hasElevatedMobileBar
        ? 'flex bottom-[calc(132px+env(safe-area-inset-bottom,0px))] right-3 lg:bottom-7 lg:right-6'
        : 'flex bottom-[calc(76px+env(safe-area-inset-bottom,0px))] right-3 lg:bottom-7 lg:right-6';

  return (
    <div
      ref={widgetRef}
      data-testid="floating-contact-widget"
      onMouseEnter={() => {
        isInteractingRef.current = true;
        clearCollapseTimer();
      }}
      onMouseLeave={() => {
        isInteractingRef.current = false;
        if (expanded) scheduleAutoCollapse();
      }}
      onFocusCapture={() => {
        isInteractingRef.current = true;
        clearCollapseTimer();
      }}
      onBlurCapture={(e) => {
        const nextFocus = e.relatedTarget as Node | null;
        if (widgetRef.current && nextFocus && widgetRef.current.contains(nextFocus)) {
          return;
        }
        isInteractingRef.current = false;
        if (expanded) scheduleAutoCollapse();
      }}
      onTouchStart={() => {
        isInteractingRef.current = true;
        clearCollapseTimer();
      }}
      onTouchEnd={() => {
        isInteractingRef.current = false;
        if (expanded) scheduleAutoCollapse();
      }}
      onTouchCancel={() => {
        isInteractingRef.current = false;
        if (expanded) scheduleAutoCollapse();
      }}
      aria-hidden={footerVisible || undefined}
      className={`fixed z-[35] flex-col items-end gap-2.5 select-none transition-all duration-200 ${positionClass} ${
        footerVisible ? 'pointer-events-none translate-y-6 opacity-0 invisible' : 'opacity-100 visible'
      }`}
    >
      {/* Expanded CTA Buttons (WhatsApp above Call Us) */}
      <div
        id="pathline-floating-contact-actions"
        aria-hidden={!expanded}
        className={`flex flex-col items-end gap-2.5 transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none motion-reduce:transform-none ${
          expanded
            ? 'pointer-events-auto translate-x-0 opacity-100'
            : 'pointer-events-none translate-x-[calc(100%+28px)] opacity-0'
        }`}
      >
        {whatsappUrl ? (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={expanded ? 0 : -1}
            aria-label="Chat on WhatsApp with Pathline Diagnostics"
            title="Chat with Pathline on WhatsApp"
            onClick={() => trackAnalyticsEvent('contact_whatsapp_clicked')}
            className="inline-flex h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-[12px] bg-[#25D366] px-3.5 text-sm font-bold text-white shadow-[0_6px_18px_rgba(37,211,102,0.28)] transition-[transform,background-color,box-shadow] duration-200 hover:scale-[1.02] hover:bg-[#20BD5A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] focus-visible:ring-offset-2 sm:h-[46px] sm:w-[144px] motion-reduce:transition-none motion-reduce:hover:scale-100"
          >
            <WhatsAppGlyph className="h-5 w-5 shrink-0" />
            <span>WhatsApp</span>
          </a>
        ) : null}

        {telHref ? (
          <a
            href={telHref}
            tabIndex={expanded ? 0 : -1}
            aria-label={`Call Pathline Diagnostics support at ${BRAND.supportPhone}`}
            title={`Call Pathline Support (${BRAND.supportPhone})`}
            onClick={() => trackAnalyticsEvent('contact_call_clicked')}
            className="inline-flex h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-[12px] bg-[#FDEC00] px-3.5 text-sm font-bold text-[#111827] shadow-[0_6px_18px_rgba(255,204,0,0.32)] transition-[transform,background-color,box-shadow] duration-200 hover:scale-[1.02] hover:bg-[#FDEC00] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] focus-visible:ring-offset-2 sm:h-[46px] sm:w-[144px] motion-reduce:transition-none motion-reduce:hover:scale-100"
          >
            <PhoneCall className="h-5 w-5 shrink-0 text-[#111827]" />
            <span>Call Us</span>
          </a>
        ) : null}
      </div>

      {/* Expand / Collapse Toggle Button */}
      <button
        type="button"
        onClick={handleManualToggle}
        aria-expanded={expanded}
        aria-controls="pathline-floating-contact-actions"
        aria-label={expanded ? 'Hide contact options' : 'Contact Pathline — Show contact options'}
        title={expanded ? 'Hide contact options' : `Contact Pathline (${BRAND.supportPhone})`}
        className={`pointer-events-auto inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full border shadow-[0_6px_18px_rgba(17,24,39,0.18)] transition-[transform,background-color,border-color] duration-200 hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDEC00] focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:hover:scale-100 ${
          expanded
            ? 'border-[#1F2937] bg-[#111827] px-3 text-xs font-semibold text-white hover:bg-[#1F2937]'
            : 'border-[#FDEC00] bg-[#FDEC00] px-3 text-xs font-bold text-[#111827] hover:bg-[#FDEC00]'
        }`}
      >
        <Headset
          className={`h-5 w-5 shrink-0 ${expanded ? 'text-[#FDEC00]' : 'text-[#111827]'}`}
          aria-hidden="true"
        />
        <ChevronRight
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 transition-transform duration-300 motion-reduce:transition-none ${
            expanded ? 'rotate-0 text-white/80' : 'rotate-180 text-[#111827]'
          }`}
        />
      </button>
    </div>
  );
};
