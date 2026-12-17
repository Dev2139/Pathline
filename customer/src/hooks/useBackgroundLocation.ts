import { useEffect, useState, useRef } from 'react';

/**
 * Hook for background location updates with battery optimization
 * - Gets location when agent goes ONLINE
 * - Updates every 30s while ONLINE and moving
 * - Reduces frequency when stationary (battery optimization)
 * - Provides location data to useAgentHeartbeat
 */
export function useBackgroundLocation(
  agentId: string,
  availability: 'ONLINE' | 'OFFLINE' | 'BUSY',
  onLocationUpdate: (location: { lat: number; lng: number; accuracy: number }) => void,
  onError: (error: string) => void,
  signal?: AbortSignal
) {
  const [hasPermission, setHasPermission] = useState(false);
  const [isTracking, setIsTracking] = useState(false);
  const locationRef = useRef<{ lat: number; lng: number; accuracy: number } | null>(null);
  const lastUpdateRef = useRef<Date>(new Date());
  const moveThresholdRef = useRef(10); // meters - minimum movement to trigger update
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMounted = useRef(true);
  const onAbortRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (availability !== 'ONLINE') {
      setIsTracking(false);
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      return;
    }

    // Request permission if not already granted
    if (signal?.aborted) {
      setIsTracking(false);
      return;
    }
    const onAbort = () => {
      if (navigator.geolocation && watchId.current !== null) {
        navigator.geolocation.clearWatch(watchId.current);
      }
      watchId.current = null;
      setIsTracking(false);
      isMounted.current = false;
    };
    onAbortRef.current = onAbort;
    signal?.addEventListener('abort', onAbort);

    if (!hasPermission) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((permission) => {
          if (!isMounted.current || signal?.aborted) return;
          setHasPermission(permission.state !== 'denied');
        })
        .catch(() => setHasPermission(false));
    }

    // Start watching location
    if (hasPermission && !isTracking) {
      startWatching();
    }

    return () => {
      isMounted.current = false;
      setIsTracking(false);
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      if (navigator.geolocation && watchId.current !== null) {
        navigator.geolocation.clearWatch(watchId.current);
      }
      signal?.removeEventListener('abort', onAbort);
    };
  }, [availability, hasPermission]);

  const watchId = useRef<number | null>(null);

  const startWatching = () => {
    if (!navigator.geolocation) {
      onError('Geolocation not supported');
      return;
    }

    const options = {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 60000,
      // Distance filter: 100m means we only get updates when moved ~100m
      // This is battery-friendly; we'll do our own filtering
      distanceFilter: 100,
    };

    watchId.current = navigator.geolocation.watchPosition(
      (position) => {
        if (!isMounted.current) return;

        const { latitude, longitude, accuracy } = position.coords;
        const now = new Date();
        const timeSinceLastUpdate = now.getTime() - lastUpdateRef.current.getTime();

        // Battery optimization: only update if enough time has passed OR enough movement
        // - If less than 10s since last update, require at least 50m movement
        // - If more than 10s, allow update every 30s
        const distance = calculateDistance(
          locationRef.current?.lat,
          locationRef.current?.lng,
          latitude,
          longitude
        );

        const shouldUpdate =
          timeSinceLastUpdate > 30_000 || // 30s elapsed
          (timeSinceLastUpdate > 10_000 && distance > 50); // 10s + 50m movement

        if (shouldUpdate) {
          locationRef.current = { lat: latitude, lng: longitude, accuracy };
          lastUpdateRef.current = now;
          onLocationUpdate(locationRef.current);

          // Send heartbeat with new location
          // This would be integrated with useAgentHeartbeat in the component
        }
      },
      (error) => {
        if (!isMounted.current) return;
        onError(getGeolocationErrorMessage(error.code));
      },
      options
    );
  };

  const calculateDistance = (
    lat1?: number,
    lon1?: number,
    lat2?: number,
    lon2?: number
  ): number => {
    if (!lat1 || !lon1 || !lat2 || !lon2) return Infinity;

    const R = 6371e3; // Earth radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  };

  const getGeolocationErrorMessage = (code: number): string => {
    switch (code) {
      case 1:
        return 'Permission denied for geolocation';
      case 2:
        return 'Geolocation position unavailable';
      case 3:
        return 'Geolocation request timed out';
      default:
        return 'Unknown geolocation error';
    }
  };

  return {
    hasPermission,
    isTracking,
    location: locationRef.current,
    stopWatching: () => {
      if (navigator.geolocation && watchId.current !== null) {
        navigator.geolocation.clearWatch(watchId.current);
      }
      watchId.current = null;
      setIsTracking(false);
      if (signal) {
        signal.removeEventListener('abort', onAbortRef.current);
      }
    },
  };
}