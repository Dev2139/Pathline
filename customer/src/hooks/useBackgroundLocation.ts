import { useCallback, useEffect, useRef, useState } from 'react';
import type { AgentAvailability, AgentGeoPoint } from '../types/agent';

function distanceMetersBetween(
  lat1?: number,
  lon1?: number,
  lat2?: number,
  lon2?: number,
): number {
  if (lat1 === undefined || lon1 === undefined || lat2 === undefined || lon2 === undefined) {
    return Infinity;
  }
  const earthRadius = 6371e3;
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dPhi = ((lat2 - lat1) * Math.PI) / 180;
  const dLambda = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dPhi / 2) * Math.sin(dPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) * Math.sin(dLambda / 2);
  return earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getGeolocationErrorMessage(code: number): string {
  switch (code) {
    case 1:
      return 'Location permission denied. Enable browser location for live routing.';
    case 2:
      return 'GPS position unavailable right now.';
    case 3:
      return 'GPS signal request timed out.';
    default:
      return 'Unable to read device GPS coordinates.';
  }
}

export function useBackgroundLocation(
  agentId: string,
  availability: AgentAvailability,
  onLocationUpdate: (location: AgentGeoPoint) => void,
  onError: (error: string) => void,
  signal?: AbortSignal,
) {
  const [hasPermission, setHasPermission] = useState(false);
  const [isTracking, setIsTracking] = useState(false);
  const [location, setLocation] = useState<AgentGeoPoint | null>(null);
  const [error, setError] = useState<string | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const lastEmitAtRef = useRef<number>(0);
  const lastPointRef = useRef<AgentGeoPoint | null>(null);
  const onUpdateRef = useRef(onLocationUpdate);
  const onErrorRef = useRef(onError);
  onUpdateRef.current = onLocationUpdate;
  onErrorRef.current = onError;

  const stopWatching = useCallback(() => {
    if (typeof navigator !== 'undefined' && navigator.geolocation && watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    watchIdRef.current = null;
    setIsTracking(false);
  }, []);

  const acceptPosition = useCallback((coords: AgentGeoPoint, force = false) => {
    const now = Date.now();
    const elapsed = now - lastEmitAtRef.current;
    const moved = distanceMetersBetween(
      lastPointRef.current?.lat,
      lastPointRef.current?.lng,
      coords.lat,
      coords.lng,
    );

    if (force || !lastPointRef.current || elapsed >= 25_000 || (elapsed >= 8_000 && moved >= 35)) {
      lastPointRef.current = coords;
      lastEmitAtRef.current = now;
      setLocation(coords);
      setHasPermission(true);
      setError(null);
      onUpdateRef.current(coords);
    }
  }, []);

  const refreshNow = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      const msg = 'Device geolocation is not supported in this browser.';
      setError(msg);
      onErrorRef.current(msg);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        acceptPosition(
          {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          },
          true,
        );
      },
      (geoErr) => {
        const msg = getGeolocationErrorMessage(geoErr.code);
        setError(msg);
        onErrorRef.current(msg);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 },
    );
  }, [acceptPosition]);

  useEffect(() => {
    if (!agentId || availability !== 'ONLINE' || signal?.aborted) {
      stopWatching();
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      const msg = 'Geolocation not supported';
      setError(msg);
      onErrorRef.current(msg);
      return;
    }

    let cancelled = false;

    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((perm) => {
          if (!cancelled) setHasPermission(perm.state !== 'denied');
        })
        .catch(() => {
          // Permissions API optional on older browsers
        });
    }

    setIsTracking(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        if (cancelled) return;
        acceptPosition({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
        });
      },
      (geoErr) => {
        if (cancelled) return;
        if (geoErr.code === 1) {
          setHasPermission(false);
          setIsTracking(false);
        }
        const msg = getGeolocationErrorMessage(geoErr.code);
        setError(msg);
        onErrorRef.current(msg);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 60000,
      },
    );

    const onAbort = () => {
      cancelled = true;
      stopWatching();
    };
    signal?.addEventListener('abort', onAbort);

    return () => {
      cancelled = true;
      signal?.removeEventListener('abort', onAbort);
      stopWatching();
    };
  }, [agentId, availability, signal, acceptPosition, stopWatching]);

  return {
    hasPermission,
    isTracking,
    location,
    error,
    refreshNow,
    setManualLocation: (coords: AgentGeoPoint) => acceptPosition(coords, true),
    stopWatching,
  };
}
