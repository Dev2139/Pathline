import { createApiClient } from '@pathline/api-client';
import { PORTAL_AUDIENCES } from '@pathline/shared-types';
import { useAgentAuthStore, type AgentProfile } from '../stores/agentAuthStore';

const BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? 'http://localhost:5000/api/v1' : '/api/v1');

export const agentClient = createApiClient({
  baseUrl: BASE_URL,
  portal: PORTAL_AUDIENCES.AGENT,
  getAccessToken: () => useAgentAuthStore.getState().token,
});

export interface AgentAssignment {
  _id: string;
  bookingNumber: string;
  status: string;
  city: string;
  pincode: string;
  appointmentDate: string;
  appointmentSlot: string;
  laboratoryName: string;
  testsSummary: string[];
  payoutPaise: number;
  addressSummary: string;
  patientName: string;
  collectionLocation?: { type?: string; coordinates?: [number, number] } | null;
}

export const agentApi = {
  login: (email: string, password: string) =>
    agentClient.post<{ accessToken: string; agent: AgentProfile }>('/agent/auth/login', {
      email,
      password,
    }),
  getAssignments: () => agentClient.get<AgentAssignment[]>('/agent/assignments'),
  acceptAssignment: (id: string) =>
    agentClient.post<AgentAssignment>(`/agent/assignments/${id}/accept`),
  updateStatus: (id: string, nextStatus: string, barcode?: string, notes?: string) =>
    agentClient.post<AgentAssignment>(`/agent/assignments/${id}/status`, {
      nextStatus,
      barcode,
      notes,
    }),
  submitAreaRequest: (payload: {
    currentArea: string;
    requestedArea: string;
    requestedPincodes: string[];
    reason: string;
  }) => agentClient.post('/agent/area-requests', payload),
  updateAvailability: (availability: 'ONLINE' | 'OFFLINE' | 'BUSY') =>
    agentClient.patch<{ availability: string }>('/agent/availability', { availability }),
  getSamples: () =>
    agentClient.get<
      Array<{
        _id: string;
        barcode: string;
        bookingNumber: string;
        patientName: string;
        status: string;
        laboratoryName: string;
        bookingStatus: string;
        updatedAt?: string;
        custodyTrail?: Array<{ eventType: string; actorName: string; actorRole: string; timestamp: string }>;
      }>
    >('/agent/samples'),
  getEarnings: () =>
    agentClient.get<{
      summary: {
        todayPaise: number;
        weekPaise: number;
        monthPaise: number;
        pendingPaise: number;
        paidPaise: number;
      };
      history: Array<{
        _id: string;
        bookingNumber: string;
        completedAt: string;
        assignmentType: string;
        collectionFeePaise: number;
        netEarningPaise: number;
        settlementStatus: 'PAID' | 'PENDING';
      }>;
    }>('/agent/earnings'),
  getServiceArea: () =>
    agentClient.get<{
      country: string;
      state: string;
      city: string;
      zone: string;
      pincodes: string[];
      approvalStatus: string;
      requests: Array<{
        _id: string;
        requestCode: string;
        requestedArea: string;
        requestedPincodes: string[];
        reason: string;
        status: string;
        createdAt?: string;
      }>;
    }>('/agent/service-area'),
  getNotifications: () =>
    agentClient.get<
      Array<{
        id: string;
        category: string;
        title: string;
        message: string;
        timestamp: string;
        tab: 'assignments' | 'samples' | 'earnings' | 'service-area';
      }>
    >('/agent/notifications'),
  updateLocation: (payload: {
    lat: number;
    lng: number;
    accuracyMeters?: number;
    bookingNumber?: string;
  }) => agentClient.post<{ lat: number; lng: number; updatedAt: string }>('/agent/location', payload),
  verifyPin: (id: string, pin: string) =>
    agentClient.post<{ verified: boolean }>(`/agent/assignments/${id}/verify-pin`, { pin }),
  collectSample: (
    id: string,
    payload: {
      containerType: string;
      fastingConfirmed: boolean;
      quantityMl: number;
      notes?: string;
    },
  ) => agentClient.post<{ collected: boolean }>(`/agent/assignments/${id}/collect`, payload),
  getRoute: (from: { lat: number; lng: number }, to: { lat: number; lng: number }) =>
    agentClient.post<{
      distanceMeters: number;
      durationSeconds: number;
      polyline: Array<[number, number]>;
      maneuvers: Array<{ instruction: string; distanceMeters: number; durationSeconds: number }>;
    }>('/agent/routing/route', { from, to }),
  markNotificationRead: (id: string) =>
    agentClient.post<{ isRead: boolean }>(`/agent/notifications/${id}/read`, {}),
  markAllNotificationsRead: () => agentClient.post<{ ok: boolean }>('/agent/notifications/read-all', {}),
};
