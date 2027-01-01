import type {
  AdminApi,
  BookingRecord,
  HttpClientLike,
  PaginatedBookingsResponse,
} from './adminApi.js';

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

export function createSuperAdminApi(opts: { client: HttpClientLike; adminApi: AdminApi }) {
  return {
  getDashboard: () => opts.client.get<SuperAdminDashboardData>('/super-admin/dashboard'),
  getAdmins: () =>
    opts.client.get<
      Array<{
        _id: string;
        email: string;
        phone?: string;
        fullName: string;
        role: string;
        portalScope: string;
        status: string;
        mfaEnabled: boolean;
        assignedStates?: string[];
        assignedCities?: string[];
        permissions?: string[];
        canGiveDiscount?: boolean;
        maxDiscountPercent?: number;
      }>
    >('/super-admin/admins'),
  createAdmin: (payload: {
    email: string;
    phone?: string;
    fullName: string;
    role: string;
    portalScope: 'admin' | 'super-admin';
    assignedStates?: string[];
    assignedCities?: string[];
    permissions?: string[];
    canGiveDiscount?: boolean;
    maxDiscountPercent?: number;
    password?: string;
    sendInvite?: boolean;
  }) => opts.client.post('/super-admin/admins', payload),
  updateAdmin: (
    id: string,
    payload: {
      fullName?: string;
      phone?: string;
      role?: string;
      assignedStates?: string[];
      assignedCities?: string[];
      permissions?: string[];
      canGiveDiscount?: boolean;
      maxDiscountPercent?: number;
      password?: string;
    },
  ) => opts.client.patch(`/super-admin/admins/${id}`, payload),
  updateAdminStatus: (id: string, status: 'ACTIVE' | 'SUSPENDED') =>
    opts.client.patch(`/super-admin/admins/${id}/status`, { status }),
  revokeAdminSessions: (id: string) =>
    opts.client.post(`/super-admin/admins/${id}/revoke-sessions`),
  deleteAdmin: (id: string) =>
    opts.client.delete<{ deleted: boolean; id: string }>(`/super-admin/admins/${encodeURIComponent(id)}`),
  assignLaboratoryToAdmin: (payload: {
    laboratoryId: string;
    adminId: string;
    isPrimary?: boolean;
    reason?: string;
  }) => opts.client.post('/super-admin/assign-laboratory', payload),
  assignAgentToAdmin: (payload: {
    agentId: string;
    adminId: string;
    isPrimary?: boolean;
    reason?: string;
  }) => opts.client.post('/super-admin/assign-agent', payload),
  assignAgentLabs: (payload: { agentId: string; laboratoryIds: string[]; reason?: string }) =>
    opts.client.post('/super-admin/assign-agent-labs', payload),
  getAssignmentHistory: () =>
    opts.client.get<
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
    opts.client.get<{
      grossBookingValuePaise: number;
      collectedPaymentsPaise: number;
      refundsPaise: number;
      platformCommissionPaise: number;
      labLiabilitiesPaise: number;
      completedPayoutsPaise: number;
    }>('/super-admin/finance/summary'),
  markSettlementPaid: (id: string, payoutReference: string) =>
    opts.client.post(`/super-admin/settlements/${id}/mark-paid`, { payoutReference }),
  getRoles: () =>
    opts.client.get<
      Array<{ _id: string; code: string; name: string; portal: string; permissions: string[] }>
    >('/super-admin/roles'),
  getLabs: () =>
    opts.client.get<
      Array<{
        _id: string;
        name: string;
        city: string;
        branchArea: string;
        verificationStatus: string;
      }>
    >('/admin/laboratories'),
  approveLab: (id: string, decision: 'APPROVED' | 'REJECTED' | 'SUSPENDED') =>
    opts.client.post(`/super-admin/laboratories/${id}/approve`, { decision }),
  getAgents: () =>
    opts.client.get<
      Array<{
        _id: string;
        fullName: string;
        agentType: string;
        city: string;
        approvalStatus: string;
      }>
    >('/admin/agents'),
  approveAgent: (id: string, decision: 'APPROVED' | 'REJECTED' | 'SUSPENDED') =>
    opts.client.post(`/super-admin/agents/${id}/approve`, { decision }),
  getCities: () =>
    opts.client.get<
      Array<{ _id: string; name: string; state: string; landmarkName: string; isPopular: boolean }>
    >('/locations/cities'),
  getSettlements: () =>
    opts.client.get<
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
    opts.client.post(`/super-admin/settlements/${id}/approve`),
  getCoupons: () =>
    opts.client.get<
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
    opts.client.get<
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
    opts.client.get<
      Array<{ _id: string; key: string; description: string; enabled: boolean; updatedBy: string }>
    >('/super-admin/feature-flags'),
  toggleFeatureFlag: (key: string, enabled: boolean) =>
    opts.client.patch(`/super-admin/feature-flags/${key}`, { enabled }),
  getSettings: () =>
    opts.client.get<
      Array<{ _id: string; key: string; category: string; value: string; description: string }>
    >('/super-admin/settings'),
  getCatalogAvailabilityMode: () =>
    opts.client.get<{
      mode: 'universal' | 'territory_based';
      source: 'database' | 'env';
      updatedAt?: string;
    }>('/super-admin/settings/catalog-availability'),
  setCatalogAvailabilityMode: (mode: 'universal' | 'territory_based') =>
    opts.client.patch<{
      mode: 'universal' | 'territory_based';
      source: 'database';
      updatedAt?: string;
    }>('/super-admin/settings/catalog-availability', { mode }),
  getAdminDiscountLimit: () =>
    opts.client.get<{ maxDiscountPercent: number; updatedAt?: string | null }>(
      '/super-admin/settings/admin-discount-limit',
    ),
  setAdminDiscountLimit: (maxDiscountPercent: number) =>
    opts.client.patch<{ maxDiscountPercent: number; updatedAt?: string }>(
      '/super-admin/settings/admin-discount-limit',
      { maxDiscountPercent },
    ),
  getCollectionFeePolicy: () =>
    opts.client.get<{ freeThresholdPaise: number; feePaise: number; updatedAt?: string | null }>(
      '/super-admin/settings/collection-fee',
    ),
  setCollectionFeePolicy: (payload: { freeThresholdPaise: number; feePaise: number }) =>
    opts.client.patch<{ freeThresholdPaise: number; feePaise: number; updatedAt?: string | null }>(
      '/super-admin/settings/collection-fee',
      payload,
    ),
  updateSettings: (
    settings: Array<{ key: string; category?: string; value: string; description?: string }>,
  ) => opts.client.patch('/super-admin/settings', { settings }),
  getHealth: () => opts.client.get<{ status: string; timestamp: string }>('/health'),
  getReady: () =>
    opts.client.get<{ status: string; dependencies: { mongodb: string } }>('/ready'),
  getRankingConfig: () =>
    opts.client.get<PackageRankingConfig>('/super-admin/catalogue/ranking-config'),
  updateRankingConfig: (config: PackageRankingConfig) =>
    opts.client.patch<PackageRankingConfig>('/super-admin/catalogue/ranking-config', config),
  getPackageAnalytics: (params?: { from?: string; to?: string; city?: string }) => {
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    if (params?.city && params.city !== 'ALL') qs.set('city', params.city);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return opts.client.get<PackageAnalyticsResponse>(`/super-admin/catalogue/package-analytics${suffix}`);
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
    return opts.client.get<SuperAdminAnalyticsResponse>(`/super-admin/analytics${suffix}`);
  },
  getStates: (q?: string) => {
    const qs = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
    return opts.client.get<StatePerformanceRow[]>(`/super-admin/states${qs}`);
  },
  upsertState: (payload: {
    name: string;
    code: string;
    operationalStatus?: 'ACTIVE' | 'PAUSED';
    slaAcceptanceMinutes?: number;
    slaReportDelayHours?: number;
    notes?: string;
  }) => opts.client.post('/super-admin/states', payload),
  updateState: (
    code: string,
    payload: {
      operationalStatus?: 'ACTIVE' | 'PAUSED';
      slaAcceptanceMinutes?: number;
      slaReportDelayHours?: number;
      notes?: string;
    },
  ) => opts.client.patch(`/super-admin/states/${encodeURIComponent(code)}`, payload),
  getStateDetail: (code: string) =>
    opts.client.get<StateDetailResponse>(`/super-admin/states/${encodeURIComponent(code)}/detail`),
  getControlTower: (state?: string) => {
    const qs = state && state !== 'ALL' ? `?state=${encodeURIComponent(state)}` : '';
    return opts.client.get<SuperAdminControlTowerResponse>(`/super-admin/control-tower${qs}`);
  },
  runSlaSweep: (state?: string) =>
    opts.client.post<{ checkedBookings: number; checkedReports: number; createdCount: number }>(
      '/super-admin/sla/sweep',
      state && state !== 'ALL' ? { state } : {},
    ),
  resolveEscalation: (
    id: string,
    payload: { resolutionNote: string; status?: 'OPEN' | 'ACKNOWLEDGED' | 'IN_REVIEW' | 'RESOLVED'; assignedOwnerName?: string },
  ) => opts.client.patch(`/super-admin/escalations/${encodeURIComponent(id)}/resolve`, payload),
  addEscalationNote: (id: string, payload: { note: string; assignedOwnerName?: string }) =>
    opts.client.patch(`/super-admin/escalations/${encodeURIComponent(id)}/notes`, payload),
  globalSearch: (q: string) =>
    opts.client.get<GlobalSearchResponse>(`/super-admin/global-search?q=${encodeURIComponent(q)}`),
  getReportsQuality: () =>
    opts.client.get<ReportsQualityResponse>('/super-admin/reports-quality'),
  getAgentAnalytics: (params?: { state?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.state && params.state !== 'ALL') qs.set('state', params.state);
    if (params?.q) qs.set('q', params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return opts.client.get<AgentAnalyticsRow[]>(`/super-admin/agents/analytics${suffix}`);
  },
  searchAuditLogs: (params?: { q?: string; result?: string; role?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.result && params.result !== 'ALL') qs.set('result', params.result);
    if (params?.role && params.role !== 'ALL') qs.set('role', params.role);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return opts.client.get<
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
  }) => opts.client.post<PricingSimulationResult>('/super-admin/pricing/simulate', payload),
  getAgentPayouts: (state?: string) => {
    const qs = state && state !== 'ALL' ? `?state=${encodeURIComponent(state)}` : '';
    return opts.client.get<AgentPayoutRow[]>(`/super-admin/payouts/agents${qs}`);
  },
  approveAgentPayout: (payload: {
    agentId: string;
    agentName: string;
    amountPaise: number;
    periodLabel: string;
  }) => opts.client.post('/super-admin/payouts/agents/approve', payload),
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
    return opts.client.get<PaginatedBookingsResponse>(`/super-admin/bookings/paginated?${qs.toString()}`);
  },
  exportCsv: (
    resource: 'bookings' | 'laboratories' | 'settlements' | 'transactions' | 'audit-logs',
    state?: string,
  ) => {
    const qs = state && state !== 'ALL' ? `?state=${encodeURIComponent(state)}` : '';
    return opts.adminApi.downloadAuthorizedCsv(`/super-admin/export/${resource}${qs}`, `pathline-${resource}.csv`);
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
    return opts.client.get<CommandCenterOverview>(`/super-admin/command-center/overview${suffix}`);
  },
  getLiveFeed: () => opts.client.get<LiveCommandFeedResponse>('/super-admin/live-feed'),
  getReconciliation: () =>
    opts.client.get<ReconciliationResponse>('/super-admin/finance/reconciliation'),
  processRefund: (txId: string, payload: { reason: string; partialAmountPaise?: number }) =>
    opts.client.post(`/super-admin/finance/refunds/${encodeURIComponent(txId)}/process`, payload),
  getSecurityCenter: () => opts.client.get<SecurityCenterResponse>('/super-admin/security-center'),
  getDetailedHealth: () => opts.client.get<DetailedHealthResponse>('/super-admin/system-health/detailed'),
  getGrievances: (params?: { status?: string; category?: string }) => {
    const qs = new URLSearchParams();
    if (params?.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params?.category && params.category !== 'ALL') qs.set('category', params.category);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return opts.client.get<GrievancesResponse>(`/super-admin/grievances${suffix}`);
  },
  updateGrievance: (
    id: string,
    payload: { status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'; priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'; note?: string },
  ) => opts.client.patch(`/super-admin/grievances/${encodeURIComponent(id)}`, payload),
  getBusinessIntelligence: (params?: { preset?: string; from?: string; to?: string }) => {
    const qs = new URLSearchParams();
    if (params?.preset) qs.set('preset', params.preset);
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return opts.client.get<BusinessIntelligenceResponse>(`/super-admin/business-intelligence${suffix}`);
  },
  getBookingDetail: (id: string) =>
    opts.client.get<BookingDetailResponse>(`/super-admin/bookings/${encodeURIComponent(id)}/detail`),
  interveneBooking: (id: string, payload: { nextStatus: string; reason: string }) =>
    opts.client.patch(`/super-admin/bookings/${encodeURIComponent(id)}/intervene`, payload),
  updateLabGovernance: (
    id: string,
    payload: {
      verificationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
      isActive?: boolean;
      commissionBps?: number;
      reason: string;
    },
  ) => opts.client.patch(`/super-admin/laboratories/${encodeURIComponent(id)}/governance`, payload),
  // Extended Super Admin ERP payouts, pricing, coupons, rewards & CMS
  approveWithdrawal: (id: string) =>
    opts.client.post(`/super-admin/payouts/withdrawals/${encodeURIComponent(id)}/approve`),
  markWithdrawalPaid: (id: string, utr: string) =>
    opts.client.post(`/super-admin/payouts/withdrawals/${encodeURIComponent(id)}/mark-paid`, { utr }),
  rejectWithdrawal: (id: string, reason: string) =>
    opts.client.post(`/super-admin/payouts/withdrawals/${encodeURIComponent(id)}/reject`, { reason }),
  disburseAgentBonus: (payload: {
    agentId: string;
    amountRupees: number;
    remarks: string;
    slipRef?: string;
  }) => opts.client.post('/super-admin/payouts/disburse-bonus', payload),
  updateCompensationRule: (payload: {
    name?: string;
    baseFeePaise: number;
    perKmPaise: number;
    minDistanceKm?: number;
    cancellationCompensationPaise?: number;
    tierPolicies?: {
      goldTarget180d: number;
      goldReward: string;
      silverTarget90d: number;
      silverReward: string;
      leadTarget: number;
      leadReward: string;
    };
  }) => opts.client.patch('/super-admin/compensation-rules/active', payload),
  createPricingSlab: (payload: {
    name: string;
    scope: 'GLOBAL' | 'STATE' | 'CITY' | 'LABORATORY';
    regionValue: string;
    markupPaise: number;
    commissionBps: number;
    collectionChargePaise: number;
    phleboPayoutPaise: number;
  }) => opts.client.post('/super-admin/pricing-slabs', payload),
  updatePricingSlab: (id: string, payload: Record<string, unknown>) =>
    opts.client.patch(`/super-admin/pricing-slabs/${encodeURIComponent(id)}`, payload),
  deletePricingSlab: (id: string) =>
    opts.client.delete(`/super-admin/pricing-slabs/${encodeURIComponent(id)}`),
  createRewardEntry: (payload: {
    customerName: string;
    type: 'REWARD_POINTS' | 'REFERRAL_CREDIT' | 'GIFT_VOUCHER' | 'ADJUSTMENT';
    amountPaise: number;
    points: number;
    reason: string;
  }) => opts.client.post('/super-admin/rewards', payload),
  createCoupon: (payload: {
    code: string;
    discountType: 'PERCENT' | 'FLAT';
    value: number;
    minOrderPaise: number;
  }) => opts.client.post('/super-admin/coupons', payload),
  toggleCoupon: (id: string, isActive: boolean) =>
    opts.client.patch(`/super-admin/coupons/${encodeURIComponent(id)}`, { isActive }),
  deleteCoupon: (id: string) =>
    opts.client.delete(`/super-admin/coupons/${encodeURIComponent(id)}`),
  getCmsSliders: () => opts.client.get<HeroSliderCmsItem[]>('/super-admin/cms/sliders'),
  saveCmsSliders: (items: HeroSliderCmsItem[]) =>
    opts.client.patch<HeroSliderCmsItem[]>('/super-admin/cms/sliders', items),
  createTestimonial: (payload: {
    displayName: string;
    city: string;
    state: string;
    rating: number;
    comment: string;
  }) => opts.client.post('/super-admin/cms/testimonials', payload),
  deleteTestimonial: (id: string) =>
    opts.client.delete(`/super-admin/cms/testimonials/${encodeURIComponent(id)}`),
  getCmsBlogs: () => opts.client.get<BlogCmsItem[]>('/super-admin/cms/blogs'),
  createCmsBlog: (payload: {
    title: string;
    category: string;
    author: string;
    summary: string;
    content: string;
    publish: boolean;
  }) => opts.client.post('/super-admin/cms/blogs', payload),
  deleteCmsBlog: (id: string) =>
    opts.client.delete(`/super-admin/cms/blogs/${encodeURIComponent(id)}`),
  cmsList: (type?: string) =>
    opts.client.get<CmsDocSummary[]>(`/super-admin/cms/content${type ? `?type=${encodeURIComponent(type)}` : ''}`),
  cmsGet: (id: string) => opts.client.get<CmsDocDetail>(`/super-admin/cms/content/${encodeURIComponent(id)}`),
  cmsCreate: (payload: { title: string; slug?: string; type: string; content: string; contentFormat?: string }) =>
    opts.client.post('/super-admin/cms/content', payload),
  cmsUpdate: (id: string, payload: { title?: string; content?: string; changeSummary?: string }) =>
    opts.client.patch(`/super-admin/cms/content/${encodeURIComponent(id)}`, payload),
  cmsPublish: (id: string, versionId?: string) =>
    opts.client.post(`/super-admin/cms/content/${encodeURIComponent(id)}/publish`, { versionId }),
  };
}

export interface HeroSliderCmsItem {
  id: string;
  order: number;
  tag: string;
  heading: string;
  description: string;
  ctaLabel: string;
  ctaHref: string;
  imageUrl: string;
  isActive: boolean;
}

export interface BlogCmsItem {
  _id: string;
  key: string;
  slug: string;
  title: string;
  category: string;
  author: string;
  summary: string;
  content: string;
  status: string;
  updatedAt?: string;
}

export interface CmsDocSummary {
  id: string;
  key: string;
  slug: string;
  title: string;
  type: string;
  status: string;
  draftVersion: number | null;
  publishedVersion: number | null;
  lastUpdated?: string;
}

export interface CmsDocDetail {
  id: string;
  key: string;
  slug: string;
  title: string;
  type: string;
  draft?: { _id: string; versionNumber: number; content: string; contentFormat: string } | null;
  published?: { _id: string; versionNumber: number; content: string; contentFormat: string } | null;
  updatedAt?: string;
}

export type SuperAdminApi = ReturnType<typeof createSuperAdminApi>;

export interface CommandCenterOverview {
  inventory?:Record<string,number>;
  receiverIssues?:string[];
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
