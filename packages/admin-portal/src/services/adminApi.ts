import type { AdminUserSummary } from '../utils/formatters.js';

export interface HttpClientLike {
  get: <T>(path: string) => Promise<T>;
  post: <T>(path: string, body?: unknown) => Promise<T>;
  patch: <T>(path: string, body?: unknown) => Promise<T>;
  delete: <T>(path: string) => Promise<T>;
}

export interface CreateAdminApiOptions {
  client: HttpClientLike;
  getToken: () => string | null;
  getRegionFilter: () => { state: string; city: string };
  baseUrl: string;
}

export interface BookingRecord {
  _id: string;
  bookingNumber: string;
  customerName: string;
  customerPhoneMasked: string;
  patientName: string;
  state: string;
  city: string;
  pincode: string;
  addressSummary: string;
  laboratoryName: string;
  assignedAgentName?: string;
  testsSummary: string[];
  appointmentDate: string;
  appointmentSlot: string;
  status: string;
  paymentStatus: string;
  totalPaise: number;
}

export interface SlaBreachRecord extends BookingRecord {
  elapsedMinutes: number;
  severity: 'MEDIUM' | 'HIGH' | 'CRITICAL';
  matchingPhlebotomistCount: number;
}

export interface MatchingPhlebotomist {
  _id: string;
  fullName: string;
  phone: string;
  agentType: 'PHLEBOTOMIST' | 'COURIER';
  qualification: string;
  state: string;
  city: string;
  zone: string;
  pincodes: string[];
  availability: string;
  activeAssignments: number;
  completedCollections: number;
  pincodeMatch: boolean;
  cityMatch: boolean;
}

export interface LabPerformanceRow {
  _id: string;
  name: string;
  state: string;
  city: string;
  branchArea: string;
  verificationStatus: string;
  reportTurnaroundHours: number;
  testsSold: number;
  bookings: number;
  grossPaise: number;
  commissionPaise: number;
  labPayablePaise: number;
  contributionPct: number;
}

export interface AgentRecord {
  _id: string;
  fullName: string;
  phone: string;
  agentType: 'PHLEBOTOMIST' | 'COURIER';
  qualification: string;
  state: string;
  city: string;
  zone: string;
  pincodes: string[];
  approvalStatus: string;
  availability: string;
  activeAssignments: number;
  completedCollections: number;
}

export interface LabRecord {
  _id: string;
  name: string;
  state: string;
  city: string;
  branchArea: string;
  accreditations: string[];
  verificationStatus: string;
  isActive: boolean;
  rating: number | null;
  reportTurnaroundHours: number;
}

export interface SampleRecord {
  _id: string;
  sampleCode: string;
  bookingNumber: string;
  sampleType: string;
  laboratoryName: string;
  currentCustodyHolder: string;
  status: string;
}

export interface ReportMetadataRecord {
  _id: string;
  reportNumber: string;
  bookingNumber: string;
  laboratoryName: string;
  testName: string;
  patientReference: string;
  status: string;
  version: number;
}

export interface PackageContentBlockRecord {
  blockId: string;
  sectionKey: string;
  heading: string;
  contentType: 'PARAGRAPH' | 'RICH_TEXT' | 'NUMBERED_LIST' | 'BULLET_LIST' | 'TABLE' | 'INFO_NOTE' | 'WARNING_NOTE';
  content: string;
  listItems?: string[];
  tableRows?: Array<{ label: string; value: string }>;
  displayOrder: number;
  visibility: boolean;
  reviewStatus: 'DRAFT' | 'PENDING_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED' | 'PUBLISHED' | 'ARCHIVED';
  version: number;
}

export interface PackageFaqRecord {
  faqId: string;
  question: string;
  answer: string;
  displayOrder: number;
  reviewStatus: 'DRAFT' | 'PENDING_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED' | 'PUBLISHED' | 'ARCHIVED';
  isActive: boolean;
}

