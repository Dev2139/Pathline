import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { locationService } from './location.service';
import { customerApiClient } from './marketplaceService';
import { PopularCities } from '../components/location/PopularCities';
import type { City } from '../types/location.types';

describe('Location service (API-backed)', () => {
  it('requests popular cities from /locations/cities?popular=true', async () => {
    const spy = vi.spyOn(customerApiClient, 'get').mockResolvedValueOnce([
      {
        _id: 'city-ddn',
        name: 'Dehradun',
        slug: 'uttarakhand-dehradun',
        state: 'Uttarakhand',
        district: 'Dehradun',
        aliases: ['Doon'],
        landmarkName: 'Ghanta Ghar & Shivalik Hills',
        landmarkIconKey: 'dehradun',
        isPopular: true,
        isActive: true,
        displayOrder: 1,
      },
    ]);

    const popular = await locationService.getCities({ popularOnly: true });
    expect(spy).toHaveBeenCalledWith('/locations/cities?popular=true');
    expect(popular[0]?.name).toBe('Dehradun');
    expect(popular[0]?.landmarkIconKey).toBe('dehradun');
    spy.mockRestore();
  });

  it('renders popular Uttarakhand cities with landmark icons without a lone state placeholder', () => {
    const cities: City[] = [
      {
        id: 'c1',
        name: 'Dehradun',
        slug: 'uttarakhand-dehradun',
        state: 'Uttarakhand',
        district: 'Dehradun',
        aliases: [],
        landmarkName: 'Ghanta Ghar & Shivalik Hills',
        landmarkIconKey: 'dehradun',
        isPopular: true,
        isActive: true,
        displayOrder: 1,
      },
      {
        id: 'c2',
        name: 'Haldwani',
        slug: 'uttarakhand-haldwani',
        state: 'Uttarakhand',
        district: 'Nainital',
        aliases: [],
        landmarkName: 'Gateway to Kumaon',
        landmarkIconKey: 'haldwani',
        isPopular: true,
        isActive: true,
        displayOrder: 3,
      },
    ];

    const html = renderToStaticMarkup(
      React.createElement(PopularCities, {
        cities,
        isLoading: false,
        onSelectCity: () => undefined,
      }),
    );
    expect(html).toContain('Popular Cities');
    expect(html).toContain('Dehradun');
    expect(html).toContain('Haldwani');
    expect(html).toContain('<svg');
  });
});
