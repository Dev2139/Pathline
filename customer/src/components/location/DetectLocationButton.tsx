import React, { useState } from 'react';
import { Crosshair, Loader2 } from 'lucide-react';
import { locationService } from '../../services/location.service';
import type { ServiceabilityResult } from '../../types/location.types';

export const DetectLocationButton: React.FC<{
  onDetected: (result: ServiceabilityResult) => void;
}> = ({ onDetected }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDetect = () => {
    setError(null);
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser. Please select your city below.');
      return;
    }

    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const result = await locationService.reverseGeocode(
            position.coords.latitude,
            position.coords.longitude,
          );
          onDetected(result);
        } catch {
          setError('Unable to determine your locality automatically. Please enter your PIN code.');
        } finally {
          setLoading(false);
        }
      },
      (geoError) => {
        setLoading(false);
        if (geoError.code === geoError.PERMISSION_DENIED) {
          setError('Location permission denied. Please search or choose your city manually.');
        } else if (geoError.code === geoError.TIMEOUT) {
          setError('Location request timed out. Please try again or enter your PIN code.');
        } else {
          setError('Location unavailable right now. Please select your city manually.');
        }
      },
      { timeout: 8000, maximumAge: 60_000 },
    );
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleDetect}
        disabled={loading}
        className="flex w-full items-center justify-between rounded-xl border border-[#FDE68A]/80 bg-[#FFF9E5] px-4 py-3 text-left transition-colors hover:border-[#FFCC00] hover:bg-[#FFF4C2]/60 disabled:opacity-60"
      >
        <div className="flex items-center gap-3">
          {loading ? (
            <Loader2 className="h-5 w-5 animate-spin text-[#A16207]" />
          ) : (
            <Crosshair className="h-5 w-5 text-[#A16207]" />
          )}
          <div>
            <p className="text-sm font-bold text-[#A16207]">
              {loading ? 'Detecting your location...' : 'Detect my location'}
            </p>
            <p className="text-xs text-[#667085]">
              Find available laboratories near your current location.
            </p>
          </div>
        </div>
      </button>

      {error ? (
        <p role="alert" className="text-xs font-medium text-[#DC2626]">
          {error}
        </p>
      ) : null}
    </div>
  );
};
