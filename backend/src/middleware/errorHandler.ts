import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import type { ApiErrorResponse } from '@pathline/shared-types';
import { logger } from '../config/logger.js';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const correlationId = req.correlationId ?? 'unknown';

  if (
    err instanceof Error &&
    ['JsonWebTokenError', 'NotBeforeError', 'TokenExpiredError'].includes(err.name)
  ) {
    err = new AppError('Invalid or expired session', 401, 'INVALID_TOKEN');
  } else if (err instanceof Error && 'code' in err && err.code === 11000) {
    err = new AppError('Record already exists', 409, 'DUPLICATE_RECORD');
  } else if (
    err instanceof Error &&
    [
      'MongoServerSelectionError',
      'MongooseServerSelectionError',
      'MongoNetworkError',
      'MongoNetworkTimeoutError',
      'MongoTopologyClosedError',
      'MongoNotConnectedError',
      'MongoPoolClearedError',
    ].includes(err.name)
  ) {
    logger.error({ correlationId, errorType: err.name }, 'Database unavailable');
    err = new AppError('Database temporarily unavailable.', 503, 'SERVICE_UNAVAILABLE');
  } else if (err instanceof SyntaxError && 'type' in err && err.type === 'entity.parse.failed') {
    err = new AppError('Malformed JSON', 400, 'INVALID_JSON');
  }
  if (err instanceof ZodError) {
    const body: ApiErrorResponse = {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request payload',
        details: err.errors.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
          code: issue.code,
        })),
      },
      meta: { correlationId },
    };
    res.status(400).json(body);
    return;
  }

  if (err instanceof AppError) {
    const body: ApiErrorResponse = {
      success: false,
      error: {
        code: err.code,
        message: err.message,
      },
      meta: { correlationId },
    };
    res.status(err.statusCode).json(body);
    return;
  }

  logger.error(
    {
      errorCode:
        err instanceof Error && 'code' in err && typeof err.code === 'number'
          ? err.code
          : undefined,
      errorType: err instanceof Error ? err.name : 'Unknown',
      correlationId,
      route: req.route?.path,
      method: req.method,
    },
    'Unhandled error',
  );
  const body: ApiErrorResponse = {
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected server error occurred. Please try again.',
    },
    meta: { correlationId },
  };
  res.status(500).json(body);
}
