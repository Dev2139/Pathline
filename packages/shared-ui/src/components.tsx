import React from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Inbox,
  Search,
  X,
} from 'lucide-react';
import type { PortalAudience } from '@pathline/shared-types';
import { cn } from './index.js';

export type StatusTone = 'yellow' | 'success' | 'warning' | 'error' | 'info' | 'neutral';

const TONE_MAP: Record<StatusTone, string> = {
  yellow: 'bg-[#FFF4CC] text-[#92400E] border-[#FDE68A]',
  success: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
  warning: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
  error: 'bg-[#FEE2E2] text-[#DC2626] border-[#FECACA]',
  info: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  neutral: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
};

export function inferStatusTone(status: string): StatusTone {
  const upper = status.toUpperCase();
  if (
    [
      'ACTIVE',
      'APPROVED',
      'PUBLISHED',
      'VERIFIED',
      'COMPLETED',
      'PAID',
      'SUCCESS',
      'ONLINE',
      'SAMPLE_ACCEPTED',
      'REPORT_PUBLISHED',
      'REPORT_APPROVED',
      'RESOLVED',
    ].includes(upper)
  ) {
    return 'success';
  }
  if (
    [
      'SUSPENDED',
      'DISABLED',
      'REJECTED',
      'FAILED',
      'CANCELLED',
      'SAMPLE_REJECTED',
      'PAYMENT_FAILED',
      'ASSIGNMENT_FAILED',
      'COLLECTION_FAILED',
      'WITHDRAWN',
      'DELAYED',
      'CRITICAL',
    ].includes(upper)
  ) {
    return 'error';
  }
  if (
    [
      'PENDING',
      'PENDING_VERIFICATION',
      'PENDING_ACTIVATION',
      'UNDER_REVIEW',
      'CORRECTION_REQUIRED',
      'RECOLLECTION_REQUIRED',
      'AGENT_ASSIGNMENT_PENDING',
      'AWAITING_CLINICAL_REVIEW',
      'AWAITING_VERIFICATION',
      'INVITED',
      'BUSY',
    ].includes(upper)
  ) {
    return 'warning';
  }
  if (
    [
      'CONFIRMED',
      'AGENT_ASSIGNED',
      'AGENT_EN_ROUTE',
      'AGENT_ARRIVED',
      'COLLECTED',
      'SAMPLE_COLLECTED',
      'IN_TRANSIT',
      'SAMPLE_IN_TRANSIT',
      'RECEIVED',
      'SAMPLE_RECEIVED',
      'PROCESSING',
      'IN_PROGRESS',
    ].includes(upper)
  ) {
    return 'info';
  }
  return 'neutral';
}

export const StatusBadge: React.FC<{
  status: string;
  label?: string;
  tone?: StatusTone;
  className?: string;
}> = ({ status, label, tone, className }) => {
  const resolvedTone = tone ?? inferStatusTone(status);
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-tight',
        TONE_MAP[resolvedTone],
        className,
      )}
    >
      {label ?? status.replace(/_/g, ' ')}
    </span>
  );
};

