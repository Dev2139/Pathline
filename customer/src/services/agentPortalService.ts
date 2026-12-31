import { createApiClient } from '@pathline/api-client';
import {
  PORTAL_AUDIENCES,
  type DoorstepPaymentMode,
  type SpecimenCondition,
} from '@pathline/shared-types';
import { useAuthStore } from '../stores/authStore';
import type {
  AgentAssignmentDto,
  AgentAvailability,
  AgentAwardsDto,
  AgentCatalogResponseDto,
  AgentDashboardDto,
  AgentDocumentsDto,
  AgentEarningsDto,
  AgentFaqDto,
  AgentHistoryDto,
  AgentNotificationDto,
  AgentOfferDto,
  AgentProfileDto,
  AgentSampleDto,
  AgentServiceAreaDto,
  AgentSlotDto,
  AgentSupportTicketDto,
  LeadCheckDto,
  OsrmRouteDto,
  PayoutDto,
  RegisterOrderPayload,
  RegisterOrderResultDto,
  WorkflowOtpChallengeViewDto,
  WorkflowOtpVerifyResultDto,
} from '../types/agent';

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
export const AGENT_API_BASE_URL =
  import.meta.env.DEV
    ? configuredApiBaseUrl || 'http://localhost:5000/api/v1'
    : configuredApiBaseUrl || 'https://pathlinebackend.vercel.app/api/v1';

