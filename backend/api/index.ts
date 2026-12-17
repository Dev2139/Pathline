import type { IncomingMessage, ServerResponse } from 'node:http';
import mongoose from 'mongoose';

type VercelRequest = IncomingMessage & {
  method?: string;
  url?: string;
  headers: IncomingMessage['headers'];
};

let appPromise: Promise<import('express').Express> | null = null;
let connectPromise: Promise<typeof mongoose> | null = null;
let envCache: typeof import('../src/config/env.js').env | null = null;

function getAllowedOrigin(origin: string | undefined): string | undefined {
  if (!origin) return undefined;
  const configured = (envCache?.CORS_ORIGINS ?? '')
    .split(',')
    .map((value) => value.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  const required = [
    'https://pathline.in',
    'https://www.pathline.in',
    'https://pathlinediagnostics.com',
    'https://www.pathlinediagnostics.com',
    'https://pathlinecustomer.netlify.app',
  ];
  const allowed = new Set([...required, ...configured]);
  const normalized = origin.replace(/\/+$/, '');
  return allowed.has(normalized) ? origin : undefined;
}

function setCorsHeaders(req: VercelRequest, res: ServerResponse): void {
  const origin = getAllowedOrigin(typeof req.headers.origin === 'string' ? req.headers.origin : undefined);
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-Portal-Audience, X-Correlation-Id, Idempotency-Key',
  );
  res.setHeader('Access-Control-Max-Age', '86400');
}

function writeJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

async function getApp() {
  if (!appPromise) {
    appPromise = (async () => {
      const [{ createApp }, { env }] = await Promise.all([
        import('../src/app.js'),
        import('../src/config/env.js'),
      ]);
      envCache = env;
      return createApp();
    })().catch((err) => {
      appPromise = null;
      throw err;
    });
  }
  return appPromise;
}

async function ensureDbConnected(): Promise<void> {
  if (mongoose.connection.readyState === 1) return;
  const { env } = await import('../src/config/env.js');
  envCache = env;
  if (!connectPromise) {
    connectPromise = mongoose.connect(env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
    }).catch((err) => {
      connectPromise = null;
      throw err;
    });
  }
  await connectPromise;
}

export default async function handler(req: VercelRequest, res: ServerResponse): Promise<void> {
  try {
    setCorsHeaders(req, res);

    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    const app = await getApp();
    setCorsHeaders(req, res);

    const pathname = (req.url ?? '/').split('?')[0] ?? '/';
    const readinessPath = pathname === '/api/v1/health/ready' || pathname === '/api/v1/ready';
    if (!readinessPath) {
      await ensureDbConnected();
    }

    app(req, res);
  } catch (err) {
    console.error('[pathline-api] Unhandled serverless error', {
      message: err instanceof Error ? err.message : String(err),
      name: err instanceof Error ? err.name : 'Error',
      stack: err instanceof Error ? err.stack : undefined,
      path: req.url,
      method: req.method,
    });

    if (!res.headersSent) {
      setCorsHeaders(req, res);
      const isDbError =
        err instanceof Error &&
        /mongo|mongoose|buffering timed out|server selection|ECONN|ENOTFOUND|authentication failed/i.test(
          `${err.name} ${err.message}`,
        );
      writeJson(res, isDbError ? 503 : 500, {
        success: false,
        error: {
          code: isDbError ? 'SERVICE_UNAVAILABLE' : 'INTERNAL_SERVER_ERROR',
          message: isDbError
            ? 'The Pathline server is temporarily unavailable. Please try again shortly.'
            : 'An unexpected server error occurred. Please try again.',
        },
      });
    }
  }
}
