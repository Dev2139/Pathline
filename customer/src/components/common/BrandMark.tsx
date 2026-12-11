import React from 'react';
import { Link } from 'react-router-dom';
import { BRAND } from '../../config/brand';

export const BrandMark: React.FC<{ darkText?: boolean }> = ({ darkText = true }) => (
  <Link to="/" className="inline-flex items-center gap-2.5 focus-visible:outline-none">
    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFCC00] text-[#101828] shadow-sm">
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 5v14M5 12h14" />
        <circle cx="12" cy="12" r="9.5" strokeWidth="1.75" opacity="0.35" />
      </svg>
    </span>
    <div className="flex flex-col leading-none">
      <span
        className={`font-heading text-lg font-extrabold tracking-tight ${
          darkText ? 'text-[#101828]' : 'text-white'
        }`}
      >
        {BRAND.shortName}
      </span>
      <span
        className={`mt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] ${
          darkText ? 'text-[#A16207]' : 'text-[#FFCC00]'
        }`}
      >
        Diagnostics
      </span>
    </div>
  </Link>
);
