import { describe, expect, it, vi } from 'vitest';
import { locationService } from './location.service';
import { customerApiClient } from './marketplaceService';

describe('Location service (API-backed)', () => {
  it('requests popular cities from /locations/cities?popular=true', async () => {
    const spy = vi.spyOn(customerApiClient, 'get').mockResolvedValueOnce([
      {
        _id: 'city-amd',
        name: 'Ahmedabad',
        slug: 'ahmedabad',
        state: 'Gujarat',
        aliases: ['amdavad'],
        landmarkName: 'Sidi Saiyyed Jali',
        landmarkIconKey: 'ahmedabad',
        isPopular: true,
        isActive: true,
        displayOrder: 1,
      },
    ]);

    const popular = await locationService.getCities({ popularOnly: true });
    expect(spy).toHaveBeenCalledWith('/locations/cities?popular=true');
    expect(popular[0]?.name).toBe('Ahmedabad');
    spy.mockRestore();
  });
});
