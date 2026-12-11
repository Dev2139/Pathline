export interface CustomerBrandConfig {
  name: string;
  shortName: string;
  tagline: string;
  supportEmail: string;
  supportPhone: string;
  grievanceEmail: string;
  cityDefault: string;
  pincodeDefault: string;
  announcementText: string;
}

export const BRAND: CustomerBrandConfig = {
  name: import.meta.env.VITE_BRAND_NAME && import.meta.env.VITE_BRAND_NAME !== '[BRAND_NAME]'
    ? String(import.meta.env.VITE_BRAND_NAME)
    : 'Pathline Diagnostics',
  shortName: 'Pathline',
  tagline: 'Better health begins at home.',
  supportEmail: 'care@pathlinehealth.in',
  supportPhone: '+91 1800-000-2400',
  grievanceEmail: 'grievance@pathlinehealth.in',
  cityDefault: 'Mumbai',
  pincodeDefault: '400001',
  announcementText:
    'Morning home sample collection slots open from 6:30 AM • Verified partner labs • Digital reports in your private locker',
};
