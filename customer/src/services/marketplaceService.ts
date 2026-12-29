import { createApiClient } from '@pathline/api-client';
import {
  PORTAL_AUDIENCES,
  type AuthUserSummary,
  type PortalAudience,
} from '@pathline/shared-types';
import type {
  CallbackRequestPayload,
  CallbackRequestResponse,
  CartEvaluatedResponse,
  CategoryType,
  CouponOffer,
  CustomerBooking,
  CustomerNotification,
  CustomerReviewsResponse,
  DiagnosticTest,
  HealthCategory,
  HealthPackage,
  LabComparisonRow,
  MedicalReportSummary,
  MemberPricingTier,
  PackageDiscoveryResponse,
  PackageSortOption,
  PartnerLab,
  PatientProfile,
  SavedAddress,
  SupportTicket,
} from '../types/marketplace';
import { useAuthStore } from '../stores/authStore';
import { useCartStore } from '../stores/cartStore';
import partnerLabImg from '../assets/illustrations/packages/package-shield.webp';
import wellnessImg from '../assets/illustrations/life-stages/lifestage-wellness.webp';

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const API_BASE_URL =
  import.meta.env.DEV
    ? (configuredApiBaseUrl || 'http://localhost:5000/api/v1')
    : (configuredApiBaseUrl || 'https://pathlinebackend.vercel.app/api/v1');

export const customerApiClient = createApiClient({
  baseUrl: API_BASE_URL,
  portal: PORTAL_AUDIENCES.CUSTOMER,
  getAccessToken: () => useAuthStore.getState().accessToken,
  onRefreshToken: async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) return null;
      const body = (await res.json()) as {
        success?: boolean;
        data?: { accessToken?: string };
      };
      if (body?.success && body.data?.accessToken) {
        const cur = useAuthStore.getState().user;
        if (cur) {
          useAuthStore.getState().setSession(cur, body.data.accessToken);
        }
        return body.data.accessToken;
      }
      return null;
    } catch {
      return null;
    }
  },
  onAuthFailure: () => {
    const session = useAuthStore.getState();
    if (session.isAuthenticated) session.logout();
  },
});

interface BackendCategory {
  _id: string;
  slug: string;
  name: string;
  shortDescription?: string;
  description: string;
  categoryType?: CategoryType;
  illustrationKey?: string;
  featuredTestName?: string;
  ageRangeLabel?: string;
  displayOrder?: number;
  testCount?: number;
}

interface BackendTest {
  diagnosticBrand?:string;
  isFixture?: boolean;
  isDevSeed?: boolean;
  isPublished?: boolean;
  _id: string;
  code: string;
  slug: string;
  name: string;
  shortName?: string;
  aliases?: string[];
  categorySlug: string;
  categorySlugs?: string[];
  categories?: Array<{ name: string; slug: string; description?: string }>;
  testType?: 'INDIVIDUAL' | 'PANEL' | 'COMBINED_PANEL';
  shortDescription?: string;
  aboutTest?: string;
  clinicalPurpose?: string;
  indications?: string[];
  whatItMeasures?: string;
  generalResultInformation?: string;
  limitations?: string;
  sampleType: string;
  parameterCount: number;
  calculatedParameterCount?: number;
  activeParameters?: DiagnosticTest['activeParameters'];
  parameterGroups?: DiagnosticTest['parameterGroups'];
  fastingRequired: boolean;
  fastingHours?: number;
  preparation: string;
  reportTurnaroundHours: number;
  homeCollectionAvailable?: boolean;
  labVisitAvailable?: boolean;
  collectionChargesPaise?: number;
  mrpPaise: number;
  pricePaise: number;
  laboratoryName: string;
  contentReviewStatus?: 'DRAFT' | 'PENDING_REVIEW' | 'REVIEWED';
  referenceSources?: DiagnosticTest['referenceSources'];
  offerings?: DiagnosticTest['offerings'];
  availableInLocation?: boolean;
  medicalReviewer?: DiagnosticTest['medicalReviewer'];
  relatedTests?: BackendTest[];
  faqs?: Array<{ question: string; answer: string; displayOrder?: number }>;
}

interface BackendPackage {
  diagnosticBrand?:string;
  _id: string;
  packageCode?: string;
  slug: string;
  name: string;
  shortName?: string;
  aliases?: string[];
  categorySlug: string;
  parameterCount: number;
  totalRawParameterCount?: number;
  testCount?: number;
  includedTestNames: string[];
  laboratoryName: string;
  mrpPaise: number;
  pricePaise: number;
  fastingRequired?: boolean;
  fastingHours?: number;
  preparation?: string;
  recommendedPatientGroup?: string;
  reportTurnaroundHours?: number;
  twoMemberPricePaise?: number;
  homeCollection?: boolean;
  labVisitAvailable?: boolean;
  collectionChargesPaise?: number;
  sampleTypes?: string[];
  shortDescription?: string;
  description?: string;
  includedTests?: HealthPackage['includedTestDetails'];
  minimumAge?: number;
  maximumAge?: number;
  genderEligibility?: string;
  featured?: boolean;
  configurationVersion?: number;
  medicalReviewStatus?: HealthPackage['medicalReviewStatus'];
  availableInLocation?: boolean;
  medicalContentBlocks?: HealthPackage['medicalContentBlocks'];
  resolvedFaqs?: HealthPackage['resolvedFaqs'];
  referenceRanges?: HealthPackage['referenceRanges'];
  cityPrices?: HealthPackage['cityPrices'];
  supportConfig?: HealthPackage['supportConfig'];
  medicalReviewer?: HealthPackage['medicalReviewer'];
  relatedPackages?: BackendPackage[];
  popularTests?: Array<{
    _id: string;
    name: string;
    slug: string;
    shortName?: string;
    pricePaise: number;
    parameterCount: number;
  }>;
  seo?: HealthPackage['seo'];
  incompleteCatalogue?: boolean;
  recommendedAudiences?: string[];
  displayCategories?: string[];
  sexApplicability?: 'ALL' | 'MALE' | 'FEMALE';
  clinicalEligibilityNotes?: string;
  contraindications?: string;
  maxMembers?: number;
  memberPricingTiers?: MemberPricingTier[];
  individualTestTotalPaise?: number | null;
  actualSavingsPaise?: number | null;
  verifiedSavingsPercent?: number;
  verifiedValueData?: boolean;
  isMostBooked?: boolean;
  isBestValue?: boolean;
  recommendationScore?: number;
  bookingStats?: HealthPackage['bookingStats'];
}

