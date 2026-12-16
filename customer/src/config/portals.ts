import type { PortalAudience } from '@pathline/shared-types';

function isLocalHostname(): boolean {
  if (typeof window === 'undefined') return true;
  return (
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  );
}

export function getPortalOrigin(scope: PortalAudience): string {
  const currentOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://pathline.in';
  switch (scope) {
    case 'super-admin':
    case 'admin':
      return import.meta.env.VITE_ADMIN_PORTAL_URL || currentOrigin;
    case 'laboratory':
      return import.meta.env.VITE_LAB_PORTAL_URL || currentOrigin;
    case 'agent':
      return import.meta.env.VITE_COLLECTION_PORTAL_URL || currentOrigin;
    default:
      return import.meta.env.VITE_CUSTOMER_PORTAL_URL || currentOrigin;
  }
}

export function isTrustedPortalRedirectUri(rawUrl: string | null): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.pathname.endsWith('/auth/callback')) return false;
    const knownOrigins = [
      window.location.origin,
      getPortalOrigin('customer'),
      getPortalOrigin('admin'),
      getPortalOrigin('laboratory'),
      getPortalOrigin('agent'),
    ];
    if (knownOrigins.includes(parsed.origin)) return true;
    if (isLocalHostname() && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
      return true;
    }
    return /^https:\/\/[a-z0-9-]+\.(vercel|netlify)\.app$/i.test(parsed.origin);
  } catch {
    return false;
  }
}
