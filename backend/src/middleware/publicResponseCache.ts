import type { Request, Response, NextFunction } from 'express';

interface CacheEntry {
  body: string;
  contentType: string;
  statusCode: number;
  expiresAt: number;
}

const MAX_CACHE_ENTRIES = 250;
const TTL_MS = 45_000;
const CACHEABLE_PREFIXES = [
  '/catalog/',
  '/locations/',
  '/customer/reviews',
  '/content/published',
];

const cache = new Map<string, CacheEntry>();

function isCacheablePublicGet(req: Request): boolean {
  if (req.method !== 'GET') return false;
  if (req.headers.authorization) return false;
  return CACHEABLE_PREFIXES.some((prefix) => req.path.startsWith(prefix));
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
}

/**
 * Lightweight in-memory + CDN Cache-Control middleware for unauthenticated
 * public GET catalog, location, review, and CMS endpoints.
 * Mounted before ensureDatabase() so cache hits skip MongoDB completely.
 */
export function publicResponseCache(req: Request, res: Response, next: NextFunction): void {
  if (!isCacheablePublicGet(req)) {
    next();
    return;
  }

  const key = req.originalUrl;
  const hit = cache.get(key);
  const now = Date.now();

  res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=60, stale-while-revalidate=300');

  if (hit && hit.expiresAt > now) {
    res.setHeader('X-Cache', 'HIT');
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
        if (serialized.length < 512_000) {
          cache.set(key, {
            body: serialized,
            contentType: 'application/json; charset=utf-8',
            statusCode: res.statusCode,
            expiresAt: Date.now() + TTL_MS,
          });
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
