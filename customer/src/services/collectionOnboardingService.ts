import type { KycDocumentSide, KycDocumentType, CollectionPartnerOnboardingPayload } from '@pathline/validation';
import { customerApiClient } from './marketplaceService';
import type {
  ServicePinOption,
  SubmissionConfirmationData,
} from '../components/partner/collection/types';

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const API_BASE_URL =
  import.meta.env.DEV
    ? (configuredApiBaseUrl || 'http://localhost:5000/api/v1')
    : !configuredApiBaseUrl || /pathlinebackend\.vercel\.app/i.test(configuredApiBaseUrl)
      ? '/api/v1'
      : configuredApiBaseUrl;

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

    type LabCatalogRow = {
      _id: string;
      name: string;
      city?: string;
      state?: string;
      branchArea?: string;
      pincodes?: string[];
      isActive?: boolean;
      verificationStatus?: string;
    };

    const [pinsRes, labsRes] = await Promise.allSettled([
      customerApiClient.get<ServicePinsResponse>(`/locations/service-pins${qs ? `?${qs}` : ''}`),
      customerApiClient.get<LabCatalogRow[]>('/catalog/labs'),
    ]);

    const mergedByPin = new Map<string, ServicePinOption>();
    const statesSet = new Set<string>();

    if (pinsRes.status === 'fulfilled' && Array.isArray(pinsRes.value.items)) {
      for (const item of pinsRes.value.items) {
        if (!mergedByPin.has(item.pincode)) {
          mergedByPin.set(item.pincode, item);
          if (item.state) statesSet.add(item.state);
        }
      }
    }

    // Merge active laboratory service PINs (e.g., Uttarakhand franchise network, Mumbai, Surat)
    if (labsRes.status === 'fulfilled' && Array.isArray(labsRes.value)) {
      for (const lab of labsRes.value) {
        if (lab.isActive === false) continue;
        if (lab.verificationStatus && lab.verificationStatus !== 'APPROVED') continue;
        const cityName = (lab.city || '').trim();
        const state = (lab.state || '').trim();
        const localityBase = (lab.branchArea || lab.name || cityName).split('(')[0]?.trim() || cityName;

        for (const rawPin of lab.pincodes ?? []) {
          const pincode = String(rawPin).trim();
          if (!/^[1-9]\d{5}$/.test(pincode) || mergedByPin.has(pincode)) continue;
          if (state) statesSet.add(state);
          mergedByPin.set(pincode, {
            id: `lab-${lab._id}-${pincode}`,
            pincode,
            locality: localityBase,
            cityId: '',
            cityName,
            state,
            isActive: true,
            homeCollectionAvailable: true,
          });
        }
      }
    }

    if (mergedByPin.size === 0 && pinsRes.status === 'rejected' && labsRes.status === 'rejected') {
      throw pinsRes.reason instanceof Error
        ? pinsRes.reason
        : new Error('Unable to load available service PIN codes.');
    }

    const items = Array.from(mergedByPin.values()).sort(
      (a, b) => a.state.localeCompare(b.state) || a.pincode.localeCompare(b.pincode),
    );

    return {
      items,
      states: Array.from(statesSet).sort((a, b) => a.localeCompare(b)),
      totalActive: items.filter((i) => i.isActive).length,
    };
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
