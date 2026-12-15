import { create } from 'zustand';
import type { PortalAudience } from '@pathline/shared-types';

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  portalScope: 'admin' | 'super-admin';
  portalScopes?: PortalAudience[];
  scopeType: 'GLOBAL' | 'REGIONAL';
  assignedStates: string[];
  assignedCities: string[];
  assignedPincodes: string[];
  permissions: string[];
  assignedRegions: string[];
}

interface AdminAuthState {
  accessToken: string | null;
  user: AdminUser | null;
  selectedStateFilter: string;
  selectedCityFilter: string;
  setSession: (token: string, user: AdminUser) => void;
  setRegionFilter: (stateFilter: string, cityFilter: string) => void;
  logout: () => void;
  hasPermission: (perm: string) => boolean;
}

export const useAdminAuthStore = create<AdminAuthState>((set, get) => ({
  accessToken: null,
  user: null,
  selectedStateFilter: 'ALL',
  selectedCityFilter: 'ALL',
  setSession: (accessToken, user) =>
    set({
      accessToken,
      user,
      selectedStateFilter:
        user.scopeType === 'REGIONAL' && user.assignedStates.length === 1
          ? user.assignedStates[0]!
          : 'ALL',
      selectedCityFilter:
        user.scopeType === 'REGIONAL' && user.assignedCities.length === 1
          ? user.assignedCities[0]!
          : 'ALL',
    }),
  setRegionFilter: (selectedStateFilter, selectedCityFilter) =>
    set({ selectedStateFilter, selectedCityFilter }),
  logout: () =>
    set({ accessToken: null, user: null, selectedStateFilter: 'ALL', selectedCityFilter: 'ALL' }),
  hasPermission: (perm) => {
    const perms = get().user?.permissions ?? [];
    return perms.includes('*') || perms.includes(perm);
  },
}));
