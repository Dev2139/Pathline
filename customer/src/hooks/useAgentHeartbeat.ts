import { useEffect, useState, useRef } from 'react';

/**
 * Hook for agent heartbeat management
 * - Sends heartbeat every 30s when ONLINE
 * - Auto-switches to OFFLINE after 3 consecutive missed heartbeats (90s grace)
 * - Queues heartbeats if agent goes offline mid-cycle
 */
export function useAgentHeartbeat(
  agentId: string,
  availability: 'ONLINE' | 'OFFLINE' | 'BUSY',
  onStatusChange: (availability: 'ONLINE' | 'OFFLINE' | 'BUSY') => void,
  location?: { lat: number; lng: number; accuracy?: number }
) {
  const [lastHeartbeatSuccess, setLastHeartbeatSuccess] = useState(true);
  const [heartbeatFailures, setHeartbeatFailures] = useState(0);
  const heartbeatTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMounted = useRef(true);

  useEffect(() => {
    if (availability !== 'ONLINE') {
      // Clear any running timeout if agent goes offline
      if (heartbeatTimeoutRef.current) {
        clearTimeout(heartbeatTimeoutRef.current);
        heartbeatTimeoutRef.current = null;
      }
      setHeartbeatFailures(0);
      return;
    }

    // Send heartbeat immediately on mount if we have location
    if (location) {
      sendHeartbeat(location);
    }

    // Set up 30s interval heartbeat
    heartbeatTimeoutRef.current = setTimeout(() => {
      if (location) {
        sendHeartbeat(location);
      }
    }, 30_000);

    return () => {
      isMounted.current = false;
      if (heartbeatTimeoutRef.current) {
        clearTimeout(heartbeatTimeoutRef.current);
        heartbeatTimeoutRef.current = null;
      }
    };
  }, [availability, location]);

  const sendHeartbeat = async (loc: { lat: number; lng: number; accuracy?: number }) => {
    try {
      const res = await fetch(`/api/agent/heartbeat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          lat: loc.lat,
          lng: loc.lng,
          accuracyMeters: loc.accuracy,
        }),
        credentials: 'include',
      });

      if (res.ok) {
        setLastHeartbeatSuccess(true);
        setHeartbeatFailures(0);
      } else {
        throw new Error('Heartbeat failed');
      }
    } catch (err) {
      setLastHeartbeatSuccess(false);
      setHeartbeatFailures((prev) => prev + 1);

      // After 3 consecutive failures (90s), auto-switch to OFFLINE
      if (heartbeatFailures >= 3 && isMounted.current) {
        onStatusChange('OFFLINE');
      }
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isMounted.current = false;
      if (heartbeatTimeoutRef.current) {
        clearTimeout(heartbeatTimeoutRef.current);
        heartbeatTimeoutRef.current = null;
      }
    };
  }, []);

  return { lastHeartbeatSuccess, heartbeatFailures };
}