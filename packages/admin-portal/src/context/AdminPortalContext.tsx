import React, { createContext, useContext } from 'react';
import type { AdminApi } from '../services/adminApi.js';
import type { SuperAdminApi } from '../services/superAdminApi.js';
import type { AdminUserSummary } from '../utils/formatters.js';

export interface AdminPortalContextValue {
  brandLogoUrl?:string;
  adminApi: AdminApi;
  superAdminApi: SuperAdminApi;
  user: AdminUserSummary;
  selectedStateFilter: string;
  selectedCityFilter: string;
  setRegionFilter: (stateFilter: string, cityFilter: string) => void;
  hasPermission: (perm: string) => boolean;
  onNavigate: (pathOrKey: string) => void;
}

const AdminPortalContext = createContext<AdminPortalContextValue | null>(null);

export const AdminPortalProvider: React.FC<{
  value: AdminPortalContextValue;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <AdminPortalContext.Provider value={value}>{children}</AdminPortalContext.Provider>
);

export function useAdminPortal(): AdminPortalContextValue {
  const ctx = useContext(AdminPortalContext);
  if (!ctx) {
    throw new Error('useAdminPortal must be rendered inside AdminPortalProvider');
  }
  return ctx;
}
