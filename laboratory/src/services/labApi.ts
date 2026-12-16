import { createApiClient } from '@pathline/api-client';
import { PORTAL_AUDIENCES } from '@pathline/shared-types';
import { useLabAuthStore, type LabStaff } from '../stores/labAuthStore';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://pathlinebackend.vercel.app/api/v1';

export const labClient = createApiClient({
  baseUrl: BASE_URL,
  portal: PORTAL_AUDIENCES.LABORATORY,
  getAccessToken: () => useLabAuthStore.getState().token,
});

export interface LabParameterRecord {
  name: string;
  unit?: string;
  referenceRange?: string;
  referenceRangeNote?: string;
  method?: string;
  methodology?: string;
  description?: string;
  clinicalSignificance?: string;
  displayOrder?: number;
  isActive?: boolean;
}

export interface LabFaqRecord {
  question: string;
  answer: string;
  displayOrder?: number;
  isActive?: boolean;
}

export interface LabMedicalContentBlock {
  blockId?: string;
  sectionKey: string;
  heading: string;
  contentType:
    | 'PARAGRAPH'
    | 'RICH_TEXT'
    | 'NUMBERED_LIST'
    | 'BULLET_LIST'
    | 'TABLE'
    | 'INFO_NOTE'
    | 'WARNING_NOTE';
  content: string;
  items?: string[];
  displayOrder?: number;
  visibility?: boolean;
}

export interface LabTestRecord {
  _id: string;
  code: string;
  name: string;
  slug?: string;
  shortName?: string;
  aliases?: string[];
  category?: string;
  categorySlug?: string;
  categorySlugs?: string[];
  sampleType?: string;
  turnaroundHours?: number;
  reportTurnaroundHours?: number;
  fastingRequired?: boolean;
  fastingHours?: number;
  preparation?: string;
  pricePaise: number;
  mrpPaise?: number;
  shortDescription?: string;
  description?: string;
  aboutTest?: string;
  clinicalPurpose?: string;
  indications?: string[];
  whatItMeasures?: string;
  generalResultInformation?: string;
  limitations?: string;
  homeCollectionAvailable?: boolean;
  labVisitAvailable?: boolean;
  parameterCount?: number;
  parameters?: LabParameterRecord[];
  faqs?: LabFaqRecord[];
  isActive?: boolean;
}

export interface LabPackageRecord {
  _id: string;
  name: string;
  slug?: string;
  shortName?: string;
  aliases?: string[];
  category?: string;
  categorySlug?: string;
  parameterCount: number;
  testCount?: number;
  includedTestIds?: string[];
  testsIncluded?: string[];
  reportTurnaroundHours?: number;
  turnaroundHours?: number;
  fastingRequired?: boolean;
  fastingHours?: number;
  preparation?: string;
  recommendedPatientGroup?: string;
  twoMemberPricePaise?: number;
  collectionChargesPaise?: number;
  homeCollection?: boolean;
  labVisitAvailable?: boolean;
  pricePaise: number;
  mrpPaise?: number;
  shortDescription?: string;
  description?: string;
  medicalContentBlocks?: LabMedicalContentBlock[];
  faqs?: LabFaqRecord[];
  isActive?: boolean;
}

export interface MasterTestOption {
  _id: string;
  code: string;
  name: string;
  slug?: string;
  shortName?: string;
  sampleType?: string;
  parameterCount?: number;
  parameters?: LabParameterRecord[];
  categorySlug?: string;
  pricePaise: number;
  mrpPaise?: number;
}

export interface DiseaseCategoryOption {
  _id: string;
  name: string;
  slug: string;
  categoryType?: string;
  displayOrder?: number;
}

