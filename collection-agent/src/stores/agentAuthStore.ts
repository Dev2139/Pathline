import { create } from 'zustand';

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
  logout: () => void;
}

export const useAgentAuthStore = create<AgentAuthState>((set) => ({
  token: null,
  agent: null,
  setSession: (token, agent) => set({ token, agent }),
  logout: () => set({ token: null, agent: null }),
}));
