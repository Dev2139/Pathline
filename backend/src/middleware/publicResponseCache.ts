import { createHash } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

interface CacheEntry {
  body: string;
  etag: string;
  contentType: string;
  statusCode: number;
  expiresAt: number;
}

const MAX_CACHE_ENTRIES = 250;
const TTL_MS = 120_000;
const CACHEABLE_PREFIXES = [
  '/catalog/',
  '/locations/',
  '/customer/reviews',
  '/content/published',
  '/public/',
];
const INVALIDATION_PREFIXES = [
  '/admin/catalogue',
  '/admin/laboratories',
  '/admin/territories',
  '/admin/packages',
  '/admin/tests',
  '/super-admin/settings',
  '/super-admin/catalog',
  '/cms/',
  '/content/',
];

const cache = new Map<string, CacheEntry>();
let catalogVersion = 1;
let catalogUpdatedAt = new Date().toISOString();

export function getCatalogVersion(): { version: number; updatedAt: string } {
  return { version: catalogVersion, updatedAt: catalogUpdatedAt };
}

function isCacheablePublicGet(req: Request): boolean {
  if (req.method !== 'GET') return false;
  if (req.headers.authorization) return false;
  return CACHEABLE_PREFIXES.some((prefix) => req.path.startsWith(prefix));
}

function shouldInvalidateOnMutation(req: Request): boolean {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return false;
  return INVALIDATION_PREFIXES.some((prefix) => req.path.startsWith(prefix));
}

function computeEtag(body: string): string {
  return `W/"${createHash('sha1').update(body).digest('base64url').slice(0, 16)}"`;
}

function pruneIfNeeded(): void {
  if (cache.size <= MAX_CACHE_ENTRIES) return;
  const now = Date.now();
  for (const [key, entry] of cache.entries()) {
    if (entry.expiresAt <= now) cache.delete(key);
  }
  while (cache.size > MAX_CACHE_ENTRIES) {
    const firstKey = cache.keys().next().value;
    if (!firstKey) break;
    cache.delete(firstKey);
  }
}

export function clearPublicResponseCache(): void {
  cache.clear();
  catalogVersion += 1;
  catalogUpdatedAt = new Date().toISOString();
}

/**
 * Lightweight in-memory + ETag + CDN Cache-Control middleware for unauthenticated
 * public GET catalog, location, review, and CMS endpoints.
 * Automatically invalidates on successful Admin/Super Admin mutations to those resources.
 * Mounted before ensureDatabase() so cache hits skip MongoDB completely.
 */
export function publicResponseCache(req: Request, res: Response, next: NextFunction): void {
  if (shouldInvalidateOnMutation(req)) {
    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        clearPublicResponseCache();
      }
    });
    next();
    return;
  }

  if (!isCacheablePublicGet(req)) {
    next();
    return;
  }

  const key = req.originalUrl;
  const hit = cache.get(key);
  const now = Date.now();

  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=120, stale-while-revalidate=600');
  res.setHeader('X-Catalog-Version', String(catalogVersion));

  if (hit && hit.expiresAt > now) {
    res.setHeader('ETag', hit.etag);
    res.setHeader('X-Cache', 'HIT');
    if (req.headers['if-none-match'] === hit.etag) {
      res.status(304).end();
      return;
    }
    res.setHeader('Content-Type', hit.contentType);
    res.status(hit.statusCode).send(hit.body);
    return;
  }

  res.setHeader('X-Cache', 'MISS');

  const originalJson = res.json.bind(res);
  res.json = (payload: unknown) => {
    if (res.statusCode >= 200 && res.statusCode < 300) {
      try {
        const serialized = JSON.stringify(payload);
        if (serialized.length < 1_500_000) {
          const etag = computeEtag(serialized);
          cache.set(key, {
            body: serialized,
            etag,
            contentType: 'application/json; charset=utf-8',
            statusCode: res.statusCode,
            expiresAt: Date.now() + TTL_MS,
          });
          res.setHeader('ETag', etag);
          pruneIfNeeded();
        }
      } catch {
        // Ignore non-serializable payloads
      }
    }
    return originalJson(payload);
  };

  next();
}