export interface PackageLocationOfferingRecord {
  city: string;
  state?: string;
  laboratoryName?: string;
  sellingPricePaise: number;
  originalPricePaise?: number;
  collectionChargesPaise?: number;
  homeCollectionAvailable: boolean;
  labVisitAvailable: boolean;
  reportTurnaroundHours?: number;
  availabilityStatus: 'AVAILABLE' | 'UNAVAILABLE';
  isActive: boolean;
}

export interface PackageReferenceRangeRecord {
  parameterName: string;
  unit?: string;
  lowerLimit?: string;
  upperLimit?: string;
  comparator?: string;
  qualitativeReference?: string;
  ageRange?: string;
  applicableSex?: string;
  physiologicalContext?: string;
  methodology?: string;
  approvalStatus: 'PENDING' | 'APPROVED';
}

export interface PackageRecord {
  _id: string;
  packageCode?: string;
  name: string;
  slug: string;
  shortName?: string;
  aliases?: string[];
  categorySlug: string;
  businessModel?: 'COLLABORATION' | 'FRANCHISE';
  laboratoryName: string;
  mrpPaise: number;
  pricePaise: number;
  twoMemberPricePaise?: number;
  collectionChargesPaise?: number;
  fastingRequired: boolean;
  fastingHours?: number;
  preparation: string;
  recommendedPatientGroup?: string;
  recommendedAudiences?: string[];
  displayCategories?: string[];
  sexApplicability?: 'ALL' | 'MALE' | 'FEMALE';
  clinicalEligibilityNotes?: string;
  contraindications?: string;
  maxMembers?: number;
  memberPricingTiers?: Array<{
    memberCount: 1 | 2 | 3 | 4;
    totalPricePaise: number;
    discountPercent?: number;
  }>;
  recommendationPriority?: number;
  reportTurnaroundHours: number;
  homeCollection: boolean;
  labVisitAvailable?: boolean;
  includedTestIds?: string[];
  includedTestNames: string[];
  testCount?: number;
  parameterCount: number;
  sampleTypes?: string[];
  shortDescription?: string;
  description?: string;
  featured: boolean;
  displayOrder?: number;
  configurationVersion?: number;
  relatedPackageSlugs?: string[];
  showDoctorSection?: boolean;
  medicalContentBlocks?: PackageContentBlockRecord[];
  faqs?: PackageFaqRecord[];
  referenceRanges?: PackageReferenceRangeRecord[];
  locationOfferings?: PackageLocationOfferingRecord[];
  referenceSources?: Array<{
    sourceName: string;
    sourceUrl: string;
    sourceType?: string;
    verificationStatus: 'VERIFIED' | 'MISMATCHED' | 'INACCESSIBLE' | 'PENDING';
    reviewNotes?: string;
  }>;
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
    canonicalUrl?: string;
    socialImage?: string;
    indexable: boolean;
  };
  publicationStatus: 'DRAFT' | 'PENDING_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED' | 'PUBLISHED' | 'ARCHIVED';
  medicalReviewStatus: 'NOT_REQUIRED' | 'PENDING' | 'CHANGES_REQUESTED' | 'APPROVED';
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  isActive: boolean;
  updatedAt?: string;
}

export interface AdminTestParameter {
  parameterCode?: string;
  name: string;
  abbreviation?: string;
  description?: string;
  unit?: string;
  specimenType?: string;
  referenceRangeNote?: string;
  displayOrder: number;
  isActive: boolean;
}

export interface AdminTestParameterGroup {
  groupId: string;
  title: string;
  sampleType?: string;
  displayOrder: number;
  isActive: boolean;
  parameters: AdminTestParameter[];
}

export interface TestRecord {
  _id: string;
  code: string;
  name: string;
  shortName?: string;
  categorySlug: string;
  categorySlugs?: string[];
  sampleType: string;
  parameterCount: number;
  fastingRequired?: boolean;
  fastingHours?: number;
  preparation?: string;
  reportTurnaroundHours?: number;
  shortDescription?: string;
  aboutTest?: string;
  pricePaise: number;
  mrpPaise: number;
  laboratoryName: string;
  clinicalReviewed: boolean;
  contentReviewStatus?: 'DRAFT' | 'PENDING_REVIEW' | 'REVIEWED';
  parameters?: AdminTestParameter[];
  parameterGroups?: AdminTestParameterGroup[];
  isActive: boolean;
}