interface BackendLab {
  _id: string;
  slug: string;
  name: string;
  city: string;
  branchArea: string;
  pincodes: string[];
  accreditations: string[];
  rating: number | null;
  reviewCount: number;
  reportTurnaroundHours: number;
}

interface BackendBooking {
  agentLocation?: CustomerBooking['agentLocation'];
  samples?: CustomerBooking['samples'];
  city?: string;
  state?: string;
  pincode?: string;
  packageSnapshot?: { name?: string };
  updatedAt?: string;
  statusHistory?: Array<{ to: string; timestamp: string }>;
  requiresCollectionOtp?: boolean;
  notifications?:CustomerBooking['notifications'];
  reportIds?:string[];
  testingCompletedAt?:string;
  collectionMethod?: 'HOME' | 'LAB_VISIT';
  _id: string;
  bookingNumber: string;
  status: CustomerBooking['status'];
  paymentStatus?: CustomerBooking['paymentStatus'];
  createdAt: string;
  appointmentDate: string;
  appointmentSlot: string;
  patientName: string;
  laboratoryName: string;
  addressSummary: string;
  testsSummary: string[];
  totalPaise: number;
  assignedAgentName?: string;
  pickupOtpVerifiedAt?: string;
  dropoffOtpVerifiedAt?: string;
  smsLifecycle?: {
    confirmationSentAt?: string;
    assignmentSentAt?: string;
    rescheduledSentAt?: string;
    cancellationSentAt?: string;
    reportDeliveredSentAt?: string;
    reminderSentCount?: number;
    lastReminderAt?: string;
    lastSmsStatus?: string;
  };
}

interface BackendReport {
  signatoryName?: string;
  _id: string;
  reportNumber: string;
  bookingNumber: string;
  testName: string;
  patientReference: string;
  laboratoryName: string;
  status: string;
  version: number;
  publishedAt?: string;
  createdAt: string;
}

const CATEGORY_ICONS: Record<string, string> = {
  'full-body-checkup': 'Activity',
  diabetes: 'Droplet',
  thyroid: 'ShieldCheck',
  'heart-health': 'HeartPulse',
  'liver-health': 'FlaskConical',
  'kidney-health': 'Stethoscope',
};

export interface CustomerProfile {
  id: string;
  phone: string;
  fullName: string;
  email: string;
  dateOfBirth: string;
  gender: 'Male' | 'Female' | 'Other' | '';
  phoneVerified: boolean;
  demoAccount?: boolean;
}

export interface BookingPatientRecord {
  _id: string;
  fullName: string;
  relationship: string;
  dateOfBirth: string;
  gender: 'Male' | 'Female' | 'Other';
  phone?: string;
  consentConfirmed: boolean;
}

export interface BookingAddressRecord {
  _id: string;
  label: 'Home' | 'Office' | 'Other';
  houseNumber: string;
  buildingName?: string;
  street: string;
  area: string;
  landmark?: string;
  pincode: string;
  city: string;
  state: string;
  isDefault: boolean;
  serviceable: boolean;
}

export interface BookingSlotOption {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  remaining: number;
  reservationExpiresAt?: string;
}

export interface BookingDraftData {
  draftId: string;
  package: {
    id: string;
    name: string;
    includedTests: string[];
    fastingRequired: boolean;
    preparation: string;
    reportTurnaroundHours: number;
  };
  memberCount: 1 | 2;
  totalPaise: number;
  patients?: BookingPatientRecord[];
  addresses?: BookingAddressRecord[];
  selectedPatientIds?: string[];
  selectedAddressId?: string | null;
  selectedSlot?: BookingSlotOption | null;
  currentStep: number;
  paymentMethod?: 'PAY_AT_COLLECTION' | 'ONLINE';
  consentAccepted?: boolean;
  paymentOptions: { payAtCollection: boolean; online: boolean };
}

function mapTest(t: BackendTest): DiagnosticTest {
  const activeParamNames =
    t.activeParameters && t.activeParameters.length > 0
      ? t.activeParameters.map((p) => p.name)
      : (t.parameterGroups ?? []).flatMap((g) => g.parameters.map((p) => p.name));

  return {
    id: t._id,
    excludeFromMenu: t.isFixture || t.isDevSeed || t.isPublished === false || t.contentReviewStatus === 'DRAFT',
    catalogueDescription: t.shortDescription || t.aboutTest,
    collectionOffered: t.homeCollectionAvailable,
    code: t.code,
    slug: t.slug,
    name: t.name,
    shortName: t.shortName || t.code,
    aliases: t.aliases ?? [],
    categorySlug: t.categorySlug,
    categorySlugs: t.categorySlugs ?? [t.categorySlug],
    categories: t.categories ?? [],
    testType: t.testType ?? 'INDIVIDUAL',
    shortDescription: t.shortDescription || `${t.name} processed by ${t.laboratoryName}.`,
    aboutTest: t.aboutTest,
    clinicalPurpose: t.clinicalPurpose,
    indications: t.indications ?? [],
    whatItMeasures: t.whatItMeasures,
    generalResultInformation: t.generalResultInformation,
    limitations: t.limitations,
    sampleType: t.sampleType,
    parameterCount: t.calculatedParameterCount || t.parameterCount,
    calculatedParameterCount: t.calculatedParameterCount ?? t.parameterCount,
    parameters: activeParamNames.length > 0 ? activeParamNames : [t.sampleType],
    activeParameters: t.activeParameters ?? [],
    parameterGroups: t.parameterGroups ?? [],
    fastingRequired: t.fastingRequired,
    fastingHours: t.fastingHours,
    preparation: t.preparation,
    reportTurnaroundHours: t.reportTurnaroundHours,
    homeCollection: t.homeCollectionAvailable ?? true,
    labVisitAvailable: t.labVisitAvailable ?? true,
    collectionChargesPaise: t.collectionChargesPaise ?? 0,
    mrpPaise: t.mrpPaise,
    pricePaise: t.pricePaise,
    labId: t.laboratoryName,
    diagnosticBrand: t.diagnosticBrand,
    labName: t.laboratoryName,
    description: t.shortDescription || t.aboutTest || `${t.name} (${t.code}) processed by ${t.laboratoryName}.`,
    contentReviewStatus: t.contentReviewStatus,
    referenceSources: t.referenceSources ?? [],
    offerings: t.offerings ?? [],
    availableInLocation: t.availableInLocation ?? true,
    medicalReviewer: t.medicalReviewer,
    relatedTests: t.relatedTests ? t.relatedTests.map(mapTest) : [],
    faqs: (t.faqs ?? []).map((f) => ({ q: f.question, a: f.answer })),
  };
}

