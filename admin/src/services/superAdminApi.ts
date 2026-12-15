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
  resolveEscalation: (
    id: string,
    payload: { resolutionNote: string; status?: 'OPEN' | 'ACKNOWLEDGED' | 'IN_REVIEW' | 'RESOLVED'; assignedOwnerName?: string },
  ) => adminClient.patch(`/super-admin/escalations/${encodeURIComponent(id)}/resolve`, payload),
  addEscalationNote: (id: string, payload: { note: string; assignedOwnerName?: string }) =>
    adminClient.patch(`/super-admin/escalations/${encodeURIComponent(id)}/notes`, payload),
  globalSearch: (q: string) =>
    adminClient.get<GlobalSearchResponse>(`/super-admin/global-search?q=${encodeURIComponent(q)}`),
  getReportsQuality: () =>
    adminClient.get<ReportsQualityResponse>('/super-admin/reports-quality'),
  getAgentAnalytics: (params?: { state?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.state && params.state !== 'ALL') qs.set('state', params.state);
    if (params?.q) qs.set('q', params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return adminClient.get<AgentAnalyticsRow[]>(`/super-admin/agents/analytics${suffix}`);
  },
  searchAuditLogs: (params?: { q?: string; result?: string; role?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.result && params.result !== 'ALL') qs.set('result', params.result);
    if (params?.role && params.role !== 'ALL') qs.set('role', params.role);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return adminClient.get<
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
    >(`/super-admin/audit-logs/search${suffix}`);
  },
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
  getCommandOverview: (params?: {
    preset?: string;
    from?: string;
    to?: string;
    state?: string;
    city?: string;
    laboratory?: string;
    agent?: string;
    bookingStatus?: string;
    paymentStatus?: string;
    category?: string;
    granularity?: 'daily' | 'weekly' | 'monthly';
  }) => {
    const qs = new URLSearchParams();
    if (params?.preset) qs.set('preset', params.preset);
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    if (params?.state && params.state !== 'ALL') qs.set('state', params.state);
    if (params?.city && params.city !== 'ALL') qs.set('city', params.city);
    if (params?.laboratory && params.laboratory !== 'ALL') qs.set('laboratory', params.laboratory);
    if (params?.agent && params.agent !== 'ALL') qs.set('agent', params.agent);
    if (params?.bookingStatus && params.bookingStatus !== 'ALL') qs.set('bookingStatus', params.bookingStatus);
    if (params?.paymentStatus && params.paymentStatus !== 'ALL') qs.set('paymentStatus', params.paymentStatus);
    if (params?.category && params.category !== 'ALL') qs.set('category', params.category);
    if (params?.granularity) qs.set('granularity', params.granularity);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return adminClient.get<CommandCenterOverview>(`/super-admin/command-center/overview${suffix}`);
  },
  getLiveFeed: () => adminClient.get<LiveCommandFeedResponse>('/super-admin/live-feed'),
  getReconciliation: () =>
    adminClient.get<ReconciliationResponse>('/super-admin/finance/reconciliation'),
  processRefund: (txId: string, payload: { reason: string; partialAmountPaise?: number }) =>
    adminClient.post(`/super-admin/finance/refunds/${encodeURIComponent(txId)}/process`, payload),
  getSecurityCenter: () => adminClient.get<SecurityCenterResponse>('/super-admin/security-center'),
  getDetailedHealth: () => adminClient.get<DetailedHealthResponse>('/super-admin/system-health/detailed'),
  getGrievances: (params?: { status?: string; category?: string }) => {
    const qs = new URLSearchParams();
    if (params?.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params?.category && params.category !== 'ALL') qs.set('category', params.category);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return adminClient.get<GrievancesResponse>(`/super-admin/grievances${suffix}`);
  },
  updateGrievance: (
    id: string,
    payload: { status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'; priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'; note?: string },
  ) => adminClient.patch(`/super-admin/grievances/${encodeURIComponent(id)}`, payload),
  getBusinessIntelligence: (params?: { preset?: string; from?: string; to?: string }) => {
    const qs = new URLSearchParams();
    if (params?.preset) qs.set('preset', params.preset);
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return adminClient.get<BusinessIntelligenceResponse>(`/super-admin/business-intelligence${suffix}`);
  },
  getBookingDetail: (id: string) =>
    adminClient.get<BookingDetailResponse>(`/super-admin/bookings/${encodeURIComponent(id)}/detail`),
  interveneBooking: (id: string, payload: { nextStatus: string; reason: string }) =>
    adminClient.patch(`/super-admin/bookings/${encodeURIComponent(id)}/intervene`, payload),
  updateLabGovernance: (
    id: string,
    payload: {
      verificationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
      isActive?: boolean;
      commissionBps?: number;
      reason: string;
    },
  ) => adminClient.patch(`/super-admin/laboratories/${encodeURIComponent(id)}/governance`, payload),
};

