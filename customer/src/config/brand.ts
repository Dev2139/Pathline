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

export function buildWhatsappContactUrl(customMessage?: string): string | null {
  if (!BRAND.supportWhatsappNumber) return null;
  const text = encodeURIComponent(customMessage ?? BRAND.whatsappDefaultMessage);
  return `https://wa.me/${BRAND.supportWhatsappNumber}?text=${text}`;
}
