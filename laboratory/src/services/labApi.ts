import { createApiClient } from '@pathline/api-client';
import { PORTAL_AUDIENCES } from '@pathline/shared-types';
import { useLabAuthStore, type LabStaff } from '../stores/labAuthStore';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://pathlinebackend.vercel.app/api/v1';

export const labClient = createApiClient({
  baseUrl: BASE_URL,
  portal: PORTAL_AUDIENCES.LABORATORY,
  getAccessToken: () => useLabAuthStore.getState().token,
});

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
  getCatalogue: () =>
    labClient.get<{
      tests: Array<{
        _id: string;
        code: string;
        name: string;
        category?: string;
        sampleType?: string;
        turnaroundHours?: number;
        fastingRequired?: boolean;
        pricePaise: number;
        mrpPaise?: number;
        isActive?: boolean;
      }>;
      packages: Array<{
        _id: string;
        name: string;
        category?: string;
        parameterCount: number;
        testsIncluded?: string[];
        pricePaise: number;
        mrpPaise?: number;
        isActive?: boolean;
      }>;
    }>('/laboratory/catalogue'),
  createTest: (payload: {
    name: string;
    code: string;
    category: string;
    sampleType: string;
    fastingRequired: boolean;
    turnaroundHours: number;
    pricePaise: number;
    mrpPaise?: number;
    description?: string;
  }) => labClient.post('/laboratory/catalogue/tests', payload),
  updateTest: (id: string, payload: Record<string, unknown>) =>
    labClient.patch(`/laboratory/catalogue/tests/${id}`, payload),
  deleteTest: (id: string) => labClient.delete(`/laboratory/catalogue/tests/${id}`),
  createPackage: (payload: {
    name: string;
    category: string;
    parameterCount: number;
    testsIncluded: string[];
    turnaroundHours: number;
    pricePaise: number;
    description?: string;
  }) => labClient.post('/laboratory/catalogue/packages', payload),
  updatePackage: (id: string, payload: Record<string, unknown>) =>
    labClient.patch(`/laboratory/catalogue/packages/${id}`, payload),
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