export const labApi = {
  login: (email: string, password: string) =>
    labClient.post<{ accessToken: string; staff: LabStaff }>('/laboratory/auth/login', {
      email,
      password,
    }),
  getDashboard: () =>
    labClient.get<{
      laboratoryName: string;
      kpis: {
        incomingBookings: number;
        pendingSamples: number;
        processingSamples: number;
        pendingReports: number;
        publishedReports: number;
      };
    }>('/laboratory/dashboard'),
  getBookings: () =>
    labClient.get<
      Array<{
        _id: string;
        bookingNumber: string;
        patientName: string;
        testsSummary: string[];
        appointmentDate: string;
        appointmentSlot: string;
        status: string;
      }>
    >('/laboratory/bookings'),
  getSamples: () =>
    labClient.get<
      Array<{
        _id: string;
        sampleCode: string;
        bookingNumber: string;
        sampleType: string;
        currentCustodyHolder: string;
        status: string;
      }>
    >('/laboratory/samples'),
  sampleAction: (id: string, action: 'RECEIVE' | 'ACCEPT' | 'REJECT', reason?: string) =>
    labClient.post(`/laboratory/samples/${id}/action`, { action, reason }),
  getReports: () =>
    labClient.get<
      Array<{
        _id: string;
        reportNumber: string;
        bookingNumber: string;
        testName: string;
        status: string;
        version: number;
      }>
    >('/laboratory/reports'),
  publishReport: (id: string) => labClient.post(`/laboratory/reports/${id}/publish`),
  uploadReportFile: (
    id: string,
    payload: {
      fileName: string;
      mimeType: 'application/pdf' | 'text/plain';
      contentBase64: string;
      notes?: string;
      isCorrection?: boolean;
    },
  ) => labClient.post(`/laboratory/reports/${id}/upload`, payload),
  downloadReportBlob: async (id: string): Promise<Blob> => {
    const token = useLabAuthStore.getState().token;
    const res = await fetch(`${BASE_URL}/laboratory/reports/${encodeURIComponent(id)}/download`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!res.ok) throw new Error('Report PDF not available yet.');
    return res.blob();
  },
  getCatalogue: () =>
    labClient.get<{
      tests: LabTestRecord[];
      packages: LabPackageRecord[];
      masterTests?: MasterTestOption[];
      diseaseCategories?: DiseaseCategoryOption[];
    }>('/laboratory/catalogue'),
  createTest: (payload: Record<string, unknown>) =>
    labClient.post<LabTestRecord>('/laboratory/catalogue/tests', payload),
  updateTest: (id: string, payload: Record<string, unknown>) =>
    labClient.patch<LabTestRecord>(`/laboratory/catalogue/tests/${id}`, payload),
  deleteTest: (id: string) => labClient.delete(`/laboratory/catalogue/tests/${id}`),
  createPackage: (payload: Record<string, unknown>) =>
    labClient.post<LabPackageRecord>('/laboratory/catalogue/packages', payload),
  updatePackage: (id: string, payload: Record<string, unknown>) =>
    labClient.patch<LabPackageRecord>(`/laboratory/catalogue/packages/${id}`, payload),
  getSettlements: () =>
    labClient.get<
      Array<{
        _id: string;
        settlementRef: string;
        periodLabel: string;
        netPayablePaise: number;
        status: string;
      }>
    >('/laboratory/settlements'),
  getOverview: (params?: { preset?: string; from?: string; to?: string; granularity?: 'daily' | 'weekly' | 'monthly' }) => {
    const qs = new URLSearchParams();
    if (params?.preset) qs.set('preset', params.preset);
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    if (params?.granularity) qs.set('granularity', params.granularity);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return labClient.get<LabOverviewResponse>(`/laboratory/overview${suffix}`);
  },
  getWorklist: (params?: { tab?: string; q?: string; department?: string; priority?: string; page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.tab) qs.set('tab', params.tab);
    if (params?.q) qs.set('q', params.q);
    if (params?.department && params.department !== 'ALL') qs.set('department', params.department);
    if (params?.priority && params.priority !== 'ALL') qs.set('priority', params.priority);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    return labClient.get<LabWorklistResponse>(`/laboratory/worklist?${qs.toString()}`);
  },
  globalSearch: (q: string) =>
    labClient.get<LabGlobalSearchResponse>(`/laboratory/global-search?q=${encodeURIComponent(q)}`),
  bookingDecision: (id: string, payload: { decision: 'ACCEPT' | 'REJECT' | 'CLARIFY'; reason?: string }) =>
    labClient.post(`/laboratory/bookings/${encodeURIComponent(id)}/decision`, payload),
  sampleCustody: (
    id: string,
    payload: {
      action: 'RECEIVE' | 'ACCEPT' | 'REJECT' | 'STORE' | 'DISPOSE';
      condition?: string;
      department?: string;
      containerType?: string;
      barcode?: string;
      storageLocation?: string;
      storageTemp?: string;
      disposalMethod?: string;
      reason?: string;
    },
  ) => labClient.post(`/laboratory/samples/${encodeURIComponent(id)}/custody`, payload),
  processingAction: (
    reportId: string,
    payload: {
      action: 'ASSIGN_TECH' | 'START' | 'COMPLETE' | 'REPEAT' | 'EXCEPTION';
      technicianName?: string;
      department?: string;
      reason?: string;
    },
  ) => labClient.post(`/laboratory/processing/${encodeURIComponent(reportId)}/action`, payload),
  submitReportResults: (
    id: string,
    payload: {
      results: LabReportParameterResult[];
      saveDraft?: boolean;
      clinicalRemarks?: string;
    },
  ) => labClient.post<LabReportDetailed>(`/laboratory/reports/${encodeURIComponent(id)}/results`, payload),
  reviewReport: (
    id: string,
    payload: {
      decision: 'APPROVE' | 'PUBLISH' | 'RETURN' | 'REPEAT';
      clinicalRemarks?: string;
      reason?: string;
      reauthPassword?: string;
    },
  ) => labClient.post<LabReportDetailed>(`/laboratory/reports/${encodeURIComponent(id)}/review`, payload),
  amendReport: (id: string, payload: { correctionReason: string; clinicalRemarks?: string }) =>
    labClient.post<LabReportDetailed>(`/laboratory/reports/${encodeURIComponent(id)}/amend`, payload),
  getReportPrintView: (id: string) =>
    labClient.get<LabPrintReportResponse>(`/laboratory/reports/${encodeURIComponent(id)}/print-view`),
  getQuality: () => labClient.get<LabQualityResponse>('/laboratory/quality'),
  createQualityIncident: (payload: Record<string, unknown>) =>
    labClient.post('/laboratory/quality/incidents', payload),
  updateQualityIncident: (id: string, payload: Record<string, unknown>) =>
    labClient.patch(`/laboratory/quality/incidents/${encodeURIComponent(id)}`, payload),
  createQcRecord: (payload: Record<string, unknown>) =>
    labClient.post('/laboratory/quality/qc-records', payload),
  acknowledgeCriticalResult: (
    reportId: string,
    payload: { recipient: string; method: string; readBackConfirmed: boolean; notes: string },
  ) => labClient.post(`/laboratory/critical-results/${encodeURIComponent(reportId)}/acknowledge`, payload),
  getSlaEscalations: () => labClient.get<LabSlaResponse>('/laboratory/sla-escalations'),
  updateSlaEscalation: (id: string, payload: { status: 'ACKNOWLEDGED' | 'IN_REVIEW' | 'RESOLVED'; reason: string }) =>
    labClient.patch(`/laboratory/sla-escalations/${encodeURIComponent(id)}`, payload),
  getAnalytics: () => labClient.get<LabAnalyticsResponse>('/laboratory/analytics'),
  getFinanceSummary: () => labClient.get<LabFinanceSummaryResponse>('/laboratory/finance/summary'),
  reportDiscrepancy: (payload: { settlementRef: string; subject: string; details: string }) =>
    labClient.post('/laboratory/finance/discrepancy', payload),
  getTeam: () => labClient.get<LabTeamMember[]>('/laboratory/team'),
  inviteTeamMember: (payload: {
    fullName: string;
    email: string;
    role: string;
    department?: string;
    password: string;
  }) => labClient.post('/laboratory/team', payload),
  updateTeamMember: (id: string, payload: { status?: 'ACTIVE' | 'SUSPENDED'; role?: string; department?: string }) =>
    labClient.patch(`/laboratory/team/${encodeURIComponent(id)}`, payload),
  getGrievances: () => labClient.get<LabGrievanceTicket[]>('/laboratory/grievances'),
  replyGrievance: (id: string, payload: { status?: 'IN_PROGRESS' | 'RESOLVED'; note: string }) =>
    labClient.post(`/laboratory/grievances/${encodeURIComponent(id)}/reply`, payload),
  getProfile: () => labClient.get<{ lab: Record<string, unknown>; staffRole: string }>('/laboratory/profile'),
  updateProfile: (payload: {
    contactEmail?: string;
    contactPhone?: string;
    operatingHours?: string;
    reportTurnaroundHours?: number;
  }) => labClient.patch('/laboratory/profile', payload),
  addBranch: (payload: Record<string, unknown>) => labClient.post('/laboratory/branches', payload),
  getSettings: () => labClient.get<{ lab: Record<string, unknown>; settings: LabSettingsRecord }>('/laboratory/settings'),
  updateSettings: (payload: Partial<LabSettingsRecord>) => labClient.patch('/laboratory/settings', payload),
  getNotifications: () =>
    labClient.get<{
      items: Array<{ _id: string; title: string; message: string; isRead: boolean; createdAt: string }>;
      unreadCount: number;
    }>('/notifications'),
  markNotificationRead: (id: string) => labClient.patch(`/notifications/${encodeURIComponent(id)}/read`),
  markAllNotificationsRead: () => labClient.patch('/notifications/read-all'),
};