export interface CommandCenterOverview {
  meta: { rangeLabel: string; generatedAt: string; timezone: string };
  kpis: {
    grossBookingValuePaise: number;
    paidPaymentsPaise: number;
    netPlatformRevenuePaise: number;
    platformCommissionPaise: number;
    laboratoryPayablesPaise: number;
    agentPayablesPaise: number;
    refundsPaise: number;
    outstandingSettlementsPaise: number;
    outstandingSettlementsCount: number;
    averageOrderValuePaise: number;
    contributionMarginPaise: number;
    paymentSuccessRatePct: number | null;
    failedPaymentsCount: number;
    pendingPaymentsCount: number;
    totalBookings: number;
    activeBookings: number;
    completedBookings: number;
    cancelledBookings: number;
    pendingBookings: number;
    samplesCollected: number;
    samplesProcessing: number;
    reportsPublished: number;
    pendingReports: number;
    slaCompliancePct: number;
    activeEscalations: number;
    criticalEscalations: number;
    resolvedEscalations: number;
    overdueReportsCount?: number;
    pendingLabsCount?: number;
    openTicketsCount?: number;
    activeStates: number;
    activeCities: number;
    serviceablePincodes: number;
    registeredLabs: number;
    activeLabs: number;
    activeAgents: number;
    totalPatients: number;
    newPatients: number;
    repeatPatients: number;
    repeatRatePct: number;
    deltas: {
      bookingsDeltaPct: number | null;
      gbvDeltaPct: number | null;
      completedDeltaPct: number | null;
    };
  };
  charts: {
    revenueSeries: Array<{
      period: string;
      gbvPaise: number;
      netPlatformRevenuePaise: number;
      labPayablesPaise: number;
      agentPayablesPaise: number;
      refundsPaise: number;
      bookings: number;
      completed: number;
      cancelled: number;
      pending: number;
    }>;
    revenueDistribution: Array<{ name: string; value: number; color: string }>;
    waterfall: Array<{ stage: string; amountPaise: number; type: string }>;
    monthlyPerformance: Array<{
      month: string;
      gbvPaise: number;
      recognizedRevenuePaise: number;
      refundsPaise: number;
      bookings: number;
    }>;
    paymentMethods: Array<{ method: string; count: number; amountPaise: number }>;
    statusDistribution: Array<{ status: string; label: string; color: string; count: number }>;
    consolidatedStatusBuckets?: Array<{ key: string; label: string; color: string; count: number }>;
    lifecycleFunnel: Array<{ stage: string; count: number; conversionPct: number; dropOffPct: number }>;
    bookingHeatmap: Array<{ dayOfWeek: number; hour: number; count: number }>;
    turnaroundStats: {
      avgTurnaroundHours: number | null;
      medianTurnaroundHours: number | null;
      p90TurnaroundHours: number | null;
      sampleSize: number;
    };
    stateRanking: Array<{
      state: string;
      bookings: number;
      completedBookings: number;
      gbvPaise: number;
      netRevenuePaise: number;
      aovPaise: number;
    }>;
  };
  filterOptions: {
    cities: Array<{ name: string; state: string }>;
    laboratories: string[];
    agents: string[];
  };
}

