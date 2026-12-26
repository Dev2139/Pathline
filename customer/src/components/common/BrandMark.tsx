import React from 'react';
import { Link, useLocation } from 'react-router-dom';

export const BRAND_CONFIG = {
  name: 'Pathline Diagnostics',
  logoUrl:
    'https://res.cloudinary.com/c4dq5vvw/image/upload/v1798192438/WhatsApp_Image_2026-12-24_at_2.41.41_PM.webp',
} as const;

export const PATHLINE_LOGO_URL = BRAND_CONFIG.logoUrl;

export const SUPER_LOGO = BRAND_CONFIG.logoUrl;
export function SuperLogo({ size = 'sidebar' }: { size?: 'header' | 'sidebar' | 'auth' | 'footer' }) {
  const [failed, setFailed] = React.useState(false);
  const sizeClass =
    size === 'auth'
      ? 'h-12 w-auto max-w-[215px] sm:h-14'
      : size === 'footer'
        ? 'h-12 w-auto max-w-[205px] sm:h-14'
        : size === 'header'
          ? 'h-12 w-auto max-w-[170px] sm:h-14 sm:max-w-[225px]'
          : 'h-10 w-auto max-w-[180px]';
  return failed ? (
    <strong className="text-slate-900">Pathline Diagnostics</strong>
  ) : (
    <img
      src={SUPER_LOGO}
      alt="Pathline Diagnostics"
      onError={() => setFailed(true)}
      className={`${sizeClass} object-contain`}
    />
  );
}
export const BrandMark: React.FC<{
  darkText?: boolean;
  className?: string;
  size?: 'header' | 'sidebar' | 'auth' | 'footer';
  onNavigate?: () => void;
}> = ({ className = '', size = 'header', onNavigate }) => {
  const location = useLocation();
  const imgSizeClass =
    size === 'auth'
      ? 'h-12 w-auto max-w-[180px] sm:h-14 sm:max-w-[215px]'
      : size === 'footer'
        ? 'h-12 w-auto max-w-[170px] sm:h-14 sm:max-w-[205px]'
        : size === 'sidebar'
          ? 'h-10 w-auto max-w-[180px]'
          : 'h-12 w-auto max-w-[170px] sm:h-14 sm:max-w-[225px]';

  return (
    <Link
      to="/"
      aria-label="Go to Pathline Diagnostics homepage"
      onClick={() => {
        onNavigate?.();
        if (location.pathname === '/') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }}
      className={`inline-flex shrink-0 cursor-pointer items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC700] rounded-lg ${className}`}
    >
      <img
        src={PATHLINE_LOGO_URL}
        alt="Pathline Diagnostics"
        className={`${imgSizeClass} object-contain`}
      />
    </Link>
  );
};
