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

export interface PackageRankingConfig {
  weights: {
    audienceMatch: number;
    bookingPopularity: number;
    verifiedValue: number;
    packageCoverage: number;
    adminPriority: number;
  };
  mostBooked: {
    rollingDays: number;
    minBookingThreshold: number;
    scope: 'LOCATION_WITH_NETWORK_FALLBACK' | 'LOCATION_ONLY' | 'NETWORK_WIDE';
    maxBadges: number;
    badgesVisible: boolean;
  };
  bestValue: {
    minUniqueTests: number;
    minSavingsPercent: number;
    maxBadges: number;
    badgesVisible: boolean;
  };
}

export interface PackageAnalyticsResponse {
  summary: {
    totalPackageBookings: number;
    totalPackageUnitsSold: number;
    totalPatientsServed: number;
    completedBookings: number;
    cancelledBookings: number;
    cancellationRate: number;
    packageRevenuePaise: number;
    averageOrderValuePaise: number;
    singlePackageOrders: number;
    multiPackageOrders: number;
    groupBookingPercentage: number;
  };
  mostBookedPackages: Array<{
    packageId: string;
    name: string;
    categorySlug: string;
    orders: number;
    unitsSold: number;
    revenuePaise: number;
    cancelled: number;
  }>;
  categoryPerformance: Array<{
    categorySlug: string;
    orders: number;
    unitsSold: number;
    revenuePaise: number;
  }>;
  locationPerformance: Array<{
    city: string;
    orders: number;
    unitsSold: number;
    revenuePaise: number;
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
    assignedStates?: string[];
    assignedCities?: string[];
    password?: string;
    sendInvite?: boolean;
  }) => adminClient.post('/super-admin/admins', payload),
  updateAdminStatus: (id: string, status: 'ACTIVE' | 'SUSPENDED') =>
    adminClient.patch(`/super-admin/admins/${id}/status`, { status }),
  revokeAdminSessions: (id: string) =>
    adminClient.post(`/super-admin/admins/${id}/revoke-sessions`),
  assignLaboratoryToAdmin: (payload: {
    laboratoryId: string;
    adminId: string;
    isPrimary?: boolean;
    reason?: string;
  }) => adminClient.post('/super-admin/assign-laboratory', payload),
  assignAgentToAdmin: (payload: {
    agentId: string;
    adminId: string;
    isPrimary?: boolean;
    reason?: string;
  }) => adminClient.post('/super-admin/assign-agent', payload),
  assignAgentLabs: (payload: { agentId: string; laboratoryIds: string[]; reason?: string }) =>
    adminClient.post('/super-admin/assign-agent-labs', payload),
  getAssignmentHistory: () =>
    adminClient.get<
      Array<{
        _id: string;
        entityType: string;
        entityName: string;
        assignedBy: string;
        reason?: string;
        createdAt: string;
      }>
    >('/super-admin/assignment-history'),
  getFinanceSummary: () =>
    adminClient.get<{
      grossBookingValuePaise: number;
      collectedPaymentsPaise: number;
      refundsPaise: number;
      platformCommissionPaise: number;
      labLiabilitiesPaise: number;
      completedPayoutsPaise: number;
    }>('/super-admin/finance/summary'),
  markSettlementPaid: (id: string, payoutReference: string) =>
    adminClient.post(`/super-admin/settlements/${id}/mark-paid`, { payoutReference }),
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
  getRankingConfig: () =>
    adminClient.get<PackageRankingConfig>('/super-admin/catalogue/ranking-config'),
  updateRankingConfig: (config: PackageRankingConfig) =>
    adminClient.patch<PackageRankingConfig>('/super-admin/catalogue/ranking-config', config),
  getPackageAnalytics: (params?: { from?: string; to?: string; city?: string }) => {
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    if (params?.city && params.city !== 'ALL') qs.set('city', params.city);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return adminClient.get<PackageAnalyticsResponse>(`/super-admin/catalogue/package-analytics${suffix}`);
  },
};
