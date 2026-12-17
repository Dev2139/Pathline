import { createApiClient } from '@pathline/api-client';
import { createLabApi } from '@pathline/lab-portal';
import { PORTAL_AUDIENCES } from '@pathline/shared-types';
import { useLabAuthStore } from '../stores/labAuthStore';

const BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? 'http://localhost:5000/api/v1' : '/api/v1');

export const labClient = createApiClient({
  baseUrl: BASE_URL,
  portal: PORTAL_AUDIENCES.LABORATORY,
  getAccessToken: () => useLabAuthStore.getState().token,
});

export const labApi = createLabApi(labClient, () => useLabAuthStore.getState().token, BASE_URL);
