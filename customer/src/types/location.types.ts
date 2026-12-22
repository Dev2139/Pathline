export interface City {
  id: string;
  name: string;
  slug: string;
  state: string;
  district?: string;
  aliases: string[];
  landmarkName: string;
  landmarkIconKey: string;
  isPopular: boolean;
  isActive: boolean;
  displayOrder: number;
}

export interface ServiceArea {
  id: string;
  cityId: string;
  locality: string;
  pincode: string;
  district?: string;
  isActive: boolean;
  homeCollectionAvailable: boolean;
}

export interface SelectedLocation {
  cityId: string;
  cityName: string;
  state: string;
  landmarkIconKey?: string;
  locality?: string;
  pincode?: string;
  serviceabilityStatus: 'unknown' | 'available' | 'unavailable';
}

export interface ServiceabilityResult {
  serviceable: boolean;
  cityId?: string;
  cityName: string;
  state?: string;
  district?: string;
  locality?: string;
  pincode: string;
  availableLabCount: number;
  franchiseAssigned?: boolean;
  message: string;
}

export interface LocationSearchResult {
  type: 'city' | 'area';
  city: City;
  area?: ServiceArea;
}
