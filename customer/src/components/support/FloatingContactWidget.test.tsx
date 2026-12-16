import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BRAND, buildWhatsappContactUrl } from '../../config/brand';
import { trackAnalyticsEvent } from '../../services/analyticsService';
import { saveConsentPreferences } from '../../services/consentService';
import { useAuthStore } from '../../stores/authStore';
import {
  AUTO_COLLAPSE_DELAY_MS,
  FLOATING_CONTACT_STORAGE_KEY,
  FloatingContactWidget,
  shouldShowFloatingContactWidget,
} from './FloatingContactWidget';

describe('FloatingContactWidget & Contact Config', () => {
  afterEach(() => {
    useAuthStore.getState().logout();
    vi.unstubAllGlobals();
  });

  it('builds verified WhatsApp and Call URLs without formatting characters', () => {
    const waUrl = buildWhatsappContactUrl();
    expect(waUrl).toBe(
      `https://wa.me/9118000002400?text=${encodeURIComponent(BRAND.whatsappDefaultMessage)}`,
    );
    expect(BRAND.supportTelHref).toBe('tel:+9118000002400');
    expect(AUTO_COLLAPSE_DELAY_MS).toBe(5000);
  });

  it('renders WhatsApp CTA above Call Us CTA and toggle on customer pages', () => {
    useAuthStore.getState().logout();
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/tests']}>
        <FloatingContactWidget />
      </MemoryRouter>,
    );

    expect(html).toContain('data-testid="floating-contact-widget"');
    expect(html).toContain('WhatsApp');
    expect(html).toContain('Call Us');
    expect(html).toContain('https://wa.me/9118000002400');
    expect(html).toContain('tel:+9118000002400');
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('aria-controls="pathline-floating-contact-actions"');
    expect(html.indexOf('WhatsApp')).toBeLessThan(html.indexOf('Call Us'));
  });

  it('never renders on operational dashboards, auth routes, checkout, or for internal portal roles', () => {
    const hiddenRoutes = [
      '/super-admin/dashboard',
      '/super/states',
      '/admin/u1/dashboard',
      '/laboratory/lab1/dashboard',
      '/collection/ag1/dashboard',
      '/login',
      '/register',
      '/checkout',
      '/booking/draft-1',
    ];

    for (const route of hiddenRoutes) {
      const html = renderToStaticMarkup(
        <MemoryRouter initialEntries={[route]}>
          <FloatingContactWidget />
        </MemoryRouter>,
      );
      expect(html).toBe('');
    }

    expect(shouldShowFloatingContactWidget('/', undefined)).toBe(true);
    expect(shouldShowFloatingContactWidget('/tests', 'customer')).toBe(true);
    expect(shouldShowFloatingContactWidget('/', 'laboratory')).toBe(false);
    expect(shouldShowFloatingContactWidget('/', 'super-admin')).toBe(false);
    expect(shouldShowFloatingContactWidget('/', 'admin')).toBe(false);
    expect(shouldShowFloatingContactWidget('/', 'agent')).toBe(false);
  });

  it('preserves collapsed session state across customer route renders', () => {
    const sessionStore = new Map<string, string>([
      [
        FLOATING_CONTACT_STORAGE_KEY,
        JSON.stringify({ expanded: false, initialized: true }),
      ],
    ]);
    vi.stubGlobal('window', {
      sessionStorage: {
        getItem: (k: string) => sessionStore.get(k) ?? null,
        setItem: (k: string, v: string) => sessionStore.set(k, v),
      },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });

    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/packages']}>
        <FloatingContactWidget />
      </MemoryRouter>,
    );

    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('tabindex="-1"');
  });

  it('tracks analytics events only when cookie analytics consent is granted', () => {
    const localMap = new Map<string, string>();
    const dispatched: CustomEvent[] = [];
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => localMap.get(k) ?? null,
        setItem: (k: string, v: string) => localMap.set(k, v),
        removeItem: (k: string) => localMap.delete(k),
      },
      dispatchEvent: (ev: CustomEvent) => {
        dispatched.push(ev);
        return true;
      },
    });

    // Without consent: blocked
    trackAnalyticsEvent('contact_whatsapp_clicked');
    expect(dispatched).toHaveLength(0);

    // Reject optional: still blocked
    saveConsentPreferences({
      functional: false,
      analytics: false,
      personalization: false,
      marketing: false,
      source: 'banner',
    });
    trackAnalyticsEvent('contact_call_clicked');
    expect(dispatched).toHaveLength(0);

    // Accept analytics: fires without PII
    saveConsentPreferences({
      functional: true,
      analytics: true,
      personalization: false,
      marketing: false,
      source: 'banner',
    });
    trackAnalyticsEvent('contact_widget_auto_collapsed');
    expect(dispatched).toHaveLength(1);
    expect((dispatched[0]?.detail as { event: string }).event).toBe(
      'contact_widget_auto_collapsed',
    );
  });
});
