import { randomUUID } from 'node:crypto';
import mongoose, { type ConnectOptions } from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

interface MongoPoolMetrics {
  initCount: number;
  failureCount: number;
  unexpectedCloseCount: number;
  checkoutFailedCount: number;
  poolClearedCount: number;
  slowQueryCount: number;
  checkoutCount: number;
  totalCheckoutDurationMs: number;
  lastConnectedAt: string | null;
  lastDisconnectedAt: string | null;
  lastErrorType: string | null;
}

interface GlobalMongoCache {
  instanceId: string;
  pending: Promise<void> | undefined;
  shuttingDown: boolean;
  listenersAttached: boolean;
  clientListenersAttached: boolean;
  metrics: MongoPoolMetrics;
}

const GLOBAL_CACHE_KEY = '__pathlineMongoManagerCache';

function getCache(): GlobalMongoCache {
  const g = globalThis as unknown as Record<string, GlobalMongoCache | undefined>;
  if (!g[GLOBAL_CACHE_KEY]) {
    g[GLOBAL_CACHE_KEY] = {
      instanceId: `${env.MONGO_APP_NAME}-${randomUUID().slice(0, 8)}`,
      pending: undefined,
      shuttingDown: false,
      listenersAttached: false,
      clientListenersAttached: false,
      metrics: {
        initCount: 0,
        failureCount: 0,
        unexpectedCloseCount: 0,
        checkoutFailedCount: 0,
        poolClearedCount: 0,
        slowQueryCount: 0,
        checkoutCount: 0,
        totalCheckoutDurationMs: 0,
        lastConnectedAt: null,
        lastDisconnectedAt: null,
        lastErrorType: null,
      },
    };
  }
  return g[GLOBAL_CACHE_KEY]!;
}

export function getDatabasePoolOptions(): ConnectOptions & {
  maxPoolSize: number;
  minPoolSize: number;
  maxIdleTimeMS: number;
  serverSelectionTimeoutMS: number;
  waitQueueTimeoutMS: number;
  connectTimeoutMS: number;
  appName: string;
  monitorCommands: boolean;
} {
  return {
    bufferCommands: false,
    autoIndex: env.NODE_ENV !== 'production',
    maxPoolSize: env.MONGO_MAX_POOL_SIZE,
    minPoolSize: Math.min(env.MONGO_MIN_POOL_SIZE, env.MONGO_MAX_POOL_SIZE),
    maxIdleTimeMS: env.MONGO_MAX_IDLE_TIME_MS,
    serverSelectionTimeoutMS: env.MONGO_SERVER_SELECTION_TIMEOUT_MS,
    waitQueueTimeoutMS: env.MONGO_WAIT_QUEUE_TIMEOUT_MS,
    connectTimeoutMS: env.MONGO_CONNECT_TIMEOUT_MS,
    appName: env.MONGO_APP_NAME,
    monitorCommands: env.NODE_ENV !== 'test',
  };
}

function attachClientPoolListeners(): void {
  const cache = getCache();
  if (cache.clientListenersAttached) return;

  const getClient = (mongoose.connection as unknown as { getClient?: () => unknown }).getClient;
  const client = typeof getClient === 'function' ? getClient.call(mongoose.connection) : null;
  if (!client || typeof (client as { on?: unknown }).on !== 'function') return;

  cache.clientListenersAttached = true;
  const emitter = client as {
    on: (event: string, listener: (ev: Record<string, unknown>) => void) => void;
  };
  const checkoutStartByConn = new Map<number, number>();

  emitter.on('connectionCheckOutStarted', (ev) => {
    const id = typeof ev?.connectionId === 'number' ? ev.connectionId : -1;
    if (id >= 0) checkoutStartByConn.set(id, Date.now());
  });

  emitter.on('connectionCheckedOut', (ev) => {
    const id = typeof ev?.connectionId === 'number' ? ev.connectionId : -1;
    const startedAt = id >= 0 ? checkoutStartByConn.get(id) : undefined;
    if (startedAt !== undefined) {
      checkoutStartByConn.delete(id);
      cache.metrics.checkoutCount += 1;
      cache.metrics.totalCheckoutDurationMs += Math.max(0, Date.now() - startedAt);
    }
  });

  emitter.on('connectionCheckOutFailed', (ev) => {
    cache.metrics.checkoutFailedCount += 1;
    logger.warn(
      {
        instanceId: cache.instanceId,
        reason: typeof ev?.reason === 'string' ? ev.reason : 'unknown',
      },
      'MongoDB connection checkout failed',
    );
  });

  emitter.on('connectionPoolCleared', () => {
    cache.metrics.poolClearedCount += 1;
    logger.warn({ instanceId: cache.instanceId }, 'MongoDB connection pool cleared');
  });

  emitter.on('commandSucceeded', (ev) => {
    const durationMs = typeof ev?.duration === 'number' ? ev.duration : 0;
    if (durationMs >= env.MONGO_SLOW_QUERY_MS) {
      cache.metrics.slowQueryCount += 1;
      logger.warn(
        {
          instanceId: cache.instanceId,
          commandName: typeof ev?.commandName === 'string' ? ev.commandName : 'unknown',
          durationMs,
        },
        'Slow MongoDB command detected',
      );
    }
  });
}

