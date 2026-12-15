import type { KycDocumentSide, KycDocumentType, CollectionPartnerOnboardingPayload } from '@pathline/validation';
import { customerApiClient } from './marketplaceService';
import type {
  ServicePinOption,
  SubmissionConfirmationData,
} from '../components/partner/collection/types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export interface ServicePinsResponse {
  items: ServicePinOption[];
  states: string[];
  totalActive: number;
}

export interface AvailabilityCheckResponse {
  emailAvailable: boolean | null;
  phoneAvailable: boolean | null;
  conflictDetected: boolean;
}

export interface UploadDocumentResponse {
  uploadToken: string;
  documentType: KycDocumentType;
  side: KycDocumentSide;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface TrackApplicationResponse {
  applicationReference: string;
  applicantName: string;
  status: string;
  city: string;
  state: string;
  preferredPincodes: string[];
  approvedPincodes: string[];
  submittedAt: string;
  reviewedAt: string | null;
  correctionReason: string | null;
  rejectionReason: string | null;
  documents: Array<{
    documentType: KycDocumentType;
    side: KycDocumentSide;
    originalName: string;
    verificationStatus: string;
    reviewerRemarks: string | null;
  }>;
}

export const collectionOnboardingService = {
  async getServicePins(params?: { q?: string; state?: string }): Promise<ServicePinsResponse> {
    const query = new URLSearchParams();
    if (params?.q?.trim()) query.set('q', params.q.trim());
    if (params?.state && params.state !== 'ALL') query.set('state', params.state);
    const qs = query.toString();
    return customerApiClient.get<ServicePinsResponse>(`/locations/service-pins${qs ? `?${qs}` : ''}`);
  },

  async lookupPincode(pincode: string): Promise<{
    serviceable: boolean;
    locality?: string;
    city?: { name?: string; state?: string };
  }> {
    return customerApiClient.get(`/locations/serviceability?pincode=${encodeURIComponent(pincode)}`);
  },

  async checkAvailability(params: {
    email?: string;
    phone?: string;
  }): Promise<AvailabilityCheckResponse> {
    const query = new URLSearchParams();
    if (params.email) query.set('email', params.email);
    if (params.phone) query.set('phone', params.phone);
    return customerApiClient.get<AvailabilityCheckResponse>(
      `/partner-onboarding/collection/check-availability?${query.toString()}`,
    );
  },

  uploadDocument(params: {
    file: File;
    documentType: KycDocumentType;
    side: KycDocumentSide;
    onProgress?: (percent: number) => void;
  }): Promise<UploadDocumentResponse> {
    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('documentType', params.documentType);
      formData.append('side', params.side);
      formData.append('file', params.file);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE_URL}/partner-onboarding/collection/documents`);

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && params.onProgress) {
          const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
          params.onProgress(pct);
        }
      };

      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText || '{}') as {
            success?: boolean;
            data?: UploadDocumentResponse;
            error?: { message?: string };
          };
          if (xhr.status >= 200 && xhr.status < 300 && parsed.success && parsed.data) {
            params.onProgress?.(100);
            resolve(parsed.data);
            return;
          }
          reject(new Error(parsed.error?.message || 'Document upload failed. Please try again.'));
        } catch {
          reject(new Error('Document upload failed. Unexpected server response.'));
        }
      };

      xhr.onerror = () => {
        reject(new Error('Network error while uploading document. Check your connection.'));
      };

      xhr.send(formData);
    });
  },

  async deleteDraftDocument(uploadToken: string): Promise<void> {
    await customerApiClient.delete(
      `/partner-onboarding/collection/documents/${encodeURIComponent(uploadToken)}`,
    );
  },

  async submitApplication(
    payload: CollectionPartnerOnboardingPayload,
    idempotencyKey: string,
  ): Promise<SubmissionConfirmationData> {
    return customerApiClient.post<SubmissionConfirmationData>(
      '/partner-onboarding/collection/applications',
      payload,
      {
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
      },
    );
  },

  async trackApplication(params: {
    applicationReference: string;
    contact: string;
  }): Promise<TrackApplicationResponse> {
    return customerApiClient.post<TrackApplicationResponse>(
      '/partner-onboarding/collection/track',
      params,
    );
  },
};
