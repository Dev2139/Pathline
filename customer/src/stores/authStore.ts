import { create } from 'zustand';

export interface CustomerUser {
  id: string;
  name: string;
  phone: string;
  email?: string;
}

interface AuthState {
  user: CustomerUser | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  setSession: (user: CustomerUser, accessToken?: string | null) => void;
  logout: () => void;
}

const TOKEN_STORAGE_KEY = 'pathline_customer_access_token';
const USER_STORAGE_KEY = 'pathline_customer_user';

function readStoredUser(): CustomerUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CustomerUser) : null;
  } catch {
    return null;
  }
}

function readStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

const initialUser = readStoredUser();
const initialToken = readStoredToken();

export const useAuthStore = create<AuthState>((set) => ({
  user: initialUser,
  accessToken: initialToken,
  isAuthenticated: Boolean(initialUser || initialToken),
  setSession: (user, accessToken) => {
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
        if (accessToken) {
          window.sessionStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
        }
      } catch {
        // Ignore private browsing storage restrictions cleanly
      }
    }
    set((state) => ({
      user,
      accessToken: accessToken !== undefined ? accessToken : state.accessToken,
      isAuthenticated: true,
    }));
  },
  logout: () => {
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem(USER_STORAGE_KEY);
        window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      } catch {
        // Ignore storage error
      }
    }
    set({ user: null, accessToken: null, isAuthenticated: false });
  },
}));
