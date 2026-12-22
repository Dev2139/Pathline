import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import XLSX from 'xlsx';
import { CityModel, ServiceAreaModel, StateModel } from '../models/Location.js';

export interface ExcelPinRecord {
  state: string;
  district: string;
  city: string;
  area: string;
  citySlug: string;
  pincode: string;
}

export interface ExcelCityRecord {
  name: string;
  slug: string;
  state: string;
  district: string;
  aliases: string[];
  landmarkName: string;
  landmarkIconKey: string;
  isPopular: boolean;
  displayOrder: number;
  pinCount: number;
}

export interface ParsedUttarakhandPinsDataset {
  workbookPath: string;
  mtimeMs: number;
  records: ExcelPinRecord[];
  cities: ExcelCityRecord[];
  pinMap: Map<string, ExcelPinRecord>;
  districts: string[];
}

interface CityMetaSpec {
  landmarkName: string;
  landmarkIconKey: string;
  isPopular: boolean;
  displayOrder: number;
  aliases: string[];
}

export const UTTARAKHAND_CITY_META: Record<string, CityMetaSpec> = {
  dehradun: {
    landmarkName: 'Ghanta Ghar & Shivalik Hills',
    landmarkIconKey: 'dehradun',
    isPopular: true,
    displayOrder: 1,
    aliases: ['Doon', 'Dehradun District'],
  },
  haridwar: {
    landmarkName: 'Har Ki Pauri',
    landmarkIconKey: 'haridwar',
    isPopular: true,
    displayOrder: 2,
    aliases: ['Hardwar', 'Haridwar District'],
  },
  haldwani: {
    landmarkName: 'Gateway to Kumaon',
    landmarkIconKey: 'haldwani',
    isPopular: true,
    displayOrder: 3,
    aliases: ['Haldwani-cum-Kathgodam', 'Nainital Foothills'],
  },
  rishikesh: {
    landmarkName: 'Lakshman Jhula',
    landmarkIconKey: 'rishikesh',
    isPopular: true,
    displayOrder: 4,
    aliases: ['Yoga Capital', 'Muni Ki Reti'],
  },
  nainital: {
    landmarkName: 'Naini Lake',
    landmarkIconKey: 'nainital',
    isPopular: true,
    displayOrder: 5,
    aliases: ['Lake District', 'Tallital', 'Mallital'],
  },
  roorkee: {
    landmarkName: 'Solani Aqueduct & Thomason Dome',
    landmarkIconKey: 'roorkee',
    isPopular: true,
    displayOrder: 6,
    aliases: ['IIT Roorkee'],
  },
  rudrapur: {
    landmarkName: 'Atariya Landmark & Tarai Hub',
    landmarkIconKey: 'rudrapur',
    isPopular: true,
    displayOrder: 7,
    aliases: ['Udham Singh Nagar', 'US Nagar'],
  },
  almora: {
    landmarkName: 'Bright End Corner',
    landmarkIconKey: 'almora',
    isPopular: false,
    displayOrder: 11,
    aliases: ['Almora District'],
  },
  pithoragarh: {
    landmarkName: 'Soar Valley Peaks',
    landmarkIconKey: 'pithoragarh',
    isPopular: false,
    displayOrder: 12,
    aliases: ['Little Kashmir'],
  },
  srinagar: {
    landmarkName: 'Alaknanda Valley',
    landmarkIconKey: 'srinagar',
    isPopular: false,
    displayOrder: 13,
    aliases: ['Srinagar Garhwal'],
  },
  kotdwar: {
    landmarkName: 'Sidhbali Gateway',
    landmarkIconKey: 'kotdwar',
    isPopular: false,
    displayOrder: 14,
    aliases: ['Kotdwara'],
  },
  'new tehri': {
    landmarkName: 'Tehri Lake & Dam',
    landmarkIconKey: 'new-tehri',
    isPopular: false,
    displayOrder: 15,
    aliases: ['Tehri', 'Tehri Garhwal'],
  },
  uttarkashi: {
    landmarkName: 'Bhagirathi Valley',
    landmarkIconKey: 'uttarkashi',
    isPopular: false,
    displayOrder: 16,
    aliases: ['Kashi Vishwanath'],
  },
  champawat: {
    landmarkName: 'Baleshwar Heritage',
    landmarkIconKey: 'champawat',
    isPopular: false,
    displayOrder: 17,
    aliases: [],
  },
  bageshwar: {
    landmarkName: 'Bagnath Sangam',
    landmarkIconKey: 'bageshwar',
    isPopular: false,
    displayOrder: 18,
    aliases: ['Sarayu Gomti Confluence'],
  },
  rudraprayag: {
    landmarkName: 'Alaknanda Mandakini Sangam',
    landmarkIconKey: 'rudraprayag',
    isPopular: false,
    displayOrder: 19,
    aliases: [],
  },
};

