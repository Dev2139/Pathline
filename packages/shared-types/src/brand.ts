export interface BrandConfig {
  name: string;
  tagline: string;
  supportEmail: string;
  supportPhone: string;
  websiteUrl: string;
  legalEntityName: string;
  grievanceOfficerEmail: string;
}

export const DEFAULT_BRAND_CONFIG: BrandConfig = {
  name: '[BRAND_NAME]',
  tagline: 'Your Health. Your Home. Your Convenience.',
  supportEmail: 'support@yourbrand.in',
  supportPhone: '+91-0000000000',
  websiteUrl: 'https://www.yourbrand.in',
  legalEntityName: '[BRAND_NAME] Diagnostics Marketplace Pvt. Ltd.',
  grievanceOfficerEmail: 'grievance@yourbrand.in',
};

export const DESIGN_TOKENS = {
  colors: {
    primary: '#FACC15',
    primaryHover: '#EAB308',
    primaryLight: '#FEF9C3',
    heading: '#111827',
    body: '#334155',
    muted: '#64748B',
    background: '#F8FAFC',
    surface: '#FFFFFF',
    border: '#E2E8F0',
    success: '#16A34A',
    error: '#DC2626',
    info: '#2563EB',
  },
  fonts: {
    heading: "'Plus Jakarta Sans', system-ui, sans-serif",
    body: "'Inter', system-ui, sans-serif",
  },
} as const;
