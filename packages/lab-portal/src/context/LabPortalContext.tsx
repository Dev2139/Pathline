import React, { createContext, useContext } from 'react';
import type { LabApi } from '../services/labApi.js';
import type { LabNavTab } from '../utils/labFormatters.js';

export interface LabStaffSummary {
  id: string;
  fullName: string;
  email: string;
  role: string;
  laboratoryId?: string;
  laboratoryName?: string;
}

export interface LabPortalContextValue {
  api: LabApi;
  staff: LabStaffSummary;
  onNavigate: (tab: LabNavTab) => void;
}

const LabPortalContext = createContext<LabPortalContextValue | null>(null);

export const LabPortalProvider: React.FC<{
  value: LabPortalContextValue;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <LabPortalContext.Provider value={value}>{children}</LabPortalContext.Provider>
);

export function useLabPortal(): LabPortalContextValue {
  const ctx = useContext(LabPortalContext);
  if (!ctx) {
    throw new Error('useLabPortal must be rendered inside LabPortalProvider');
  }
  return ctx;
}