function mapPackage(p: BackendPackage): HealthPackage {
  return {
    id: p._id,
    packageCode: p.packageCode,
    catalogueHours: p.reportTurnaroundHours,
    catalogueFasting: p.fastingRequired,
    collectionOffered: p.homeCollection,
    slug: p.slug,
    name: p.name,
    shortName: p.shortName,
    aliases: p.aliases ?? [],
    categorySlug: p.categorySlug,
    shortDescription:
      p.shortDescription ||
      p.includedTestNames?.join(', ') ||
      p.includedTests?.map((test) => test.name).join(', ') ||
      '',
    parameterCount: p.parameterCount,
    totalRawParameterCount: p.totalRawParameterCount,
    testCount: p.testCount,
    includedTests: p.includedTestNames?.length
      ? p.includedTestNames
      : (p.includedTests ?? []).map((test) => test.name),
    includedTestDetails: p.includedTests,
    fastingRequired: p.fastingRequired ?? false,
    fastingHours: p.fastingHours,
    preparation: p.preparation ?? 'No special preparation details provided.',
    recommendedPatientGroup: p.recommendedPatientGroup,
    reportTurnaroundHours: p.reportTurnaroundHours ?? 24,
    twoMemberPricePaise: p.twoMemberPricePaise,
    homeCollection: p.homeCollection ?? true,
    labVisitAvailable: p.labVisitAvailable ?? true,
    collectionChargesPaise: p.collectionChargesPaise ?? 0,
    sampleTypes: p.sampleTypes ?? [],
    shortDescriptionDetail: p.shortDescription,
    description: p.description,
    minimumAge: p.minimumAge,
    maximumAge: p.maximumAge,
    genderEligibility: p.genderEligibility,
    featured: p.featured,
    configurationVersion: p.configurationVersion ?? 1,
    medicalReviewStatus: p.medicalReviewStatus,
    availableInLocation: p.availableInLocation ?? true,
    medicalContentBlocks: p.medicalContentBlocks ?? [],
    resolvedFaqs: p.resolvedFaqs ?? [],
    referenceRanges: p.referenceRanges ?? [],
    cityPrices: p.cityPrices ?? [],
    supportConfig: p.supportConfig,
    medicalReviewer: p.medicalReviewer,
    relatedPackages: (p.relatedPackages ?? []).map(mapPackage),
    popularTests: (p.popularTests ?? []).map((t) => ({
      id: t._id,
      name: t.name,
      slug: t.slug,
      shortName: t.shortName,
      pricePaise: t.pricePaise,
      parameterCount: t.parameterCount,
    })),
    seo: p.seo,
    incompleteCatalogue: p.incompleteCatalogue,
    recommendedAudiences: p.recommendedAudiences ?? (p.recommendedPatientGroup ? [p.recommendedPatientGroup] : ['Everyone']),
    displayCategories: p.displayCategories ?? [p.categorySlug],
    sexApplicability: p.sexApplicability ?? 'ALL',
    clinicalEligibilityNotes: p.clinicalEligibilityNotes,
    contraindications: p.contraindications,
    maxMembers: p.maxMembers ?? 4,
    memberPricingTiers: p.memberPricingTiers ?? [],
    individualTestTotalPaise: p.individualTestTotalPaise ?? null,
    actualSavingsPaise: p.actualSavingsPaise ?? null,
    verifiedSavingsPercent: p.verifiedSavingsPercent ?? 0,
    verifiedValueData: p.verifiedValueData ?? false,
    isMostBooked: Boolean(p.isMostBooked),
    isBestValue: Boolean(p.isBestValue),
    recommendationScore: p.recommendationScore ?? 0,
    bookingStats: p.bookingStats,
    mrpPaise: p.mrpPaise,
    pricePaise: p.pricePaise,
    labId: p.laboratoryName,
    diagnosticBrand: p.diagnosticBrand,
    labName: p.laboratoryName,
    imageUrl: wellnessImg,
  };
}

function mapLab(l: BackendLab): PartnerLab {
  return {
    id: l._id,
    slug: l.slug,
    name: l.name,
    branchArea: l.branchArea,
    city: l.city,
    pincodes: l.pincodes,
    accreditations: l.accreditations,
    rating: l.rating,
    reviewCount: l.reviewCount,
    startingPricePaise: 29900,
    reportTurnaroundHours: l.reportTurnaroundHours,
    homeCollection: true,
    nextSlotLabel: 'Morning slots available',
    operatingHours: '6:30 AM – 9:30 PM',
    description: `${l.name} — ${l.branchArea}, ${l.city}`,
    coverImageUrl: partnerLabImg,
  };
}

function mapBooking(b: BackendBooking): CustomerBooking {
  return {
    id: b._id,
    bookingNumber: b.bookingNumber,
    status: b.status,
    paymentStatus: b.paymentStatus,
    createdAt: b.createdAt,
    appointmentDate: b.appointmentDate,
    appointmentSlot: b.appointmentSlot,
    patientName: b.patientName,
    labName: b.laboratoryName,
    addressLabel: b.addressSummary,
    locality: [b.city, b.state, b.pincode]
      .filter((part) => part && !b.addressSummary?.toLowerCase().includes(part.toLowerCase()))
      .join(', '),
    packageName: b.packageSnapshot?.name,
    items: b.testsSummary.map((name) => ({ name, pricePaise: b.totalPaise })),
    totalPaise: b.totalPaise,
    collectionMethod: b.collectionMethod,
    updatedAt: b.updatedAt,
    statusHistory: b.statusHistory?.map(({ to, timestamp }) => ({ to, timestamp })),
    requiresCollectionOtp: b.requiresCollectionOtp,
    notifications:b.notifications,
    reportIds:b.reportIds,
    testingCompletedAt:b.testingCompletedAt,
    agentName: b.assignedAgentName,
    agentLocation: b.agentLocation,
    samples: b.samples,
    pickupOtpVerifiedAt: b.pickupOtpVerifiedAt,
    dropoffOtpVerifiedAt: b.dropoffOtpVerifiedAt,
    smsLifecycle: b.smsLifecycle,
  };
}

