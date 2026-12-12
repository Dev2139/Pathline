import { createApiClient } from '@pathline/api-client';
import { PORTAL_AUDIENCES } from '@pathline/shared-types';
import { useAgentAuthStore, type AgentProfile } from '../stores/agentAuthStore';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://pathlinebackend.vercel.app/api/v1';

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
};
