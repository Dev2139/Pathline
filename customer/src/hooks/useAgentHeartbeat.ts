import { useCallback, useEffect, useRef, useState } from 'react';
import { agentPortalService } from '../services/agentPortalService';
import type { AgentAvailability, AgentGeoPoint } from '../types/agent';

export function useAgentHeartbeat(
  agentId: string,
  availability: AgentAvailability,
  onStatusChange: (availability: AgentAvailability) => void | Promise<void>,
  location?: AgentGeoPoint | null,
) {
  const [lastHeartbeatSuccess, setLastHeartbeatSuccess] = useState(true);
  const [lastHeartbeatAt, setLastHeartbeatAt] = useState<string | null>(null);
  const [heartbeatFailures, setHeartbeatFailures] = useState(0);

  const failuresRef = useRef(0);
  const inFlightRef = useRef(false);
  const lastBeatSentAtRef = useRef(0);
  const locationRef = useRef<AgentGeoPoint | null | undefined>(location);
  const onStatusChangeRef = useRef(onStatusChange);
  locationRef.current = location;
  onStatusChangeRef.current = onStatusChange;

  const beat = useCallback(async () => {
    if (!agentId || inFlightRef.current) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    inFlightRef.current = true;
    lastBeatSentAtRef.current = Date.now();
    try {
      const loc = locationRef.current;
      const res = await agentPortalService.sendHeartbeat(
        loc ? { lat: loc.lat, lng: loc.lng, accuracyMeters: loc.accuracy } : undefined,
      );
      failuresRef.current = 0;
      setHeartbeatFailures(0);
      setLastHeartbeatSuccess(true);
      setLastHeartbeatAt(res.heartbeatAt);
    } catch {
      const nextFailures = failuresRef.current + 1;
      failuresRef.current = nextFailures;
      setHeartbeatFailures(nextFailures);
      setLastHeartbeatSuccess(false);
      if (nextFailures >= 3) {
        void Promise.resolve(onStatusChangeRef.current('OFFLINE')).catch(() => undefined);
      }
    } finally {
      inFlightRef.current = false;
    }
  }, [agentId]);

  useEffect(() => {
    if (!agentId || availability !== 'ONLINE') {
      failuresRef.current = 0;
      setHeartbeatFailures(0);
      return;
    }

    void beat();
    const interval = window.setInterval(() => {
      void beat();
    }, 30_000);

    const handleVisibility = () => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        Date.now() - lastBeatSentAtRef.current >= 25_000
      ) {
        void beat();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    return () => {
      window.clearInterval(interval);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, [agentId, availability, beat]);

  useEffect(() => {
    if (!agentId || availability !== 'ONLINE' || !location) return;
    if (Date.now() - lastBeatSentAtRef.current < 10_000) return;
    void beat();
  }, [agentId, availability, location, beat]);

  return { lastHeartbeatSuccess, lastHeartbeatAt, heartbeatFailures, pingNow: beat };
}