export interface LabReportParameterResult {
  parameterCode?: string;
  parameterName: string;
  resultType?: 'NUMERIC' | 'QUALITATIVE' | 'TEXTUAL' | 'POSITIVE_NEGATIVE' | 'DETECTED_NOT_DETECTED';
  value: string;
  numericValue?: number;
  unit?: string;
  referenceRange?: string;
  methodology?: string;
  flag: 'NORMAL' | 'LOW' | 'HIGH' | 'ABNORMAL' | 'CRITICAL';
  remarks?: string;
  enteredBy?: string;
  enteredAt?: string;
}

export interface LabReportDetailed {
  _id: string;
  reportNumber: string;
  bookingNumber: string;
  testName: string;
  patientReference: string;
  department?: string;
  priority?: 'ROUTINE' | 'URGENT' | 'STAT';
  status: string;
  version: number;
  originalFileName?: string;
  assignedTechnicianName?: string;
  processingStartedAt?: string;
  processingCompletedAt?: string;
  repeatRequested?: boolean;
  repeatReason?: string;
  processingException?: string;
  results?: LabReportParameterResult[];
  resultsIsDraft?: boolean;
  criticalFlagsCount?: number;
  criticalAcknowledged?: boolean;
  clinicalRemarks?: string;
  returnedReason?: string;
  signatoryName?: string;
  publishedAt?: string;
  createdAt?: string;
  versions?: Array<{ version: number; status: string; notes?: string; actorName: string; timestamp: string }>;
}

