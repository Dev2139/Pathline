export type ConsentCategory =
  | 'necessary'
  | 'functional'
  | 'analytics'
  | 'personalization'
  | 'marketing';

export interface ConsentPreferences {
  consentId: string;
  version: string;
  necessary: true;
  functional: boolean;
  analytics: boolean;
  personalization: boolean;
  marketing: boolean;
  consentedAt: string;
  updatedAt: string;
  expiresAt: string;
  source: 'banner' | 'preferences_modal';
}

export interface CookieInventoryItem {
  name: string;
  provider: string;
  category: ConsentCategory;
  purpose: string;
  duration: string;
  party: 'First-party' | 'Third-party';
}

export const CONSENT_STORAGE_KEY = 'pathline_cookie_consent';
export const CONSENT_POLICY_VERSION = '1.0.0';
const CONSENT_VALIDITY_DAYS = 180;

export const COOKIE_INVENTORY: CookieInventoryItem[] = [
  {
    name: 'pathline_cookie_consent',
    provider: 'Pathline Diagnostics',
    category: 'necessary',
    purpose: 'Stores your cookie consent and privacy preference choices.',
    duration: '180 days',
    party: 'First-party',
  },
  {
    name: 'pathline-customer-auth',
    provider: 'Pathline Diagnostics',
    category: 'necessary',
    purpose: 'Maintains authenticated customer session state securely.',
    duration: 'Session / Token expiry',
    party: 'First-party',
  },
  {
    name: 'pathline-cart',
    provider: 'Pathline Diagnostics',
    category: 'necessary',
    purpose: 'Preserves diagnostic tests and health packages in your booking cart.',
    duration: 'Persistent until cleared',
    party: 'First-party',
  },
  {
    name: 'pathline-location-pref',
    provider: 'Pathline Diagnostics',
    category: 'functional',
    purpose: 'Remembers your selected city and PIN code across visits.',
    duration: '180 days',
    party: 'First-party',
  },
];

function generateConsentId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `plc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function getStoredConsent(): ConsentPreferences | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ConsentPreferences;
    if (parsed.version !== CONSENT_POLICY_VERSION) return null;
    if (new Date(parsed.expiresAt).getTime() <= Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveConsentPreferences(
  choices: Omit<ConsentPreferences, 'consentId' | 'version' | 'necessary' | 'consentedAt' | 'updatedAt' | 'expiresAt'>,
): ConsentPreferences {
  const existing = getStoredConsent();
  const now = new Date();
  const expires = new Date(now.getTime() + CONSENT_VALIDITY_DAYS * 24 * 60 * 60 * 1000);

  const record: ConsentPreferences = {
    consentId: existing?.consentId ?? generateConsentId(),
    version: CONSENT_POLICY_VERSION,
    necessary: true,
    functional: choices.functional,
    analytics: choices.analytics,
    personalization: choices.personalization,
    marketing: choices.marketing,
    consentedAt: existing?.consentedAt ?? now.toISOString(),
    updatedAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    source: choices.source,
  };

  if (typeof window !== 'undefined') {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));
    if (!record.functional) {
      window.localStorage.removeItem('pathline-location-pref');
    }
  }
  return record;
}

export function isCategoryConsented(category: ConsentCategory): boolean {
  if (category === 'necessary') return true;
  const stored = getStoredConsent();
  if (!stored) return false;
  return Boolean(stored[category]);
}