export const agentApiClient = createApiClient({
  baseUrl: AGENT_API_BASE_URL,
  portal: PORTAL_AUDIENCES.AGENT,
  getAccessToken: () => useAuthStore.getState().accessToken,
  onRefreshToken: async () => {
    try {
      const res = await fetch(`${AGENT_API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-Portal-Audience': PORTAL_AUDIENCES.AGENT },
      });
      if (!res.ok) return null;
      const body = (await res.json()) as {
        success?: boolean;
        data?: { accessToken?: string; user?: Parameters<ReturnType<typeof useAuthStore.getState>['setSession']>[0] & { fullName?: string } };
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
    if (session.user?.portalScope === 'agent') session.logout();
  },
});

export function formatInr(paise: number): string {
  const inr = Math.round(paise) / 100;
  return `₹${inr.toLocaleString('en-IN', {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export const agentPortalService = {
  getDashboard: () => agentApiClient.get<AgentDashboardDto>('/agent/dashboard'),
  getOffers: () => agentApiClient.get<AgentOfferDto[]>('/agent/offers'),
  skipOffer: (offerId: string) =>
    agentApiClient.post<{ skipped: boolean; offerId: string }>(`/agent/offers/${offerId}/skip`),

  getAssignments: () => agentApiClient.get<AgentAssignmentDto[]>('/agent/assignments'),
  getActiveAssignment: () =>
    agentApiClient.get<AgentAssignmentDto | null>('/agent/active-assignment'),
  acceptAssignment: (id: string) =>
    agentApiClient.post<AgentAssignmentDto>(`/agent/assignments/${id}/accept`),
  declineAssignment: (id: string, reason: string) =>
    agentApiClient.post<{ declined: boolean }>(`/agent/assignments/${id}/decline`, { reason }),
  verifyPin: (id: string, pin: string) =>
    agentApiClient.post<{ verified: boolean; status: string }>(
      `/agent/assignments/${id}/verify-pin`,
      { pin },
    ),
  sendSamplePickupOtp: (bookingId: string, sampleId?: string) =>
    agentApiClient.post<WorkflowOtpChallengeViewDto>('/otp/sample-pickup/send', {
      bookingId,
      sampleId,
    }),
  resendSamplePickupOtp: (bookingId: string, sampleId?: string) =>
    agentApiClient.post<WorkflowOtpChallengeViewDto>('/otp/sample-pickup/resend', {
      bookingId,
      sampleId,
    }),
  verifySamplePickupOtp: (bookingId: string, otp: string) =>
    agentApiClient.post<WorkflowOtpVerifyResultDto>('/otp/sample-pickup/verify', {
      bookingId,
      otp,
    }),
  verifyPatientByProof: (
    bookingId: string,
    payload: { proofType: 'PHOTO' | 'SIGNATURE'; dataUrl: string; note?: string },
  ) =>
    agentApiClient.post<{
      verified: boolean;
      proofType: 'PHOTO' | 'SIGNATURE';
      status: string;
      verifiedAt: string;
    }>(`/agent/assignments/${encodeURIComponent(bookingId)}/verify-proof`, payload),
  sendSampleDropOtp: (bookingId: string, sampleId?: string) =>
    agentApiClient.post<WorkflowOtpChallengeViewDto>('/otp/sample-drop/send', {
      bookingId,
      sampleId,
    }),
  resendSampleDropOtp: (bookingId: string, sampleId?: string) =>
    agentApiClient.post<WorkflowOtpChallengeViewDto>('/otp/sample-drop/resend', {
      bookingId,
      sampleId,
    }),
  verifySampleDropOtp: (bookingId: string, otp: string, sampleId?: string) =>
    agentApiClient.post<WorkflowOtpVerifyResultDto>('/otp/sample-drop/verify', {
      bookingId, sampleId,
      otp,
    }),
  updateStatus: (id: string, payload: { nextStatus: string; barcode?: string; notes?: string }) =>
    agentApiClient.post<AgentAssignmentDto>(`/agent/assignments/${id}/status`, payload),
  collectPayment: (
    id: string,
    payload: {
      mode: DoorstepPaymentMode;
      amountPaise: number;
      transactionRef?: string;
      notes?: string;
    },
  ) =>
    agentApiClient.post<{
      bookingNumber: string;
      paymentStatus: string;
      paymentCollectionMode: DoorstepPaymentMode;
      paymentCollectionRef: string;
    }>(`/agent/assignments/${id}/collect-payment`, payload),
  collectSample: (
    id: string,
    payload: {
      containerType: string;
      fastingConfirmed: boolean;
      quantityMl: number;
      barcode?: string;
      condition: SpecimenCondition;
      notes?: string;
      startTransit?: boolean;
    },
  ) =>
    agentApiClient.post<{ collected: boolean; bookingStatus: string; sample: AgentSampleDto }>(
      `/agent/assignments/${id}/collect`,
      payload,
    ),
  submitLabHandover: (
    id: string,
    payload: {
      verificationMethod?: 'OTP' | 'MANUAL_PHOTO';
      receiverName: string;
      receiverStaffId?: string;
      receiverMobile?: string;
      receiverPhotoDataUrl?: string;
      sealIntact: true;
      coldChainConfirmed: boolean;
      specimenCondition: SpecimenCondition;
      signatureDataUrl?: string;
      notes?: string;
    },
  ) =>
    agentApiClient.post<{ handedOver: boolean; bookingNumber: string; status: string }>(
      `/agent/assignments/${id}/handover`,
      payload,
    ),

  setAvailability: (availability: AgentAvailability) =>
    agentApiClient.patch<{ availability: AgentAvailability; currentDutyStartedAt: string | null }>(
      '/agent/availability',
      { availability },
    ),
  sendHeartbeat: (location?: { lat: number; lng: number; accuracyMeters?: number }) =>
    agentApiClient.post<{ heartbeatAt: string }>('/agent/heartbeat', location ?? {}),
  sendLocation: (payload: {
    lat: number;
    lng: number;
    accuracyMeters?: number;
    bookingNumber?: string;
  }) => agentApiClient.post<{ lat: number; lng: number; updatedAt: string }>('/agent/location', payload),
  getRoute: (from: { lat: number; lng: number }, to: { lat: number; lng: number }) =>
    agentApiClient.post<OsrmRouteDto>('/agent/routing/route', { from, to }),

  getSamples: () => agentApiClient.get<AgentSampleDto[]>('/agent/samples'),
  getBootstrap: () =>
    agentApiClient.get<{
      profile: unknown;
      samples: unknown[];
      notifications: unknown[];
      supportTickets: unknown[];
    }>('/agent/bootstrap'),
  getHistory: (params?: { page?: number; status?: string; q?: string; from?: string; to?: string }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.status) qs.set('status', params.status);
    if (params?.q) qs.set('q', params.q);
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    const tail = qs.toString();
    return agentApiClient.get<AgentHistoryDto>(`/agent/history${tail ? `?${tail}` : ''}`);
  },

  getEarnings: () => agentApiClient.get<AgentEarningsDto>('/agent/earnings'),
  requestWithdrawal: (payload: {
    method: 'UPI' | 'BANK_TRANSFER';
    amountPaise?: number;
    upiId?: string;
    accountNumber?: string;
    ifscCode?: string;
    accountHolderName?: string;
  }) => agentApiClient.post<PayoutDto>('/agent/earnings/withdraw', payload),
  downloadEarningsCsv: async () => {
    const token = useAuthStore.getState().accessToken;
    const headers: HeadersInit = {
      'X-Portal-Audience': PORTAL_AUDIENCES.AGENT,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
    const res = await fetch(`${AGENT_API_BASE_URL}/agent/earnings/export`, {
      headers,
      credentials: 'include',
    });
    if (!res.ok) throw new Error('Unable to export CSV ledger');
    return res.blob();
  },

  getAwards: () => agentApiClient.get<AgentAwardsDto>('/agent/awards'),
  getDocuments: () => agentApiClient.get<AgentDocumentsDto>('/agent/documents'),
  getFaqs: () => agentApiClient.get<AgentFaqDto>('/agent/faqs'),

  getProfile: () => agentApiClient.get<AgentProfileDto>('/agent/profile'),
  updateProfile: (payload: {
    fullName?: string;
    email?: string;
    experienceYears?: number;
    languagesKnown?: string[];
    residentialAddress?: string;
    vehicleType?: string;
    vehicleNumber?: string;
    payoutAccount?: {
      mode: 'UPI' | 'BANK';
      upiId?: string;
      bankName?: string;
      accountHolderName?: string;
      accountNumber?: string;
      ifscCode?: string;
    };
  }) => agentApiClient.patch<AgentProfileDto>('/agent/profile', payload),

  getServiceArea: () => agentApiClient.get<AgentServiceAreaDto>('/agent/service-area'),
  createAreaRequest: (payload: {
    state: string;
    city: string;
    currentArea: string;
    requestedArea: string;
    requestedPincodes: string[];
    reason: string;
  }) => agentApiClient.post('/agent/area-requests', payload),

  getNotifications: () => agentApiClient.get<AgentNotificationDto[]>('/agent/notifications'),
  markNotificationRead: (id: string) =>
    agentApiClient.post<{ isRead: boolean }>(`/agent/notifications/${id}/read`),
  markAllNotificationsRead: () =>
    agentApiClient.post<{ ok: boolean }>('/agent/notifications/read-all'),

  getSupportTickets: () => agentApiClient.get<AgentSupportTicketDto[]>('/agent/support/tickets'),
  createSupportTicket: (payload: {
    category: string;
    subject: string;
    description: string;
    bookingReference?: string;
    priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  }) => agentApiClient.post<AgentSupportTicketDto>('/agent/support/tickets', payload),

  getCatalog: (params?: { q?: string; type?: 'ALL' | 'PACKAGES' | 'TESTS'; pincode?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.type) qs.set('type', params.type);
    if (params?.pincode) qs.set('pincode', params.pincode);
    const tail = qs.toString();
    return agentApiClient.get<AgentCatalogResponseDto>(
      `/agent/catalog${tail ? `?${tail}` : ''}`,
    );
  },
  getSlots: (params: { date: string; pincode: string; laboratoryId?: string }) => {
    const qs = new URLSearchParams({ date: params.date, pincode: params.pincode });
    if (params.laboratoryId) qs.set('laboratoryId', params.laboratoryId);
    return agentApiClient.get<AgentSlotDto[]>(`/agent/slots?${qs.toString()}`);
  },
  checkLeadByPhone: (phone: string) =>
    agentApiClient.get<LeadCheckDto>(
      `/agent/lead-check?phone=${encodeURIComponent(phone)}`,
    ),
  registerOrder: (payload: RegisterOrderPayload) =>
    agentApiClient.post<RegisterOrderResultDto>('/agent/register-order', payload),
};
