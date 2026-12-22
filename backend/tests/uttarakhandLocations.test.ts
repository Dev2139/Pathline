import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { CityModel, ServiceAreaModel, StateModel } from '../src/models/Location.js';
import { LaboratoryModel } from '../src/models/Partner.js';
import {
  getCityMetaForUttarakhand,
  loadUttarakhandPinsFromExcel,
} from '../src/utils/uttarakhandPinsExcel.js';

describe('Uttarakhand PIN Excel Dataset & Dynamic Location Routes', () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('dynamically parses all 188 PINs, 155 cities, and 13 districts from Uttarakhand_PIN_Code_List.xlsx', () => {
    const dataset = loadUttarakhandPinsFromExcel();
    expect(dataset.records).toHaveLength(188);
    expect(dataset.cities).toHaveLength(155);
    expect(dataset.districts).toHaveLength(13);

    const haldwaniPin = dataset.pinMap.get('263139');
    expect(haldwaniPin).toMatchObject({
      state: 'Uttarakhand',
      district: 'Nainital',
      city: 'Haldwani',
      area: 'Haldwani H.O.',
      pincode: '263139',
    });

    const popular = dataset.cities.filter((c) => c.isPopular);
    expect(popular.map((c) => c.name)).toEqual([
      'Dehradun',
      'Haridwar',
      'Haldwani',
      'Rishikesh',
      'Nainital',
      'Roorkee',
      'Rudrapur',
    ]);
    expect(popular.every((c) => c.landmarkIconKey !== 'default' && Boolean(c.landmarkIconKey))).toBe(true);
    expect(getCityMetaForUttarakhand('Almora', 'Almora').landmarkIconKey).toBe('almora');
  });

  it('serves popular Uttarakhand cities with landmark icons and validates Uttarakhand PIN serviceability', async () => {
    vi.spyOn(StateModel, 'find').mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([{ name: 'Uttarakhand' }]),
      }),
    } as never);

    vi.spyOn(CityModel, 'find').mockReturnValue({
      sort: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          {
            _id: 'city-ddn',
            name: 'Dehradun',
            slug: 'uttarakhand-dehradun',
            state: 'Uttarakhand',
            district: 'Dehradun',
            aliases: ['Doon'],
            landmarkName: 'Ghanta Ghar & Shivalik Hills',
            landmarkIconKey: 'default',
            isPopular: true,
            isActive: true,
            displayOrder: 1,
          },
          {
            _id: 'city-hal',
            name: 'Haldwani',
            slug: 'uttarakhand-haldwani',
            state: 'Uttarakhand',
            district: 'Nainital',
            aliases: ['Nainital Foothills'],
            landmarkName: 'Gateway to Kumaon',
            landmarkIconKey: 'haldwani',
            isPopular: true,
            isActive: true,
            displayOrder: 3,
          },
        ]),
      }),
    } as never);

    const citiesRes = await request(app).get('/api/v1/locations/cities?popular=true');
    expect(citiesRes.status).toBe(200);
    expect(citiesRes.body.data).toHaveLength(2);
    expect(citiesRes.body.data[0].landmarkIconKey).toBe('dehradun');
    expect(citiesRes.body.data[1].landmarkIconKey).toBe('haldwani');

    vi.spyOn(ServiceAreaModel, 'findOne').mockReturnValue({
      populate: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({
          _id: 'area-263139',
          cityId: {
            _id: 'city-hal',
            name: 'Haldwani',
            slug: 'uttarakhand-haldwani',
            state: 'Uttarakhand',
            district: 'Nainital',
          },
          citySlug: 'uttarakhand-haldwani',
          cityName: 'Haldwani',
          district: 'Nainital',
          state: 'Uttarakhand',
          locality: 'Haldwani H.O.',
          areaName: 'Haldwani H.O.',
          pincode: '263139',
          isActive: true,
          homeCollectionAvailable: true,
          isServiceable: true,
        }),
      }),
    } as never);

    vi.spyOn(LaboratoryModel, 'countDocuments').mockResolvedValue(0 as never);

    const validPinRes = await request(app).get('/api/v1/locations/serviceability?pincode=263139');
    expect(validPinRes.status).toBe(200);
    expect(validPinRes.body.data.serviceable).toBe(true);
    expect(validPinRes.body.data.city.name).toBe('Haldwani');
    expect(validPinRes.body.data.locality).toBe('Haldwani H.O.');

    vi.spyOn(ServiceAreaModel, 'findOne').mockReturnValue({
      populate: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue(null),
      }),
    } as never);

    const outsidePinRes = await request(app).get('/api/v1/locations/serviceability?pincode=380015');
    expect(outsidePinRes.status).toBe(200);
    expect(outsidePinRes.body.data.serviceable).toBe(false);
  });
});