export const marketplaceService = {
  async checkBackendHealth(): Promise<{ status: string }> {
    return customerApiClient.get<{ status: string }>('/health');
  },

  async getCategories(type?: CategoryType): Promise<HealthCategory[]> {
    const qs = type ? `?type=${encodeURIComponent(type)}` : '';
    const rows = await customerApiClient.get<BackendCategory[]>(`/catalog/categories${qs}`);
    return rows.map((c) => ({
      id: c._id,
      slug: c.slug,
      name: c.name,
      shortDescription: c.shortDescription,
      description: c.description,
      iconName: CATEGORY_ICONS[c.slug] ?? 'Activity',
      testCount: c.testCount ?? 1,
      displayOrder: c.displayOrder,
      categoryType: c.categoryType,
      illustrationKey: c.illustrationKey,
      featuredTestName: c.featuredTestName,
      ageRangeLabel: c.ageRangeLabel,
    }));
  },

  async getDiseaseCategories(): Promise<HealthCategory[]> {
    const rows = await customerApiClient.get<BackendCategory[]>('/catalog/health-categories');
    return rows.map((c) => ({
      id: c._id,
      slug: c.slug,
      name: c.name,
      shortDescription: c.shortDescription,
      description: c.description,
      iconName: CATEGORY_ICONS[c.slug] ?? 'Activity',
      testCount: c.testCount ?? 0,
      displayOrder: c.displayOrder,
      categoryType: c.categoryType,
      illustrationKey: c.illustrationKey,
    }));
  },

  async getDiseaseCategoryBySlug(
    slug: string,
    params?: { city?: string; pincode?: string },
  ): Promise<{ category: HealthCategory; tests: DiagnosticTest[] }> {
    const qs = new URLSearchParams();
    if (params?.city) qs.set('city', params.city);
    if (params?.pincode) qs.set('pincode', params.pincode);
    const queryStr = qs.toString() ? `?${qs.toString()}` : '';
    const res = await customerApiClient.get<{
      category: BackendCategory;
      tests: BackendTest[];
    }>(`/catalog/health-categories/${encodeURIComponent(slug)}${queryStr}`);
    return {
      category: {
        id: res.category._id,
        slug: res.category.slug,
        name: res.category.name,
        shortDescription: res.category.shortDescription,
        description: res.category.description,
        iconName: CATEGORY_ICONS[res.category.slug] ?? 'Activity',
        testCount: res.category.testCount ?? res.tests.length,
        displayOrder: res.category.displayOrder,
        categoryType: res.category.categoryType,
        illustrationKey: res.category.illustrationKey,
      },
      tests: res.tests.map(mapTest),
    };
  },

  async createCallback(payload: CallbackRequestPayload): Promise<CallbackRequestResponse> {
    return customerApiClient.post<CallbackRequestResponse>('/customer/callbacks', payload);
  },

  async getPublicReviews(): Promise<CustomerReviewsResponse> {
    return customerApiClient.get<CustomerReviewsResponse>('/customer/reviews');
  },

  async getTests(params?: {
    category?: string;
    q?: string;
    labId?: string;
  }): Promise<DiagnosticTest[]> {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.q) qs.set('q', params.q);
    const rows = await customerApiClient.get<BackendTest[]>(`/catalog/tests?${qs.toString()}`);
    return rows.map(mapTest);
  },

  async getTestBySlug(
    slug: string,
    location?: { city?: string; pincode?: string },
  ): Promise<DiagnosticTest | undefined> {
    const qs = new URLSearchParams();
    if (location?.city) qs.set('city', location.city);
    if (location?.pincode) qs.set('pincode', location.pincode);
    const queryStr = qs.toString() ? `?${qs.toString()}` : '';
    const row = await customerApiClient.get<BackendTest>(
      `/catalog/tests/${encodeURIComponent(slug)}${queryStr}`,
    );
    return mapTest(row);
  },

  async searchCatalog(q: string, city?: string) {
    const qs = new URLSearchParams({ q });
    if (city) qs.set('city', city);
    const res = await customerApiClient.get<{
      categories: BackendCategory[];
      tests: BackendTest[];
      packages: BackendPackage[];
      labs: BackendLab[];
    }>(`/catalog/search?${qs.toString()}`);
    return {
      categories: res.categories.map((c) => ({
        id: c._id,
        slug: c.slug,
        name: c.name,
        shortDescription: c.shortDescription,
        description: c.description,
        iconName: CATEGORY_ICONS[c.slug] ?? 'Activity',
        testCount: c.testCount ?? 0,
        illustrationKey: c.illustrationKey,
      })),
      tests: res.tests.map(mapTest),
      packages: res.packages.map(mapPackage),
      labs: res.labs.map(mapLab),
    };
  },

  async getPackages(params?: {
    category?: string;
    audience?: string;
    sort?: PackageSortOption;
    q?: string;
    city?: string;
    pincode?: string;
  }): Promise<HealthPackage[]> {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.audience) qs.set('audience', params.audience);
    if (params?.sort) qs.set('sort', params.sort);
    if (params?.q) qs.set('q', params.q);
    if (params?.city) qs.set('city', params.city);
    if (params?.pincode) qs.set('pincode', params.pincode);
    const rows = await customerApiClient.get<BackendPackage[]>(
      `/catalog/packages?${qs.toString()}`,
    );
    return rows.map(mapPackage);
  },

  async getPackageDiscovery(params?: {
    category?: string;
    audience?: string;
    sort?: PackageSortOption;
    q?: string;
    city?: string;
    pincode?: string;
  }): Promise<PackageDiscoveryResponse> {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.audience) qs.set('audience', params.audience);
    if (params?.sort) qs.set('sort', params.sort);
    if (params?.q) qs.set('q', params.q);
    if (params?.city) qs.set('city', params.city);
    if (params?.pincode) qs.set('pincode', params.pincode);
    const res = await customerApiClient.get<{
      packages: BackendPackage[];
      totalCount: number;
      allLocationTotal: number;
      filterTabs: Array<{ slug: string; label: string; count: number }>;
      appliedSort: PackageSortOption;
      location: { city: string | null; pincode: string | null };
      rankingConfig: { mostBookedVisible: boolean; bestValueVisible: boolean };
    }>(`/catalog/packages/discovery?${qs.toString()}`);
    return {
      ...res,
      packages: res.packages.map(mapPackage),
    };
  },

  async getPackageBySlug(
    slug: string,
    location?: { city?: string; pincode?: string },
  ): Promise<HealthPackage | undefined> {
    const qs = new URLSearchParams();
    if (location?.city) qs.set('city', location.city);
    if (location?.pincode) qs.set('pincode', location.pincode);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const row = await customerApiClient.get<BackendPackage>(
      `/catalog/packages/${encodeURIComponent(slug)}${suffix}`,
    );
    return mapPackage(row);
  },

  async getSupportConfig(): Promise<{
    supportPhone: string;
    supportWhatsapp: string;
    supportEmail?: string;
    showDoctorReviewerSection?: boolean;
  }> {
    return customerApiClient.get('/catalog/support-config');
  },

  async getPackageCityPrices(
    slug: string,
  ): Promise<Array<{ city: string; state: string; pricePaise: number; available: boolean }>> {
    return customerApiClient.get(`/catalog/packages/${encodeURIComponent(slug)}/city-prices`);
  },

  async getPackageTests(slug: string): Promise<NonNullable<HealthPackage['includedTestDetails']>> {
    return customerApiClient.get(`/catalog/packages/${encodeURIComponent(slug)}/tests`);
  },

  async getLabs(params?: { city?: string; pincode?: string; q?: string }): Promise<PartnerLab[]> {
    const qs = new URLSearchParams();
    if (params?.city) qs.set('city', params.city);
    if (params?.pincode) qs.set('pincode', params.pincode);
    if (params?.q) qs.set('q', params.q);
    const rows = await customerApiClient.get<BackendLab[]>(`/catalog/labs?${qs.toString()}`);
    return rows.map(mapLab);
  },

  async getLabBySlug(slug: string): Promise<PartnerLab | undefined> {
    const row = await customerApiClient.get<BackendLab>(
      `/catalog/labs/${encodeURIComponent(slug)}`,
    );
    return mapLab(row);
  },

  async getComparisonRows(): Promise<LabComparisonRow[]> {
    const labs = await this.getLabs();
    return labs.map((lab) => ({
      labId: lab.id,
      labName: lab.name,
      branchArea: lab.branchArea,
      accreditations: lab.accreditations,
      pricePaise: lab.startingPricePaise,
      parameterCount: 24,
      methodologyNote: 'Automated Analyzer',
      clinicallyEquivalent: true,
      reportTurnaroundHours: lab.reportTurnaroundHours,
      nextSlotLabel: lab.nextSlotLabel,
      rating: lab.rating,
    }));
  },

  async getOffers(): Promise<CouponOffer[]> {
    const rows = await customerApiClient.get<
      Array<{
        _id: string;
        code: string;
        discountType: string;
        value: number;
        minOrderPaise: number;
      }>
    >('/catalog/offers');
    return rows.map((c) => ({
      id: c._id,
      code: c.code,
      title: `${c.discountType === 'PERCENT' ? `${c.value}%` : `₹${Math.round(c.value / 100)}`} off with ${c.code}`,
      description: 'Active marketplace coupon from MongoDB.',
      discountLabel:
        c.discountType === 'PERCENT' ? `${c.value}% OFF` : `₹${Math.round(c.value / 100)} OFF`,
      minOrderPaise: c.minOrderPaise,
      validUntil: '2026-12-31',
      terms: 'Validated at checkout on the backend.',
    }));
  },

  async createBooking(payload: {
    customerName: string;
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
    packageId?: string;
    memberCount?: 1 | 2;
  }): Promise<CustomerBooking> {
    const created = await customerApiClient.post<BackendBooking>('/customer/bookings', payload);
    return mapBooking(created);
  },

  async requestCustomerOtp(phone: string, purpose: 'login' | 'register' = 'login', resend = false): Promise<{
    expiresInSeconds: number;
    resendInSeconds: number;
  }> {
    return customerApiClient.post(resend ? '/auth/resend-otp' : '/auth/send-otp', { phone, purpose });
  },

  async sendUnifiedLoginOtp(identifier: string): Promise<{
    maskedPhone?: string;
    expiresInSeconds?: number;
    resendInSeconds?: number;
  }> {
    return customerApiClient.post('/auth/otp-login/send', { identifier });
  },

  async verifyUnifiedLoginOtp(payload: {
    identifier: string;
    code: string;
    rememberMe: boolean;
  }): Promise<{ user: AuthUserSummary; accessToken: string }> {
    return customerApiClient.post('/auth/otp-login/verify', payload);
  },

  async verifyCustomerOtp(
    phone: string,
    code: string,
  ): Promise<{ customer: CustomerProfile; accessToken?: string }> {
    const result = await customerApiClient.post<{
      customer: CustomerProfile;
      accessToken?: string;
    }>('/auth/verify-otp', { phone, code });
    useAuthStore.getState().setSession(
      {
        id: result.customer.id,
        name: result.customer.fullName || 'Customer',
        phone: result.customer.phone,
        email: result.customer.email || undefined,
      },
      result.accessToken,
    );

    // Merge any guest cart items cleanly without duplicates upon login
    const guestState = useCartStore.getState();
    if (guestState.items.length > 0) {
      try {
        const merged = await customerApiClient.post<CartEvaluatedResponse>('/customer/cart/merge', {
          items: guestState.items.map((item) => ({
            itemType: item.kind === 'package' ? 'PACKAGE' : 'TEST',
            itemId: item.id,
            memberCount: item.memberCount,
            collectionMethod: item.collectionMethod ?? 'HOME',
            city: item.city,
            pincode: item.pincode,
          })),
          couponCode: guestState.couponCode,
        });
        useCartStore.getState().replaceAllFromServer(
          merged.items.map((m) => ({
            id: m.itemId,
            itemKey: m.itemKey,
            kind: m.itemType === 'PACKAGE' ? 'package' : 'test',
            slug: m.slug,
            name: m.name,
            labId: m.laboratoryId ?? m.laboratoryName,
            labName: m.laboratoryName,
            pricePaise: m.unitPricePaise,
            mrpPaise: m.originalUnitPricePaise,
            fastingRequired: m.fastingRequired,
            preparation: m.preparation,
            memberCount: m.memberCount,
            maxMembers: m.maxMembers,
            memberPricingTiers: m.memberPricingTiers,
            patientId: m.assignedPatientIds[0] ?? 'pat-1',
            assignedPatientIds: m.assignedPatientIds,
            collectionMethod: m.collectionMethod,
          })),
          merged.summary.couponCode ?? null,
        );
      } catch {
        // Non-blocking merge
      }
    }

    return result;
  },

  async getServerCart(): Promise<CartEvaluatedResponse> {
    return customerApiClient.get('/customer/cart');
  },

  async addServerCartItem(payload: {
    itemType: 'PACKAGE' | 'TEST';
    itemId: string;
    memberCount: 1 | 2 | 3 | 4;
    assignedPatientIds?: string[];
    collectionMethod?: 'HOME' | 'LAB_VISIT';
    city?: string;
    pincode?: string;
  }): Promise<CartEvaluatedResponse> {
    return customerApiClient.post('/customer/cart/items', payload);
  },

  async updateServerCartItem(
    itemKey: string,
    payload: {
      memberCount?: 1 | 2 | 3 | 4;
      assignedPatientIds?: string[];
      collectionMethod?: 'HOME' | 'LAB_VISIT';
    },
  ): Promise<CartEvaluatedResponse> {
    return customerApiClient.patch(`/customer/cart/items/${encodeURIComponent(itemKey)}`, payload);
  },

  async removeServerCartItem(itemKey: string): Promise<CartEvaluatedResponse> {
    return customerApiClient.delete(`/customer/cart/items/${encodeURIComponent(itemKey)}`);
  },

  async validateCartCheckout(payload: {
    items?: Array<{
      itemType: 'PACKAGE' | 'TEST';
      itemId: string;
      memberCount: 1 | 2 | 3 | 4;
      assignedPatientIds?: string[];
      collectionMethod?: 'HOME' | 'LAB_VISIT';
      city?: string;
      pincode?: string;
    }>;
    couponCode?: string | null;
    city?: string;
    pincode?: string;
  }): Promise<CartEvaluatedResponse> {
    return customerApiClient.post('/customer/cart/validate-checkout', payload);
  },

  async getCollectionSlotsByPincode(
    date: string,
    pincode: string,
    laboratoryId?: string,
  ): Promise<Array<BookingSlotOption & { laboratoryName?: string }>> {
    return customerApiClient.get(
      `/customer/collection-slots?date=${encodeURIComponent(date)}&pincode=${encodeURIComponent(pincode)}` +
        (laboratoryId ? '&laboratoryId=' + encodeURIComponent(laboratoryId) : ''),
    );
  },

  async checkoutMultiOrder(payload: {
    idempotencyKey: string;
    addressId: string;
    slotId: string;
    paymentMethod: 'PAY_AT_COLLECTION' | 'ONLINE';
    cashfreeOrderId?: string;
    couponCode?: string | null;
    expectedTotalPaise?: number;
    consentAccepted: true;
    items: Array<{
      itemType: 'PACKAGE' | 'TEST';
      itemId: string;
      memberCount: 1 | 2 | 3 | 4;
      assignedPatientIds: string[];
      collectionMethod: 'HOME' | 'LAB_VISIT';
      city?: string;
      pincode?: string;
    }>;
  }): Promise<{
    order: { _id: string; orderNumber: string; totalPaise: number; bookingIds: string[] };
    bookings: Array<{ _id: string; bookingNumber: string; patientName: string; laboratoryName: string }>;
  }> {
    return customerApiClient.post('/customer/orders/checkout', payload);
  },

  async getCashfreeConfig(): Promise<{
    configured: boolean;
    enabled?: boolean;
    available?: boolean;
    env: 'sandbox' | 'production';
    apiVersion: string;
  }> {
    return customerApiClient.get('/payments/cashfree/config');
  },

  async createCashfreeOrder(payload: {
    orderRef?: string;
    amountPaise: number;
    customerPhone?: string;
    customerEmail?: string;
    customerName?: string;
  }): Promise<{
    orderId: string;
    cfOrderId?: string;
    paymentSessionId: string;
    amountRupees: number;
    currency: string;
    env: 'sandbox' | 'production';
  }> {
    return customerApiClient.post('/payments/cashfree/create-order', payload);
  },

  async getCashfreeOrderStatus(orderId: string): Promise<{
    orderId: string;
    cfOrderId?: string;
    orderStatus: string;
    paid: boolean;
    amountRupees: number;
    currency: string;
    env: 'sandbox' | 'production';
  }> {
    return customerApiClient.get(`/payments/cashfree/orders/${encodeURIComponent(orderId)}/status`);
  },

  async getCustomerProfile(): Promise<CustomerProfile> {
    const result = await customerApiClient.get<{ customer: CustomerProfile }>('/auth/customer/me');
    return result.customer;
  },

  async updateCustomerProfile(payload: {
    fullName: string;
    email?: string;
    dateOfBirth: string;
    gender: 'Male' | 'Female' | 'Other';
  }): Promise<CustomerProfile> {
    const result = await customerApiClient.patch<{ customer: CustomerProfile }>(
      '/auth/customer/me',
      payload,
    );
    return result.customer;
  },

  async logoutCustomer(): Promise<void> {
    await customerApiClient.post('/auth/logout').catch(() => customerApiClient.post('/auth/customer/logout'));
  },

  async unifiedLogin(payload: {
    identifier: string;
    password: string;
    rememberMe: boolean;
  }): Promise<{
    mfaRequired?: boolean;
    mfaToken?: string;
    maskedHint?: string;
    accessToken?: string;
    user?: AuthUserSummary;
  }> {
    return customerApiClient.post('/auth/login', payload);
  },

  async verifyUnifiedMfa(payload: {
    mfaToken: string;
    code: string;
    rememberMe: boolean;
  }): Promise<{ accessToken: string; user: AuthUserSummary }> {
    return customerApiClient.post('/auth/verify-mfa', payload);
  },

  async sendRegisterOtp(phone: string): Promise<{ message?: string; expiresInSeconds?: number }> {
    return customerApiClient.post('/auth/send-otp', { phone, purpose: 'register' });
  },

  async verifyRegisterOtp(
    phone: string,
    code: string,
  ): Promise<{ verified: boolean; verificationToken: string; expiresInSeconds: number }> {
    return customerApiClient.post('/auth/register/verify-otp', { phone, code });
  },

  async registerPatientAccount(payload: {
    code?: string;
    verificationToken?: string;
    fullName: string;
    email: string;
    phone: string;
    password: string;
    dateOfBirth?: string;
    gender?: 'Male' | 'Female' | 'Other';
  }): Promise<{ accessToken: string; user: AuthUserSummary }> {
    return customerApiClient.post('/auth/register', payload);
  },

  async forgotPassword(identifier: string): Promise<{ submitted: boolean; message: string }> {
    return customerApiClient.post('/auth/forgot-password', { identifier });
  },

  async resetPassword(payload: {
    token: string;
    newPassword: string;
  }): Promise<{ reset: boolean; message: string }> {
    return customerApiClient.post('/auth/reset-password', payload);
  },

  async acceptInvitation(payload: {
    token: string;
    fullName?: string;
    phone?: string;
    password: string;
  }): Promise<{ accessToken: string; user: AuthUserSummary }> {
    return customerApiClient.post('/auth/accept-invitation', payload);
  },

  async getUnifiedMe(): Promise<{ user: AuthUserSummary }> {
    return customerApiClient.get('/auth/me');
  },

  async switchWorkspace(
    portalScope: PortalAudience,
  ): Promise<{ accessToken: string; user: AuthUserSummary }> {
    return customerApiClient.post('/auth/switch-workspace', { portalScope });
  },

  async issuePkceCode(
    payload: { codeChallenge: string; redirectUri: string },
    bearerToken?: string | null,
  ): Promise<{ code: string; expiresInSeconds: number }> {
    return customerApiClient.post(
      '/auth/pkce/authorize',
      { ...payload, codeChallengeMethod: 'S256' },
      bearerToken ? { headers: { Authorization: `Bearer ${bearerToken}` } } : undefined,
    );
  },

  async downloadAuthorizedReport(reportId: string): Promise<Blob> {
    const token = useAuthStore.getState().accessToken;
    const res = await fetch(`${API_BASE_URL}/customer/reports/${encodeURIComponent(reportId)}/download`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!res.ok) {
      throw new Error('Unable to download diagnostic report.');
    }
    return res.blob();
  },

  async getBookingPatients(): Promise<BookingPatientRecord[]> {
    return customerApiClient.get('/customer/patients');
  },

  async createBookingPatient(payload: {
    fullName: string;
    relationship: string;
    dateOfBirth: string;
    gender: 'Male' | 'Female' | 'Other';
    phone?: string;
    consentConfirmed: true;
  }): Promise<BookingPatientRecord> {
    return customerApiClient.post('/customer/patients', payload);
  },

  async getBookingAddresses(): Promise<BookingAddressRecord[]> {
    return customerApiClient.get('/customer/addresses');
  },

  async createBookingAddress(payload: {
    label: 'Home' | 'Office' | 'Other';
    houseNumber: string;
    buildingName?: string;
    street: string;
    area: string;
    landmark?: string;
    pincode: string;
  }): Promise<BookingAddressRecord> {
    return customerApiClient.post('/customer/addresses', payload);
  },

  async createBookingDraft(packageId: string, memberCount: 1 | 2): Promise<BookingDraftData> {
    return customerApiClient.post('/customer/booking-drafts', { packageId, memberCount });
  },

  async createTestBookingDraft(testId: string, memberCount: 1 | 2): Promise<BookingDraftData> {
    return customerApiClient.post('/customer/booking-drafts', { testId, memberCount });
  },

  async getBookingDraft(draftId: string): Promise<BookingDraftData> {
    return customerApiClient.get(`/customer/booking-drafts/${encodeURIComponent(draftId)}`);
  },

  async selectBookingPatients(draftId: string, patientIds: string[]): Promise<void> {
    await customerApiClient.patch(
      `/customer/booking-drafts/${encodeURIComponent(draftId)}/patients`,
      { patientIds },
    );
  },

  async selectBookingAddress(draftId: string, addressId: string): Promise<void> {
    await customerApiClient.patch(
      `/customer/booking-drafts/${encodeURIComponent(draftId)}/address`,
      { addressId },
    );
  },

  async getBookingSlots(draftId: string, date: string): Promise<BookingSlotOption[]> {
    return customerApiClient.get(
      `/customer/booking-drafts/${encodeURIComponent(draftId)}/slots?date=${encodeURIComponent(date)}`,
    );
  },

  async reserveBookingSlot(
    draftId: string,
    slotId: string,
  ): Promise<{ slotId: string; expiresAt: string }> {
    return customerApiClient.patch(`/customer/booking-drafts/${encodeURIComponent(draftId)}/slot`, {
      slotId,
    });
  },

  async setBookingPaymentMethod(
    draftId: string,
    method: 'PAY_AT_COLLECTION' | 'ONLINE',
  ): Promise<void> {
    await customerApiClient.patch(
      `/customer/booking-drafts/${encodeURIComponent(draftId)}/payment-method`,
      { method },
    );
  },

  async acceptBookingConsent(draftId: string, accepted = true): Promise<void> {
    await customerApiClient.patch(
      `/customer/booking-drafts/${encodeURIComponent(draftId)}/consent`,
      { accepted },
    );
  },

  async confirmBookingDraft(draftId: string): Promise<CustomerBooking> {
    const result = await customerApiClient.post<{ booking: BackendBooking }>(
      `/customer/booking-drafts/${encodeURIComponent(draftId)}/confirm`,
    );
    return mapBooking(result.booking);
  },

  getAccountSummary(){
    return customerApiClient.get<{total:number;active:number;completed:number;cancelled:number;availableReports:number;pendingReports:number}>('/customer/account-summary',{cache:'no-store'});
  },
  async getBookings(): Promise<CustomerBooking[]> {
    const rows = await customerApiClient.get<BackendBooking[]>('/customer/bookings', { cache: 'no-store' });
    return rows.map(mapBooking);
  },

  async getBookingById(id: string, signal?: AbortSignal): Promise<CustomerBooking | undefined> {
    const row = await customerApiClient.get<BackendBooking>(
      `/customer/bookings/${encodeURIComponent(id)}`,
      { cache: 'no-store',signal },
    );
    return mapBooking(row);
  },

  async getReports(): Promise<MedicalReportSummary[]> {
    const rows = await customerApiClient.get<BackendReport[]>('/customer/reports');
    return rows.map((r) => ({
      id: r._id,
      bookingNumber: r.bookingNumber,
      testName: r.testName,
      patientName: r.patientReference,
      labName: r.laboratoryName,
      publishedAt: r.publishedAt ?? r.createdAt,
      status: ['PUBLISHED', 'CORRECTED'].includes(r.status) ? 'AVAILABLE' : 'PROCESSING',
      version: r.version,
      signatoryName: r.signatoryName || 'Authorized Clinical Signatory',
    }));
  },

  async getReportById(id: string): Promise<MedicalReportSummary | undefined> {
    const r = await customerApiClient.get<BackendReport>(
      `/customer/reports/${encodeURIComponent(id)}`,
    );
    return {
      id: r._id,
      bookingNumber: r.bookingNumber,
      testName: r.testName,
      patientName: r.patientReference,
      labName: r.laboratoryName,
      publishedAt: r.publishedAt ?? r.createdAt,
      status: ['PUBLISHED', 'CORRECTED'].includes(r.status) ? 'AVAILABLE' : 'PROCESSING',
      version: r.version,
      signatoryName: r.signatoryName || 'Authorized Clinical Signatory',
    };
  },

  async getPatients(): Promise<PatientProfile[]> {
    const patients = await this.getBookingPatients();
    return patients.map((patient) => ({
      id: patient._id,
      fullName: patient.fullName,
      dob: patient.dateOfBirth.slice(0, 10),
      gender: patient.gender,
      relationship:
        patient.relationship === 'Father' || patient.relationship === 'Mother'
          ? 'Parent'
          : patient.relationship === 'Son' || patient.relationship === 'Daughter'
            ? 'Child'
            : ['Self', 'Spouse'].includes(patient.relationship)
              ? (patient.relationship as 'Self' | 'Spouse')
              : 'Other',
      isMinor:
        new Date(patient.dateOfBirth).getTime() > Date.now() - 18 * 365.25 * 24 * 60 * 60 * 1000,
      authorizationStatus: patient.relationship === 'Self' ? 'OWNER' : 'AUTHORIZED',
    }));
  },

  async getAddresses(): Promise<SavedAddress[]> {
    const addresses = await this.getBookingAddresses();
    return addresses.map((address) => ({
      id: address._id,
      label: address.label === 'Office' ? 'Work' : address.label,
      line1: [address.houseNumber, address.buildingName, address.street, address.landmark]
        .filter(Boolean)
        .join(', '),
      area: address.area,
      city: address.city,
      pincode: address.pincode,
      isDefault: address.isDefault,
      serviceable: address.serviceable,
    }));
  },

  async getNotifications(): Promise<CustomerNotification[]> {
    const {items}=await customerApiClient.get<{items:Array<{_id:string;type:string;title:string;message:string;createdAt:string;isRead:boolean}>}>('/notifications',{cache:'no-store'});
    return items.map(n=>({id:n._id,title:n.title,message:n.message,read:n.isRead,
      timestamp:new Date(n.createdAt).toLocaleString('en-IN'),
      category:n.type.includes('REPORT')?'Report Availability':n.type.includes('COLLECTION')?'Collection Updates':n.type.includes('PAYMENT')?'Payments':'Bookings'}));
  },

  getPaymentHistory(page:number){
    return customerApiClient.get<{total:number;items:Array<{_id:string;bookingId?:{bookingNumber:string}|null;createdAt:string;amountPaise:number;status:string;method:string}>}>('/customer/payment-history?page='+page,{cache:'no-store'});
  },

  async getSupportTickets(): Promise<SupportTicket[]> {
    return customerApiClient.get<SupportTicket[]>('/customer/tickets');
  },

  async createPatient(payload: {
    fullName: string;
    relationship:
      | 'Spouse'
      | 'Father'
      | 'Mother'
      | 'Son'
      | 'Daughter'
      | 'Brother'
      | 'Sister'
      | 'Grandfather'
      | 'Grandmother'
      | 'Other';
    dateOfBirth: string;
    gender: 'Male' | 'Female' | 'Other';
    phone?: string;
    consentConfirmed: true;
  }) {
    return customerApiClient.post('/customer/patients', payload);
  },

  async updatePatient(
    id: string,
    payload: {
      fullName?: string;
      relationship?:
        | 'Self'
        | 'Spouse'
        | 'Father'
        | 'Mother'
        | 'Son'
        | 'Daughter'
        | 'Brother'
        | 'Sister'
        | 'Grandfather'
        | 'Grandmother'
        | 'Other';
      dateOfBirth?: string;
      gender?: 'Male' | 'Female' | 'Other';
      phone?: string;
    },
  ) {
    return customerApiClient.patch(`/customer/patients/${encodeURIComponent(id)}`, payload);
  },

  async createAddress(payload: {
    label: 'Home' | 'Office' | 'Other';
    houseNumber: string;
    buildingName?: string;
    street: string;
    area: string;
    landmark?: string;
    pincode: string;
  }) {
    return customerApiClient.post('/customer/addresses', payload);
  },

  async updateAddress(
    id: string,
    payload: {
      label?: 'Home' | 'Office' | 'Other';
      houseNumber?: string;
      buildingName?: string;
      street?: string;
      area?: string;
      landmark?: string;
      pincode?: string;
    },
  ) {
    return customerApiClient.patch(`/customer/addresses/${encodeURIComponent(id)}`, payload);
  },

  async deleteAddress(id: string) {
    return customerApiClient.delete(`/customer/addresses/${encodeURIComponent(id)}`);
  },

  async submitCustomerReview(payload: {
    bookingId: string;
    displayName: string;
    rating: number;
    comment: string;
    reviewTarget: 'PLATFORM' | 'COLLECTION' | 'LABORATORY';
    consentToPublicDisplay: boolean;
  }) {
    return customerApiClient.post('/customer/reviews', payload);
  },

  async submitCustomerEnquiry(payload: {
    fullName: string;
    email: string;
    mobile: string;
    city: string;
    enquiryType: string;
    subject: string;
    message: string;
  }): Promise<{ referenceNumber: string; status: string }> {
    return customerApiClient.post('/website/contact', payload);
  },
};
