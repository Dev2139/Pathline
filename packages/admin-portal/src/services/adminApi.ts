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
  createdAt?:string; customerId?:string; phone?:string; email?:string; assignedAgentId?:string;
  manualPayment?:string; paymentCollectionMode?:string; paymentCollectedAt?:string;
  patients?:Array<{patientId:string;fullName:string}>;
  statusHistory?:Array<{timestamp:string;actorRole:string;from:string;to:string;reason?:string}>;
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
  packageSnapshot?: { name?: string } | null;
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
  dropReceiver?: { name:string; mobile:string; staffId:string; designation:string; active:boolean };
  _id: string;
  name: string;
  brandName?: string;
  logoUrl?: string;
  laboratoryCode?: string;
  laboratoryType?: string;
  state: string;
  district?: string;
  zoneTerritory?: string;
  city: string;
  branchArea: string;
  address?: string;
  primaryPincode?: string;
  pincodes?: string[];
  accreditations?: string[];
  accreditationStatus?: 'NABL' | 'ISO_15189' | 'CAP' | 'PENDING_VERIFICATION' | 'NOT_ACCREDITED';
  contactEmail?: string;
  contactPhone?: string;
  contactPersonName?: string;
  contactPersonMobile?: string;
  contactPersonDesignation?: string;
  verificationStatus: string;
  isActive?: boolean;
  reportTurnaroundHours: number;
  testsSold: number;
  testsCatalogCount?: number;
  packagesCatalogCount?: number;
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
  showAwardsSection?: boolean;
  availability: string;
  activeAssignments: number;
  completedCollections: number;
}

export interface LabRecord {
  _id: string;
  name: string;
  brandName?: string;
  logoUrl?: string;
  laboratoryCode?: string;
  laboratoryType?: string;
  state: string;
  district?: string;
  zoneTerritory?: string;
  city: string;
  branchArea: string;
  address?: string;
  primaryPincode?: string;
  pincodes?: string[];
  accreditations: string[];
  accreditationStatus?: string;
  contactEmail?: string;
  contactPhone?: string;
  contactPersonName?: string;
  contactPersonMobile?: string;
  contactPersonDesignation?: string;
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
  createdAt?: string;
  updatedAt?: string;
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
  catalogueState?:string;
  categoryId?:string;
  prePromoPricePaise?:number;
  specialDiscountPercent?:number;
  _id: string;
  packageCode?: string;
  name: string;
  slug: string;
  shortName?: string;
  aliases?: string[];
  categorySlug: string;
  businessModel?: 'COLLABORATION' | 'FRANCHISE';
  diagnosticBrand?: string;
  performingLaboratoryIds?: string[];
  laboratoryName: string;
  mrpPaise: number;
  pricePaise: number;
  b2bCostPaise?: number;
  isRecommended?: boolean;
  coveredPincodes?: string[];
  eligibleFranchiseCount?: number;
  inheritedPinCount?: number;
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
  clinicalParameterId?:string;
  methodology?:string;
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
  catalogueState?:string;
  categoryId?:string;
  isStandaloneBookable?:boolean;
  prePromoPricePaise?:number;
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
  b2bCostPaise?: number;
  specialDiscountPercent?: number;
  diagnosticBrand?: string;
  performingLaboratoryIds?: string[];
  isRecommended?: boolean;
  coveredPincodes?: string[];
  eligibleFranchiseCount?: number;
  inheritedPinCount?: number;
  laboratoryName: string;
  clinicalReviewed: boolean;
  contentReviewStatus?: 'DRAFT' | 'PENDING_REVIEW' | 'REVIEWED';
  parameters?: AdminTestParameter[];
  parameterGroups?: AdminTestParameterGroup[];
  isActive: boolean;
}

export interface ClinicalParameterRecord {
  _id: string;
  name: string;
  normalizedName: string;
  abbreviation?: string;
  specimenType?: string;
  unit?: string;
  referenceRangeNote?: string;
  description?: string;
  isActive: boolean;
}

export interface PricingConfigRuleRecord {
  _id: string;
  name: string;
  ruleType: 'HOME_COLLECTION' | 'PLATFORM_FEE' | 'PAYMENT_GATEWAY' | 'LEGACY_SLAB';
  categoryCode?: string;
  description?: string;
  zoneCategory?: string;
  servicePincodes?:string[];
  minOrderPaise?: number;
  maxOrderPaise?: number | null;
  percentageBps?: number;
  paymentMethod?: string;
  sortOrder?: number;
  collectionChargePaise: number;
  markupPaise: number;
  commissionBps: number;
  phleboPayoutPaise: number;
  isActive: boolean;
}

