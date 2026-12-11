import { create } from 'zustand';

interface CustomerUser {
  id: string;
  name: string;
  phone: string;
  email?: string;
}

interface AuthState {
  user: CustomerUser | null;
  isAuthenticated: boolean;
  setSession: (user: CustomerUser) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  setSession: (user) => set({ user, isAuthenticated: true }),
  logout: () => set({ user: null, isAuthenticated: false }),
}));
