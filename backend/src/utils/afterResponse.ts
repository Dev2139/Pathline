import { waitUntil } from '@vercel/functions';
import { logger } from '../config/logger.js';

/**
 * Run slow side effects (SMS) without delaying the response. On Vercel, waitUntil keeps the
 * function alive until they finish. Tests await them so they can assert on the result.
 */
export async function afterResponse(task: () => Promise<unknown>): Promise<void> {
  const running = task().catch((error: unknown) => {
    logger.warn(
      { errorType: error instanceof Error ? error.name : 'Unknown' },
      'Background task failed',
    );
  });
  if (process.env.NODE_ENV === 'test') await running;
  else waitUntil(running);
}
