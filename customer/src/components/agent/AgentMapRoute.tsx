import React, { useEffect, useMemo, useRef, useState } from 'react';
import type Leaflet from 'leaflet';
import { Compass, ExternalLink, MapPin, Navigation, RefreshCw } from 'lucide-react';
import { agentPortalService } from '../../services/agentPortalService';
import type { AgentGeoPoint, OsrmRouteDto } from '../../types/agent';

interface AgentMapRouteProps {
  agentLocation: AgentGeoPoint | null;
  patientCoords?: [number, number] | null; // [lng, lat]
  patientAddress: string;
  laboratoryName: string;
  city: string;
  stage: 'TO_PATIENT' | 'TO_LAB';
  onRefreshLocation?: () => void;
}

function createPinIcon(L: typeof Leaflet, label: string, bg: string): Leaflet.DivIcon {
  return L.divIcon({
    className: 'pathline-map-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${bg};color:#fff;font-weight:800;font-size:12px;border:2px solid #fff;box-shadow:0 4px 10px rgba(16,24,40,0.28);">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export const AgentMapRoute: React.FC<AgentMapRouteProps> = ({
  agentLocation,
  patientCoords,
  patientAddress,
  laboratoryName,
  city,
  stage,
  onRefreshLocation,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<typeof Leaflet | null>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const layerGroupRef = useRef<Leaflet.LayerGroup | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const [route, setRoute] = useState<OsrmRouteDto | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [loadingRoute, setLoadingRoute] = useState(false);

  const targetCoords = useMemo(() => {
    if (stage === 'TO_LAB') {
      return null;
    }
    if (patientCoords && patientCoords.length === 2) {
      return { lat: patientCoords[1], lng: patientCoords[0] };
    }
    return null;
  }, [patientCoords, stage]);

  useEffect(() => {
    if (typeof window === 'undefined' || !containerRef.current || mapRef.current) return;
    let cancelled = false;

    void (async () => {
      const [{ default: L }] = await Promise.all([
        import('leaflet'),
        import('leaflet/dist/leaflet.css'),
      ]);
      if (cancelled || !containerRef.current) return;
      leafletRef.current = L;
      const map = L.map(containerRef.current, {
        center: [23.0225, 72.5714],
        zoom: 12,
        attributionControl: false,
      });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
      }).addTo(map);
      const group = L.layerGroup().addTo(map);
      mapRef.current = map;
      layerGroupRef.current = group;
      setMapReady(true);
    })();

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      setMapReady(false);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const fetchOsrm = async () => {
      if (!agentLocation || !targetCoords || stage !== 'TO_PATIENT') {
        setRoute(null);
        return;
      }
      setLoadingRoute(true);
      setRouteError(null);
      try {
        const res = await agentPortalService.getRoute(
          { lat: agentLocation.lat, lng: agentLocation.lng },
          targetCoords,
        );
        if (active) setRoute(res);
      } catch (err) {
        if (active) {
          setRouteError(err instanceof Error ? err.message : 'Unable to compute live route.');
        }
      } finally {
        if (active) setLoadingRoute(false);
      }
    };
    void fetchOsrm();
    return () => {
      active = false;
    };
  }, [agentLocation, targetCoords, stage]);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!mapReady || !L || !map || !group) return;

    group.clearLayers();
    const boundsPoints: Array<[number, number]> = [];

    if (agentLocation) {
      const pt: [number, number] = [agentLocation.lat, agentLocation.lng];
      L.marker(pt, { icon: createPinIcon(L, 'A', '#101828') })
        .bindPopup('Your Live GPS Location')
        .addTo(group);
      boundsPoints.push(pt);
    }

    if (targetCoords) {
      const pt: [number, number] = [targetCoords.lat, targetCoords.lng];
      L.marker(pt, { icon: createPinIcon(L, 'P', '#0D9488') })
        .bindPopup(patientAddress)
        .addTo(group);
      boundsPoints.push(pt);
    }

    if (route?.polyline?.length) {
      const latLngPolyline: Array<[number, number]> = route.polyline.map(([lng, lat]) => [lat, lng]);
      L.polyline(latLngPolyline, {
        color: '#2563EB',
        weight: 4,
        opacity: 0.9,
      }).addTo(group);
      boundsPoints.push(...latLngPolyline);
    } else if (agentLocation && targetCoords) {
      L.polyline(
        [
          [agentLocation.lat, agentLocation.lng],
          [targetCoords.lat, targetCoords.lng],
        ],
        {
          color: '#64748B',
          weight: 3,
          dashArray: '6 6',
        },
      ).addTo(group);
    }

    try {
      if (boundsPoints.length >= 2) {
        map.fitBounds(boundsPoints, { padding: [32, 32], maxZoom: 15 });
      } else if (boundsPoints.length === 1) {
        map.setView(boundsPoints[0]!, 14);
      }
    } catch {
      // Ignore hidden container fitBounds error safely
    }
  }, [mapReady, agentLocation, targetCoords, route, stage, laboratoryName, patientAddress]);

  const mapsDestination =
    stage === 'TO_LAB'
      ? `${laboratoryName}, ${city}`
      : targetCoords
        ? `${targetCoords.lat},${targetCoords.lng}`
        : `${patientAddress}, ${city}`;

  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(mapsDestination)}`;

  const distanceKm = route ? (route.distanceMeters / 1000).toFixed(1) : null;
  const etaMins = route ? Math.max(1, Math.round(route.durationSeconds / 60)) : null;

  return (
    <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex h-8 w-8 items-center justify-center rounded-xl ${
              stage === 'TO_LAB'
                ? 'bg-[#DCFCE7] text-[#15803D]'
                : 'bg-[#FFF4C2] text-[#A16207]'
            }`}
          >
            <Navigation className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#667085]">
              {stage === 'TO_LAB' ? 'Stage 2 • Transit to Laboratory' : 'Stage 1 • Navigation to Patient'}
            </p>
            <p className="text-sm font-bold text-[#101828]">
              {stage === 'TO_LAB' ? laboratoryName : patientAddress}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onRefreshLocation ? (
            <button
              type="button"
              onClick={onRefreshLocation}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] px-3 py-1.5 text-xs font-semibold text-[#344054] hover:border-[#FFCC00] hover:bg-[#FFF9DB]"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh GPS
            </button>
          ) : null}
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#101828] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1F2937]"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[#FFCC00]" /> Open in Maps
          </a>
        </div>
      </div>

      <div
        ref={containerRef}
        className="h-56 w-full overflow-hidden rounded-xl border border-[#E4E7EC] bg-[#F8FAFC]"
        aria-label="Live navigation map"
      />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#475467]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1 font-semibold text-[#101828]">
            <Compass className="h-3.5 w-3.5 text-[#0D9488]" />
            {loadingRoute
              ? 'Calculating OSRM route...'
              : distanceKm && etaMins
                ? `${distanceKm} km • ~${etaMins} min drive`
                : stage === 'TO_LAB'
                  ? `Destination: ${laboratoryName}`
                  : 'GPS coordinates pending — tap Refresh GPS or Open in Maps'}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] text-[#667085]">
          <MapPin className="h-3 w-3" />
          {agentLocation
            ? `GPS ±${Math.round(agentLocation.accuracy)}m`
            : 'Device GPS waiting'}
        </span>
      </div>

      {routeError ? (
        <p className="mt-2 rounded-lg bg-[#FEF3C7] px-2.5 py-1.5 text-[11px] font-medium text-[#92400E]">
          {routeError} Use Open in Maps for turn-by-turn directions.
        </p>
      ) : null}

      {route?.maneuvers && route.maneuvers.length > 0 ? (
        <details className="mt-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-2.5 text-xs">
          <summary className="cursor-pointer font-semibold text-[#101828]">
            Turn-by-Turn Instructions ({route.maneuvers.length} steps)
          </summary>
          <ol className="mt-2 max-h-36 space-y-1 overflow-y-auto pl-4 list-decimal text-[#475467]">
            {route.maneuvers.slice(0, 12).map((step, i) => (
              <li key={`${step.instruction}-${i}`}>
                {step.instruction} ({Math.round(step.distanceMeters)}m)
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </div>
  );
};