export interface AdminDashboardData {
  kpis: {
    totalBookings: number;
    pendingAssignments: number;
    activeCollections: number;
    inTransit: number;
    completedBookings: number;
    pendingReports: number;
    activeLabs: number;
    onlineAgents: number;
    slaBreachCount: number;
    authorizedRevenuePaise: number;
  };
  statusDistribution: Array<{ status: string; count: number }>;
  recentBookings: BookingRecord[];
  lastUpdated: string;
}

export function createAdminApi(opts: CreateAdminApiOptions) {
  const downloadAuthorizedCsv = async (path: string, filename: string): Promise<void> => {
    const token = opts.getToken();
    const response = await fetch(opts.baseUrl + path, {
      credentials: 'include',
      headers: token ? { Authorization: 'Bearer ' + token } : {},
    });
    if (!response.ok) {
      throw new Error('Authorized CSV export failed.');
    }
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.URL.revokeObjectURL(url);
  };

  const regionQueryString = (): string => {
    const { state: selectedStateFilter, city: selectedCityFilter } = opts.getRegionFilter();
    const qs = new URLSearchParams();
    if (selectedStateFilter && selectedStateFilter !== 'ALL') qs.set('state', selectedStateFilter);
    if (selectedCityFilter && selectedCityFilter !== 'ALL') qs.set('city', selectedCityFilter);
    const str = qs.toString();
    return str ? '?' + str : '';
  };

  return {
    downloadAuthorizedCsv,
  login: (email: string, password: string) =>
    opts.client.post<{ mfaRequired: boolean; mfaToken?: string; accessToken?: string; user?: AdminUserSummary }>(
      '/auth/admin/login',
      { email, password },
    ),
  verifyMfa: (mfaToken: string, code: string) =>
    opts.client.post<{ accessToken: string; user: AdminUserSummary }>('/auth/admin/verify-mfa', {
      mfaToken,
      code,
    }),
  getDashboard: () => opts.client.get<AdminDashboardData>(`/admin/dashboard${regionQueryString()}`),
  getSlaBreaches: () => opts.client.get<SlaBreachRecord[]>(`/admin/sla-breaches${regionQueryString()}`),
  getMatchingPhlebotomists: (bookingId: string) =>
    opts.client.get<MatchingPhlebotomist[]>(
      `/admin/matching-phlebotomists?bookingId=${encodeURIComponent(bookingId)}`,
    ),
  getLabPerformance: () =>
    opts.client.get<LabPerformanceRow[]>(`/admin/lab-performance${regionQueryString()}`),
  getBookings: (params?: { status?: string; q?: string }) => {
    const { state: selectedStateFilter, city: selectedCityFilter } = opts.getRegionFilter();
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.q) qs.set('q', params.q);
    if (selectedStateFilter !== 'ALL') qs.set('state', selectedStateFilter);
    if (selectedCityFilter !== 'ALL') qs.set('city', selectedCityFilter);
    return opts.client.get<BookingRecord[]>(`/admin/bookings?${qs.toString()}`);
  },
  createManualBooking: (payload: {
    customerName: string;
    customerPhoneMasked: string;
    patientName: string;
    state: string;
    city: string;
    pincode: string;
    addressSummary: string;
    laboratoryName: string;
    testsSummary: string[];
    appointmentDate: string;
    appointmentSlot: string;
    totalPaise: number;
  }) => opts.client.post<BookingRecord>('/admin/bookings/manual', payload),
  assignAgent: (bookingId: string, agentId: string, allowReassign = false) =>
    opts.client.post<BookingRecord>(`/admin/bookings/${bookingId}/assign`, {
      agentId,
      allowReassign,
    }),
  transitionBooking: (bookingId: string, nextStatus: string, reason?: string) =>
    opts.client.post<BookingRecord>(`/admin/bookings/${bookingId}/transition`, {
      nextStatus,
      reason,
    }),
  getLabs: () => opts.client.get<LabRecord[]>(`/admin/laboratories${regionQueryString()}`),
  getAgents: () => opts.client.get<AgentRecord[]>(`/admin/agents${regionQueryString()}`),
  getAreaRequests: () =>
    opts.client.get<
      Array<{
        _id: string;
        requestCode: string;
        phlebotomistName: string;
        state: string;
        city: string;
        currentArea: string;
        requestedArea: string;
        requestedPincodes: string[];
        reason: string;
        status: string;
      }>
    >(`/admin/area-requests${regionQueryString()}`),
  reviewAreaRequest: (id: string, decision: 'APPROVED' | 'REJECTED' | 'ESCALATED', note?: string) =>
    opts.client.post(`/admin/area-requests/${id}/review`, { decision, note }),
  getEscalations: () =>
    opts.client.get<
      Array<{
        _id: string;
        escalationCode: string;
        bookingNumber?: string;
        state: string;
        city: string;
        category: string;
        priority: string;
        description: string;
        raisedBy: string;
        status: string;
      }>
    >(`/admin/escalations${regionQueryString()}`),
  createEscalation: (payload: {
    bookingNumber?: string;
    state: string;
    city: string;
    category: string;
    priority: 'MEDIUM' | 'HIGH' | 'CRITICAL';
    description: string;
  }) => opts.client.post('/admin/escalations', payload),
  getPricingSlabs: () =>
    opts.client.get<
      Array<{
        _id: string;
        name: string;
        scope: string;
        regionValue: string;
        markupPaise: number;
        commissionBps: number;
        collectionChargePaise: number;
        phleboPayoutPaise: number;
      }>
    >('/admin/pricing-slabs'),
  getTroubleshooting: () =>
    opts.client.get<
      Array<{ _id: string; title: string; category: string; summary: string; steps: string[] }>
    >('/admin/troubleshooting'),
  getRewards: () =>
    opts.client.get<
      Array<{
        _id: string;
        entryCode: string;
        customerName: string;
        type: string;
        amountPaise: number;
        points: number;
        reason: string;
      }>
    >('/admin/rewards'),
  getSamples: () => opts.client.get<SampleRecord[]>('/admin/samples'),
  getReports: () => opts.client.get<ReportMetadataRecord[]>('/admin/reports'),
  getTests: () => opts.client.get<TestRecord[]>('/admin/catalogue/tests'),
  getCategories: () =>
    opts.client.get<
      Array<{
        _id: string;
        name: string;
        slug: string;
        categoryType?: string;
        displayOrder?: number;
        isActive?: boolean;
      }>
    >('/admin/catalogue/categories'),
  createTest: (payload: {
    code: string;
    name: string;
    categorySlug: string;
    sampleType: string;
    parameterCount: number;
    mrpPaise: number;
    pricePaise: number;
    laboratoryName: string;
  }) => opts.client.post<TestRecord>('/admin/catalogue/tests', payload),
  updateTest: (
    id: string,
    payload: {
      name?: string;
      shortName?: string;
      categorySlug?: string;
      categorySlugs?: string[];
      sampleType?: string;
      fastingRequired?: boolean;
      fastingHours?: number;
      preparation?: string;
      reportTurnaroundHours?: number;
      shortDescription?: string;
      aboutTest?: string;
      mrpPaise?: number;
      pricePaise?: number;
      contentReviewStatus?: 'DRAFT' | 'PENDING_REVIEW' | 'REVIEWED';
      isActive?: boolean;
      parameters?: AdminTestParameter[];
      parameterGroups?: AdminTestParameterGroup[];
    },
  ) => opts.client.patch<TestRecord>(`/admin/catalogue/tests/${id}`, payload),
  updateCategory: (
    id: string,
    payload: {
      name?: string;
      shortDescription?: string;
      description?: string;
      illustrationKey?: string;
      displayOrder?: number;
      isActive?: boolean;
    },
  ) => opts.client.patch(`/admin/catalogue/categories/${id}`, payload),
  createCategory: (payload: {
    name: string;
    slug?: string;
    categoryType?: 'DISEASE' | 'HEALTH_CONCERN' | 'ORGAN' | 'LIFE_STAGE';
    shortDescription?: string;
    description?: string;
    illustrationKey?: string;
    displayOrder?: number;
  }) => opts.client.post('/admin/catalogue/categories', payload),
  getPackages: () => opts.client.get<PackageRecord[]>('/admin/catalogue/packages'),
  getPackageById: (id: string) => opts.client.get<PackageRecord>(`/admin/catalogue/packages/${id}`),
  createPackage: (payload: Partial<PackageRecord> & { name: string; mrpPaise: number; pricePaise: number }) =>
    opts.client.post<PackageRecord>('/admin/catalogue/packages', payload),
  updatePackage: (id: string, payload: Partial<PackageRecord>) =>
    opts.client.patch<PackageRecord>(`/admin/catalogue/packages/${id}`, payload),
  reviewPackage: (
    id: string,
    payload: {
      medicalReviewStatus: 'APPROVED' | 'CHANGES_REQUESTED' | 'PENDING';
      reviewNotes?: string;
      approveBlocksAndFaqs?: boolean;
    },
  ) => opts.client.patch<PackageRecord>(`/admin/catalogue/packages/${id}/medical-review`, payload),
  publishPackage: (
    id: string,
    publicationStatus: 'DRAFT' | 'PENDING_REVIEW' | 'PUBLISHED' | 'ARCHIVED',
  ) =>
    opts.client.patch<PackageRecord>(`/admin/catalogue/packages/${id}/publish`, {
      publicationStatus,
    }),
  duplicatePackage: (id: string) =>
    opts.client.post<PackageRecord>(`/admin/catalogue/packages/${id}/duplicate`),
  getTransactions: () =>
    opts.client.get<
      Array<{
        _id: string;
        transactionRef: string;
        bookingNumber: string;
        customerName: string;
        method: string;
        amountPaise: number;
        status: string;
      }>
    >('/admin/finance/transactions'),
  getTickets: () =>
    opts.client.get<
      Array<{
        _id: string;
        ticketNumber: string;
        customerName: string;
        category: string;
        priority: string;
        status: string;
        subject: string;
      }>
    >('/admin/support/tickets'),
  globalSearch: (q: string) =>
    opts.client.get<{
      bookings: Array<{ _id: string; bookingNumber: string; customerName: string; status: string }>;
      labs: Array<{ _id: string; name: string; city: string }>;
      tests: Array<{ _id: string; code: string; name: string }>;
    }>(`/admin/global-search?q=${encodeURIComponent(q)}`),
  getPackageAnalytics: (params?: { from?: string; to?: string; city?: string }) => {
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    if (params?.city) qs.set('city', params.city);
    return opts.client.get(`/admin/catalogue/package-analytics?${qs.toString()}`);
  },
  getCollectionApplications: (params?: {
    q?: string;
    status?: string;
    engagementType?: string;
    pincode?: string;
  }) => {
    const qs = new URLSearchParams();
    const { state: selectedStateFilter, city: selectedCityFilter } = opts.getRegionFilter();
    if (selectedStateFilter && selectedStateFilter !== 'ALL') qs.set('state', selectedStateFilter);
    if (selectedCityFilter && selectedCityFilter !== 'ALL') qs.set('city', selectedCityFilter);
    if (params?.q) qs.set('q', params.q);
    if (params?.status) qs.set('status', params.status);
    if (params?.engagementType) qs.set('engagementType', params.engagementType);
    if (params?.pincode) qs.set('pincode', params.pincode);
    return opts.client.get<CollectionApplicationRecord[]>(
      `/admin/collection-applications?${qs.toString()}`,
    );
  },
  getCollectionApplicationById: (id: string) =>
    opts.client.get<CollectionApplicationDetail>(`/admin/collection-applications/${id}`),
  verifyCollectionDocument: (
    appId: string,
    docId: string,
    payload: { verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED'; reviewerRemarks?: string },
  ) =>
    opts.client.patch(`/admin/collection-applications/${appId}/documents/${docId}/verify`, payload),
  updateCollectionApplicationStatus: (
    id: string,
    payload: {
      status: CollectionApplicationRecord['status'];
      note?: string;
      approvedPincodes?: string[];
    },
  ) =>
    opts.client.patch<{ applicationReference: string; status: string }>(
      `/admin/collection-applications/${id}/status`,
      payload,
    ),
  async fetchCollectionDocumentBlob(appId: string, docId: string): Promise<Blob> {
    const token = opts.getToken();
    const response = await fetch(
      `${opts.baseUrl}/admin/collection-applications/${encodeURIComponent(appId)}/documents/${encodeURIComponent(docId)}`,
      {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      },
    );
    if (!response.ok) {
      throw new Error('Authorized KYC document retrieval failed.');
    }
    return response.blob();
  },
  getNotifications: () =>
    opts.client.get<{
      items: Array<{
        _id: string;
        title: string;
        message: string;
        type: string;
        isRead: boolean;
        createdAt: string;
        actionUrl?: string;
      }>;
      unreadCount: number;
    }>('/notifications'),
  markNotificationRead: (id: string) => opts.client.patch(`/notifications/${id}/read`),
  markAllNotificationsRead: () => opts.client.patch('/notifications/read-all'),
  getStateAnalytics: () => opts.client.get<StateAnalyticsData>(`/admin/analytics${regionQueryString()}`),
  getControlTower: () => opts.client.get<StateControlTowerData>(`/admin/control-tower${regionQueryString()}`),
  runSlaSweep: (state?: string) =>
    opts.client.post<{ checkedBookings: number; checkedReports: number; createdCount: number }>(
      '/admin/sla/sweep',
      state ? { state } : {},
    ),
  getLaboratoryDetail: (id: string) =>
    opts.client.get<StateLaboratoryDetail>(`/admin/laboratories/${encodeURIComponent(id)}/detail`),
  getTerritories: () => opts.client.get<StateTerritoriesData>(`/admin/territories${regionQueryString()}`),
  createTerritoryCity: (payload: { name: string; district?: string; state?: string }) =>
    opts.client.post('/admin/territories/city', payload),
  createTerritoryPincode: (payload: { cityId: string; pincode: string; locality: string; district?: string }) =>
    opts.client.post('/admin/territories/pincode', payload),
  inviteAgent: (payload: {
    fullName: string;
    email: string;
    phone: string;
    city: string;
    zone: string;
    pincodes: string[];
    agentType: 'PHLEBOTOMIST' | 'COURIER';
    qualification: string;
    state?: string;
  }) => opts.client.post('/admin/agents', payload),
  updateAgentStatus: (id: string, approvalStatus: 'APPROVED' | 'SUSPENDED' | 'REJECTED') =>
    opts.client.patch(`/admin/agents/${encodeURIComponent(id)}/status`, { approvalStatus }),
  getStateSettlements: () => opts.client.get<StateSettlementRecord[]>('/admin/settlements'),
  prepareStateSettlement: (payload: { laboratoryId: string; periodLabel: string }) =>
    opts.client.post<StateSettlementRecord>('/admin/settlements/prepare', payload),
  updateSupportTicket: (
    id: string,
    payload: { status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'; escalateToSuperAdmin?: boolean; note?: string },
  ) => opts.client.patch(`/admin/support/tickets/${encodeURIComponent(id)}`, payload),
  getStateActivityLogs: () =>
    opts.client.get<
      Array<{
        _id: string;
        actorEmail: string;
        actorRole: string;
        action: string;
        resourceType: string;
        result: string;
        summary: string;
        createdAt: string;
      }>
    >('/admin/activity-logs'),
  getPaginatedBookings: (params?: { page?: number; limit?: number; status?: string; q?: string; city?: string }) => {
    const qs = new URLSearchParams();
    const { state: selectedStateFilter, city: selectedCityFilter } = opts.getRegionFilter();
    if (selectedStateFilter && selectedStateFilter !== 'ALL') qs.set('state', selectedStateFilter);
    const cityVal = params?.city ?? selectedCityFilter;
    if (cityVal && cityVal !== 'ALL') qs.set('city', cityVal);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params?.q) qs.set('q', params.q);
    return opts.client.get<PaginatedBookingsResponse>(`/admin/bookings/paginated?${qs.toString()}`);
  },
  exportStateCsv: (resource: 'bookings' | 'transactions') =>
    downloadAuthorizedCsv(`/admin/export/${resource}`, `pathline-state-${resource}.csv`),
  };
}

