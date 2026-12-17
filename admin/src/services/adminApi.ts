import { createApiClient } from '@pathline/api-client';
import { createAdminApi, createSuperAdminApi } from '@pathline/admin-portal';
import { PORTAL_AUDIENCES } from '@pathline/shared-types';
import { useAdminAuthStore } from '../stores/adminAuthStore';

export const BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? 'http://localhost:5000/api/v1' : '/api/v1');

export const adminClient = createApiClient({
  baseUrl: BASE_URL,
  portal: PORTAL_AUDIENCES.ADMIN,
  getAccessToken: () => useAdminAuthStore.getState().accessToken,
});

export const adminApi = createAdminApi({
  client: adminClient,
  getToken: () => useAdminAuthStore.getState().accessToken,
  getRegionFilter: () => {
    const { selectedStateFilter, selectedCityFilter } = useAdminAuthStore.getState();
    return { state: selectedStateFilter, city: selectedCityFilter };
  },
  baseUrl: BASE_URL,
});

export const superAdminApi = createSuperAdminApi({
  client: adminClient,
  adminApi,
});
