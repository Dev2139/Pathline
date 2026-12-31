import { useQuery } from '@tanstack/react-query';
import { BRAND, buildWhatsappContactUrl } from '../config/brand';
import { useLocationStore } from '../stores/locationStore';

interface ResolvedChannel {
  label?: string;
  countryCode?: string;
  number?: string;
  email?: string;
  customerMessage?: string;
  welcomeMessage?: string;
  isPrimary?: boolean;
}

interface ResolveSupportResponse {
  data?: {
    matchedScope?: string;
    config?: {
      name?: string;
      scopeType?: string;
      phones?: ResolvedChannel[];
      whatsapps?: ResolvedChannel[];
      emails?: ResolvedChannel[];
    } | null;
  };
}

function formatWaNumber(countryCode?: string, number?: string): string {
  const digits = `${countryCode ?? '+91'}${number ?? ''}`.replace(/\D/g, '');
  if (!digits) return '';
  return digits.length === 10 ? `91${digits}` : digits;
}

function formatTelHref(countryCode?: string, number?: string): string {
  const digits = `${number ?? ''}`.replace(/\D/g, '');
  if (!digits) return '';
  const cc = (countryCode || '+91').replace(/\s+/g, '');
  if (digits.length > 10 && digits.startsWith('91')) return `tel:+${digits}`;
  return `tel:${cc.startsWith('+') ? cc : `+${cc}`}${digits}`;
}

export function useResolvedSupportContact() {
  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const city = selectedLocation?.cityName?.trim() || '';
  const state = selectedLocation?.state?.trim() || '';
  const pincode = selectedLocation?.pincode?.trim() || '';

  const configuredBase = (import.meta.env.VITE_API_BASE_URL ?? '').trim();
  const apiBase =
    configuredBase ||
    (typeof window !== 'undefined' && window.location.hostname === 'localhost'
      ? 'http://localhost:5000/api/v1'
      : 'https://pathline-five.vercel.app/api/v1');

  const query = useQuery({
    queryKey: ['support-contact-resolved', pincode, city, state],
    staleTime: 2 * 60_000,
    queryFn: async () => {
      const params = new URLSearchParams();
      if (pincode) params.set('pincode', pincode);
      if (city) params.set('city', city);
      if (state) params.set('state', state);
      const qs = params.toString();
      const resp = await fetch(`${apiBase}/support-config/resolve${qs ? `?${qs}` : ''}`);
      if (!resp.ok) return null;
      const json = (await resp.json().catch(() => null)) as ResolveSupportResponse | null;
      return json?.data?.config ?? null;
    },
  });

  const cfg = query.data;
  const primaryWa = cfg?.whatsapps?.find((w) => w.isPrimary) ?? cfg?.whatsapps?.[0];
  const primaryPhone = cfg?.phones?.find((p) => p.isPrimary) ?? cfg?.phones?.[0];

  const resolvedWaDigits = primaryWa ? formatWaNumber(primaryWa.countryCode, primaryWa.number) : '';
  const resolvedWaMsg =
    primaryWa?.customerMessage || primaryWa?.welcomeMessage || BRAND.whatsappDefaultMessage;

  const whatsappUrl = resolvedWaDigits
    ? `https://wa.me/${resolvedWaDigits}?text=${encodeURIComponent(resolvedWaMsg)}`
    : buildWhatsappContactUrl();

  const whatsappDigits = resolvedWaDigits || '918755245919';

  const resolvedTelHref = primaryPhone
    ? formatTelHref(primaryPhone.countryCode, primaryPhone.number)
    : '';
  const telHref = resolvedTelHref || BRAND.supportTelHref;

  const buildWhatsappHref = (message: string) =>
    `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(message)}`;

  return {
    whatsappUrl,
    whatsappDigits,
    telHref,
    buildWhatsappHref,
    matchedScope: cfg?.scopeType || 'DEFAULT',
  };
}