export type AdminApi = ReturnType<typeof createAdminApi>;

export interface StateAnalyticsData {
  cityDistribution: Array<{ city: string; bookings: number; revenuePaise: number; completed: number }>;
  trends: Array<{ date: string; bookings: number; revenuePaise: number }>;
  statusDistribution: Array<{ status: string; count: number }>;
  labSummary: Array<{ laboratoryName: string; bookings: number; revenuePaise: number }>;
}

export interface StateControlTowerData {
  unassignedBookings: BookingRecord[];
  failedCollections: BookingRecord[];
  delayedReports: Array<{
    _id: string;
    reportNumber: string;
    bookingNumber: string;
    patientName: string;
    laboratoryName: string;
    status: string;
  }>;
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
}

export interface StateLaboratoryDetail {
  laboratory: LabRecord & {
    laboratoryCode?: string;
    brandName?: string;
    laboratoryType?: string;
    district?: string;
    address?: string;
    primaryPincode?: string;
    accreditationValidity?: string;
    dailyCapacity?: number;
    phone?: string;
    email?: string;
    licenseNumber?: string;
    accreditationNumber?: string;
    commissionBps?: number;
    homeCollectionSupported?: boolean;
    pincodes?: string[];
  };
  tests: Array<{ _id: string; code: string; name: string; category: string; pricePaise: number; active: boolean }>;
  packages: Array<{ _id: string; code: string; title: string; finalPricePaise: number; active: boolean }>;
  bookings: BookingRecord[];
  samples: Array<{ _id: string; barcode: string; bookingNumber: string; patientName: string; status: string }>;
  reports: Array<{ _id: string; reportNumber: string; bookingNumber: string; patientName: string; status: string }>;
  agents: AgentRecord[];
  settlements: StateSettlementRecord[];
}

