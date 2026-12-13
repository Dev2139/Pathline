import { createApiClient } from '@pathline/api-client';
import { PORTAL_AUDIENCES } from '@pathline/shared-types';
import type {
  CallbackRequestPayload,
  CallbackRequestResponse,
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
  PartnerLab,
  PatientProfile,
  SavedAddress,
  SupportTicket,
} from '../types/marketplace';
import partnerLabImg from '../assets/illustrations/packages/package-shield.jpg';
import wellnessImg from '../assets/illustrations/life-stages/lifestage-wellness.jpg';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://pathlinebackend.vercel.app/api/v1';

export const customerApiClient = createApiClient({
  baseUrl: API_BASE_URL,
  portal: PORTAL_AUDIENCES.CUSTOMER,
});

interface BackendCategory {
  _id: string;
  slug: string;
  name: string;
  description: string;
  categoryType?: CategoryType;
  illustrationKey?: string;
  featuredTestName?: string;
  ageRangeLabel?: string;
}

interface BackendTest {
  _id: string;
  code: string;
  slug: string;
  name: string;
  categorySlug: string;
  sampleType: string;
  parameterCount: number;
  fastingRequired: boolean;
  preparation: string;
  reportTurnaroundHours: number;
  mrpPaise: number;
  pricePaise: number;
  laboratoryName: string;
}

interface BackendPackage {
  _id: string;
  slug: string;
  name: string;
  categorySlug: string;
  parameterCount: number;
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
  shortDescription?: string;
  description?: string;
  includedTests?: Array<{
    id: string; name: string; code: string; description?: string; sampleType?: string;
    fastingRequired?: boolean; preparation?: string; reportTurnaroundHours?: number;
    parameterCount: number; parameters: string[];
  }>;
  minimumAge?: number;
  maximumAge?: number;
  genderEligibility?: string;
  featured?: boolean;
  incompleteCatalogue?: boolean;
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
  _id: string;
  bookingNumber: string;
  status: CustomerBooking['status'];
  createdAt: string;
  appointmentDate: string;
  appointmentSlot: string;
  patientName: string;
  laboratoryName: string;
  addressSummary: string;
  testsSummary: string[];
  totalPaise: number;
  assignedAgentName?: string;
}

