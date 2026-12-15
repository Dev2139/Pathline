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
};
