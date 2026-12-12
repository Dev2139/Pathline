import type { IncomingMessage, ServerResponse } from 'node:http';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';

const app = createApp();
let connectPromise: Promise<typeof mongoose> | null = null;

async function ensureDbConnected(): Promise<void> {
  if (mongoose.connection.readyState === 1) return;
  if (!connectPromise) {
    connectPromise = mongoose.connect(env.MONGO_URI).catch((err) => {
      connectPromise = null;
      throw err;
    });
  }
  await connectPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await ensureDbConnected();
  app(req, res);
}
