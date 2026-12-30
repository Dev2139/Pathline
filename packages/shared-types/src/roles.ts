export const PORTAL_AUDIENCES = {
  CUSTOMER: 'customer',
  AGENT: 'agent',
  LABORATORY: 'laboratory',
  ADMIN: 'admin',
  SUPER_ADMIN: 'super-admin',
} as const;

export type PortalAudience = (typeof PORTAL_AUDIENCES)[keyof typeof PORTAL_AUDIENCES];

export const CANONICAL_ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  LAB_PARTNER: 'LAB_PARTNER',
  COLLECTION_PARTNER: 'COLLECTION_PARTNER',
  PATIENT: 'PATIENT',
} as const;

export type CanonicalRole = (typeof CANONICAL_ROLES)[keyof typeof CANONICAL_ROLES];

export const USER_ROLES = {
  CUSTOMER: 'CUSTOMER',
  PATIENT: 'PATIENT',
  COLLECTION_AGENT: 'COLLECTION_AGENT',
  COLLECTION_PARTNER: 'COLLECTION_PARTNER',
  LAB_PARTNER: 'LAB_PARTNER',
  LAB_OWNER: 'LAB_OWNER',
  LAB_MANAGER: 'LAB_MANAGER',
  LAB_TECHNICIAN: 'LAB_TECHNICIAN',
  LAB_SIGNATORY: 'LAB_SIGNATORY',
  SAMPLE_RECEPTIONIST: 'SAMPLE_RECEPTIONIST',
  TECHNICAL_REVIEWER: 'TECHNICAL_REVIEWER',
  LAB_FINANCE: 'LAB_FINANCE',
  LAB_AUDITOR: 'LAB_AUDITOR',
  ADMIN: 'ADMIN',
  REGIONAL_ADMIN: 'REGIONAL_ADMIN',
  DISPATCH_MANAGER: 'DISPATCH_MANAGER',
  FINANCE_MANAGER: 'FINANCE_MANAGER',
  MEDICAL_REVIEWER: 'MEDICAL_REVIEWER',
  SUPER_ADMIN: 'SUPER_ADMIN',
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const ACCOUNT_STATUSES = [
  'INVITED',
  'PENDING_ACTIVATION',
  'ACTIVE',
  'SUSPENDED',
  'DISABLED',
] as const;

export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const DASHBOARD_ROUTES: Record<CanonicalRole, string> = {
  SUPER_ADMIN: '/super-admin/dashboard',
  ADMIN: '/admin/dashboard',
  LAB_PARTNER: '/laboratory/dashboard',
  COLLECTION_PARTNER: '/collection/dashboard',
  PATIENT: '/account',
} as const;

export function resolveCanonicalRole(
  role?: string | null,
  portalScope?: string | null,
): CanonicalRole {
  const upper = (role ?? '').toUpperCase();
  if (upper === 'SUPER_ADMIN' || portalScope === PORTAL_AUDIENCES.SUPER_ADMIN) {
    return CANONICAL_ROLES.SUPER_ADMIN;
  }
  if (
    ['ADMIN', 'REGIONAL_ADMIN', 'DISPATCH_MANAGER', 'FINANCE_MANAGER', 'MEDICAL_REVIEWER'].includes(
      upper,
    ) ||
    portalScope === PORTAL_AUDIENCES.ADMIN
  ) {
    return CANONICAL_ROLES.ADMIN;
  }
  if (
    [
      'LAB_PARTNER',
      'LAB_OWNER',
      'LAB_MANAGER',
      'LAB_TECHNICIAN',
      'LAB_SIGNATORY',
      'SAMPLE_RECEPTIONIST',
      'TECHNICAL_REVIEWER',
      'LAB_FINANCE',
      'LAB_AUDITOR',
    ].includes(upper) ||
    portalScope === PORTAL_AUDIENCES.LABORATORY
  ) {
    return CANONICAL_ROLES.LAB_PARTNER;
  }
  if (
    ['COLLECTION_PARTNER', 'COLLECTION_AGENT'].includes(upper) ||
    portalScope === PORTAL_AUDIENCES.AGENT
  ) {
    return CANONICAL_ROLES.COLLECTION_PARTNER;
  }
  return CANONICAL_ROLES.PATIENT;
}

export function resolvePortalAudienceForRole(
  role?: string | null,
  portalScope?: string | null,
): PortalAudience {
  const canonical = resolveCanonicalRole(role, portalScope);
  switch (canonical) {
    case CANONICAL_ROLES.SUPER_ADMIN:
      return PORTAL_AUDIENCES.SUPER_ADMIN;
    case CANONICAL_ROLES.ADMIN:
      return PORTAL_AUDIENCES.ADMIN;
    case CANONICAL_ROLES.LAB_PARTNER:
      return PORTAL_AUDIENCES.LABORATORY;
    case CANONICAL_ROLES.COLLECTION_PARTNER:
      return PORTAL_AUDIENCES.AGENT;
    default:
      return PORTAL_AUDIENCES.CUSTOMER;
  }
}

export interface DashboardPathContext {
  userId?: string | null;
  laboratoryId?: string | null;
  collectionAgentId?: string | null;
}

export function resolveDashboardPath(
  role?: string | null,
  portalScope?: string | null,
  context?: DashboardPathContext,
): string {
  const canonical = resolveCanonicalRole(role, portalScope);
  switch (canonical) {
    case CANONICAL_ROLES.PATIENT:
      return '/account';
    case CANONICAL_ROLES.SUPER_ADMIN:
      return '/super-admin/dashboard';
    case CANONICAL_ROLES.ADMIN:
      return context?.userId ? `/admin/${context.userId}/dashboard` : '/admin/dashboard';
    case CANONICAL_ROLES.LAB_PARTNER: {
      const labId = context?.laboratoryId || context?.userId;
      return labId ? `/laboratory/${labId}/dashboard` : '/laboratory/dashboard';
    }
    case CANONICAL_ROLES.COLLECTION_PARTNER: {
      const agentId = context?.collectionAgentId || context?.userId;
      return agentId ? `/collection/${agentId}/dashboard` : '/collection/dashboard';
    }
  }
}

export const PERMISSIONS = {
  // Admins & Governance
  ADMINS_CREATE: 'admins.create',
  ADMINS_MANAGE: 'admins.manage',
  ROLES_MANAGE: 'roles.manage',
  SETTINGS_MANAGE: 'settings.manage',
  AUDIT_READ: 'audit.read',
  AUDIT_LOGS_VIEW: 'audit_logs.view',
  LOCATIONS_MANAGE: 'locations.manage',
  ANALYTICS_READ: 'analytics.read',

  // Laboratories
  LABORATORIES_READ: 'laboratories.read',
  LABORATORIES_VIEW: 'laboratories.view',
  LABORATORIES_CREATE: 'laboratories.create',
  LABORATORIES_VERIFY: 'laboratories.verify',
  LABORATORIES_APPROVE: 'laboratories.approve',
  LABORATORIES_MANAGE: 'laboratories.manage',

  // Collection Partners / Agents
  AGENTS_READ: 'agents.read',
  AGENTS_APPROVE: 'agents.approve',
  COLLECTION_PARTNERS_VIEW: 'collection_partners.view',
  COLLECTION_PARTNERS_CREATE: 'collection_partners.create',
  COLLECTION_PARTNERS_VERIFY: 'collection_partners.verify',
  COLLECTION_PARTNERS_MANAGE: 'collection_partners.manage',

  // Patients & Bookings
  CUSTOMERS_READ: 'customers.read',
  BOOKINGS_READ: 'bookings.read',
  BOOKINGS_VIEW: 'bookings.view',
  BOOKINGS_MANAGE: 'bookings.manage',
  BOOKINGS_ASSIGN: 'bookings.assign',
  COLLECTIONS_ASSIGN: 'collections.assign',
  COLLECTIONS_UPDATE: 'collections.update',

  // Catalogue & Medical Review
  CATALOGUE_READ: 'catalogue.read',
  CATALOGUE_MANAGE: 'catalogue.manage',
  CATALOGUE_PUBLISH: 'catalogue.publish',
  MEDICAL_REVIEW: 'medical.review',

  // Samples & Reports
  SAMPLES_READ: 'samples.read',
  SAMPLES_MANAGE: 'samples.manage',
  SAMPLES_RECEIVE: 'samples.receive',
  SAMPLES_REJECT: 'samples.reject',
  REPORTS_METADATA_READ: 'reports.metadata.read',
  REPORTS_UPLOAD: 'reports.upload',
  REPORTS_VERIFY: 'reports.verify',
  REPORTS_PUBLISH: 'reports.publish',

  // Finance
  FINANCE_VIEW: 'finance.view',
  PAYMENTS_READ: 'payments.read',
  REFUNDS_REQUEST: 'refunds.request',
  REFUNDS_APPROVE: 'refunds.approve',
  SETTLEMENTS_MANAGE: 'settlements.manage',

  // Granular colon aliases kept for backward compatibility
  CATALOG_READ: 'catalog:read',
  BOOKING_CREATE: 'booking:create',
  BOOKING_READ_OWN: 'booking:read:own',
  BOOKING_CANCEL_OWN: 'booking:cancel:own',
  REPORT_READ_AUTHORIZED: 'report:read:authorized',
  AGENT_ASSIGNMENT_READ_OWN: 'agent:assignment:read:own',
  AGENT_ASSIGNMENT_ACT: 'agent:assignment:act',
  SPECIMEN_COLLECT: 'specimen:collect',
  SPECIMEN_HANDOVER: 'specimen:handover',
  LAB_CATALOG_MANAGE: 'lab:catalog:manage',
  LAB_SPECIMEN_RECEIVE: 'lab:specimen:receive',
  LAB_RESULT_DRAFT: 'lab:result:draft',
  LAB_REPORT_APPROVE: 'lab:report:approve',
  LAB_REPORT_PUBLISH: 'lab:report:publish',
  LAB_SETTLEMENT_READ: 'lab:settlement:read',
  ADMIN_DASHBOARD_READ: 'admin:dashboard:read',
  ADMIN_DISPATCH_MANAGE: 'admin:dispatch:manage',
  ADMIN_REFUND_PROCESS: 'admin:refund:process',
  SUPER_ADMIN_PLATFORM_MANAGE: 'super_admin:platform:manage',
  SUPER_ADMIN_AUDIT_READ: 'super_admin:audit:read',
  SUPER_ADMIN_REPORT_BREAKGLASS: 'super_admin:report:breakglass',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const DEFAULT_ROLE_PERMISSIONS: Record<string, readonly string[]> = {
  SUPER_ADMIN: ['*'],
  ADMIN: [
    'analytics.read',
    'bookings.read',
    'bookings.view',
    'bookings.manage',
    'bookings.assign',
    'collections.assign',
    'customers.read',
    'laboratories.read',
    'laboratories.view',
    'laboratories.create',
    'laboratories.verify',
    'laboratories.manage',
    'agents.read',
    'collection_partners.view',
    'collection_partners.create',
    'collection_partners.verify',
    'collection_partners.manage',
    'catalogue.read',
    'catalogue.manage',
    'samples.read',
    'samples.manage',
    'reports.metadata.read',
    'payments.read',
    'finance.view',
    'refunds.request',
  ],
  REGIONAL_ADMIN: [
    'analytics.read',
    'bookings.read',
    'bookings.view',
    'bookings.manage',
    'bookings.assign',
    'collections.assign',
    'customers.read',
    'laboratories.read',
    'laboratories.view',
    'laboratories.verify',
    'laboratories.manage',
    'agents.read',
    'collection_partners.view',
    'collection_partners.verify',
    'collection_partners.manage',
    'catalogue.read',
    'catalogue.manage',
    'samples.read',
    'samples.manage',
    'reports.metadata.read',
    'payments.read',
    'finance.view',
    'refunds.request',
  ],
  LAB_PARTNER: [
    'lab:catalog:manage',
    'lab:specimen:receive',
    'lab:result:draft',
    'lab:settlement:read',
    'samples.receive',
    'samples.reject',
    'reports.upload',
    'catalogue.read',
    'catalogue.manage',
  ],
  LAB_OWNER: [
    'lab:catalog:manage',
    'lab:specimen:receive',
    'lab:result:draft',
    'lab:report:approve',
    'lab:report:publish',
    'lab:settlement:read',
    'samples.receive',
    'samples.reject',
    'reports.upload',
    'reports.verify',
    'reports.publish',
    'catalogue.read',
    'catalogue.manage',
    'finance.view',
  ],
  LAB_SIGNATORY: [
    'lab:specimen:receive',
    'lab:result:draft',
    'lab:report:approve',
    'lab:report:publish',
    'reports.upload',
    'reports.verify',
    'reports.publish',
  ],
  LAB_TECHNICIAN: [
    'lab:specimen:receive',
    'lab:result:draft',
    'samples.receive',
    'samples.reject',
    'reports.upload',
  ],
  SAMPLE_RECEPTIONIST: [
    'lab:specimen:receive',
    'samples.receive',
    'samples.reject',
    'bookings.read',
  ],
  TECHNICAL_REVIEWER: [
    'lab:specimen:receive',
    'lab:result:draft',
    'reports.upload',
    'medical.review',
  ],
  LAB_FINANCE: [
    'lab:settlement:read',
    'finance.view',
    'payments.read',
    'analytics.read',
  ],
  LAB_AUDITOR: [
    'bookings.read',
    'samples.read',
    'reports.metadata.read',
    'analytics.read',
    'audit.read',
  ],
  COLLECTION_PARTNER: [
    'agent:assignment:read:own',
    'agent:assignment:act',
    'specimen:collect',
    'specimen:handover',
    'collections.update',
  ],
  COLLECTION_AGENT: [
    'agent:assignment:read:own',
    'agent:assignment:act',
    'specimen:collect',
    'specimen:handover',
    'collections.update',
  ],
  PATIENT: [
    'catalog:read',
    'booking:create',
    'booking:read:own',
    'booking:cancel:own',
    'report:read:authorized',
  ],
  CUSTOMER: [
    'catalog:read',
    'booking:create',
    'booking:read:own',
    'booking:cancel:own',
    'report:read:authorized',
  ],
};

export interface AuthUserSummary {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: string;
  canonicalRole: CanonicalRole;
  roles: string[];
  portalScope: PortalAudience;
  portalScopes: PortalAudience[];
  scopeType: 'GLOBAL' | 'REGIONAL';
  status: AccountStatus;
  assignedStates: string[];
  assignedCities: string[];
  assignedPincodes: string[];
  assignedLaboratoryIds?: string[];
  assignedAgentIds?: string[];
  laboratoryId?: string;
  laboratoryName?: string;
  collectionAgentId?: string;
  customerAccountId?: string;
  agentType?: 'PHLEBOTOMIST' | 'COURIER';
  agentZone?: string;
  agentAvailability?: 'ONLINE' | 'BUSY' | 'OFFLINE';
  permissions: string[];
  allowedSections?: string[];
  staffType?: 'LAB_USER' | 'SUPPORT_ADMIN';
  mfaEnabled: boolean;
  dashboardPath: string;
}
