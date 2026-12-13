import React from 'react';

export const PATHLINE_LOGO_URL =
  'https://res.cloudinary.com/urzka7oz/image/upload/v1797189535/WhatsApp_Image_2026-12-13_at_8.18.15_PM.jpg';

export const BrandMark: React.FC<{ darkText?: boolean; className?: string }> = ({ className = '' }) => {
  return (
    <span className={`inline-flex items-center ${className}`}>
      <img
        src={PATHLINE_LOGO_URL}
        alt="Pathline Diagnostics"
        className="h-9 w-auto max-w-[150px] object-contain sm:h-10 sm:max-w-[190px]"
      />
    </span>
  );
};
