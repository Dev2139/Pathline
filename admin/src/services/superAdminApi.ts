import {
  adminClient,
  downloadAuthorizedCsv,
  type BookingRecord,
  type PaginatedBookingsResponse,
} from './adminApi';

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
  getAnalytics: (params?: {
    preset?: string;
    from?: string;
    to?: string;
    state?: string;
    city?: string;
    laboratory?: string;
    bookingStatus?: string;
    paymentStatus?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.preset) qs.set('preset', params.preset);
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    if (params?.state && params.state !== 'ALL') qs.set('state', params.state);
    if (params?.city && params.city !== 'ALL') qs.set('city', params.city);
    if (params?.laboratory && params.laboratory !== 'ALL') qs.set('laboratory', params.laboratory);
    if (params?.bookingStatus && params.bookingStatus !== 'ALL') qs.set('bookingStatus', params.bookingStatus);
    if (params?.paymentStatus && params.paymentStatus !== 'ALL') qs.set('paymentStatus', params.paymentStatus);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return adminClient.get<SuperAdminAnalyticsResponse>(`/super-admin/analytics${suffix}`);
  },
  getStates: (q?: string) => {
    const qs = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
    return adminClient.get<StatePerformanceRow[]>(`/super-admin/states${qs}`);
  },
  upsertState: (payload: {
    name: string;
    code: string;
    operationalStatus?: 'ACTIVE' | 'PAUSED';
    slaAcceptanceMinutes?: number;
    slaReportDelayHours?: number;
    notes?: string;
  }) => adminClient.post('/super-admin/states', payload),
  updateState: (
    code: string,
    payload: {
      operationalStatus?: 'ACTIVE' | 'PAUSED';
      slaAcceptanceMinutes?: number;
      slaReportDelayHours?: number;
      notes?: string;
    },
  ) => adminClient.patch(`/super-admin/states/${encodeURIComponent(code)}`, payload),
  getStateDetail: (code: string) =>
    adminClient.get<StateDetailResponse>(`/super-admin/states/${encodeURIComponent(code)}/detail`),
  getControlTower: (state?: string) => {
    const qs = state && state !== 'ALL' ? `?state=${encodeURIComponent(state)}` : '';
    return adminClient.get<SuperAdminControlTowerResponse>(`/super-admin/control-tower${qs}`);
  },
  runSlaSweep: (state?: string) =>
    adminClient.post<{ checkedBookings: number; checkedReports: number; createdCount: number }>(
      '/super-admin/sla/sweep',
      state && state !== 'ALL' ? { state } : {},
    ),
  resolveEscalation: (id: string, payload: { resolutionNote: string; status?: 'IN_REVIEW' | 'RESOLVED' }) =>
    adminClient.patch(`/super-admin/escalations/${encodeURIComponent(id)}/resolve`, payload),
  simulatePricing: (payload: {
    patientPayablePaise: number;
    discountPaise?: number;
    labProcessingCostPaise: number;
    collectionPartnerPayoutPaise: number;
    gatewayFeeBps?: number;
    taxRateBps?: number;
  }) => adminClient.post<PricingSimulationResult>('/super-admin/pricing/simulate', payload),
  getAgentPayouts: (state?: string) => {
    const qs = state && state !== 'ALL' ? `?state=${encodeURIComponent(state)}` : '';
    return adminClient.get<AgentPayoutRow[]>(`/super-admin/payouts/agents${qs}`);
  },
  approveAgentPayout: (payload: {
    agentId: string;
    agentName: string;
    amountPaise: number;
    periodLabel: string;
  }) => adminClient.post('/super-admin/payouts/agents/approve', payload),
  getPaginatedBookings: (params?: {
    page?: number;
    limit?: number;
    state?: string;
    city?: string;
    status?: string;
    q?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.state && params.state !== 'ALL') qs.set('state', params.state);
    if (params?.city && params.city !== 'ALL') qs.set('city', params.city);
    if (params?.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params?.q) qs.set('q', params.q);
    return adminClient.get<PaginatedBookingsResponse>(`/super-admin/bookings/paginated?${qs.toString()}`);
  },
  exportCsv: (
    resource: 'bookings' | 'laboratories' | 'settlements' | 'transactions' | 'audit-logs',
    state?: string,
  ) => {
    const qs = state && state !== 'ALL' ? `?state=${encodeURIComponent(state)}` : '';
    return downloadAuthorizedCsv(`/super-admin/export/${resource}${qs}`, `pathline-${resource}.csv`);
  },
};

export interface SuperAdminAnalyticsResponse {
  summary: {
    totalBookings: number;
    grossRevenuePaise: number;
    completedBookings: number;
    publishedReportsCount: number;
    completionRatePct: number;
    comparison: {
      bookingsDeltaPct: number | null;
      revenueDeltaPct: number | null;
    };
  };
  trends: Array<{ date: string; bookings: number; revenuePaise: number; completed: number }>;
  stateContribution: Array<{ state: string; bookings: number; revenuePaise: number; completed: number }>;
  statusDistribution: Array<{ status: string; count: number }>;
  labPerformance: Array<{ laboratoryName: string; bookings: number; revenuePaise: number; completed: number }>;
}

export interface StatePerformanceRow {
  name: string;
  code: string;
  operationalStatus: 'ACTIVE' | 'PAUSED' | string;
  slaAcceptanceMinutes: number;
  assignedStateAdmins: Array<{ id: string; fullName: string; email: string }>;
  activeCities: number;
  serviceablePincodes: number;
  activeLabs: number;
  activeAgents: number;
  totalBookings: number;
  completedBookings: number;
  revenuePaise: number;
  operatingContributionPaise: number;
  slaCompliancePct: number;
  openEscalations: number;
}

export interface StateDetailResponse {
  state: { name: string; code: string; operationalStatus: string; slaAcceptanceMinutes?: number };
  admins: Array<{ _id: string; fullName: string; email: string; status: string; assignedCities?: string[] }>;
  cities: Array<{ _id: string; name: string; district?: string; isActive: boolean }>;
  labs: Array<{ _id: string; name: string; city: string; verificationStatus: string; reportTurnaroundHours: number }>;
  agents: Array<{ _id: string; fullName: string; city: string; approvalStatus: string; availability: string }>;
  bookings: BookingRecord[];
  settlements: Array<{ _id: string; settlementRef: string; laboratoryName: string; netPayablePaise: number; status: string }>;
}

export interface SuperAdminControlTowerResponse {
  unassignedBookings: BookingRecord[];
  failedCollections: BookingRecord[];
  rejectedSamples: Array<{ _id: string; barcode: string; bookingNumber: string; patientName: string; laboratoryName: string }>;
  delayedReports: Array<{ _id: string; reportNumber: string; bookingNumber: string; patientName: string; laboratoryName: string }>;
  openEscalations: Array<{
    _id: string;
    escalationCode: string;
    bookingNumber: string;
    state: string;
    city: string;
    category: string;
    priority: string;
    description: string;
    status: string;
    createdAt: string;
  }>;
  openTickets: Array<{ _id: string; ticketNumber: string; subject: string; priority: string; status: string }>;
}

export interface PricingSimulationResult {
  simulationOnly: boolean;
  netCollectedPaise: number;
  paymentGatewayFeePaise: number;
  taxAmountPaise: number;
  totalDirectCostsPaise: number;
  operatingContributionPaise: number;
  marginPct: number;
}

export interface AgentPayoutRow {
  agentId: string;
  agentName: string;
  state: string;
  city: string;
  tasks: number;
  payablePaise: number;
}