export interface StateTerritoriesData {
  cities: Array<{ _id: string; name: string; slug: string; state: string; district?: string; isActive: boolean }>;
  areas: Array<{
    _id: string;
    pincode: string;
    locality: string;
    cityName: string;
    district?: string;
    state: string;
    isActive: boolean;
    coveringLabsCount: number;
    coveringAgentsCount: number;
  }>;
}

export interface StateSettlementRecord {
  _id: string;
  settlementRef: string;
  laboratoryName: string;
  periodLabel: string;
  grossPaise: number;
  commissionPaise: number;
  netPayablePaise: number;
  status: string;
  createdAt?: string;
}

export interface PaginatedBookingsResponse {
  items: BookingRecord[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface CollectionApplicationDocSummary {
  documentId: string;
  documentType: string;
  side: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
  reviewerRemarks?: string;
}

export interface CollectionApplicationRecord {
  _id: string;
  applicationReference: string;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  state: string;
  designation: string;
  customDesignation?: string;
  totalExperienceYears: number;
  engagementType: string;
  preferredPincodes: string[];
  approvedPincodes: string[];
  documents: CollectionApplicationDocSummary[];
  verifiedDocCount?: number;
  totalDocCount?: number;
  status:
    | 'PENDING_VERIFICATION'
    | 'UNDER_REVIEW'
    | 'CORRECTION_REQUIRED'
    | 'APPROVED'
    | 'REJECTED';
  submittedAt: string;
}

export interface CollectionApplicationDetail extends CollectionApplicationRecord {
  dateOfBirth: string;
  gender?: string;
  residentialAddress: string;
  residentialPincode: string;
  specialization?: string;
  educationalQualification: string;
  certification?: string;
  professionalRegNumber?: string;
  languagesKnown: string[];
  regionalLanguages: string[];
  vehicleLicenseStatus: string;
  drivingLicenseNumberMasked?: string | null;
  reviewRemarks?: string;
  correctionReason?: string;
  rejectionReason?: string;
  reviewHistory: Array<{
    fromStatus: string;
    toStatus: string;
    actorName: string;
    actorRole: string;
    note?: string;
    timestamp: string;
  }>;
}
