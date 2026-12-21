import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import { toast } from 'sonner';
import { AGENT_API_BASE_URL } from '../services/agentPortalService';
import { useAuthStore } from '../stores/authStore';

export function useAgentSocket(enabled: boolean) {
  const qc = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!enabled || !accessToken || typeof window === 'undefined') {
      setConnected(false);
      return;
    }

    const baseOrigin = AGENT_API_BASE_URL.startsWith('http')
      ? AGENT_API_BASE_URL.replace(/\/api\/v1\/?$/, '')
      : window.location.origin;

    if (!baseOrigin.startsWith('http') || baseOrigin.includes('.vercel.app')) {
      setConnected(false);
      return;
    }

    const socket: Socket = io(baseOrigin, {
      auth: { token: accessToken },
      transports: ['polling', 'websocket'],
      withCredentials: true,
    });

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('booking:updated', () => {
      void qc.invalidateQueries({ queryKey: ['agent-dashboard'] });
      void qc.invalidateQueries({ queryKey: ['agent-offers'] });
      void qc.invalidateQueries({ queryKey: ['agent-assignments'] });
      void qc.invalidateQueries({ queryKey: ['agent-samples'] });
      void qc.invalidateQueries({ queryKey: ['agent-earnings'] });
      void qc.invalidateQueries({ queryKey: ['agent-awards'] });
    });

    socket.on('notification:new', (payload?: { title?: string }) => {
      void qc.invalidateQueries({ queryKey: ['agent-notifications'] });
      if (payload?.title) {
        toast.info(payload.title);
      }
    });

    return () => {
      socket.disconnect();
      setConnected(false);
    };
  }, [enabled, accessToken, qc]);

  return { connected };
}
