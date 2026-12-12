import { useCallback, useState } from 'react';

export type LocationStatus = 'idle' | 'detecting' | 'detected' | 'denied' | 'unavailable';

export interface AgentLocationState {
  status: LocationStatus;
  lat: number | null;
  lng: number | null;
  accuracyMeters: number | null;
  updatedAt: Date | null;
  errorMessage: string | null;
}

export function useAgentLocation() {
  const [location, setLocation] = useState<AgentLocationState>({
    status: 'idle',
    lat: null,
    lng: null,
    accuracyMeters: null,
    updatedAt: null,
    errorMessage: null,
  });

  const detectLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocation((prev) => ({
        ...prev,
        status: 'unavailable',
        errorMessage: 'Geolocation is not supported by this browser.',
      }));
      return;
    }

    setLocation((prev) => ({ ...prev, status: 'detecting', errorMessage: null }));

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          status: 'detected',
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyMeters: Math.round(pos.coords.accuracy),
          updatedAt: new Date(),
          errorMessage: null,
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setLocation((prev) => ({
            ...prev,
            status: 'denied',
            errorMessage: 'Location permission denied. Enable location access in browser settings.',
          }));
        } else {
          setLocation((prev) => ({
            ...prev,
            status: 'unavailable',
            errorMessage: 'Unable to determine GPS location. Try again outdoors.',
          }));
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }, []);

  return { location, detectLocation };
}
