import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { DEFAULT_BRAND_CONFIG } from '@pathline/shared-types';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className,
  children,
  type = 'button',
  ...props
}) => {
  const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] font-semibold shadow-sm focus-visible:ring-2 focus-visible:ring-[#111827]',
    secondary:
      'bg-[#111827] hover:bg-[#1F2937] text-white font-semibold shadow-sm focus-visible:ring-2 focus-visible:ring-[#FACC15]',
    outline:
      'border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#111827] font-medium focus-visible:ring-2 focus-visible:ring-[#111827]',
    ghost:
      'bg-transparent hover:bg-[#FEF9C3] text-[#111827] font-medium focus-visible:ring-2 focus-visible:ring-[#111827]',
  };

  const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'h-9 px-3 text-sm rounded-xl',
    md: 'min-h-[44px] px-5 text-sm rounded-xl',
    lg: 'min-h-[48px] px-6 text-base rounded-2xl',
  };

  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center transition-colors disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
};

export interface BrandLogoProps {
  brandName?: string;
  portalLabel?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  brandName = DEFAULT_BRAND_CONFIG.name,
  portalLabel,
}) => {
  return (
    <div className="inline-flex items-center gap-2.5">
      <span
        className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FACC15] text-[#111827] font-extrabold text-lg shadow-sm"
        aria-hidden="true"
      >
        +
      </span>
      <div className="flex flex-col leading-tight">
        <span className="font-bold text-[#111827] tracking-tight text-base">{brandName}</span>
        {portalLabel ? (
          <span className="text-[11px] font-medium text-[#64748B] uppercase tracking-wider">
            {portalLabel}
          </span>
        ) : null}
      </div>
    </div>
  );
};

export * from './enterprise.js';
export * from './components.js';
export * from './auth.js';
