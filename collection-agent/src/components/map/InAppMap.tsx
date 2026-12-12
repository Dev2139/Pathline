import React from 'react';
import { LocateFixed, MapPin, Navigation } from 'lucide-react';

interface InAppMapProps {
  lat: number | null;
  lng: number | null;
  city?: string;
  label?: string;
  onDetectLocation?: () => void;
  detecting?: boolean;
  heightClass?: string;
}

const CITY_FALLBACK_COORDS: Record<string, { lat: number; lng: number }> = {
  ahmedabad: { lat: 23.0225, lng: 72.5714 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  delhi: { lat: 28.6139, lng: 77.209 },
};

export const InAppMap: React.FC<InAppMapProps> = ({
  lat,
  lng,
  city = 'Ahmedabad',
  label = 'Operational Map',
  onDetectLocation,
  detecting = false,
  heightClass = 'h-56 sm:h-64',
}) => {
  const fallback = CITY_FALLBACK_COORDS[city.toLowerCase()] ?? { lat: 23.0225, lng: 72.5714 };
  const activeLat = lat ?? fallback.lat;
  const activeLng = lng ?? fallback.lng;
  const delta = 0.018;
  const bbox = `${activeLng - delta},${activeLat - delta},${activeLng + delta},${activeLat + delta}`;
  const osmUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(
    bbox,
  )}&layer=mapnik&marker=${activeLat},${activeLng}`;

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
      <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-[#A66A00]" />
          <span className="text-xs font-bold text-[#101828]">{label}</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              lat !== null ? 'bg-emerald-50 text-[#079669]' : 'bg-[#FFF5CC] text-[#A66A00]'
            }`}
          >
            {lat !== null ? 'Live GPS' : `${city} Zone`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {onDetectLocation && (
            <button
              type="button"
              onClick={onDetectLocation}
              className="inline-flex items-center gap-1 rounded-lg bg-[#FFF5CC] px-2.5 py-1 text-[11px] font-bold text-[#101828] hover:bg-[#FFC700]"
            >
              <LocateFixed className="h-3 w-3" />
              {detecting ? 'Locating...' : 'Recenter'}
            </button>
          )}
          <a
            href={`https://www.google.com/maps?q=${activeLat},${activeLng}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 py-1 text-[11px] font-semibold text-[#101828] hover:bg-[#F8F9FB]"
          >
            <Navigation className="h-3 w-3" />
            Open Maps
          </a>
        </div>
      </div>
      <div className={`relative w-full bg-[#F8F9FB] ${heightClass}`}>
        <iframe
          title={label}
          src={osmUrl}
          className="h-full w-full border-0"
          loading="lazy"
        />
      </div>
    </div>
  );
};