export interface LiveCommandFeedResponse {
  syncedAt: string;
  summary: {
    activeBookingsCount: number;
    onlineAgentsCount: number;
    samplesInTransitCount: number;
    samplesProcessingCount: number;
    delayedReportsCount: number;
    openEscalationsCount: number;
    openTicketsCount: number;
    paymentExceptionsCount: number;
  };
  activeBookings: BookingRecord[];
  onlineAgents: Array<{
    _id: string;
    fullName: string;
    city: string;
    state: string;
    zone: string;
    availability: string;
    activeAssignments: number;
  }>;
  criticalEscalations: SuperAdminControlTowerResponse['openEscalations'];
  failedPayments: Array<{ _id: string; transactionRef: string; bookingNumber: string; amountPaise: number; status: string }>;
  feed: Array<{
    id: string;
    type: string;
    description: string;
    timestamp: string;
    location: string;
    entity: string;
    severity: 'CRITICAL' | 'HIGH' | 'INFO';
    bookingNumber?: string;
  }>;
}

export interface ReconciliationResponse {
  summary: {
    checkedBookings: number;
    checkedTransactions: number;
    mismatchCount: number;
    totalPaidTxPaise: number;
    totalCommissionPaise: number;
    totalRefundedPaise: number;
    settledPaidPaise: number;
    settledPendingPaise: number;
  };
  mismatches: Array<{
    kind: string;
    bookingNumber: string;
    bookingAmountPaise: number;
    txAmountPaise: number;
    detail: string;
  }>;
  transactions: Array<{
    _id: string;
    transactionRef: string;
    bookingNumber: string;
    customerName: string;
    gateway: string;
    method: string;
    amountPaise: number;
    commissionPaise: number;
    status: string;
    reconciled: boolean;
    createdAt?: string;
  }>;
  settlements: Array<{
    _id: string;
    settlementRef: string;
    laboratoryName: string;
    periodLabel: string;
    grossPaise: number;
    commissionPaise: number;
    netPayablePaise: number;
    status: string;
  }>;
}

export interface SecurityCenterResponse {
  summary: {
    totalPrivilegedAccounts: number;
    activeSessions: number;
    lockedOrAtRiskAccounts: number;
    deniedAccessAttempts: number;
    mfaEnabledAccounts: number;
  };
  adminUsers: Array<{
    _id: string;
    fullName: string;
    email: string;
    role: string;
    portalScope: string;
    status: string;
    lastLoginAt?: string;
    mfaEnabled?: boolean;
    failedLoginAttempts?: number;
    assignedStates?: string[];
  }>;
  lockedUsers: Array<{ _id: string; fullName: string; email: string; role: string; failedLoginAttempts?: number }>;
  deniedAudits: Array<{ _id: string; actorEmail: string; action: string; summary: string; createdAt: string }>;
  recentLogins: Array<{ _id: string; actorEmail: string; action: string; summary: string; createdAt: string }>;
}

export interface DetailedHealthResponse {
  checkedAt: string;
  uptimeSeconds: number;
  memoryRssMb: number;
  components: Array<{
    key: string;
    label: string;
    status: 'OPERATIONAL' | 'DEGRADED' | 'UNAVAILABLE' | 'MONITORING_NOT_CONFIGURED';
    detail: string;
  }>;
}

export interface GrievancesResponse {
  summary: {
    totalTickets: number;
    openTickets: number;
    inProgressTickets: number;
    resolvedTickets: number;
    urgentTickets: number;
    averageRating: number | null;
  };
  tickets: Array<{
    _id: string;
    ticketNumber: string;
    customerName: string;
    bookingNumber?: string;
    category: string;
    priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
    status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
    subject: string;
    createdAt?: string;
  }>;
  reviews: Array<{ _id: string; patientName?: string; rating: number; comment: string; createdAt?: string }>;
}