interface BackendReport {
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

function mapTest(t: BackendTest): DiagnosticTest {
  return {
    id: t._id,
    slug: t.slug,
    name: t.name,
    shortName: t.code,
    categorySlug: t.categorySlug,
    sampleType: t.sampleType,
    parameterCount: t.parameterCount,
    parameters: [t.sampleType],
    fastingRequired: t.fastingRequired,
    preparation: t.preparation,
    reportTurnaroundHours: t.reportTurnaroundHours,
    homeCollection: true,
    mrpPaise: t.mrpPaise,
    pricePaise: t.pricePaise,
    labId: t.laboratoryName,
    labName: t.laboratoryName,
    description: `${t.name} (${t.code}) processed by ${t.laboratoryName}.`,
    faqs: [],
  };
}

function mapPackage(p: BackendPackage): HealthPackage {
  return {
    id: p._id,
    slug: p.slug,
    name: p.name,
    categorySlug: p.categorySlug,
    shortDescription: p.includedTestNames?.join(', ') || p.includedTests?.map((test) => test.name).join(', ') || '',
    parameterCount: p.parameterCount,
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
    shortDescriptionDetail: p.shortDescription,
    description: p.description,
    minimumAge: p.minimumAge,
    maximumAge: p.maximumAge,
    genderEligibility: p.genderEligibility,
    featured: p.featured,
    incompleteCatalogue: p.incompleteCatalogue,
    mrpPaise: p.mrpPaise,
    pricePaise: p.pricePaise,
    labId: p.laboratoryName,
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
    createdAt: b.createdAt,
    appointmentDate: b.appointmentDate,
    appointmentSlot: b.appointmentSlot,
    patientName: b.patientName,
    labName: b.laboratoryName,
    addressLabel: b.addressSummary,
    items: b.testsSummary.map((name) => ({ name, pricePaise: b.totalPaise })),
    totalPaise: b.totalPaise,
    agentName: b.assignedAgentName,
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
      description: c.description,
      iconName: CATEGORY_ICONS[c.slug] ?? 'Activity',
      testCount: 1,
      categoryType: c.categoryType,
      illustrationKey: c.illustrationKey,
      featuredTestName: c.featuredTestName,
      ageRangeLabel: c.ageRangeLabel,
    }));
  },

  async createCallback(payload: CallbackRequestPayload): Promise<CallbackRequestResponse> {
    return customerApiClient.post<CallbackRequestResponse>('/customer/callbacks', payload);
  },

  async getPublicReviews(): Promise<CustomerReviewsResponse> {
    return customerApiClient.get<CustomerReviewsResponse>('/customer/reviews');
  },

  async getTests(params?: { category?: string; q?: string; labId?: string }): Promise<DiagnosticTest[]> {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.q) qs.set('q', params.q);
    const rows = await customerApiClient.get<BackendTest[]>(`/catalog/tests?${qs.toString()}`);
    return rows.map(mapTest);
  },

  async getTestBySlug(slug: string): Promise<DiagnosticTest | undefined> {
    const row = await customerApiClient.get<BackendTest>(`/catalog/tests/${encodeURIComponent(slug)}`);
    return mapTest(row);
  },

  async getPackages(params?: { category?: string; q?: string; city?: string; pincode?: string }): Promise<HealthPackage[]> {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.q) qs.set('q', params.q);
    if (params?.city) qs.set('city', params.city);
    if (params?.pincode) qs.set('pincode', params.pincode);
    const rows = await customerApiClient.get<BackendPackage[]>(`/catalog/packages?${qs.toString()}`);
    return rows.map(mapPackage);
  },

  async getPackageBySlug(slug: string): Promise<HealthPackage | undefined> {
    const row = await customerApiClient.get<BackendPackage>(
      `/catalog/packages/${encodeURIComponent(slug)}`,
    );
    return mapPackage(row);
  },

  async getPackageCityPrices(slug: string): Promise<Array<{ city: string; state: string; pricePaise: number; available: boolean }>> {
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
    const row = await customerApiClient.get<BackendLab>(`/catalog/labs/${encodeURIComponent(slug)}`);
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
      Array<{ _id: string; code: string; discountType: string; value: number; minOrderPaise: number }>
    >('/catalog/offers');
    return rows.map((c) => ({
      id: c._id,
      code: c.code,
      title: `${c.discountType === 'PERCENT' ? `${c.value}%` : `₹${Math.round(c.value / 100)}`} off with ${c.code}`,
      description: 'Active marketplace coupon from MongoDB.',
      discountLabel: c.discountType === 'PERCENT' ? `${c.value}% OFF` : `₹${Math.round(c.value / 100)} OFF`,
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

  async getBookings(): Promise<CustomerBooking[]> {
    const rows = await customerApiClient.get<BackendBooking[]>('/customer/bookings');
    return rows.map(mapBooking);
  },

  async getBookingById(id: string): Promise<CustomerBooking | undefined> {
    const row = await customerApiClient.get<BackendBooking>(
      `/customer/bookings/${encodeURIComponent(id)}`,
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
      status: r.status === 'PUBLISHED' ? 'AVAILABLE' : 'PROCESSING',
      version: r.version,
      signatoryName: 'Authorized Clinical Signatory',
    }));
  },

  async getReportById(id: string): Promise<MedicalReportSummary | undefined> {
    const r = await customerApiClient.get<BackendReport>(`/customer/reports/${encodeURIComponent(id)}`);
    return {
      id: r._id,
      bookingNumber: r.bookingNumber,
      testName: r.testName,
      patientName: r.patientReference,
      labName: r.laboratoryName,
      publishedAt: r.publishedAt ?? r.createdAt,
      status: r.status === 'PUBLISHED' ? 'AVAILABLE' : 'PROCESSING',
      version: r.version,
      signatoryName: 'Authorized Clinical Signatory',
    };
  },

  async getPatients(): Promise<PatientProfile[]> {
    return [
      {
        id: 'pat-self',
        fullName: 'Primary Account Holder',
        dob: '1992-01-01',
        gender: 'Other',
        relationship: 'Self',
        isMinor: false,
        authorizationStatus: 'OWNER',
      },
    ];
  },

  async getAddresses(): Promise<SavedAddress[]> {
    return [
      {
        id: 'addr-1',
        label: 'Home',
        line1: 'Satellite Road',
        area: 'Satellite',
        city: 'Ahmedabad',
        pincode: '380015',
        isDefault: true,
        serviceable: true,
      },
    ];
  },

  async getNotifications(): Promise<CustomerNotification[]> {
    return [];
  },

  async getSupportTickets(): Promise<SupportTicket[]> {
    return customerApiClient.get<SupportTicket[]>('/customer/tickets');
  },
};