export const Breadcrumbs: React.FC<{
  items: Array<{ label: string; onClick?: () => void }>;
}> = ({ items }) => (
  <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[#667085]">
    {items.map((item, idx) => (
      <React.Fragment key={`${item.label}-${idx}`}>
        {idx > 0 ? <span className="text-[#CBD5E1]">/</span> : null}
        {item.onClick ? (
          <button
            type="button"
            onClick={item.onClick}
            className="font-medium hover:text-[#101828] hover:underline"
          >
            {item.label}
          </button>
        ) : (
          <span className={idx === items.length - 1 ? 'font-semibold text-[#101828]' : ''}>
            {item.label}
          </span>
        )}
      </React.Fragment>
    ))}
  </nav>
);

export const SearchInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}> = ({ value, onChange, placeholder = 'Search records...', className }) => (
  <div className={cn('relative', className)}>
    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white pl-9 pr-3 text-sm text-[#101828] placeholder:text-[#94A3B8] focus:border-[#FDEC00] focus:outline-none focus:ring-2 focus:ring-[#FDEC00]/25"
    />
  </div>
);

export const FilterPanel: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => (
  <div
    className={cn(
      'flex flex-wrap items-center gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-sm',
      className,
    )}
  >
    {children}
  </div>
);

export const Pagination: React.FC<{
  page: number;
  totalPages: number;
  total?: number;
  onPageChange: (nextPage: number) => void;
}> = ({ page, totalPages, total, onPageChange }) => {
  if (totalPages <= 1 && !total) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-3 text-xs text-[#667085]">
      <span>
        Page <strong className="text-[#101828]">{page}</strong> of{' '}
        <strong className="text-[#101828]">{Math.max(totalPages, 1)}</strong>
        {typeof total === 'number' ? ` · ${total} records` : ''}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 font-semibold text-[#101828] disabled:opacity-40 hover:border-[#FDEC00]"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Prev
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 font-semibold text-[#101828] disabled:opacity-40 hover:border-[#FDEC00]"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};

export interface DataColumn<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  className?: string;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  loading,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your search or filters.',
}: {
  rows: T[];
  columns: Array<DataColumn<T>>;
  rowKey: (row: T, index: number) => string;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (loading) {
    return <LoadingSkeleton rows={5} />;
  }
  if (!rows.length) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
      <table className="min-w-full divide-y divide-[#E5E7EB] text-left text-xs sm:text-sm">
        <thead className="bg-[#FFFCF2] text-[11px] font-bold uppercase tracking-wider text-[#667085]">
          <tr>
            {columns.map((col) => (
              <th key={col.key} className={cn('px-4 py-3', col.className)}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F1F5F9] bg-white text-[#334155]">
          {rows.map((row, idx) => (
            <tr key={rowKey(row, idx)} className="hover:bg-[#FFFDF5] transition-colors">
              {columns.map((col) => (
                <td key={col.key} className={cn('px-4 py-3 align-top', col.className)}>
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const EmptyState: React.FC<{
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E5E7EB] bg-white px-6 py-10 text-center">
    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFF4CC] text-[#B45309]">
      <Inbox className="h-5 w-5" />
    </div>
    <p className="mt-3 text-sm font-bold text-[#101828]">{title}</p>
    {description ? <p className="mt-1 max-w-md text-xs text-[#667085]">{description}</p> : null}
    {action ? <div className="mt-4">{action}</div> : null}
  </div>
);

export const LoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="space-y-2.5 rounded-2xl border border-[#E5E7EB] bg-white p-4">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-9 w-full animate-pulse rounded-xl bg-[#F1F5F9]" />
    ))}
  </div>
);

export const ErrorState: React.FC<{
  message: string;
  onRetry?: () => void;
}> = ({ message, onRetry }) => (
  <div className="flex items-start justify-between gap-4 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs text-[#991B1B]">
    <div className="flex items-start gap-2.5">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
      <div>
        <p className="font-bold">Unable to load requested data</p>
        <p className="mt-0.5">{message}</p>
      </div>
    </div>
    {onRetry ? (
      <button
        type="button"
        onClick={onRetry}
        className="shrink-0 rounded-lg border border-[#FCA5A5] bg-white px-3 py-1.5 font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
      >
        Retry
      </button>
    ) : null}
  </div>
);

export const ConfirmationDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive,
  loading,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-bold text-[#101828]">{title}</h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation"
            className="rounded-lg p-1 text-[#667085] hover:bg-[#F1F5F9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[#667085] sm:text-sm">{description}</p>
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={cn(
              'rounded-xl px-4 py-2 text-xs font-bold shadow-sm transition-colors disabled:opacity-60',
              destructive
                ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                : 'bg-[#FDEC00] text-[#101828] hover:bg-[#FDEC00]',
            )}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export interface NotificationItem {
  _id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export const NotificationCenter: React.FC<{
  items: NotificationItem[];
  unreadCount: number;
  onMarkRead?: (id: string) => void;
  onMarkAllRead?: () => void;
}> = ({ items, unreadCount, onMarkRead, onMarkAllRead }) => {
  const [open, setOpen] = React.useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-[#101828] hover:border-[#FDEC00]"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-[#E5E7EB] bg-white p-3 shadow-xl z-50">
          <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-2">
            <span className="text-xs font-bold text-[#101828]">Notifications ({unreadCount} unread)</span>
            {unreadCount > 0 && onMarkAllRead ? (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B45309] hover:underline"
              >
                <Check className="h-3 w-3" />
                Mark all read
              </button>
            ) : null}
          </div>
          <div className="mt-2 max-h-72 space-y-1.5 overflow-y-auto">
            {items.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#667085]">No notifications yet.</p>
            ) : (
              items.map((item) => (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => onMarkRead?.(item._id)}
                  className={cn(
                    'w-full rounded-xl border p-2.5 text-left transition-colors',
                    item.isRead
                      ? 'border-[#F1F5F9] bg-white text-[#667085]'
                      : 'border-[#FDE68A] bg-[#FFFCF2] text-[#101828]',
                  )}
                >
                  <p className="text-xs font-bold">{item.title}</p>
                  <p className="mt-0.5 text-[11px] leading-snug">{item.message}</p>
                  <p className="mt-1 flex items-center gap-1 text-[10px] text-[#94A3B8]">
                    <Clock className="h-3 w-3" />
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};

export const ActivityTimeline: React.FC<{
  events: Array<{
    title: string;
    subtitle?: string;
    timestamp: string;
    actor?: string;
  }>;
}> = ({ events }) => (
  <ol className="relative space-y-4 border-l-2 border-[#FDE68A] pl-4">
    {events.map((event, i) => (
      <li key={i} className="relative">
        <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-[#FDEC00] ring-4 ring-white" />
        <p className="text-xs font-bold text-[#101828]">{event.title}</p>
        {event.subtitle ? <p className="mt-0.5 text-xs text-[#667085]">{event.subtitle}</p> : null}
        <p className="mt-0.5 text-[11px] text-[#94A3B8]">
          {event.actor ? `${event.actor} · ` : ''}
          {new Date(event.timestamp).toLocaleString()}
        </p>
      </li>
    ))}
  </ol>
);

export const PermissionGuard: React.FC<{
  permissions: string[];
  required: string;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}> = ({ permissions, required, fallback = null, children }) => {
  const allowed = permissions.includes('*') || permissions.includes(required);
  return allowed ? <>{children}</> : <>{fallback}</>;
};

export const WorkspaceSwitcher: React.FC<{
  activeScope: PortalAudience;
  availableScopes: PortalAudience[];
  onSwitch: (scope: PortalAudience) => void;
}> = ({ activeScope, availableScopes, onSwitch }) => {
  if (!availableScopes || availableScopes.length <= 1) return null;
  const LABELS: Record<PortalAudience, string> = {
    'super-admin': 'Super Admin',
    admin: 'Admin Operations',
    laboratory: 'Laboratory Portal',
    agent: 'Collection Partner',
    customer: 'Patient Account',
  };
  return (
    <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#FDE68A] bg-[#FFFCF2] px-2.5 py-1 text-xs">
      <ArrowLeftRight className="h-3.5 w-3.5 text-[#B45309]" />
      <select
        aria-label="Switch workspace"
        value={activeScope}
        onChange={(e) => onSwitch(e.target.value as PortalAudience)}
        className="bg-transparent font-bold text-[#101828] focus:outline-none"
      >
        {availableScopes.map((scope) => (
          <option key={scope} value={scope}>
            {LABELS[scope]}
          </option>
        ))}
      </select>
    </div>
  );
};
