export interface AqiLookupResult {
  liveAvailable: boolean;
  configured: boolean;
  provider?: string;
  city?: string;
  aqi?: number;
  category?: string;
  dominantPollutant?: string;
  observedAt?: string;
  cached?: boolean;
  reason?: string;
}

const CACHE = new Map<string, { expiresAt: number; data: AqiLookupResult }>();

export function classifyNaqi(aqi: number): string {
  if (aqi <= 50) return 'Good';
  if (aqi <= 100) return 'Satisfactory';
  if (aqi <= 200) return 'Moderate';
  if (aqi <= 300) return 'Poor';
  if (aqi <= 400) return 'Very Poor';
  return 'Severe';
}

export function isAqiConfigured(): boolean {
  return Boolean(process.env.AQI_API_KEY?.trim());
}

export async function lookupLiveAqi(params: {
  city?: string;
  lat?: number;
  lon?: number;
}): Promise<AqiLookupResult> {
  const apiKey = process.env.AQI_API_KEY?.trim();
  const provider = (process.env.AQI_PROVIDER?.trim() || 'waqi').toLowerCase();
  const ttlSeconds = Math.max(60, Number.parseInt(process.env.AQI_CACHE_TTL_SECONDS || '900', 10) || 900);
  const timeoutMs = Math.max(1500, Number.parseInt(process.env.AQI_REQUEST_TIMEOUT_MS || '8000', 10) || 8000);

  if (!apiKey) {
    return {
      liveAvailable: false,
      configured: false,
      reason: 'Live AQI API key is not configured on the backend. Enter the latest CPCB/SAFAR reading manually.',
    };
  }

  const cityKey = params.city?.trim().toLowerCase() || '';
  const hasCoords = Number.isFinite(params.lat) && Number.isFinite(params.lon);
  const cacheKey = hasCoords
    ? `${provider}:geo:${params.lat!.toFixed(2)},${params.lon!.toFixed(2)}`
    : `${provider}:city:${cityKey}`;

  if (!cityKey && !hasCoords) {
    return { liveAvailable: false, configured: true, provider, reason: 'Please provide a city name or coordinates.' };
  }

  const cached = CACHE.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.data, cached: true };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    if (provider === 'waqi') {
      const target = hasCoords
        ? `geo:${params.lat};${params.lon}`
        : encodeURIComponent(cityKey);
      const url = `https://api.waqi.info/feed/${target}/?token=${encodeURIComponent(apiKey)}`;
      const resp = await fetch(url, { signal: controller.signal });
      if (!resp.ok) {
        return { liveAvailable: false, configured: true, provider: 'WAQI', reason: `AQI provider returned HTTP ${resp.status}.` };
      }
      const json = (await resp.json()) as {
        status?: string;
        data?: {
          aqi?: number | string;
          dominentpol?: string;
          city?: { name?: string };
          time?: { iso?: string };
        };
      };
      const aqiVal = Number(json?.data?.aqi);
      if (json?.status !== 'ok' || !Number.isFinite(aqiVal)) {
        return { liveAvailable: false, configured: true, provider: 'WAQI', reason: 'No live AQI station reading found for this location.' };
      }
      const result: AqiLookupResult = {
        liveAvailable: true,
        configured: true,
        provider: 'WAQI (World Air Quality Index)',
        city: json.data?.city?.name || params.city || 'Selected Location',
        aqi: Math.round(aqiVal),
        category: classifyNaqi(Math.round(aqiVal)),
        dominantPollutant: json.data?.dominentpol?.toUpperCase(),
        observedAt: json.data?.time?.iso || new Date().toISOString(),
      };
      CACHE.set(cacheKey, { expiresAt: Date.now() + ttlSeconds * 1000, data: result });
      return result;
    }

    return {
      liveAvailable: false,
      configured: true,
      provider,
      reason: `Unsupported AQI_PROVIDER "${provider}". Supported: waqi.`,
    };
  } catch (err) {
    return {
      liveAvailable: false,
      configured: true,
      provider,
      reason: err instanceof Error && err.name === 'AbortError'
        ? 'AQI provider request timed out.'
        : 'Unable to reach live AQI provider right now.',
    };
  } finally {
    clearTimeout(timer);
  }
}