export interface BusinessIntelligenceResponse {
  monthlyGrowth: Array<{ month: string; bookings: number; gbvPaise: number; momGrowthPct: number | null }>;
  topTests: Array<{ name: string; bookings: number; revenuePaise: number }>;
  labRankings: Array<{ laboratoryName: string; bookings: number; completed: number; completionPct: number; revenuePaise: number }>;
  agentRankings: Array<{ agentName: string; assignments: number; completed: number; successRatePct: number }>;
  cancellationBreakdown: Array<{ reason: string; count: number }>;
  patientCohorts: Array<{ month: string; newPatients: number }>;
}

export interface BookingDetailResponse {
  booking: BookingRecord & {
    statusHistory?: Array<{ from: string; to: string; actorRole: string; reason?: string; timestamp: string }>;
  };
  samples: Array<{ _id: string; sampleCode: string; sampleType: string; currentCustodyHolder: string; status: string }>;
  reports: Array<{ _id: string; reportNumber: string; testName: string; status: string; version: number }>;
  transactions: Array<{ _id: string; transactionRef: string; method: string; amountPaise: number; status: string }>;
  escalations: Array<{ _id: string; escalationCode: string; category: string; priority: string; status: string; description: string }>;
  audits: Array<{ _id: string; actorEmail: string; action: string; summary: string; createdAt: string }>;
}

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
    assignedOwnerName?: string;
    internalNotes?: Array<{ note: string; authorEmail: string; createdAt: string }>;
    createdAt: string;
  }>;
  resolvedEscalations?: Array<{
    _id: string;
    escalationCode: string;
    bookingNumber: string;
    state: string;
    city: string;
    category: string;
    priority: string;
    description: string;
    status: string;
    resolutionNote?: string;
    assignedOwnerName?: string;
    resolvedAt?: string;
    createdAt: string;
  }>;
  openTickets: Array<{ _id: string; ticketNumber: string; subject: string; priority: string; status: string }>;
}

export interface GlobalSearchResponse {
  bookings: Array<{ _id: string; bookingNumber: string; customerPhoneMasked: string; state: string; city: string; status: string; laboratoryName: string }>;
  labs: Array<{ _id: string; name: string; city: string; state: string; verificationStatus: string }>;
  states: Array<{ name: string; code: string; operationalStatus: string }>;
  cities: Array<{ _id: string; name: string; state: string }>;
  admins: Array<{ _id: string; fullName: string; email: string; role: string; portalScope: string; assignedStates?: string[] }>;
  agents: Array<{ _id: string; fullName: string; city: string; state: string; availability: string; approvalStatus: string }>;
  tickets: Array<{ _id: string; ticketNumber: string; category: string; priority: string; status: string; subject: string }>;
  settlements: Array<{ _id: string; settlementRef: string; laboratoryName: string; netPayablePaise: number; status: string }>;
}

export interface ReportsQualityResponse {
  summary: {
    pending: number;
    underReview: number;
    published: number;
    overdue: number;
    avgTatHours: number | null;
    sampleRejections: number;
    qualityGrievances: number;
  };
  reports: Array<{
    _id: string;
    reportNumber: string;
    bookingNumber: string;
    patientName: string;
    testName: string;
    laboratoryName: string;
    status: string;
    version: number;
    publishedAt?: string;
    createdAt?: string;
  }>;
  rejectedSamples: Array<{
    _id: string;
    sampleCode: string;
    bookingNumber: string;
    patientName: string;
    laboratoryName: string;
    sampleType: string;
    status: string;
  }>;
  labQuality: Array<{
    _id: string;
    name: string;
    city: string;
    state: string;
    tatHours: number;
    rating: number;
    publishedCount: number;
    delayedCount: number;
  }>;
}

export interface AgentAnalyticsRow {
  _id: string;
  fullName: string;
  agentType?: string;
  state: string;
  city: string;
  zone: string;
  approvalStatus: string;
  availability: string;
  activeAssignments: number;
  completedCollections: number;
  failedCollections: number;
  successRatePct: number | null;
  pincodeCount: number;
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
