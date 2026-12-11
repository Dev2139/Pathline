import type { Request, Response } from 'express';
import type { ApiSuccessResponse, PaginationMeta } from '@pathline/shared-types';

export function sendSuccess<T>(
  req: Request,
  res: Response,
  data: T,
  statusCode = 200,
  pagination?: PaginationMeta,
): void {
  const payload: ApiSuccessResponse<T> = {
    success: true,
    data,
    meta: {
      correlationId: req.correlationId,
      ...(pagination ? { pagination } : {}),
    },
  };
  res.status(statusCode).json(payload);
}
