import { isCategoryConsented } from './consentService';

export type PathlineAnalyticsEvent =
  | 'contact_whatsapp_clicked'
  | 'contact_call_clicked'
  | 'contact_widget_expanded'
  | 'contact_widget_collapsed'
  | 'contact_widget_auto_collapsed';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: Array<Record<string, unknown>>;
  }
}

/**
 * Privacy-conscious event tracker that respects Pathline cookie analytics consent
 * and never attaches PII, medical information, or contact numbers.
 */
export function trackAnalyticsEvent(
  eventName: PathlineAnalyticsEvent,
  metadata?: Record<string, string | boolean>,
): void {
  if (typeof window === 'undefined') return;
  if (!isCategoryConsented('analytics')) return;

  const payload = {
    event: eventName,
    ...(metadata ?? {}),
    timestamp: Date.now(),
  };

  if (typeof window.gtag === 'function') {
    window.gtag('event', eventName, metadata ?? {});
  } else if (Array.isArray(window.dataLayer)) {
    window.dataLayer.push(payload);
  }

  window.dispatchEvent(new CustomEvent('pathline:analytics', { detail: payload }));
}
