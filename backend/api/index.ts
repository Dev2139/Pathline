import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Express } from 'express';

let appPromise: Promise<Express> | undefined;

function getApp(): Promise<Express> {
  return (appPromise ??= import('../src/app.js')
    .then(({ createApp }) => createApp({ manageDatabase: true }))
    .catch((error: unknown) => {
      appPromise = undefined;
      throw error;
    }));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const app = await getApp();
    app(req, res);
  } catch (error) {
    const correlationId = randomUUID();
    const code = error instanceof Error && 'code' in error ? error.code : undefined;
    const fields =
      error instanceof Error && 'issues' in error && Array.isArray(error.issues)
        ? error.issues.flatMap((issue) => (Array.isArray(issue?.path) ? issue.path : []))
        : undefined;
    const moduleName =
      code === 'ERR_MODULE_NOT_FOUND' && error instanceof Error
        ? /Cannot find (?:package|module) '([^']+)'/.exec(error.message)?.[1]?.split('/').pop()
        : undefined;
    console.error('[pathline-api] serverless startup failed', {
      correlationId,
      code,
      fields,
      moduleName,
      errorType: error instanceof Error ? error.name : 'Unknown',
    });
    if (res.headersSent) {
      res.end();
      return;
    }
    res.writeHead(500, {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Correlation-Id': correlationId,
      'Cache-Control': 'no-store',
    });
    res.end(
      JSON.stringify({
        success: false,
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'An unexpected server error occurred. Please try again.',
        },
        meta: { correlationId },
      }),
    );
  }
}
