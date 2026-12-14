import { adminClient } from './adminApi';

export interface SuperAdminDashboardData {
  kpis: {
    totalBookings: number;
    completedBookings: number;
    grossBookingValuePaise: number;
    netPlatformRevenuePaise: number;
    activeLabs: number;
    pendingLabApprovals: number;
    activeAgents: number;
    pendingAgentApprovals: number;
    serviceableCities: number;
    serviceablePincodes: number;
  };
  cityPerformance: Array<{ city: string; bookings: number; revenuePaise: number }>;
  topLabs: Array<{
    _id: string;
    name: string;
    city: string;
    rating: number | null;
    reportTurnaroundHours: number;
  }>;
  recentAudit: Array<{
    _id: string;
    actorEmail: string;
    actorRole: string;
    action: string;
    resourceType: string;
    result: string;
    summary: string;
    createdAt: string;
  }>;
}

export const superAdminApi = {
  getDashboard: () => adminClient.get<SuperAdminDashboardData>('/super-admin/dashboard'),
  getAdmins: () =>
    adminClient.get<
      Array<{
        _id: string;
        email: string;
        fullName: string;
        role: string;
        portalScope: string;
        status: string;
        mfaEnabled: boolean;
      }>
    >('/super-admin/admins'),
  createAdmin: (payload: {
    email: string;
    fullName: string;
    role: string;
    portalScope: 'admin' | 'super-admin';
    password: string;
  }) => adminClient.post('/super-admin/admins', payload),
  updateAdminStatus: (id: string, status: 'ACTIVE' | 'SUSPENDED') =>
    adminClient.patch(`/super-admin/admins/${id}/status`, { status }),
  getRoles: () =>
    adminClient.get<
      Array<{ _id: string; code: string; name: string; portal: string; permissions: string[] }>
    >('/super-admin/roles'),
  getLabs: () =>
    adminClient.get<
      Array<{
        _id: string;
        name: string;
        city: string;
        branchArea: string;
        verificationStatus: string;
      }>
    >('/admin/laboratories'),
  approveLab: (id: string, decision: 'APPROVED' | 'REJECTED' | 'SUSPENDED') =>
    adminClient.post(`/super-admin/laboratories/${id}/approve`, { decision }),
  getAgents: () =>
    adminClient.get<
      Array<{
        _id: string;
        fullName: string;
        agentType: string;
        city: string;
        approvalStatus: string;
      }>
    >('/admin/agents'),
  approveAgent: (id: string, decision: 'APPROVED' | 'REJECTED' | 'SUSPENDED') =>
    adminClient.post(`/super-admin/agents/${id}/approve`, { decision }),
  getCities: () =>
    adminClient.get<
      Array<{ _id: string; name: string; state: string; landmarkName: string; isPopular: boolean }>
    >('/locations/cities'),
  getSettlements: () =>
    adminClient.get<
      Array<{
        _id: string;
        settlementRef: string;
        laboratoryName: string;
        periodLabel: string;
        grossPaise: number;
        commissionPaise: number;
        netPayablePaise: number;
        status: string;
      }>
    >('/super-admin/settlements'),
  approveSettlement: (id: string) =>
    adminClient.post(`/super-admin/settlements/${id}/approve`),
  getCoupons: () =>
    adminClient.get<
      Array<{
        _id: string;
        code: string;
        discountType: string;
        value: number;
        isActive: boolean;
        usageCount: number;
      }>
    >('/super-admin/coupons'),
  getAuditLogs: () =>
    adminClient.get<
      Array<{
        _id: string;
        correlationId: string;
        actorEmail: string;
        actorRole: string;
        action: string;
        resourceType: string;
        result: string;
        summary: string;
        createdAt: string;
      }>
    >('/super-admin/audit-logs'),
  getFeatureFlags: () =>
    adminClient.get<
      Array<{ _id: string; key: string; description: string; enabled: boolean; updatedBy: string }>
    >('/super-admin/feature-flags'),
  toggleFeatureFlag: (key: string, enabled: boolean) =>
    adminClient.patch(`/super-admin/feature-flags/${key}`, { enabled }),
  getSettings: () =>
    adminClient.get<
      Array<{ _id: string; key: string; category: string; value: string; description: string }>
    >('/super-admin/settings'),
  updateSettings: (
    settings: Array<{ key: string; category?: string; value: string; description?: string }>,
  ) => adminClient.patch('/super-admin/settings', { settings }),
  getHealth: () => adminClient.get<{ status: string; timestamp: string }>('/health'),
  getReady: () =>
    adminClient.get<{ status: string; dependencies: { mongodb: string } }>('/ready'),
};