export function toLocationSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getCityMetaForUttarakhand(cityName: string, district?: string): CityMetaSpec {
  const key = cityName.trim().toLowerCase();
  const specific = UTTARAKHAND_CITY_META[key];
  if (specific) {
    return {
      ...specific,
      aliases: Array.from(
        new Set([...specific.aliases, ...(district ? [district] : [])].filter(Boolean)),
      ),
    };
  }
  return {
    landmarkName: district ? `${district} Hills` : `${cityName} Hills`,
    landmarkIconKey: 'uttarakhand-hills',
    isPopular: false,
    displayOrder: 100,
    aliases: district ? [district] : [],
  };
}

export function resolveUttarakhandPinWorkbookPath(): string {
  const currentFileDir = path.dirname(fileURLToPath(import.meta.url));
  const candidateDirs = [
    process.cwd(),
    path.resolve(process.cwd(), 'backend'),
    path.resolve(process.cwd(), '..'),
    path.resolve(currentFileDir, '../..'),
    path.resolve(currentFileDir, '../../..'),
    path.resolve(currentFileDir, '../../../backend'),
  ];
  const candidateFiles = ['Uttarakhand_PIN_Code_List.xlsx', 'Uttarakhand_PIN_Code_List(1).xlsx'];

  for (const dir of candidateDirs) {
    for (const fileName of candidateFiles) {
      const fullPath = path.join(dir, fileName);
      if (fs.existsSync(fullPath)) {
        return fullPath;
      }
    }
  }

  throw new Error(
    `Could not locate Uttarakhand_PIN_Code_List.xlsx in [${candidateDirs.join(', ')}]`,
  );
}

let cachedDataset: ParsedUttarakhandPinsDataset | null = null;

export function loadUttarakhandPinsFromExcel(): ParsedUttarakhandPinsDataset {
  const workbookPath = resolveUttarakhandPinWorkbookPath();
  const stat = fs.statSync(workbookPath);
  if (
    cachedDataset &&
    cachedDataset.workbookPath === workbookPath &&
    cachedDataset.mtimeMs === stat.mtimeMs
  ) {
    return cachedDataset;
  }

  const wb = XLSX.readFile(workbookPath);
  const sheet = wb.Sheets['Uttarakhand PINs'] ?? wb.Sheets[wb.SheetNames[0]!];
  if (!sheet) {
    throw new Error('Uttarakhand PINs worksheet not found in workbook');
  }

  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  const records: ExcelPinRecord[] = [];
  const pinMap = new Map<string, ExcelPinRecord>();
  const cityCounts = new Map<string, { city: string; state: string; district: string; count: number }>();
  const districtSet = new Set<string>();

  for (const row of rows) {
    const state = String(row['State'] ?? '').replace(/\s+/g, ' ').trim();
    const district = String(row['District'] ?? '').replace(/\s+/g, ' ').trim();
    const city = String(row['City / Town'] ?? row['City'] ?? '').replace(/\s+/g, ' ').trim();
    const area = String(row['Area / Post Office'] ?? row['Area'] ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    const pincode = String(row['PIN Code'] ?? row['Pincode'] ?? '')
      .trim()
      .replace(/\D/g, '')
      .padStart(6, '0');

    if (!state || !district || !city || !/^[1-9]\d{5}$/.test(pincode) || pinMap.has(pincode)) {
      continue;
    }

    const citySlug = toLocationSlug(`${state}-${city}`);
    const record: ExcelPinRecord = {
      state,
      district,
      city,
      area: area || city,
      citySlug,
      pincode,
    };

    records.push(record);
    pinMap.set(pincode, record);
    districtSet.add(district);

    const existing = cityCounts.get(citySlug);
    if (existing) {
      existing.count += 1;
    } else {
      cityCounts.set(citySlug, { city, state, district, count: 1 });
    }
  }

  const cities: ExcelCityRecord[] = Array.from(cityCounts.entries())
    .map(([slug, info]) => {
      const meta = getCityMetaForUttarakhand(info.city, info.district);
      return {
        name: info.city,
        slug,
        state: info.state,
        district: info.district,
        aliases: meta.aliases,
        landmarkName: meta.landmarkName,
        landmarkIconKey: meta.landmarkIconKey,
        isPopular: meta.isPopular,
        displayOrder: meta.displayOrder,
        pinCount: info.count,
      };
    })
    .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));

  cachedDataset = {
    workbookPath,
    mtimeMs: stat.mtimeMs,
    records,
    cities,
    pinMap,
    districts: Array.from(districtSet).sort((a, b) => a.localeCompare(b)),
  };

  return cachedDataset;
}