function attachConnectionListeners(): void {
  const cache = getCache();
  if (cache.listenersAttached) return;
  cache.listenersAttached = true;

  mongoose.connection.on('connected', () => {
    cache.metrics.lastConnectedAt = new Date().toISOString();
    cache.metrics.lastErrorType = null;
    attachClientPoolListeners();
    logger.info(
      {
        instanceId: cache.instanceId,
        appName: env.MONGO_APP_NAME,
        maxPoolSize: env.MONGO_MAX_POOL_SIZE,
      },
      'MongoDB connection established',
    );
  });

  mongoose.connection.on('reconnected', () => {
    cache.metrics.lastConnectedAt = new Date().toISOString();
    logger.info({ instanceId: cache.instanceId }, 'MongoDB connection re-established');
  });

  mongoose.connection.on('disconnected', () => {
    cache.metrics.lastDisconnectedAt = new Date().toISOString();
    cache.clientListenersAttached = false;
    if (!cache.shuttingDown) {
      cache.metrics.unexpectedCloseCount += 1;
      logger.warn({ instanceId: cache.instanceId }, 'MongoDB connection disconnected unexpectedly');
    }
  });

  mongoose.connection.on('error', (err: unknown) => {
    cache.metrics.failureCount += 1;
    cache.metrics.lastErrorType = err instanceof Error ? err.name : 'Unknown';
    logger.error(
      {
        instanceId: cache.instanceId,
        errorType: cache.metrics.lastErrorType,
      },
      'MongoDB connection error',
    );
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function connectWithBoundedRetry(): Promise<void> {
  const cache = getCache();
  const maxAttempts = Math.max(1, env.MONGO_MAX_CONNECT_RETRIES);
  const options = getDatabasePoolOptions();

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (cache.shuttingDown) {
      throw new Error('Database manager is shutting down');
    }
    try {
      cache.metrics.initCount += 1;
      await mongoose.connect(env.MONGO_URI, options);
      if (mongoose.connection.readyState !== 1) {
        throw new Error('Database disconnected immediately after connect');
      }
      attachClientPoolListeners();
      return;
    } catch (err) {
      lastError = err;
      cache.metrics.failureCount += 1;
      cache.metrics.lastErrorType = err instanceof Error ? err.name : 'Unknown';
      if (attempt < maxAttempts && !cache.shuttingDown) {
        const delayMs = Math.min(2000, 250 * 2 ** (attempt - 1));
        logger.warn(
          {
            instanceId: cache.instanceId,
            attempt,
            maxAttempts,
            delayMs,
            errorType: cache.metrics.lastErrorType,
          },
          'MongoDB connect attempt failed; backing off',
        );
        await sleep(delayMs);
      }
    }
  }
  throw lastError;
}

/**
 * Reuse one centralized Mongoose connection pool per Node.js process (and across dev hot reloads).
 */
export async function ensureDatabase(): Promise<void> {
  const cache = getCache();
  if (cache.shuttingDown) {
    throw new Error('Database is shutting down');
  }
  if (mongoose.connection.readyState === 1) {
    attachConnectionListeners();
    attachClientPoolListeners();
    return;
  }

  attachConnectionListeners();

  if (!cache.pending) {
    cache.pending = connectWithBoundedRetry().finally(() => {
      cache.pending = undefined;
    });
  }

  await cache.pending;
}

export function isDatabaseShuttingDown(): boolean {
  return getCache().shuttingDown;
}

export async function closeDatabase(reason = 'shutdown'): Promise<void> {
  const cache = getCache();
  cache.shuttingDown = true;
  try {
    if (cache.pending) {
      await cache.pending.catch(() => undefined);
    }
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    cache.clientListenersAttached = false;
    logger.info({ instanceId: cache.instanceId, reason }, 'MongoDB connection closed cleanly');
  } finally {
    cache.pending = undefined;
  }
}

/**
 * Reset shutdown flag in test environments after closeDatabase().
 */
export function resetDatabaseShutdownStateForTest(): void {
  const cache = getCache();
  cache.shuttingDown = false;
  cache.pending = undefined;
}

export function getDatabaseDiagnostics() {
  const cache = getCache();
  const readyStateMap: Record<number, string> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const avgCheckoutMs =
    cache.metrics.checkoutCount > 0
      ? Math.round((cache.metrics.totalCheckoutDurationMs / cache.metrics.checkoutCount) * 100) /
        100
      : 0;

  return {
    instanceId: cache.instanceId,
    appName: env.MONGO_APP_NAME,
    state: readyStateMap[mongoose.connection.readyState] ?? 'unknown',
    readyState: mongoose.connection.readyState,
    shuttingDown: cache.shuttingDown,
    poolConfig: {
      maxPoolSize: env.MONGO_MAX_POOL_SIZE,
      minPoolSize: Math.min(env.MONGO_MIN_POOL_SIZE, env.MONGO_MAX_POOL_SIZE),
      maxIdleTimeMS: env.MONGO_MAX_IDLE_TIME_MS,
      serverSelectionTimeoutMS: env.MONGO_SERVER_SELECTION_TIMEOUT_MS,
      waitQueueTimeoutMS: env.MONGO_WAIT_QUEUE_TIMEOUT_MS,
      connectTimeoutMS: env.MONGO_CONNECT_TIMEOUT_MS,
    },
    metrics: {
      initCount: cache.metrics.initCount,
      failureCount: cache.metrics.failureCount,
      unexpectedCloseCount: cache.metrics.unexpectedCloseCount,
      checkoutFailedCount: cache.metrics.checkoutFailedCount,
      poolClearedCount: cache.metrics.poolClearedCount,
      slowQueryCount: cache.metrics.slowQueryCount,
      avgCheckoutLatencyMs: avgCheckoutMs,
      lastConnectedAt: cache.metrics.lastConnectedAt,
      lastDisconnectedAt: cache.metrics.lastDisconnectedAt,
      lastErrorType: cache.metrics.lastErrorType,
    },
  };
}

export async function pingDatabase(): Promise<boolean> {
  const { db, readyState } = mongoose.connection;
  if (readyState !== 1 || !db || getCache().shuttingDown) return false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      db
        .admin()
        .ping()
        .then(() => true),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(false), 2500);
      }),
    ]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
