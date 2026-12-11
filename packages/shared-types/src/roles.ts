export const PORTAL_AUDIENCES = {
  CUSTOMER: 'customer',
  AGENT: 'agent',
  LABORATORY: 'laboratory',
  ADMIN: 'admin',
  SUPER_ADMIN: 'super-admin',
} as const;

export type PortalAudience = (typeof PORTAL_AUDIENCES)[keyof typeof PORTAL_AUDIENCES];

export const USER_ROLES = {
  CUSTOMER: 'CUSTOMER',
  COLLECTION_AGENT: 'COLLECTION_AGENT',
  LAB_OWNER: 'LAB_OWNER',
  LAB_MANAGER: 'LAB_MANAGER',
  LAB_TECHNICIAN: 'LAB_TECHNICIAN',
  LAB_SIGNATORY: 'LAB_SIGNATORY',
  ADMIN: 'ADMIN',
  SUPER_ADMIN: 'SUPER_ADMIN',
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const PERMISSIONS = {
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