let inFlightSync: Promise<void> | null = null;
let lastSyncedMtimeMs = -1;
let lastSyncedAtMs = 0;
const SYNC_RECHECK_TTL_MS = 5 * 60_000;

export async function ensureUttarakhandLocationsSynced(force = false): Promise<void> {
  if (process.env.NODE_ENV === 'test' && !force) {
    return;
  }

  const dataset = loadUttarakhandPinsFromExcel();
  const now = Date.now();
  if (
    !force &&
    lastSyncedMtimeMs === dataset.mtimeMs &&
    now - lastSyncedAtMs < SYNC_RECHECK_TTL_MS
  ) {
    return;
  }

  if (inFlightSync) {
    await inFlightSync;
    return;
  }

  inFlightSync = (async () => {
    try {
      // Ensure Uttarakhand operational state exists and is active if missing or no states are active
      const existingUkState = await StateModel.findOne({
        $or: [{ code: 'UK' }, { name: /^uttarakhand$/i }],
      }).lean();

      if (!existingUkState) {
        await StateModel.findOneAndUpdate(
          { code: 'UK' },
          {
            $set: {
              name: 'Uttarakhand',
              code: 'UK',
              operationalStatus: 'ACTIVE',
              notes: 'Primary active franchise operational state',
            },
          },
          { upsert: true },
        );
      } else if (existingUkState.operationalStatus !== 'ACTIVE') {
        const anyActiveState = await StateModel.exists({ operationalStatus: 'ACTIVE' });
        if (!anyActiveState) {
          await StateModel.updateOne(
            { _id: existingUkState._id },
            { $set: { operationalStatus: 'ACTIVE' } },
          );
        }
      }

      const [ukCitiesCount, ukAreasCount, popularSample] = await Promise.all([
        CityModel.countDocuments({ state: /^uttarakhand$/i, isActive: true }),
        ServiceAreaModel.countDocuments({ state: /^uttarakhand$/i, isActive: { $ne: false } }),
        CityModel.findOne({ slug: 'uttarakhand-dehradun' })
          .select('landmarkIconKey isPopular isActive')
          .lean(),
      ]);

      const needsSync =
        force ||
        ukCitiesCount < dataset.cities.length ||
        ukAreasCount < dataset.records.length ||
        !popularSample ||
        !popularSample.isActive ||
        !popularSample.isPopular ||
        popularSample.landmarkIconKey !== 'dehradun';

      if (needsSync) {
        if (dataset.cities.length > 0) {
          await CityModel.bulkWrite(
            dataset.cities.map((c) => ({
              updateOne: {
                filter: { slug: c.slug },
                update: {
                  $set: {
                    name: c.name,
                    slug: c.slug,
                    state: c.state,
                    district: c.district,
                    aliases: c.aliases,
                    landmarkName: c.landmarkName,
                    landmarkIconKey: c.landmarkIconKey,
                    isPopular: c.isPopular,
                    isActive: true,
                    displayOrder: c.displayOrder,
                  },
                },
                upsert: true,
              },
            })),
            { ordered: false },
          );
        }

        const syncedCities = await CityModel.find({
          slug: { $in: dataset.cities.map((c) => c.slug) },
        })
          .select('_id slug')
          .lean();
        const cityIdBySlug = new Map(syncedCities.map((c) => [c.slug.toLowerCase(), c._id]));

        if (dataset.records.length > 0) {
          await ServiceAreaModel.bulkWrite(
            dataset.records.map((rec) => {
              const cityId = cityIdBySlug.get(rec.citySlug.toLowerCase());
              return {
                updateOne: {
                  filter: { pincode: rec.pincode },
                  update: {
                    $set: {
                      ...(cityId ? { cityId } : {}),
                      citySlug: rec.citySlug,
                      cityName: rec.city,
                      district: rec.district,
                      state: rec.state,
                      locality: rec.area,
                      areaName: rec.area,
                      pincode: rec.pincode,
                      isActive: true,
                      homeCollectionAvailable: true,
                      isServiceable: true,
                    },
                  },
                  upsert: true,
                },
              };
            }),
            { ordered: false },
          );
        }
      }

      lastSyncedMtimeMs = dataset.mtimeMs;
      lastSyncedAtMs = Date.now();
    } finally {
      inFlightSync = null;
    }
  })();

  await inFlightSync;
}
