import type { PortalAudience } from '@pathline/shared-types';
import type { NavGroup } from '@pathline/shared-ui';
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  Calculator,
  CalendarCheck,
  CreditCard,
  FilePlus2,
  FileText,
  FolderKanban,
  Globe2,
  Headphones,
  HelpCircle,
  Images,
  KeyRound,
  LayoutDashboard,
  MapPin,
  MessageSquare,
  MessageSquareQuote,
  Newspaper,
  Package,
  PhoneCall,
  PlusCircle,
  Radar,
  Scale,
  Server,
  Settings,
  Stethoscope,
  TestTube,
  Truck,
  UserCheck,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';

export const PATHLINE_LOGO_URL =
  'https://res.cloudinary.com/c4dq5vvw/image/upload/v1798192438/WhatsApp_Image_2026-12-24_at_2.41.41_PM.webp';

export function formatInr(paise: number | undefined | null): string {
  const value = Number(paise ?? 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

/**
 * Neutralize spreadsheet formula triggers (`=`, `+`, `-`, `@`, `\t`, `\r`) and quote CSV cells cleanly (CWE-1236).
 */
export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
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

export interface AdminUserSummary {
  id: string;
  email: string;
  fullName: string;
  role: string;
  portalScope: 'admin' | 'super-admin';
  portalScopes?: PortalAudience[];
  scopeType: 'GLOBAL' | 'REGIONAL';
  assignedStates: string[];
  assignedCities: string[];
  assignedPincodes: string[];
  permissions: string[];
  assignedRegions: string[];
}

export interface SuperAdminNavBadges {
  escalations?: number;
  approvals?: number;
  grievances?: number;
  settlements?: number;
}

export const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    label: 'OVERVIEW',
    items: [
      { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ],
  },
  {
    label: 'DIAGNOSTIC CATALOG',
    items: [
      { key: 'categories', label: 'Categories', icon: FolderKanban },
      { key: 'tests', label: 'Pathology Tests', icon: TestTube },
      { key: 'packages', label: 'Health Packages', icon: Package },
      { key: 'labs', label: 'Partner Labs', icon: Building2 },
      { key: 'territories', label: 'Service PIN Zones', icon: MapPin },
      { key: 'pricing-slabs', label: 'Pricing Slabs & Profits', icon: Calculator },
    ],
  },
  {
    label: 'LOGISTICS & ORDERS',
    items: [
      { key: 'bookings', label: 'Patient Bookings', icon: CalendarCheck },
      { key: 'book-order', label: 'Book Patient Order', icon: PlusCircle },
      { key: 'prescriptions', label: 'Prescriptions', icon: FilePlus2 },
      { key: 'callbacks', label: 'Callback Requests', icon: PhoneCall },
      { key: 'agents', label: 'Technicians (Phlebo)', icon: Truck },
      { key: 'area-requests', label: 'Phlebo Area Requests', icon: UserCheck },
      { key: 'rewards', label: 'Rewards, Wallets & Gifts', icon: Award },
      { key: 'payment-settlement', label: 'Payment Settlement', icon: CreditCard },
      { key: 'activity-logs', label: 'Activity & Audit Logs', icon: Activity },
      { key: 'troubleshooting', label: 'Field Troubleshooting', icon: BookOpen },
      { key: 'reports', label: 'Report Status & Delivery', icon: FileText },
      { key: 'support', label: 'Patient Grievances & Queries', icon: HelpCircle },
      { key: 'inquiries', label: 'Support & Inquiries', icon: Headphones },
    ],
  },
  {
    label: 'CONTENT & CONFIGURATION',
    items: [
      { key: 'support-settings', label: 'Support & WhatsApp Config', icon: Headphones },
      { key: 'policies', label: 'Policy Pages CMS', icon: Scale },
      { key: 'careers', label: 'Careers & Applications', icon: Briefcase },
    ],
  },
  {
    label: 'USERS',
    items: [
      { key: 'patients', label: 'Registered Patients', icon: Users },
      { key: 'staff-access', label: 'Team & Staff Access', icon: ShieldCheck },
    ],
  },
];

export function buildSuperAdminNavGroups(counts?: SuperAdminNavBadges): NavGroup[] {
  const original:NavGroup[]=[
    {
      label: 'CONTROL TOWER',
      items: [
        { key: 'super-admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        {
          key: 'super/control-tower',
          label: 'Live SLA Control Tower',
          icon: Radar,
          badge: counts?.escalations && counts.escalations > 0 ? counts.escalations : undefined,
        },
        { key: 'super-admin/bi', label: 'Business Analytics', icon: BarChart3 },
      ],
    },
    {
      label: 'DIAGNOSTIC CATALOG',
      items: [
        { key: 'super/categories', label: 'Categories', icon: FolderKanban },
        { key: 'super/tests', label: 'Pathology Tests', icon: TestTube },
        { key: 'super/packages', label: 'Health Packages', icon: Package },
        { key: 'super-admin/labs', label: 'Partner Labs', icon: Building2 },
        { key: 'super/territories', label: 'Service PIN Zones', icon: MapPin },
        { key: 'super/pricing-slabs', label: 'Pricing Slabs & Profits', icon: Calculator },
        { key: 'super/catalog-governance', label: 'Catalog Governance', icon: Stethoscope },
      ],
    },
    {
      label: 'LOGISTICS & ORDERS',
      items: [
        { key: 'super-admin/bookings', label: 'Patient Bookings', icon: CalendarCheck },
        { key: 'super/book-order', label: 'Book Patient Order', icon: PlusCircle },
        { key: 'super/prescriptions', label: 'Prescriptions', icon: FilePlus2 },
        { key: 'super/callbacks', label: 'Callback Requests', icon: PhoneCall },
        { key: 'super/agents', label: 'Technicians (Phlebo)', icon: Truck },
        { key: 'super/area-requests', label: 'Phlebo Area Requests', icon: MapPin },
        { key: 'super/rewards', label: 'Rewards, Wallets & Gifts', icon: Award },
        { key: 'super/audit-logs', label: 'Activity & Audit Logs', icon: Activity },
        { key: 'super/troubleshooting', label: 'Field Troubleshooting', icon: BookOpen },
        { key: 'super/reports-quality', label: 'Report Status & Delivery', icon: FileText },
        {
          key: 'super-admin/grievances',
          label: 'Patient Grievances & Queries',
          icon: HelpCircle,
          badge: counts?.grievances && counts.grievances > 0 ? counts.grievances : undefined,
        },
        { key: 'super-admin/inquiries', label: 'Support & Inquiries', icon: Headphones },
      ],
    },
    {
      label: 'USERS & WEBSITE CMS',
      items: [
        { key: 'super-admin/patients', label: 'Registered Patients', icon: Users },
        { key: 'super-admin/website-sliders', label: 'Home Page Sliders', icon: Images },
        { key: 'super-admin/testimonials', label: 'Patient Testimonials', icon: MessageSquareQuote },
        { key: 'super-admin/support-settings', label: 'Support & WhatsApp', icon: Headphones },
        { key: 'super-admin/policies', label: 'Policy & Legal CMS', icon: Scale },
        { key: 'super-admin/careers', label: 'Careers & Applications', icon: Briefcase },
        { key: 'super-admin/blogs', label: 'Health News & Blogs', icon: Newspaper },
      ],
    },
    {
      label: 'PLATFORM GOVERNANCE',
      items: [
        { key: 'super/states', label: 'States & Territories', icon: Globe2 },
        { key: 'super/admins', label: 'State Administrators', icon: Users },
        {
          key: 'super/approvals',
          label: 'Lab & KYC Approvals',
          icon: UserCheck,
          badge: counts?.approvals && counts.approvals > 0 ? counts.approvals : undefined,
        },
        { key: 'super/payouts', label: 'Agent Payouts', icon: Wallet },
        {
          key: 'super-admin/reconciliation',
          label: 'Settlements & Refunds',
          icon: CreditCard,
          badge: counts?.settlements && counts.settlements > 0 ? counts.settlements : undefined,
        },
        { key: 'super/settings', label: 'Platform Settings', icon: Settings },
      ],
    },
  ];
  const items=original.flatMap(g=>g.items);
  const group=(label:string,keys:string[])=>({label,items:items.filter(item=>keys.includes(item.key.split('/').pop()!))});
  const entry=(key:string,label:string,icon:typeof Images)=>({key:'super-admin/'+key,label,icon});
  return [
    group('Command Centre',['dashboard','live','control-tower','bi']),
    {label:'Operations Management',items:[entry('monitor','Lifecycle and exceptions',Activity),...group('', ['bookings','book-order','reports-quality','prescriptions','callbacks']).items]},
    group('Network Management',['labs','agents','area-requests','states','territories','approvals','troubleshooting']),
    group('Customer Management',['patients','grievances','inquiries','testimonials']),
    group('Catalogue Management',['categories','tests','packages','pricing-slabs','catalog-governance']),
    {label:'Website and CMS',items:[entry('website-sliders','Hero and homepage',Images),entry('studio','Pages, banners and SEO',Newspaper),entry('media','Media library',Images),...group('', ['blogs','support-settings']).items]},
    {label:'Legal and Compliance',items:[entry('policies','Policies and agreements',Scale),entry('training','SOP and training',BookOpen),entry('compliance','Acceptance register',UserCheck)]},
    {label:'Finance and Accounts',items:[entry('ledger','Financial ledger',CreditCard),entry('payment-settlement','Payment Settlement',CreditCard),...group('', ['payouts','reconciliation','rewards']).items]},
    {label:'Communication Centre',items:[entry('delivery','Delivery and OTP activity',MessageSquare)]},
    group('Administration and Security',['admins','roles','audit-logs','system-health','settings','security'])
  ];
}

export function resolveSuperAdminActiveKey(pathname: string): string {
  const pathOnly = pathname.split('?')[0] ?? pathname;
  const clean = pathOnly.replace(/\/+$/, '').replace(/^\//, '');
  if (!clean || clean === 'super-admin' || clean === 'super-admin/dashboard' || clean === 'super/dashboard') {
    return 'super-admin/dashboard';
  }
  if (clean.startsWith('super/states/')) return 'super/states';
  if (clean === 'super/bookings') return 'super-admin/bookings';
  if (clean === 'super/control-tower' || clean === 'super-admin/control-tower') {
    return 'super/control-tower';
  }
  if (clean === 'tests') return 'super/tests';
  if (clean === 'packages') return 'super/packages';
  if (clean === 'book-order' || clean === 'super-admin/book-order') return 'super/book-order';
  if (clean === 'pricing-slabs' || clean === 'super-admin/pricing-slabs') return 'super/pricing-slabs';
  if (clean === 'super-admin/categories') return 'super/categories';
  if (clean === 'super-admin/tests') return 'super/tests';
  if (clean === 'super-admin/packages') return 'super/packages';
  if (clean === 'super-admin/territories') return 'super/territories';
  if (clean === 'super-admin/prescriptions') return 'super/prescriptions';
  if (clean === 'super-admin/area-requests') return 'super/area-requests';
  if (clean === 'super-admin/rewards') return 'super/rewards';
  if (clean === 'super-admin/troubleshooting') return 'super/troubleshooting';
  if (clean === 'super-admin/agents') return 'super/agents';
  if (clean === 'super-admin/audit-logs') return 'super/audit-logs';
  if (clean === 'super-admin/reports-quality') return 'super/reports-quality';
  if (clean === 'sms-gateway' || clean === 'super-admin/sms-gateway') return 'super/sms-gateway';
  if (clean.startsWith('super-admin/labs/') || clean.startsWith('labs/')) {
    return 'super-admin/labs';
  }
  return clean;
}
