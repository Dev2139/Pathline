export function formatInr(paise: number | undefined | null): string {
  const value = Number(paise ?? 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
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
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return '—';
  return `${new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d)} IST`;
}

export type LabTone = 'success' | 'info' | 'warning' | 'danger' | 'purple' | 'teal' | 'neutral';

const TONE_BADGE: Record<LabTone, string> = {
  success: 'bg-[#DCFCE7] text-[#16A34A] border-[#BBF7D0]',
  info: 'bg-[#DBEAFE] text-[#2563EB] border-[#BFDBFE]',
  warning: 'bg-[#FEF3C7] text-[#D97706] border-[#FDE68A]',
  danger: 'bg-[#FEE2E2] text-[#DC2626] border-[#FECACA]',
  purple: 'bg-[#F3E8FF] text-[#7C3AED] border-[#E9D5FF]',
  teal: 'bg-[#CCFBF1] text-[#0D9488] border-[#99F6E4]',
  neutral: 'bg-[#F1F5F9] text-[#334155] border-[#E2E8F0]',
};

const LAB_STATUS_MAP: Record<string, { label: string; tone: LabTone }> = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  CONFIRMED: { label: 'Confirmed', tone: 'info' },
  PENDING: { label: 'Awaiting Acceptance', tone: 'warning' },
  ACCEPTED: { label: 'Accepted', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  CLARIFICATION_REQUESTED: { label: 'Clarification Needed', tone: 'warning' },
  AGENT_ASSIGNMENT_PENDING: { label: 'Awaiting Phlebotomist', tone: 'warning' },
  AGENT_ASSIGNED: { label: 'Phlebotomist Assigned', tone: 'info' },
  AGENT_EN_ROUTE: { label: 'Agent En Route', tone: 'info' },
  AGENT_ARRIVED: { label: 'Agent Arrived', tone: 'info' },
  LABEL_GENERATED: { label: 'Barcode Issued', tone: 'neutral' },
  COLLECTED: { label: 'Sample Collected', tone: 'teal' },
  IN_TRANSIT: { label: 'In Transit to Lab', tone: 'teal' },
  SAMPLE_COLLECTED: { label: 'Sample Collected', tone: 'teal' },
  SAMPLE_IN_TRANSIT: { label: 'In Transit to Lab', tone: 'teal' },
  RECEIVED: { label: 'Sample Received', tone: 'teal' },
  SAMPLE_RECEIVED: { label: 'Sample Received', tone: 'teal' },
  SAMPLE_ACCEPTED: { label: 'Sample Accepted', tone: 'info' },
  SAMPLE_REJECTED: { label: 'Sample Rejected', tone: 'danger' },
  RECOLLECTION_REQUIRED: { label: 'Recollection Required', tone: 'danger' },
  PROCESSING: { label: 'Processing', tone: 'info' },
  RESULT_ENTRY: { label: 'Pending Result Entry', tone: 'info' },
  CLINICAL_REVIEW: { label: 'Clinical Review', tone: 'purple' },
  AWAITING_SAMPLE: { label: 'Awaiting Sample', tone: 'warning' },
  AWAITING_CLINICAL_REVIEW: { label: 'Awaiting Signatory Review', tone: 'purple' },
  REPORT_UNDER_REVIEW: { label: 'Under Clinical Review', tone: 'purple' },
  APPROVED: { label: 'Report Approved', tone: 'success' },
  REPORT_APPROVED: { label: 'Report Approved', tone: 'success' },
  PUBLISHED: { label: 'Report Published', tone: 'success' },
  REPORT_PUBLISHED: { label: 'Report Published', tone: 'success' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  CORRECTED: { label: 'Amended Version', tone: 'warning' },
  CANCELLED: { label: 'Cancelled', tone: 'danger' },
  ACTIVE: { label: 'Active', tone: 'success' },
  PAUSED: { label: 'Paused', tone: 'warning' },
  OPEN: { label: 'Open', tone: 'danger' },
  IN_PROGRESS: { label: 'In Progress', tone: 'info' },
  ACKNOWLEDGED: { label: 'Acknowledged', tone: 'warning' },
  IN_REVIEW: { label: 'In Review', tone: 'info' },
  RESOLVED: { label: 'Resolved', tone: 'success' },
  PAID: { label: 'Settled & Paid', tone: 'success' },
  PASS: { label: 'QC Passed', tone: 'success' },
  WARNING: { label: 'QC Warning', tone: 'warning' },
  FAIL: { label: 'QC Exception', tone: 'danger' },
  STAT: { label: 'STAT', tone: 'danger' },
  URGENT: { label: 'Urgent', tone: 'warning' },
  ROUTINE: { label: 'Routine', tone: 'neutral' },
};

export function formatLabStatus(status: string | undefined | null) {
  const key = String(status || 'UNKNOWN').trim().toUpperCase();
  const hit = LAB_STATUS_MAP[key];
  if (hit) {
    return { label: hit.label, tone: hit.tone, badgeClass: TONE_BADGE[hit.tone] };
  }
  const readable = key
    .split('_')
    .filter(Boolean)
    .map((p) => p.charAt(0) + p.slice(1).toLowerCase())
    .join(' ');
  return { label: readable || 'Unknown', tone: 'neutral' as LabTone, badgeClass: TONE_BADGE.neutral };
}

export function canRoleAccessLabSection(role: string | undefined, section: string): boolean {
  const r = (role ?? '').toUpperCase();
  if (['LAB_OWNER', 'LAB_MANAGER', 'LAB_PARTNER'].includes(r)) return true;
  if (section === 'settlements') return r === 'LAB_FINANCE';
  if (section === 'team') return false;
  if (section === 'settings') return false;
  if (section === 'approvals') return ['LAB_SIGNATORY', 'TECHNICAL_REVIEWER'].includes(r);
  if (section === 'results' || section === 'processing') {
    return ['LAB_TECHNICIAN', 'TECHNICAL_REVIEWER', 'LAB_SIGNATORY'].includes(r);
  }
  if (section === 'samples') {
    return ['SAMPLE_RECEPTIONIST', 'LAB_TECHNICIAN', 'TECHNICAL_REVIEWER', 'LAB_SIGNATORY'].includes(r);
  }
  if (section === 'bookings') {
    return r !== 'LAB_FINANCE';
  }
  if (section === 'catalogue') {
    return ['LAB_TECHNICIAN', 'TECHNICAL_REVIEWER', 'LAB_SIGNATORY', 'LAB_AUDITOR'].includes(r);
  }
  return true;
}

export function canRoleSignReports(role: string | undefined): boolean {
  return ['LAB_SIGNATORY', 'LAB_OWNER'].includes((role ?? '').toUpperCase());
}

export function canRoleViewFinance(role: string | undefined): boolean {
  return ['LAB_OWNER', 'LAB_MANAGER', 'LAB_PARTNER', 'LAB_FINANCE'].includes(
    (role ?? '').toUpperCase(),
  );
}
