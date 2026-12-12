import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface AgentProfile {
  id: string;
  fullName: string;
  email: string;
  city: string;
  zone: string;
  agentType: string;
  qualification: string;
  availability: string;
}

interface AgentAuthState {
  token: string | null;
  agent: AgentProfile | null;
  setSession: (token: string, agent: AgentProfile) => void;
  setAvailability: (availability: string) => void;
  logout: () => void;
}

export const useAgentAuthStore = create<AgentAuthState>()(
  persist(
    (set) => ({
      token: null,
      agent: null,
      setSession: (token, agent) => set({ token, agent }),
      setAvailability: (availability) =>
        set((state) => ({
          agent: state.agent ? { ...state.agent, availability } : null,
        })),
      logout: () => set({ token: null, agent: null }),
    }),
    { name: 'pathline-agent-auth' },
  ),
);
