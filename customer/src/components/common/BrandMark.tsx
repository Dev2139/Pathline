import React from 'react';
import { Link, useLocation } from 'react-router-dom';

export const BRAND_CONFIG = {
  name: 'Pathline Diagnostics',
  logoUrl:
    'https://res.cloudinary.com/c4dq5vvw/image/upload/v1798192438/WhatsApp_Image_2026-12-24_at_2.41.41_PM.webp',
} as const;

export const PATHLINE_LOGO_URL = BRAND_CONFIG.logoUrl;

export const SUPER_LOGO = BRAND_CONFIG.logoUrl;
export function SuperLogo(){
 const [failed,setFailed]=React.useState(false);
 return failed?<strong className="text-slate-900">Pathline Diagnostics</strong>:<img src={SUPER_LOGO} alt="Pathline Diagnostics" onError={()=>setFailed(true)} className="h-10 w-auto max-w-full object-contain"/>;
}
export const BrandMark: React.FC<{
  darkText?: boolean;
  className?: string;
  onNavigate?: () => void;
}> = ({ className = '', onNavigate }) => {
  const location = useLocation();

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
        className="h-9 w-auto max-w-[140px] object-contain sm:h-10 sm:max-w-[190px]"
      />
    </Link>
  );
};