export interface LabBookingDetailed {
  _id: string;
  bookingNumber: string;
  patientName: string;
  customerPhoneMasked?: string;
  city?: string;
  state?: string;
  pincode?: string;
  testsSummary: string[];
  appointmentDate: string;
  appointmentSlot: string;
  status: string;
  acceptanceStatus?: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CLARIFICATION_REQUESTED';
  acceptanceDeadline?: string;
  rejectionReason?: string;
  clarificationNote?: string;
  assignedAgentName?: string;
  totalPaise?: number;
  createdAt?: string;
}

export interface LabSampleDetailed {
  _id: string;
  sampleCode: string;
  bookingNumber: string;
  sampleType: string;
  currentCustodyHolder: string;
  status: string;
  barcode?: string;
  containerType?: string;
  condition?: string;
  department?: string;
  storageLocation?: string;
  storageTemp?: string;
  rejectionReason?: string;
  receivedAt?: string;
  disposedAt?: string;
  disposalMethod?: string;
  custodyEvents?: Array<{ eventType: string; actorName: string; actorRole: string; notes?: string; timestamp: string }>;
}

export interface LabOverviewResponse {
  meta: {
    laboratoryName: string;
    city: string;
    state: string;
    operationalStatus: string;
    verificationStatus: string;
    reportTurnaroundHours: number;
    rangeLabel: string;
    generatedAt: string;
    permissions: string[];
    role: string;
  };
  kpis: {
    incomingBookings: number;
    liveIncomingBookings: number;
    samplesInProcessing: number;
    reportsAwaitingApproval: number;
    publishedReports: number;
    samplesReceivedToday: number;
    pendingResults: number;
    overdueReportsCount: number;
    rejectedSamplesCount: number;
    avgTatHours: number | null;
    slaCompliancePct: number;
    criticalUnackCount: number;
  };
  workflowStages: Array<{ key: string; label: string; tone: string; count: number; targetTab: string }>;
  charts: {
    workloadSeries: Array<{ period: string; bookings: number; samplesReceived: number; reportsPublished: number }>;
    departmentDistribution: Array<{ name: string; count: number; color: string }>;
    totalCatalogueTests: number;
  };
  performance: {
    slaCompliancePct: number;
    acceptanceRatePct: number | null;
    onTimePublicationPct: number | null;
    sampleAcceptanceRatePct: number | null;
    avgTatHours: number | null;
    correctionRatePct: number | null;
  };
  attention: Array<{ key: string; title: string; count: number; severity: 'critical' | 'warn' | 'ok'; target: string }>;
  financialSummary: {
    authorized: boolean;
    grossEligiblePaise: number;
    deductionsPaise: number;
    netEarningsPaise: number;
    settledPaise: number;
    outstandingPaise: number;
  };
  recentActivity: Array<{ _id: string; action: string; summary: string; actorEmail: string; result: string; createdAt: string }>;
}

