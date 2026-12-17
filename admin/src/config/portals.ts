export function getAuthPortalOrigin(): string {
  if (import.meta.env.VITE_CUSTOMER_PORTAL_URL) {
    return import.meta.env.VITE_CUSTOMER_PORTAL_URL;
  }
  if (typeof window === 'undefined') return 'http://localhost:3000';
  const { hostname, origin } = window.location;
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return 'http://localhost:3000';
  }
  return origin;
}
