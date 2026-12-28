/**
 * Persistent IndexedDB cache for NON-SENSITIVE public Pathline data ONLY.
 * Survives page reloads, tab closes, and browser restarts without localStorage's 5 MB cap.
 * NEVER store auth tokens, customer profiles, bookings, reports, addresses, or payments here.
 */

const DB_NAME = 'pathline_public_cache_v1';
const STORE_NAME = 'entries';
const DB_VERSION = 1;
const SCHEMA_VERSION = 1;

export interface IdbCacheEntry<T = unknown> {
  key: string;
  schemaVersion: number;
  savedAt: number;
  expiresAt: number;
  data: T;
}

const DEFAULT_TTL_MS = 24 * 60 * 60_000; // 24 hours max persistence
let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof window.indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

export async function idbSet<T>(key: string, data: T, ttlMs = DEFAULT_TTL_MS): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const now = Date.now();
    const record: IdbCacheEntry<T> = {
      key,
      schemaVersion: SCHEMA_VERSION,
      savedAt: now,
      expiresAt: now + ttlMs,
      data,
    };
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export async function idbGetAllValid(): Promise<IdbCacheEntry[]> {
  const db = await openDb();
  if (!db) return [];
  try {
    return await new Promise<IdbCacheEntry[]>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const now = Date.now();
        const rows = (Array.isArray(req.result) ? req.result : []) as IdbCacheEntry[];
        resolve(
          rows.filter(
            (r) =>
              r &&
              r.schemaVersion === SCHEMA_VERSION &&
              typeof r.expiresAt === 'number' &&
              r.expiresAt > now,
          ),
        );
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function idbClearAll(): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore errors
  }
}
