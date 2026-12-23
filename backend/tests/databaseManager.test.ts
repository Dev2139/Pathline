import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import {
  closeDatabase,
  ensureDatabase,
  getDatabaseDiagnostics,
  getDatabasePoolOptions,
  isDatabaseShuttingDown,
  resetDatabaseShutdownStateForTest,
} from '../src/config/database.js';

describe('Centralized MongoDB Connection Manager & Lifecycle', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    resetDatabaseShutdownStateForTest();
    Object.defineProperty(mongoose.connection, 'readyState', {
      value: 0,
      configurable: true,
      writable: true,
    });
  });

  it('provides bounded, non-deprecated connection pool options', () => {
    const opts = getDatabasePoolOptions();
    expect(opts.maxPoolSize).toBeGreaterThanOrEqual(1);
    expect(opts.maxPoolSize).toBeLessThanOrEqual(50);
    expect(opts.minPoolSize).toBeGreaterThanOrEqual(0);
    expect(opts.minPoolSize).toBeLessThanOrEqual(opts.maxPoolSize);
    expect(opts.maxIdleTimeMS).toBeGreaterThanOrEqual(1000);
    expect(opts.serverSelectionTimeoutMS).toBeGreaterThanOrEqual(1000);
    expect(opts.waitQueueTimeoutMS).toBeGreaterThanOrEqual(1000);
    expect(opts.connectTimeoutMS).toBeGreaterThanOrEqual(1000);
    expect(opts.appName).toBeTruthy();
    expect(opts.bufferCommands).toBe(false);
    expect('useNewUrlParser' in opts).toBe(false);
    expect('useUnifiedTopology' in opts).toBe(false);
  });

  it('deduplicates concurrent ensureDatabase() calls and reuses an active connection', async () => {
    let resolveConnect!: () => void;
    const connectSpy = vi.spyOn(mongoose, 'connect').mockImplementation(
      () =>
        new Promise<typeof mongoose>((resolve) => {
          resolveConnect = () => {
            Object.defineProperty(mongoose.connection, 'readyState', {
              value: 1,
              configurable: true,
              writable: true,
            });
            resolve(mongoose);
          };
        }),
    );

    const p1 = ensureDatabase();
    const p2 = ensureDatabase();
    const p3 = ensureDatabase();

    expect(connectSpy).toHaveBeenCalledTimes(1);
    resolveConnect();
    await Promise.all([p1, p2, p3]);

    // Reuse active connection (readyState === 1) without calling mongoose.connect again
    await ensureDatabase();
    expect(connectSpy).toHaveBeenCalledTimes(1);
  });

  it('recovers cleanly after bounded retries fail without poisoning future attempts', async () => {
    const connectSpy = vi
      .spyOn(mongoose, 'connect')
      .mockRejectedValueOnce(new Error('Transient network failure 1'))
      .mockRejectedValueOnce(new Error('Transient network failure 2'))
      .mockRejectedValueOnce(new Error('Transient network failure 3'))
      .mockImplementationOnce(async () => {
        Object.defineProperty(mongoose.connection, 'readyState', {
          value: 1,
          configurable: true,
          writable: true,
        });
        return mongoose;
      });

    await expect(ensureDatabase()).rejects.toThrow('Transient network failure 3');
    await expect(ensureDatabase()).resolves.toBeUndefined();
    expect(connectSpy).toHaveBeenCalledTimes(4);
  });

  it('handles graceful shutdown idempotently and rejects DB-dependent traffic during shutdown', async () => {
    Object.defineProperty(mongoose.connection, 'readyState', {
      value: 1,
      configurable: true,
      writable: true,
    });
    const disconnectSpy = vi.spyOn(mongoose, 'disconnect').mockImplementation(async () => {
      Object.defineProperty(mongoose.connection, 'readyState', {
        value: 0,
        configurable: true,
        writable: true,
      });
    });

    await closeDatabase('SIGTERM');
    await closeDatabase('SIGINT');

    expect(isDatabaseShuttingDown()).toBe(true);
    expect(disconnectSpy).toHaveBeenCalledTimes(1);

    const app = createApp({ manageDatabase: true });
    const res = await request(app).get('/api/v1/catalog/tests');
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('SERVICE_UNAVAILABLE');
  });

  it('reports safe readiness diagnostics without exposing credentials or connection URIs', async () => {
    const app = createApp({ manageDatabase: true });
    vi.spyOn(mongoose, 'connect').mockRejectedValue(new Error('MongoServerSelectionError'));

    const apiRes = await request(app).get('/api/v1/catalog/tests');
    expect(apiRes.status).toBe(503);
    expect(apiRes.body.error.code).toBe('SERVICE_UNAVAILABLE');

    const readyRes = await request(app).get('/api/v1/ready');
    expect(readyRes.status).toBe(503);
    expect(readyRes.body.data.status).toBe('degraded');
    expect(readyRes.body.data.dependencies.mongodb).toBe('disconnected');
    expect(readyRes.body.data.database.appName).toBeTruthy();

    const diagText = JSON.stringify(getDatabaseDiagnostics());
    expect(diagText).not.toContain('mongodb://');
    expect(diagText).not.toContain('mongodb+srv://');
    expect(diagText).not.toContain('password');
  });
});
