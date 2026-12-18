import { customerApiClient } from './marketplaceService';
import type {
  City,
  LocationSearchResult,
  ServiceArea,
  ServiceabilityResult,
} from '../types/location.types';

interface BackendCity {
  _id: string;
  name: string;
  slug: string;
  state: string;
  aliases: string[];
  landmarkName: string;
  landmarkIconKey: string;
  isPopular: boolean;
  isActive: boolean;
  displayOrder: number;
}

interface BackendArea {
  _id: string;
  cityId: string | BackendCity;
  locality: string;
  pincode: string;
  isActive: boolean;
  homeCollectionAvailable: boolean;
}

function mapCity(c: BackendCity): City {
  return {
    id: c._id,
    name: c.name,
    slug: c.slug,
    state: c.state,
    aliases: c.aliases,
    landmarkName: c.landmarkName,
    landmarkIconKey: c.landmarkIconKey,
    isPopular: c.isPopular,
    isActive: c.isActive,
    displayOrder: c.displayOrder,
  };
}

export const locationService = {
  async getCities(options?: { popularOnly?: boolean }): Promise<City[]> {
    const qs = options?.popularOnly ? '?popular=true' : '';
    const rows = await customerApiClient.get<BackendCity[]>(`/locations/cities${qs}`);
    return rows.map(mapCity);
  },

  async searchLocations(query: string): Promise<LocationSearchResult[]> {
    const q = query.trim();
    if (!q) return [];
    const data = await customerApiClient.get<{ cities: BackendCity[]; areas: BackendArea[] }>(
      `/locations/search?q=${encodeURIComponent(q)}`,
    );
    const results: LocationSearchResult[] = [];
    for (const c of data.cities) {
      results.push({ type: 'city', city: mapCity(c) });
    }
    for (const a of data.areas) {
      if (typeof a.cityId === 'object' && a.cityId !== null) {
        results.push({
          type: 'area',
          city: mapCity(a.cityId),
          area: {
            id: a._id,
            cityId: a.cityId._id,
            locality: a.locality,
            pincode: a.pincode,
            isActive: a.isActive,
            homeCollectionAvailable: a.homeCollectionAvailable,
          },
        });
      }
    }
    return results;
  },

  async getCityAreas(cityId: string): Promise<ServiceArea[]> {
    const rows = await customerApiClient.get<BackendArea[]>(
      `/locations/cities/${encodeURIComponent(cityId)}/areas`,
    );
    return rows.map((a) => ({
      id: a._id,
      cityId: typeof a.cityId === 'string' ? a.cityId : a.cityId._id,
      locality: a.locality,
      pincode: a.pincode,
      isActive: a.isActive,
      homeCollectionAvailable: a.homeCollectionAvailable,
    }));
  },

  async checkServiceability(pincode: string): Promise<ServiceabilityResult> {
    const res = await customerApiClient.get<{
      serviceable: boolean;
      pincode: string;
      locality?: string;
      city?: BackendCity;
      message: string;
    }>(`/locations/serviceability?pincode=${encodeURIComponent(pincode.trim())}`);

    return {
      serviceable: res.serviceable,
      cityId: res.city?._id,
      cityName: res.city?.name ?? 'Unsupported Area',
      state: res.city?.state,
      locality: res.locality,
      pincode: res.pincode,
      availableLabCount: res.serviceable ? 1 : 0,
      message: res.message,
    };
  },

  async reverseGeocode(lat: number, lng: number): Promise<ServiceabilityResult> {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw new Error('Invalid coordinates');
    }
    // Resolve only the postal code. Never send coordinates to the callback API.
    const params = new URLSearchParams({
      latitude: lat.toFixed(3), longitude: lng.toFixed(3), localityLanguage: 'en',
    });
    const response = await fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?' + params, {
      signal: AbortSignal.timeout(8000), referrerPolicy: 'no-referrer',
    });
    if (!response.ok) throw new Error('Location unavailable');
    const place: { countryCode?: string; postcode?: string } = await response.json();
    if (place.countryCode !== 'IN' || !place.postcode || !/^[1-9][0-9]{5}$/.test(place.postcode)) {
      throw new Error('PIN code unavailable');
    }
    return this.checkServiceability(place.postcode);
  },
};
