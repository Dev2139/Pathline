import { create } from 'zustand';
import type { CanonicalRole, PortalAudience } from '@pathline/shared-types';
import { clearCalculatorHistory } from '../lib/calculatorHistory';

export interface CustomerUser {
  id: string;
  name: string;
  phone: string;
  email?: string;
  role?: string;
  canonicalRole?: CanonicalRole;
  portalScope?: PortalAudience;
  portalScopes?: PortalAudience[];
  permissions?: string[];
  allowedSections?: string[];
  staffType?: 'LAB_USER' | 'SUPPORT_ADMIN';
  customerAccountId?: string;
  laboratoryId?: string;
  laboratoryName?: string;
  collectionAgentId?: string;
  assignedStates?: string[];
  dashboardPath?: string;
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
    const raw =
      window.localStorage.getItem(USER_STORAGE_KEY) ??
      window.sessionStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CustomerUser) : null;
  } catch {
    return null;
  }
}

function readStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return (
      window.localStorage.getItem(TOKEN_STORAGE_KEY) ??
      window.sessionStorage.getItem(TOKEN_STORAGE_KEY)
    );
  } catch {
    return null;
  }
}

const initialUser = readStoredUser();
const initialToken = readStoredToken();

export const useAuthStore = create<AuthState>((set) => ({
  user: initialUser,
  accessToken: initialToken,
  isAuthenticated: Boolean(initialUser && initialToken),
  setSession: (user, accessToken) => {
    set((state) => {
      const resolvedToken = accessToken !== undefined ? accessToken : state.accessToken;
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
          window.sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
          if (resolvedToken) {
            window.localStorage.setItem(TOKEN_STORAGE_KEY, resolvedToken);
            window.sessionStorage.setItem(TOKEN_STORAGE_KEY, resolvedToken);
          } else {
            window.localStorage.removeItem(TOKEN_STORAGE_KEY);
            window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
          }
        } catch {
          // Ignore private browsing storage restrictions cleanly
        }
      }
      return {
        user,
        accessToken: resolvedToken,
        isAuthenticated: true,
      };
    });
  },
  logout: () => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(USER_STORAGE_KEY);
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
        window.sessionStorage.removeItem(USER_STORAGE_KEY);
        window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
        for (let i = window.sessionStorage.length - 1; i >= 0; i -= 1) {
          const k = window.sessionStorage.key(i);
          if (k && (k.startsWith('pathline_admin_bootstrap_') || k.startsWith('pathline_admin_dashboard_') || k.startsWith('pathline_agent_bootstrap_'))) {
            window.sessionStorage.removeItem(k);
          }
        }
        clearCalculatorHistory();
      } catch {
        // Ignore storage error
      }
    }
    set({ user: null, accessToken: null, isAuthenticated: false });
  },
}));
