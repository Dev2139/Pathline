import { env } from '../config/env.js';

export interface RouteManeuver {
  instruction: string;
  distanceMeters: number;
  durationSeconds: number;
}

export interface RouteResult {
  distanceMeters: number;
  durationSeconds: number;
  polyline: Array<[number, number]>; // [lng, lat]
  maneuvers: RouteManeuver[];
}

const OSRM_BASE = process.env.OSRM_BASE_URL || 'https://router.project-osrm.org';

function decodePolyline(encoded: string): Array<[number, number]> {
  // Google polyline decoding
  const points: Array<[number, number]> = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let b: number;
    let shift = 0;
    let result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lat += dlat;
    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lng += dlng;
    points.push([lng / 1e5, lat / 1e5]);
  }
  return points;
}

/**
 * Get a driving route between two coordinates using OSRM.
 * Returns distance, duration, decoded polyline and maneuver instructions.
 */
export async function getDrivingRoute(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): Promise<RouteResult> {
  const coords = `${from.lng},${from.lat};${to.lng},${to.lat}`;
  const url = `${OSRM_BASE}/route/v1/driving/${coords}?overview=full&geometries=polyline&steps=true`;

  const res = await fetch(url, {
    headers: { 'User-Agent': 'pathline-backend' },
  });
  if (!res.ok) {
    throw new Error(`Routing service unavailable: ${res.status}`);
  }
  const data = (await res.json()) as {
    routes?: Array<{
      distance: number;
      duration: number;
      geometry: string;
      legs?: Array<{
        steps?: Array<{
          name?: string;
          maneuver?: { type?: string; modifier?: string };
          distance: number;
          duration: number;
        }>;
      }>;
    }>;
  };

  const route = data.routes?.[0];
  if (!route) {
    throw new Error('No route found');
  }

  const maneuvers: RouteManeuver[] = [];
  for (const leg of route.legs ?? []) {
    for (const step of leg.steps ?? []) {
      const parts: string[] = [];
      if (step.maneuver?.modifier) parts.push(step.maneuver.modifier);
      if (step.maneuver?.type) parts.push(step.maneuver.type);
      const instruction = [parts.join(' '), step.name].filter(Boolean).join(' onto ') || 'Continue';
      maneuvers.push({
        instruction: `${instruction} (${Math.round(step.distance)} m)`,
        distanceMeters: Math.round(step.distance),
        durationSeconds: Math.round(step.duration),
      });
    }
  }

  return {
    distanceMeters: Math.round(route.distance),
    durationSeconds: Math.round(route.duration),
    polyline: decodePolyline(route.geometry),
    maneuvers,
  };
}
