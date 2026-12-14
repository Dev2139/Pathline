import { createApiClient } from '@pathline/api-client';
import { PORTAL_AUDIENCES } from '@pathline/shared-types';
import { useAdminAuthStore, type AdminUser } from '../stores/adminAuthStore';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://pathlinebackend.vercel.app/api/v1';

export const adminClient = createApiClient({
  baseUrl: BASE_URL,
  portal: PORTAL_AUDIENCES.ADMIN,
  getAccessToken: () => useAdminAuthStore.getState().accessToken,
});

function regionQueryString(): string {
  const { selectedStateFilter, selectedCityFilter } = useAdminAuthStore.getState();
  const qs = new URLSearchParams();
  if (selectedStateFilter && selectedStateFilter !== 'ALL') qs.set('state', selectedStateFilter);
  if (selectedCityFilter && selectedCityFilter !== 'ALL') qs.set('city', selectedCityFilter);
  const str = qs.toString();
  return str ? `?${str}` : '';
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

export const adminApi = {
  login: (email: string, password: string) =>
    adminClient.post<{ mfaRequired: boolean; mfaToken?: string; accessToken?: string; user?: AdminUser }>(
      '/auth/admin/login',
      { email, password },
    ),
  verifyMfa: (mfaToken: string, code: string) =>
    adminClient.post<{ accessToken: string; user: AdminUser }>('/auth/admin/verify-mfa', {
      mfaToken,
      code,
    }),
  getDashboard: () => adminClient.get<AdminDashboardData>(`/admin/dashboard${regionQueryString()}`),
  getSlaBreaches: () => adminClient.get<SlaBreachRecord[]>(`/admin/sla-breaches${regionQueryString()}`),
  getMatchingPhlebotomists: (bookingId: string) =>
    adminClient.get<MatchingPhlebotomist[]>(
      `/admin/matching-phlebotomists?bookingId=${encodeURIComponent(bookingId)}`,
    ),
  getLabPerformance: () =>
    adminClient.get<LabPerformanceRow[]>(`/admin/lab-performance${regionQueryString()}`),
  getBookings: (params?: { status?: string; q?: string }) => {
    const { selectedStateFilter, selectedCityFilter } = useAdminAuthStore.getState();
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.q) qs.set('q', params.q);
    if (selectedStateFilter !== 'ALL') qs.set('state', selectedStateFilter);
    if (selectedCityFilter !== 'ALL') qs.set('city', selectedCityFilter);
    return adminClient.get<BookingRecord[]>(`/admin/bookings?${qs.toString()}`);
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
  }) => adminClient.post<BookingRecord>('/admin/bookings/manual', payload),
  assignAgent: (bookingId: string, agentId: string, allowReassign = false) =>
    adminClient.post<BookingRecord>(`/admin/bookings/${bookingId}/assign`, {
      agentId,
      allowReassign,
    }),
  transitionBooking: (bookingId: string, nextStatus: string, reason?: string) =>
    adminClient.post<BookingRecord>(`/admin/bookings/${bookingId}/transition`, {
      nextStatus,
      reason,
    }),
  getLabs: () => adminClient.get<LabRecord[]>(`/admin/laboratories${regionQueryString()}`),
  getAgents: () => adminClient.get<AgentRecord[]>(`/admin/agents${regionQueryString()}`),
  getAreaRequests: () =>
    adminClient.get<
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
    adminClient.post(`/admin/area-requests/${id}/review`, { decision, note }),
  getEscalations: () =>
    adminClient.get<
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
  }) => adminClient.post('/admin/escalations', payload),
  getPricingSlabs: () =>
    adminClient.get<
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
    adminClient.get<
      Array<{ _id: string; title: string; category: string; summary: string; steps: string[] }>
    >('/admin/troubleshooting'),
  getRewards: () =>
    adminClient.get<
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
  getSamples: () => adminClient.get<SampleRecord[]>('/admin/samples'),
  getReports: () => adminClient.get<ReportMetadataRecord[]>('/admin/reports'),
  getTests: () => adminClient.get<TestRecord[]>('/admin/catalogue/tests'),
  getCategories: () =>
    adminClient.get<Array<{ _id: string; name: string; slug: string; categoryType?: string }>>(
      '/admin/catalogue/categories',
    ),
  createTest: (payload: {
    code: string;
    name: string;
    categorySlug: string;
    sampleType: string;
    parameterCount: number;
    mrpPaise: number;
    pricePaise: number;
    laboratoryName: string;
  }) => adminClient.post<TestRecord>('/admin/catalogue/tests', payload),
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
  ) => adminClient.patch<TestRecord>(`/admin/catalogue/tests/${id}`, payload),
  getTransactions: () =>
    adminClient.get<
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
    adminClient.get<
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
    adminClient.get<{
      bookings: Array<{ _id: string; bookingNumber: string; customerName: string; status: string }>;
      labs: Array<{ _id: string; name: string; city: string }>;
      tests: Array<{ _id: string; code: string; name: string }>;
    }>(`/admin/global-search?q=${encodeURIComponent(q)}`),
};
