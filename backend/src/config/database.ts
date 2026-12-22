import mongoose from 'mongoose';
import { env } from './env.js';

let pending: Promise<void> | undefined;

// One driver pool per warm function. A failed attempt must not poison later requests.
export async function ensureDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 1) return;
  if (!pending) {
    pending = mongoose
      .connect(env.MONGO_URI, {
        bufferCommands: false,
        serverSelectionTimeoutMS: 8000,
        connectTimeoutMS: 8000,
        maxPoolSize: 10,
        minPoolSize: 0,
        autoIndex: env.NODE_ENV !== 'production',
      })
      .then(() => {
        if (mongoose.connection.readyState !== 1) throw new Error('Database disconnected');
      })
      .finally(() => {
        pending = undefined;
      });
  }
  await pending;
}

export async function pingDatabase(): Promise<boolean> {
  const { db, readyState } = mongoose.connection;
  if (readyState !== 1 || !db) return false;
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
