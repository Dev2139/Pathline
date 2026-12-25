import { env } from '../config/env.js';
import { PlatformSettingModel } from '../models/Governance.js';

export type CatalogAvailabilityMode = 'universal' | 'territory_based';

export const CATALOG_AVAILABILITY_SETTING_KEY = 'catalog_availability_mode';
const CACHE_TTL_MS = 20_000;

let cachedMode: CatalogAvailabilityMode | null = null;
let cacheExpiresAt = 0;

function normalizeMode(raw?: string | null): CatalogAvailabilityMode {
  const value = (raw ?? '').trim().toLowerCase();
  if (value === 'territory_based') return 'territory_based';
  if (value === 'universal') return 'universal';
  return env.CATALOG_AVAILABILITY_MODE === 'territory_based' ? 'territory_based' : 'universal';
}

export function invalidateCatalogAvailabilityCache(): void {
  cachedMode = null;
  cacheExpiresAt = 0;
}

export async function getCatalogAvailabilityMode(): Promise<{
  mode: CatalogAvailabilityMode;
  source: 'database' | 'env';
  updatedAt?: string;
}> {
  const doc = await PlatformSettingModel.findOne({ key: CATALOG_AVAILABILITY_SETTING_KEY })
    .select('value updatedAt')
    .lean();
  if (doc) {
    const mode = normalizeMode(doc.value);
    cachedMode = mode;
    cacheExpiresAt = Date.now() + CACHE_TTL_MS;
    return {
      mode,
      source: 'database',
      updatedAt:
        'updatedAt' in doc && doc.updatedAt instanceof Date
          ? doc.updatedAt.toISOString()
          : undefined,
    };
  }
  const fallback = normalizeMode(env.CATALOG_AVAILABILITY_MODE);
  cachedMode = fallback;
  cacheExpiresAt = Date.now() + CACHE_TTL_MS;
  return { mode: fallback, source: 'env' };
}

export async function isUniversalCatalogEnabled(): Promise<boolean> {
  if (cachedMode && Date.now() < cacheExpiresAt) {
    return cachedMode === 'universal';
  }
  try {
    const { mode } = await getCatalogAvailabilityMode();
    return mode === 'universal';
  } catch {
    return env.CATALOG_AVAILABILITY_MODE !== 'territory_based';
  }
}

export async function setCatalogAvailabilityMode(
  mode: CatalogAvailabilityMode,
): Promise<{
  mode: CatalogAvailabilityMode;
  source: 'database';
  updatedAt?: string;
}> {
  const doc = await PlatformSettingModel.findOneAndUpdate(
    { key: CATALOG_AVAILABILITY_SETTING_KEY },
    {
      $set: {
        category: 'CATALOG',
        value: mode,
        description:
          'Controls whether active tests and packages are available across all locations (universal) or restricted by lab & PIN coverage (territory_based).',
      },
    },
    { upsert: true, new: true },
  ).lean();

  cachedMode = mode;
  cacheExpiresAt = Date.now() + CACHE_TTL_MS;

  return {
    mode,
    source: 'database',
    updatedAt:
      doc && 'updatedAt' in doc && doc.updatedAt instanceof Date
        ? doc.updatedAt.toISOString()
        : undefined,
  };
}