export interface LabWorklistResponse {
  items: Array<{
    id: string;
    kind: 'BOOKING' | 'SAMPLE' | 'REPORT';
    bookingNumber: string;
    sampleCode?: string;
    reportNumber?: string;
    patientName: string;
    testOrPackage: string;
    department: string;
    priority: 'ROUTINE' | 'URGENT' | 'STAT';
    stage: string;
    assignedStaff: string;
    deadlineAt: string;
    remainingMinutes: number;
    isOverdue: boolean;
    hasCritical: boolean;
    targetTab: string;
  }>;
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface LabGlobalSearchResponse {
  bookings: Array<{ _id: string; bookingNumber: string; patientName: string; status: string; appointmentDate: string }>;
  samples: Array<{ _id: string; sampleCode: string; bookingNumber: string; sampleType: string; status: string }>;
  reports: Array<{ _id: string; reportNumber: string; bookingNumber: string; testName: string; status: string; version: number }>;
  tests: Array<{ _id: string; code: string; name: string; sampleType: string; pricePaise: number }>;
}

export interface LabPrintReportResponse {
  laboratory: { name: string; address: string; contactPhone?: string; contactEmail?: string; accreditations: string[] };
  patient: { name: string; phoneMasked: string; cityState: string };
  specimen: { sampleCode: string; sampleType: string; collectedAt?: string; receivedAt?: string };
  report: LabReportDetailed;
}

export interface LabQualityResponse {
  metrics: {
    sampleRejectionRatePct: number;
    repeatTestingRatePct: number;
    reportCorrectionRatePct: number;
    openIncidents: number;
    qcExceptions: number;
    unacknowledgedCritical: number;
  };
  incidents: Array<{
    _id: string;
    incidentCode: string;
    category: string;
    affectedSampleCode?: string;
    affectedBookingNumber?: string;
    severity: string;
    rootCause?: string;
    assignedOwner?: string;
    correctiveAction?: string;
    preventiveAction?: string;
    status: string;
    createdAt?: string;
  }>;
  qcRecords: Array<{
    _id: string;
    recordType: string;
    department: string;
    testOrAnalyzer: string;
    lotNumber?: string;
    status: string;
    notes?: string;
    recordedBy: string;
    recordedAt: string;
  }>;
  criticalReports: LabReportDetailed[];
}

export interface LabSlaResponse {
  slaTargetHours: number;
  timers: Array<{
    _id: string;
    reportNumber: string;
    bookingNumber: string;
    testName: string;
    department: string;
    status: string;
    deadlineAt: string;
    elapsedMinutes: number;
    remainingMinutes: number;
    isOverdue: boolean;
    severity: string;
  }>;
  escalations: Array<{
    _id: string;
    escalationCode: string;
    bookingNumber?: string;
    category: string;
    priority: string;
    description: string;
    status: string;
    createdAt: string;
  }>;
}

export interface LabAnalyticsResponse {
  bookingSummary: { total: number; accepted: number; rejected: number; completed: number; cancelled: number };
  tatSummary: {
    targetHours: number;
    avgTatHours: number | null;
    medianTatHours: number | null;
    p90TatHours: number | null;
    onTimeCount: number;
    overdueCount: number;
  };
  dailyTrends: Array<{ date: string; bookings: number; completed: number; rejected: number }>;
  topTests: Array<{ name: string; count: number; revenuePaise: number }>;
  rejectionReasons: Array<{ reason: string; count: number }>;
  qualityCounts: { totalIncidents: number; openIncidents: number; repeatTests: number; amendments: number };
}

export interface LabFinanceSummaryResponse {
  kpis: {
    commissionPct: number;
    eligibleBookingsCount: number;
    grossPaise: number;
    deductionsPaise: number;
    netPayablePaise: number;
    settledPaise: number;
    outstandingPaise: number;
  };
  monthlyTrend: Array<{ month: string; grossPaise: number; netEarningsPaise: number }>;
  settlements: Array<{
    _id: string;
    settlementRef: string;
    periodLabel: string;
    grossPaise?: number;
    commissionPaise?: number;
    netPayablePaise: number;
    status: string;
    createdAt?: string;
  }>;
}

export interface LabTeamMember {
  _id: string;
  fullName: string;
  email: string;
  role: string;
  status: string;
  assignedRegions?: string[];
  lastLoginAt?: string;
}

export interface LabGrievanceTicket {
  _id: string;
  ticketNumber: string;
  customerName: string;
  bookingNumber?: string;
  category: string;
  priority: string;
  status: string;
  subject: string;
  createdAt?: string;
}

export interface LabSettingsRecord {
  laboratoryName: string;
  departments: string[];
  acceptanceSlaMinutes: number;
  sampleRetentionHours: number;
  reportHeaderNote?: string;
  criticalNotificationPolicy?: string;
  notificationPreferences: {
    newBookingAlert: boolean;
    slaWarningAlert: boolean;
    criticalResultAlert: boolean;
    settlementAlert: boolean;
  };
}
