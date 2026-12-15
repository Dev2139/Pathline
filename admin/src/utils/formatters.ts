export function formatInr(paise: number | undefined | null): string {
  const value = Number(paise ?? 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

export function formatCompactNumber(value: number | undefined | null): string {
  const num = Number(value ?? 0);
  if (Math.abs(num) >= 10000000) return `${(num / 10000000).toFixed(2)} Cr`;
  if (Math.abs(num) >= 100000) return `${(num / 100000).toFixed(2)} L`;
  return new Intl.NumberFormat('en-IN').format(num);
}

export function formatDurationMinutes(minutes: number | undefined | null): string {
  const total = Math.max(0, Math.round(Number(minutes ?? 0)));
  if (total < 60) return `${total} ${total === 1 ? 'min' : 'mins'}`;
  const days = Math.floor(total / (24 * 60));
  const hours = Math.floor((total % (24 * 60)) / 60);
  const mins = total % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days} ${days === 1 ? 'day' : 'days'}`);
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? 'hour' : 'hours'}`);
  if (days === 0 && mins > 0) parts.push(`${mins} ${mins === 1 ? 'min' : 'mins'}`);
  return parts.join(' ');
}

export function formatIstDateTime(value: string | Date | undefined | null): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return `${new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date)} IST`;
}

export type SemanticBadgeTone =
  | 'success'
  | 'info'
  | 'warning'
  | 'danger'
  | 'purple'
  | 'teal'
  | 'neutral';

export interface FormattedStatusMeta {
  label: string;
  tone: SemanticBadgeTone;
  badgeClass: string;
}

const TONE_CLASS_MAP: Record<SemanticBadgeTone, string> = {
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  info: 'bg-blue-50 text-blue-700 border-blue-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-rose-50 text-rose-700 border-rose-200',
  purple: 'bg-violet-50 text-violet-700 border-violet-200',
  teal: 'bg-teal-50 text-teal-700 border-teal-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
};

const STATUS_DICTIONARY: Record<string, { label: string; tone: SemanticBadgeTone }> = {
  BOOKING_CREATED: { label: 'Booking Created', tone: 'neutral' },
  PAYMENT_PENDING: { label: 'Payment Pending', tone: 'warning' },
  PAYMENT_CONFIRMED: { label: 'Payment Confirmed', tone: 'info' },
  LAB_ASSIGNED: { label: 'Lab Assigned', tone: 'info' },
  AGENT_ASSIGNED: { label: 'Phlebotomist Assigned', tone: 'info' },
  AGENT_ON_THE_WAY: { label: 'Agent En Route', tone: 'info' },
  SAMPLE_COLLECTED: { label: 'Sample Collected', tone: 'teal' },
  IN_TRANSIT_TO_LAB: { label: 'In Transit to Lab', tone: 'teal' },
  RECEIVED_AT_LAB: { label: 'Received at Lab', tone: 'purple' },
  PROCESSING_STARTED: { label: 'Processing Started', tone: 'purple' },
  REPORT_UNDER_REVIEW: { label: 'Under Quality Review', tone: 'purple' },
  REPORT_PUBLISHED: { label: 'Report Published', tone: 'success' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'danger' },
  FAILED_COLLECTION: { label: 'Collection Failed', tone: 'danger' },
  RESCHEDULED: { label: 'Rescheduled', tone: 'warning' },
  OPEN: { label: 'Open', tone: 'danger' },
  ACKNOWLEDGED: { label: 'Acknowledged', tone: 'warning' },
  IN_REVIEW: { label: 'In Progress', tone: 'info' },
  IN_PROGRESS: { label: 'In Progress', tone: 'info' },
  RESOLVED: { label: 'Resolved', tone: 'success' },
  ACTIVE: { label: 'Active', tone: 'success' },
  PAUSED: { label: 'Paused', tone: 'warning' },
  SUSPENDED: { label: 'Suspended', tone: 'danger' },
  PENDING_VERIFICATION: { label: 'Pending Verification', tone: 'warning' },
  APPROVED: { label: 'Approved', tone: 'success' },
  VERIFIED: { label: 'Verified', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  SETTLED: { label: 'Settled', tone: 'success' },
  PAID: { label: 'Paid', tone: 'success' },
  PENDING: { label: 'Pending', tone: 'warning' },
  BREACHED: { label: 'Breached', tone: 'danger' },
  CRITICAL: { label: 'Critical', tone: 'danger' },
  HIGH: { label: 'High', tone: 'warning' },
  MEDIUM: { label: 'Medium', tone: 'info' },
  LOW: { label: 'Low', tone: 'neutral' },
  ONLINE: { label: 'Online', tone: 'success' },
  BUSY: { label: 'On Assignment', tone: 'info' },
  OFFLINE: { label: 'Offline', tone: 'neutral' },
};

export function formatLifecycleStatus(rawStatus: string | undefined | null): FormattedStatusMeta {
  const normalized = String(rawStatus || 'UNKNOWN').trim().toUpperCase();
  const entry = STATUS_DICTIONARY[normalized];
  if (entry) {
    return {
      label: entry.label,
      tone: entry.tone,
      badgeClass: TONE_CLASS_MAP[entry.tone],
    };
  }
  const readable = normalized
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(' ');
  return {
    label: readable || 'Unknown',
    tone: 'neutral',
    badgeClass: TONE_CLASS_MAP.neutral,
  };
}
