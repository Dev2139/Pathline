import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface LabStaff {
  id: string;
  laboratoryId?: string;
  fullName: string;
  email: string;
  role: string;
  laboratoryName: string;
}

interface LabAuthState {
  token: string | null;
  staff: LabStaff | null;
  setSession: (token: string, staff: LabStaff) => void;
  logout: () => void;
}

export const useLabAuthStore = create<LabAuthState>()(
  persist(
    (set) => ({
      token: null,
      staff: null,
      setSession: (token, staff) => set({ token, staff }),
      logout: () => set({ token: null, staff: null }),
    }),
    { name: 'pathline-lab-auth' },
  ),
);