export interface PricingConfigResponse {
  homeCollectionSlabs: PricingConfigRuleRecord[];
  platformFeeSlabs: PricingConfigRuleRecord[];
  paymentGatewayFees: PricingConfigRuleRecord[];
  combinedGatewayPct: number;
  agentPayoutRules: CompensationRuleRecord[];
  officialPackages: Array<{
    _id: string;
    name: string;
    packageCode?: string;
    pricePaise: number;
    mrpPaise: number;
    b2bCostPaise?: number | null;
    collectionChargesPaise?: number;
  }>;
  centralCatalogueStandaloneCount: number;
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
    assignedAgents?:number;
    assignedLabs?:number;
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
  getBookings: (params?: { status?: string; q?: string; page?:number }) => {
    const { state: selectedStateFilter, city: selectedCityFilter } = opts.getRegionFilter();
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.q) qs.set('q', params.q);
    if (selectedStateFilter !== 'ALL') qs.set('state', selectedStateFilter);
    if (selectedCityFilter !== 'ALL') qs.set('city', selectedCityFilter);
    if(params?.page){qs.set('page',String(params.page));qs.set('directory','1')}
    return opts.client.get<BookingRecord[]>(`/admin/bookings?${qs.toString()}`);
  },
  availableSlots:(laboratoryId:string,date:string,pincode:string)=>opts.client.get<Array<{startTime:string;endTime:string;isActive:boolean;capacity:number;bookedCount:number;reservedCount:number}>>('/admin/collection-slots?'+new URLSearchParams({laboratoryId,date,pincode})),
  getAdminDiscountLimit: () =>
    opts.client.get<{ maxDiscountPercent: number }>('/admin/settings/admin-discount-limit'),
  getCollectionFeePolicy: () =>
    opts.client.get<{ freeThresholdPaise: number; feePaise: number; updatedAt?: string | null }>(
      '/admin/settings/collection-fee',
    ),
  setCollectionFeePolicy: (payload: { freeThresholdPaise: number; feePaise: number }) =>
    opts.client.patch<{ freeThresholdPaise: number; feePaise: number; updatedAt?: string | null }>(
      '/admin/settings/collection-fee',
      payload,
    ),
  createManualBooking: (payload: {
    submissionKey:string;sourceCallbackId?:string;receipt?:string;confirmed?:boolean;email?:string;
    customerName: string;
    customerPhone?: string;
    customerPhoneMasked: string;
    patientName: string;
    state: string;
    city: string;
    pincode: string;
    addressSummary: string;
    laboratoryName: string;
    testsSummary: string[];
    testIds?: string[];
    packageIds?: string[];
    appointmentDate: string;
    appointmentSlot: string;
    totalPaise?: number;
    discountPercent?: number;
    discountRemark?: string;
    paymentMode: 'CASH_PAID' | 'MANUAL_UPI' | 'PAY_AT_COLLECTION';
    assignedAgentId?: string;
  }) => opts.client.post<BookingRecord>('/admin/bookings/manual', payload),
  getBookingDetail: (bookingId: string) =>
    opts.client.get<{
      booking: BookingRecord & {
        handover?: {
          verificationMethod?: 'OTP' | 'MANUAL_PHOTO';
          receiverName?: string;
          receiverMobile?: string;
          receiverPhotoUrl?: string;
          handedOverAt?: string;
          coldChainConfirmed?: boolean;
          sealIntact?: boolean;
          specimenCondition?: string;
          notes?: string;
        };
      };
      samples: Array<{
        _id: string;
        barcode?: string;
        status?: string;
        condition?: string;
        currentCustodyHolder?: string;
        collectedAt?: string;
        receivedAt?: string;
        custodyEvents?: Array<{
          eventType: string;
          actorName?: string;
          actorRole?: string;
          notes?: string;
          timestamp: string;
        }>;
      }>;
    }>(`/admin/bookings/${bookingId}`),
  assignAgent: (bookingId: string, agentId: string, allowReassign = false,reason?:string) =>
    opts.client.post<BookingRecord>(`/admin/bookings/${bookingId}/assign`, {
      agentId,
      allowReassign,reason,
    }),
  transitionBooking: (bookingId: string, nextStatus: string, reason?: string) =>
    opts.client.post<BookingRecord>(`/admin/bookings/${bookingId}/transition`, {
      nextStatus,
      reason,
    }),
  acceptSample: (bookingId: string, payload: { labSampleRef: string; note?: string }) =>
    opts.client.post<{
      accepted: boolean;
      bookingId: string;
      bookingNumber: string;
      status: string;
      labSampleRef: string;
    }>(`/admin/bookings/${bookingId}/accept-sample`, payload),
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
  uploadReport: (payload: {
    bookingNumber: string;
    customerId?: string;
    patientName?: string;
    testName?: string;
    fileName: string;
    mimeType?: string;
    fileDataUrl: string;
    note?: string;
  }) =>
    opts.client.post<ReportMetadataRecord>('/admin/reports/upload', payload),
  updateReport: (
    id: string,
    payload: {
      testName?: string;
      patientReference?: string;
      status?: 'PUBLISHED' | 'CORRECTED' | 'WITHDRAWN' | 'APPROVED';
      fileName?: string;
      mimeType?: string;
      fileDataUrl?: string;
    },
  ) =>
    opts.client.patch<ReportMetadataRecord>(`/admin/reports/${encodeURIComponent(id)}`, payload),
  deleteReport: (id: string) =>
    opts.client.delete<{ deleted: boolean; id: string }>(`/admin/reports/${encodeURIComponent(id)}`),
  getCatalogueCoverage:()=>opts.client.get<{states:string[];labs:LabRecord[];areas:Array<{state:string;cityName:string;district?:string;locality:string;pincode:string;isActive:boolean}>}>('/admin/catalogue/coverage'),
  getCompositionTests:()=>opts.client.get<TestRecord[]>('/admin/catalogue/tests?composition=true'),
  getTests: () => opts.client.get<TestRecord[]>('/admin/catalogue/tests'),
  getCategories: () =>
    opts.client.get<
      Array<{
        _id: string;
        name: string;
        slug: string;
        categoryType?: string;
        shortDescription?: string;
        description?: string;
        displayOrder?: number;
        isActive?: boolean;
        testsCount?: number;
        packagesCount?: number;
      }>
    >('/admin/catalogue/categories'),
  getTestById: (id: string) =>
    opts.client.get<TestRecord>(`/admin/catalogue/tests/${encodeURIComponent(id)}`),
  suggestTestCode: (name: string) =>
    opts.client.get<{ suggestedCode: string }>(
      `/admin/catalogue/tests/suggest-code?name=${encodeURIComponent(name)}`,
    ),
  suggestPackageCode: (name: string) =>
    opts.client.get<{ suggestedCode: string }>(
      `/admin/catalogue/packages/suggest-code?name=${encodeURIComponent(name)}`,
    ),
  getClinicalParameters: (q?: string) =>
    opts.client.get<ClinicalParameterRecord[]>(
      `/admin/catalogue/parameters${q ? `?q=${encodeURIComponent(q)}` : ''}`,
    ),
  createClinicalParameters: (payload: {
    name?: string;
    names?: string;
    specimenType?: string;
    unit?: string;
    referenceRangeNote?: string;
  }) =>
    opts.client.post<{
      created: ClinicalParameterRecord[];
      duplicates: string[];
      items: ClinicalParameterRecord[];
    }>('/admin/catalogue/parameters', payload),
  createTest: (payload: {
    code: string;
    name: string;
    categorySlug: string;
    sampleType: string;
    parameterCount: number;
    mrpPaise: number;
    pricePaise: number;
    b2bCostPaise?: number;
    specialDiscountPercent?: number;
    diagnosticBrand?: string;
    performingLaboratoryIds?: string[];
    reportTurnaroundHours?: number;
    fastingRequired?: boolean;
    fastingHours?: number;
    preparation?: string;
    shortDescription?: string;
    aboutTest?: string;
    parameters?: AdminTestParameter[];
    isRecommended?: boolean;
    coveredPincodes?: string[];
    isActive?: boolean;
    laboratoryName?: string;
    categoryId?:string;
  }) => opts.client.post<TestRecord>('/admin/catalogue/tests', payload),
  updateTest: (
    id: string,
    payload: {
      code?: string;
      name?: string;
      shortName?: string;
      categorySlug?: string;
      categorySlugs?: string[];
      sampleType?: string;
      parameterCount?: number;
      fastingRequired?: boolean;
      fastingHours?: number;
      preparation?: string;
      reportTurnaroundHours?: number;
      shortDescription?: string;
      aboutTest?: string;
      mrpPaise?: number;
      pricePaise?: number;
      b2bCostPaise?: number;
      specialDiscountPercent?: number;
      diagnosticBrand?: string;
      performingLaboratoryIds?: string[];
      laboratoryName?: string;
      isRecommended?: boolean;
      coveredPincodes?: string[];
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
    isActive?: boolean;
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
  getPartnerApplications: () =>
    opts.client.get<PartnerApplicationRecord[]>('/admin/partner-applications'),
  updatePartnerApplicationStatus: (
    id: string,
    payload: { status: PartnerApplicationStatus },
  ) =>
    opts.client.patch<PartnerApplicationRecord>(
      `/admin/partner-applications/${encodeURIComponent(id)}/status`,
      payload,
    ),
  getCollectionApplicationById: (id: string) =>
    opts.client.get<CollectionApplicationDetail>(`/admin/collection-applications/${id}`),
  verifyCollectionDocument: (
    appId: string,
    docId: string,
    payload: { verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED'; reviewerRemarks?: string },
  ) =>
    opts.client.patch(`/admin/collection-applications/${appId}/documents/${docId}/verify`, payload),
  async uploadCollectionDocument(
    appId: string,
    file: File,
    documentType: string,
    side: 'SINGLE' | 'FRONT' | 'BACK' = 'SINGLE',
  ): Promise<{ documentId: string; originalName: string }> {
    const token = opts.getToken();
    const formData = new FormData();
    formData.append('documentType', documentType);
    formData.append('side', side);
    formData.append('file', file);
    const response = await fetch(
      `${opts.baseUrl}/admin/collection-applications/${encodeURIComponent(appId)}/documents`,
      {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      },
    );
    const json = (await response.json().catch(() => null)) as
      | { success?: boolean; data?: { documentId: string; originalName: string }; error?: { message?: string } }
      | null;
    if (!response.ok || !json?.data) {
      throw new Error(json?.error?.message || `Upload failed (${response.status})`);
    }
    return json.data;
  },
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
  getTerritories: () => opts.client.get<StateTerritoriesData>('/admin/territories'),
  createTerritoryCity: (payload: { name: string; district?: string; state?: string }) =>
    opts.client.post('/admin/territories/city', payload),
  createTerritoryPincode: (payload: { cityId: string; pincode: string; locality: string; district?: string; zoneRegion?:string; isActive?:boolean }) =>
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
  getPaymentSettlementsSummary: () => {
    const { state, city } = opts.getRegionFilter();
    const qs = new URLSearchParams();
    if (state && state !== 'ALL') qs.set('state', state);
    if (city && city !== 'ALL') qs.set('city', city);
    const qsStr = qs.toString();
    return opts.client.get<import('../pages/erp/PaymentSettlementPage.js').PaymentSettlementSummaryResponse>(
      `/admin/payment-settlements/summary${qsStr ? `?${qsStr}` : ''}`,
    );
  },
  settleCashBookingToLab: (bookingId: string, reference: string, note?: string) =>
    opts.client.post(`/admin/payment-settlements/cash/${encodeURIComponent(bookingId)}/settle-lab`, {
      reference,
      note,
    }),
  bulkSettleCashToLab: (laboratoryName: string, reference: string, note?: string) =>
    opts.client.post<{ settledCount: number }>('/admin/payment-settlements/cash/bulk-settle-lab', {
      laboratoryName,
      reference,
      note,
    }),
  payAgentWithdrawal: (payoutId: string, utr: string) =>
    opts.client.post(`/admin/payment-settlements/agent-payouts/${encodeURIComponent(payoutId)}/pay`, {
      utr,
    }),
  rejectAgentWithdrawal: (payoutId: string, reason: string) =>
    opts.client.post(`/admin/payment-settlements/agent-payouts/${encodeURIComponent(payoutId)}/reject`, {
      reason,
    }),
  // Extended Admin ERP endpoints
  getPatients: (q?: string) =>
    opts.client.get<AdminPatientRecord[]>(
      `/admin/patients${q ? `?q=${encodeURIComponent(q)}` : ''}`,
    ),
  getStaff: () =>
    opts.client.get<
      Array<{
        _id: string;
        fullName: string;
        email?: string;
        phone?: string;
        role: string;
        staffType?: 'LAB_USER' | 'SUPPORT_ADMIN';
        allowedSections: string[];
        assignedStates: string[];
        assignedCities: string[];
        status: string;
        createdAt?: string;
      }>
    >('/admin/staff'),
  createStaff: (payload: {
    fullName: string;
    email: string;
    phone?: string;
    password: string;
    staffType: 'LAB_USER' | 'SUPPORT_ADMIN';
    allowedSections: string[];
  }) => opts.client.post('/admin/staff', payload),
  updateStaff: (
    id: string,
    payload: {
      fullName?: string;
      email?: string;
      phone?: string;
      password?: string;
      staffType?: 'LAB_USER' | 'SUPPORT_ADMIN';
      allowedSections?: string[];
      status?: 'ACTIVE' | 'SUSPENDED';
    },
  ) => opts.client.patch(`/admin/staff/${encodeURIComponent(id)}`, payload),
  createPatient: (payload: {
    fullName: string;
    phone: string;
    email?: string;
    gender?: 'Male' | 'Female' | 'Other';
    city?: string;
    state?: string;
    pincode?: string;
    addressLine?: string;
    payAtHomeAuthorized?: boolean;
  }) => opts.client.post<AdminPatientRecord>('/admin/patients', payload),
  getPatientOrders: (id: string) =>
    opts.client.get<BookingRecord[]>(`/admin/patients/${encodeURIComponent(id)}/orders`),
  updatePatient: (
    id: string,
    payload: {
      fullName?: string;
      email?: string;
      gender?: 'Male' | 'Female' | 'Other';

      status?: 'ACTIVE' | 'SUSPENDED';
    },
  ) => opts.client.patch<AdminPatientRecord>(`/admin/patients/${encodeURIComponent(id)}`, payload),
  togglePayAtHome: (id: string, authorized: boolean,reason:string) =>
    opts.client.patch<AdminPatientRecord>(
      `/admin/patients/${encodeURIComponent(id)}/pay-at-home`,
      { authorized,reason },
    ),
  getOrderBuilderOptions: () =>
    opts.client.get<OrderBuilderOptionsResponse>('/admin/catalogue/order-options'),
  toggleTestRecommended: (id: string, isRecommended: boolean) =>
    opts.client.patch<TestRecord>(`/admin/catalogue/tests/${encodeURIComponent(id)}/recommended`, {
      isRecommended,
    }),
  archiveTest: (id: string) =>
    opts.client.delete<{ archived: boolean }>(`/admin/catalogue/tests/${encodeURIComponent(id)}`),
  togglePackageRecommended: (id: string, isRecommended: boolean) =>
    opts.client.patch<PackageRecord>(
      `/admin/catalogue/packages/${encodeURIComponent(id)}/recommended`,
      { isRecommended },
    ),
  archivePackage: (id: string) =>
    opts.client.delete<{ archived: boolean }>(`/admin/catalogue/packages/${encodeURIComponent(id)}`),
  archiveCategory: (id: string, optsArg?: { mode?: 'auto' | 'archive' | 'delete'; reassignToSlug?: string }) => {
    const sp = new URLSearchParams();
    if (optsArg?.mode) sp.set('mode', optsArg.mode);
    if (optsArg?.reassignToSlug) sp.set('reassignToSlug', optsArg.reassignToSlug);
    const qs = sp.toString();
    return opts.client.delete<{ archived: boolean }>(
      `/admin/catalogue/categories/${encodeURIComponent(id)}${qs ? `?${qs}` : ''}`,
    );
  },
  createLab: (payload: Record<string, unknown>) =>
    opts.client.post<LabRecord>('/admin/laboratories', payload),
  uploadLabLogo: (payload: { dataUrl: string; fileName?: string }) =>
    opts.client.post<{ logoUrl: string; mimeType: string; sizeBytes: number }>(
      '/admin/laboratories/upload-logo',
      payload,
    ),
  updateLabDetails: (id: string, payload: Record<string, unknown>) =>
    opts.client.patch<LabRecord>(`/admin/laboratories/${encodeURIComponent(id)}`, payload),
  updateLabStatus: (id: string, decision: 'APPROVED' | 'REJECTED' | 'SUSPENDED', reason?: string) =>
    opts.client.patch<LabRecord>(`/admin/laboratories/${encodeURIComponent(id)}/status`, {
      decision,
      reason,
    }),
  updateTerritoryPincode: (
    id: string,
    payload: {
      pincode?: string;
      locality?: string;
      cityId?: string;
      district?: string;
      zoneRegion?: string;
      isActive?: boolean;
    },
  ) => opts.client.patch(`/admin/territories/pincode/${encodeURIComponent(id)}`, payload),
  archiveTerritoryPincode: (id: string) =>
    opts.client.delete<{ archived: boolean }>(
      `/admin/territories/pincode/${encodeURIComponent(id)}`,
    ),
  getActiveStates: () =>
    opts.client.get<Array<{ _id: string; name: string; code: string; operationalStatus: string }>>(
      '/admin/territories/active-states',
    ),
  getPricingConfig: () => opts.client.get<PricingConfigResponse>('/admin/pricing-config'),
  updatePricingConfigRule: (id: string, payload: Record<string, unknown>) =>
    opts.client.patch<PricingConfigRuleRecord>(
      `/admin/pricing-config/rules/${encodeURIComponent(id)}`,
      payload,
    ),
  toggleServicePinStatus: (id: string, isActive: boolean) =>
    opts.client.patch(`/admin/territories/pincode/${encodeURIComponent(id)}/status`, { isActive }),
  updateAgentDetails: (id: string, payload: Record<string, unknown>) =>
    opts.client.patch<AgentRecord>(`/admin/agents/${encodeURIComponent(id)}`, payload),
  updateAgentPincodes: (
    id: string,
    payload: { pincodes: string[]; authorizedLaboratoryIds?: string[] },
  ) =>
    opts.client.patch<AgentRecord>(
      `/admin/agents/${encodeURIComponent(id)}/pincodes`,
      payload,
    ),
  resetAgentAccess: (id: string) =>
    opts.client.post<{ sessionsRevoked: boolean; inviteIssued: boolean; email?: string }>(
      `/admin/agents/${encodeURIComponent(id)}/reset-access`,
    ),
  resetAgentPassword: (
    id: string,
    payload: { newPassword: string; confirmPassword: string },
  ) =>
    opts.client.post<{ passwordUpdated: boolean; sessionsRevoked: boolean; email?: string }>(
      `/admin/agents/${encodeURIComponent(id)}/reset-password`,
      payload,
    ),
  getRewardsWorkspace: () =>
    opts.client.get<RewardsWorkspaceResponse>('/admin/rewards/workspace'),
  getAllTroubleshooting: () =>
    opts.client.get<TroubleshootingItemRecord[]>('/admin/troubleshooting/all'),
  createTroubleshooting: (payload: Omit<TroubleshootingItemRecord, '_id'>) =>
    opts.client.post<TroubleshootingItemRecord>('/admin/troubleshooting', payload),
  updateTroubleshooting: (id: string, payload: Partial<TroubleshootingItemRecord>) =>
    opts.client.patch<TroubleshootingItemRecord>(
      `/admin/troubleshooting/${encodeURIComponent(id)}`,
      payload,
    ),
  deleteTroubleshooting: (id: string) =>
    opts.client.delete<{ deleted: boolean }>(`/admin/troubleshooting/${encodeURIComponent(id)}`),
  getCallbacks: () => opts.client.get<CallbackRecord[]>('/admin/callbacks'),
  updateCallbackStatus: (
    id: string,
    payload: { status: 'PENDING' | 'CONTACTED' | 'CONVERTED' | 'CLOSED'; bookingNumber?: string },
  ) => opts.client.patch<CallbackRecord>(`/admin/callbacks/${encodeURIComponent(id)}/status`, payload),
  getContactInquiries: () =>
    opts.client.get<ContactInquiryRecord[]>('/admin/contact-inquiries'),
  updateContactInquiry: (
    id: string,
    payload: { kind: 'CONTACT' | 'TICKET'; status: string },
  ) => opts.client.patch(`/admin/contact-inquiries/${encodeURIComponent(id)}`, payload),
  resendReportAlert: (id: string) =>
    opts.client.post<{ notified: boolean; reportNumber: string }>(
      `/admin/reports/${encodeURIComponent(id)}/resend-alert`,
    ),
  getReviewsList: () => opts.client.get<AdminReviewRecord[]>('/admin/reviews'),
  moderateReview: (id: string, moderationStatus: 'APPROVED' | 'REJECTED' | 'PENDING') =>
    opts.client.patch<AdminReviewRecord>(
      `/admin/reviews/${encodeURIComponent(id)}/moderate`,
      { moderationStatus },
    ),
  getSmsStatus: () => opts.client.get<SmsGatewayStatusResponse>('/admin/sms/status'),
  getSmsBalance: () => opts.client.get<SmsBalanceResponse>('/admin/sms/balance'),
  getSmsSenderIds: () => opts.client.get<SmsSenderIdsResponse>('/admin/sms/sender-ids'),
  updateSmsTemplate: (
    key: string,
    payload: { dltTemplateId?: string; approvedContent?: string; enabled?: boolean },
  ) =>
    opts.client.patch<SmsTemplateStatusRecord>(
      `/admin/sms/templates/${encodeURIComponent(key)}`,
      payload,
    ),
  getSmsLogs: (params?: {
    page?: number;
    limit?: number;
    templateKey?: string;
    status?: string;
    q?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.templateKey) qs.set('templateKey', params.templateKey);
    if (params?.status) qs.set('status', params.status);
    if (params?.q) qs.set('q', params.q);
    return opts.client.get<{
      items: SmsNotificationLogRecord[];
      pagination: { page: number; limit: number; total: number; pages: number };
    }>(`/admin/sms/logs?${qs.toString()}`);
  },
  getSmsDeliveryStatus: (id: string) =>
    opts.client.get<{
      found: boolean;
      status?: string;
      dlrRawStatus?: string;
      simulated?: boolean;
      errorMessage?: string;
    }>(`/admin/sms/delivery-status/${encodeURIComponent(id)}`),
  sendTestSms: (payload: {
    templateKey: string;
    recipientPhone: string;
    variables: Record<string, string | number>;
  }) =>
    opts.client.post<{
      notificationId: string;
      status: string;
      simulated: boolean;
      providerMessageId?: string;
      errorCode?: string;
      errorMessage?: string;
    }>('/admin/sms/test', payload),
  retrySmsNotification: (id: string) =>
    opts.client.post<SmsNotificationLogRecord>(`/admin/sms/retry/${encodeURIComponent(id)}`),
  processSmsOutbox: () =>
    opts.client.post<{ processed: number; completed: number; requeued: number; deadLettered: number }>(
      '/admin/sms/outbox/process',
    ),
  pollSmsDlr: () =>
    opts.client.post<{ checked: number; updatedToTerminal: number }>('/admin/sms/dlr/poll'),
  runReportReminders: () =>
    opts.client.post<{ checked: number; queued: number }>('/admin/sms/reminders/run'),
  };
}

export interface AdminPatientRecord {
  _id: string;
  phone: string;
  fullName?: string;
  email?: string;
  gender?: 'Male' | 'Female' | 'Other';
  status: 'ACTIVE' | 'SUSPENDED';
  payAtHomeAuthorized?: boolean;
  primaryPincode?: string;
  city?: string;
  state?: string;
  addressSummary?: string;
  totalOrders: number;
  completedOrders: number;
  pendingOrders: number;
  totalSpentPaise: number;
  latestOrderAt?: string | null;
  createdAt?: string;
}

export interface OrderBuilderOptionsResponse {
  tests: TestRecord[];
  packages: PackageRecord[];
  labs: Array<{ _id: string; name: string; city: string; state: string; branchArea: string; pincodes: string[] }>;
  serviceAreas: Array<{ _id: string; pincode: string; locality: string; cityName: string; state: string }>;
  agents: AgentRecord[];
}

export interface AgentPayoutWithdrawalRecord {
  _id: string;
  agentId: string;
  agentName: string;
  agentPhone: string;
  employeeCode: string;
  state: string;
  city: string;
  periodLabel: string;
  totalPaise: number;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  payoutMethod?: 'BANK_TRANSFER' | 'UPI';
  destinationMasked?: string;
  utr?: string;
  requestedAt?: string;
  completedAt?: string;
  createdAt?: string;
}

export interface CompensationRuleRecord {
  _id: string;
  name: string;
  baseFeePaise: number;
  perKmPaise: number;
  minDistanceKm?: number;
  cancellationCompensationPaise: number;
  tierPolicies?: {
    goldTarget180d?: number;
    goldReward?: string;
    silverTarget90d?: number;
    silverReward?: string;
    leadTarget?: number;
    leadReward?: string;
  };
}

export interface RewardsWorkspaceResponse {
  payouts: AgentPayoutWithdrawalRecord[];
  rewardsLedger: Array<{
    _id: string;
    entryCode: string;
    customerName: string;
    type: string;
    amountPaise: number;
    points: number;
    reason: string;
    createdAt?: string;
  }>;
  compensationRule: CompensationRuleRecord | null;
  awardsProgress: Array<{
    agentId: string;
    fullName: string;
    employeeCode: string;
    city: string;
    state: string;
    goldCount: number;
    silverCount: number;
    leadCount: number;
  }>;
}

export interface TroubleshootingItemRecord {
  _id: string;
  title: string;
  category: string;
  summary: string;
  steps: string[];
  season?: 'ALL' | 'SUMMER' | 'WINTER';
  iconKey?: string;
  displayOrder?: number;
  published: boolean;
}

export interface CallbackRecord {
  email?:string;address?:string;prescriptionId?:string;
  _id: string;
  requestCode: string;
  fullName: string;
  phone: string;
  testOrPackage?: string;
  preferredTime?: string;
  preferredDate?: string;
  state: string;
  city: string;
  pincode?: string;
  otherRequirements?: string;
  status: 'PENDING' | 'CONTACTED' | 'CONVERTED' | 'CLOSED';
  bookingNumber?: string;
  createdAt?: string;
}

export interface ContactInquiryRecord {
  _id: string;
  kind: 'CONTACT' | 'TICKET';
  senderType: 'PATIENT' | 'TECHNICIAN';
  referenceNumber: string;
  fullName: string;
  mobile: string;
  email: string;
  subject: string;
  message: string;
  status: string;
  createdAt?: string;
}

export interface AdminReviewRecord {
  _id: string;
  displayName: string;
  city: string;
  state: string;
  rating: number;
  comment: string;
  reviewTarget: string;
  moderationStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt?: string;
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
    cityId?: string;
    cityName: string;
    district?: string;
    zoneRegion?: string;
    state: string;
    isActive: boolean;
    coveringLabsCount: number;
    coveringAgentsCount: number;
    catalogTestsCount?: number;
    catalogPackagesCount?: number;
    status?: 'ACTIVE' | 'PENDING_COVERAGE' | 'INACTIVE';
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

export type PartnerApplicationStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'CONTACTED'
  | 'DOCUMENTS_PENDING'
  | 'VERIFICATION_IN_PROGRESS'
  | 'COMMERCIAL_DISCUSSION'
  | 'APPROVED'
  | 'ONBOARDING_IN_PROGRESS'
  | 'ACTIVATED'
  | 'REJECTED'
  | 'WITHDRAWN';

export interface PartnerApplicationRecord {
  _id: string;
  applicationCode: string;
  partnerType: 'COLLECTION_PARTNER' | 'LABORATORY_PARTNER';
  applicantName: string;
  designation?: string;
  organizationName?: string;
  laboratoryType?: string;
  branchCount?: number;
  phone: string;
  alternatePhone?: string;
  email: string;
  state: string;
  city: string;
  primaryPincode?: string;
  laboratoryAddress?: string;
  pincodes: string[];
  accreditationStatus?: string;
  testingCategories?: string[];
  dailyTestingCapacity?: number;
  additionalInformation?: string;
  status: PartnerApplicationStatus;
  createdAt: string;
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

export interface SmsTemplateStatusRecord {
  key: string;
  dltTemplateName: string;
  dltTemplateId: string;
  approvedContent: string;
  bhashApproved?: boolean;
  discrepancyNotes?: string[];
  senderId: string;
  recipientRole: string;
  businessEvent: string;
  enabled: boolean;
  hasExactApprovedContent: boolean;
  providerMappingStatus: string;
  lastTestedAt?: string;
  lastTestStatus?: string;
  variables: Array<{
    name: string;
    type: 'ALP' | 'NUM' | 'CBN' | 'URG';
    maxLength: number;
    description: string;
  }>;
  stats: { submitted: number; accepted: number; delivered: number; failed: number; simulated: number };
}

export interface SmsGatewayStatusResponse {
  configuration: {
    provider: string;
    operatingMode: string;
    smsEnabled: boolean;
    smsTestMode: boolean;
    nodeEnv: string;
    senderId: string;
    senderIdApprovedConfigured: boolean;
    hasUsername: boolean;
    usernameMasked: string;
    hasPassword: boolean;
    dltPeIdConfigured: boolean;
    dltTmId: string;
    dltChainId: string;
    smsApiHttpsConfigured: boolean;
    balanceApiConfigured: boolean;
    dlrApiConfigured: boolean;
    senderIdsApiConfigured: boolean;
    allowedTestPhonesCount: number;
    liveSendingReady: boolean;
    blockingIssues: string[];
    warnings: string[];
  };
  stats: {
    totalSubmitted: number;
    totalAccepted: number;
    totalDelivered: number;
    totalFailed: number;
    totalPending: number;
    totalSimulated: number;
    deliverySuccessRatePct: number;
  };
  templates: SmsTemplateStatusRecord[];
}

export interface SmsBalanceResponse {
  available: boolean;
  simulated: boolean;
  credits?: number;
  checkedAt: string;
  errorCode?: string;
  errorMessage?: string;
}

export interface SmsSenderIdsResponse {
  available: boolean;
  simulated: boolean;
  senderIds: string[];
  containsApprovedSender: boolean;
  checkedAt: string;
  errorCode?: string;
  errorMessage?: string;
}

export interface SmsNotificationLogRecord {
  notificationId: string;
  bookingNumber?: string;
  templateKey: string;
  recipientRole: string;
  maskedRecipient: string;
  senderId: string;
  dltTemplateId?: string;
  provider: string;
  providerMessageId?: string;
  status: string;
  attemptCount: number;
  sanitizedErrorCode?: string;
  sanitizedErrorMessage?: string;
  dlrRawStatus?: string;
  createdAt: string;
}
