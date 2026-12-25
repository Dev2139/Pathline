export interface CustomerBrandConfig {
  name: string;
  shortName: string;
  tagline: string;
  supportEmail: string;
  csEmail: string;
  supportPhone: string;
  supportTelHref: string;
  supportWhatsappNumber: string;
  whatsappDefaultMessage: string;
  grievanceEmail: string;
  cityDefault: string;
  pincodeDefault: string;
  announcementText: string;
}

function normalizePhoneDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

const resolvedSupportPhone =
  import.meta.env.VITE_SUPPORT_PHONE !== undefined
    ? String(import.meta.env.VITE_SUPPORT_PHONE).trim()
    : '+91-8755245919';

const rawWhatsapp =
  import.meta.env.VITE_SUPPORT_WHATSAPP !== undefined
    ? String(import.meta.env.VITE_SUPPORT_WHATSAPP).trim()
    : '918755245919';

const normalizedTelDigits = normalizePhoneDigits(resolvedSupportPhone);
const normalizedWhatsappDigits = normalizePhoneDigits(rawWhatsapp);

export const BRAND: CustomerBrandConfig = {
  name:
    import.meta.env.VITE_BRAND_NAME && import.meta.env.VITE_BRAND_NAME !== '[BRAND_NAME]'
      ? String(import.meta.env.VITE_BRAND_NAME)
      : 'Pathline Diagnostics',
  shortName: 'Pathline',
  tagline: 'Better health begins at home.',
  supportEmail: 'support@pathline.in',
  csEmail: 'CS@PATHLINE.IN',
  supportPhone: resolvedSupportPhone,
  supportTelHref: normalizedTelDigits
    ? `tel:+${normalizedTelDigits.startsWith('91') ? normalizedTelDigits : `91${normalizedTelDigits}`}`
    : '',
  supportWhatsappNumber: normalizedWhatsappDigits
    ? normalizedWhatsappDigits.startsWith('91')
      ? normalizedWhatsappDigits
      : `91${normalizedWhatsappDigits}`
    : '',
  whatsappDefaultMessage:
    'Hello Pathline Diagnostics, I would like to enquire about diagnostic tests and health checkup packages. Please assist me.',
  grievanceEmail: 'GREVIENCE@PATHLINE.IN',
  cityDefault: 'Haldwani',
  pincodeDefault: '263139',
  announcementText:
    'Morning home sample collection slots open from 6:30 AM • Verified partner labs • Digital reports in your private locker',
};

const TERRITORY_SUPPORT_CONTACTS: Record<
  string,
  { phone: string; whatsapp: string }
> = {
  uttarakhand: {
    phone: '+91-8755245919',
    whatsapp: '918755245919',
  },
  gujarat: {
    phone: '+91-6354236105',
    whatsapp: '916354236105',
  },
  maharashtra: {
    phone: '+91-8755245919',
    whatsapp: '918755245919',
  },
};

export function getSupportContactForLocation(state?: string | null) {
  const key = (state ?? '').trim().toLowerCase();
  const match = key ? TERRITORY_SUPPORT_CONTACTS[key] : undefined;
  const phone = match?.phone || BRAND.supportPhone;
  const digits = normalizePhoneDigits(phone);
  const telHref = digits
    ? `tel:+${digits.startsWith('91') ? digits : `91${digits}`}`
    : BRAND.supportTelHref;
  const waDigits = match?.whatsapp || BRAND.supportWhatsappNumber;
  const whatsappUrl = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(BRAND.whatsappDefaultMessage)}`
    : null;
  return { phone, telHref, whatsappNumber: waDigits, whatsappUrl };
}

export function buildWhatsappContactUrl(customMessage?: string, state?: string | null): string | null {
  const contact = getSupportContactForLocation(state);
  if (!contact.whatsappNumber) return null;
  const text = encodeURIComponent(customMessage ?? BRAND.whatsappDefaultMessage);
  return `https://wa.me/${contact.whatsappNumber}?text=${text}`;
}
