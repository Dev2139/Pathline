import React, { useState } from 'react';
import { AlertCircle, ChevronDown, Inbox, X } from 'lucide-react';
import { cn } from '@pathline/shared-ui';

export interface YellowButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const YellowButton: React.FC<YellowButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className,
  children,
  type = 'button',
  ...props
}) => {
  const variants: Record<NonNullable<YellowButtonProps['variant']>, string> = {
    primary:
      'bg-[#16A34A] hover:bg-[#15803D] active:bg-[#166534] text-white font-semibold shadow-sm focus-visible:ring-2 focus-visible:ring-[#4ADE80]',
    secondary:
      'bg-[#16A34A] hover:bg-[#15803D] active:bg-[#166534] text-white font-semibold shadow-sm focus-visible:ring-2 focus-visible:ring-[#4ADE80]',
    outline:
      'border border-[#E4E7EC] bg-white hover:bg-[#FFF9E5] hover:border-[#FDEC00] text-[#101828] font-medium focus-visible:ring-2 focus-visible:ring-[#101828]',
    ghost:
      'bg-transparent hover:bg-[#FFF4C2] text-[#101828] font-medium focus-visible:ring-2 focus-visible:ring-[#101828]',
    danger:
      'bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold focus-visible:ring-2 focus-visible:ring-[#DC2626]',
  };

  const sizes: Record<NonNullable<YellowButtonProps['size']>, string> = {
    sm: 'h-9 px-3.5 text-sm rounded-[10px]',
    md: 'min-h-[44px] px-5 text-sm rounded-[10px]',
    lg: 'min-h-[48px] px-6 text-base rounded-[12px]',
  };

  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
};

export const StatusBadge: React.FC<{
  children: React.ReactNode;
  tone?: 'yellow' | 'success' | 'info' | 'error' | 'neutral';
  className?: string;
}> = ({ children, tone = 'neutral', className }) => {
  const tones = {
    yellow: 'bg-[#FFF4C2] text-[#A16207] border-[#FDE68A]',
    success: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
    info: 'bg-[#DBEAFE] text-[#2563EB] border-[#BFDBFE]',
    error: 'bg-[#FEE2E2] text-[#DC2626] border-[#FECACA]',
    neutral: 'bg-[#F8FAFC] text-[#344054] border-[#E4E7EC]',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
};

export const SectionHeading: React.FC<{
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}> = ({ eyebrow, title, subtitle, action }) => (
  <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
    <div>
      {eyebrow ? (
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#A16207]">{eyebrow}</p>
      ) : null}
      <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#101828] sm:text-[32px] sm:leading-tight">
        {title}
      </h2>
      {subtitle ? <p className="mt-1.5 text-sm text-[#667085] sm:text-base">{subtitle}</p> : null}
    </div>
    {action ? <div className="shrink-0">{action}</div> : null}
  </div>
);

export const LoadingSkeleton: React.FC<{ count?: number; className?: string }> = ({
  count = 4,
  className,
}) => (
  <div className={cn('grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4', className)}>
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="h-56 animate-pulse rounded-2xl border border-[#E4E7EC] bg-white p-5"
      >
        <div className="h-4 w-24 rounded bg-[#E4E7EC]" />
        <div className="mt-4 h-5 w-3/4 rounded bg-[#E4E7EC]" />
        <div className="mt-2 h-4 w-1/2 rounded bg-[#F1F5F9]" />
        <div className="mt-12 h-10 w-full rounded-xl bg-[#F1F5F9]" />
      </div>
    ))}
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E4E7EC] bg-white px-6 py-12 text-center">
    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF9E5] text-[#A16207]">
      <Inbox className="h-7 w-7" aria-hidden="true" />
    </div>
    <h3 className="mt-4 text-lg font-bold text-[#101828]">{title}</h3>
    <p className="mt-1.5 max-w-md text-sm text-[#667085]">{description}</p>
    {action ? <div className="mt-6">{action}</div> : null}
  </div>
);

export const ErrorState: React.FC<{
  title?: string;
  description?: string;
  onRetry?: () => void;
}> = ({
  title = 'Unable to load data',
  description = 'Please check your connection and try again.',
  onRetry,
}) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-6 py-10 text-center">
    <AlertCircle className="h-8 w-8 text-[#DC2626]" aria-hidden="true" />
    <h3 className="mt-3 text-base font-bold text-[#101828]">{title}</h3>
    <p className="mt-1 text-sm text-[#344054]">{description}</p>
    {onRetry ? (
      <YellowButton variant="outline" size="sm" className="mt-4" onClick={onRetry}>
        Try Again
      </YellowButton>
    ) : null}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, children }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E4E7EC] bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-4">
          <h3 className="text-lg font-bold text-[#101828]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F8FAFC] hover:text-[#101828]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
};

export const AccordionItem: React.FC<{
  question: string;
  answer: string;
  defaultOpen?: boolean;
}> = ({ question, answer, defaultOpen = false }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-xl border border-[#E4E7EC] bg-white">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-[#101828] hover:bg-[#FFF9E5]/60 rounded-xl transition-colors"
      >
        <span className="text-sm sm:text-base">{question}</span>
        <ChevronDown
          className={cn('h-5 w-5 shrink-0 text-[#667085] transition-transform duration-200', open && 'rotate-180')}
        />
      </button>
      {open ? <div className="px-5 pb-4 text-sm leading-relaxed text-[#344054]">{answer}</div> : null}
    </div>
  );
};
