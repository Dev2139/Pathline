import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';
import { AuditLogModel } from '../models/Governance.js';

export interface AuthPrincipal {
  userId: string;
  email: string;
  fullName: string;
  role: string;
  portalScope: 'admin' | 'super-admin';
  scopeType: 'GLOBAL' | 'REGIONAL';
  assignedStates: string[];
  assignedCities: string[];
  assignedPincodes: string[];
  permissions: string[];
  assignedRegions: string[];
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      principal?: AuthPrincipal;
    }
  }
}

export function authenticatePortal(allowedPortals: Array<'admin' | 'super-admin'>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const authHeader = req.header('Authorization');
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
      return;
    }

    try {
      const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AuthPrincipal & { aud?: string };
      if (!decoded.portalScope || !allowedPortals.includes(decoded.portalScope)) {
        next(new AppError('Token audience not valid for this portal', 403, 'FORBIDDEN_PORTAL'));
        return;
      }
      req.principal = {
        userId: decoded.userId,
        email: decoded.email,
        fullName: decoded.fullName,
        role: decoded.role,
        portalScope: decoded.portalScope,
        scopeType: decoded.scopeType ?? (decoded.portalScope === 'super-admin' ? 'GLOBAL' : 'REGIONAL'),
        assignedStates: decoded.assignedStates ?? [],
        assignedCities: decoded.assignedCities ?? [],
        assignedPincodes: decoded.assignedPincodes ?? [],
        permissions: decoded.permissions ?? [],
        assignedRegions: decoded.assignedRegions ?? [],
      };
      next();
    } catch {
      next(new AppError('Invalid or expired session token', 401, 'INVALID_TOKEN'));
    }
  };
}

export function requirePermission(permission: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const principal = req.principal;
    if (!principal) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
      return;
    }
    if (principal.permissions.includes('*') || principal.permissions.includes(permission)) {
      next();
      return;
    }
    void recordAuditLog(req, {
      action: `PERMISSION_DENIED:${permission}`,
      resourceType: 'Authorization',
      resourceId: req.originalUrl,
      result: 'DENIED',
      summary: `Missing permission ${permission}`,
    });
    next(new AppError(`Missing required permission: ${permission}`, 403, 'FORBIDDEN'));
  };
}

export function buildRegionQuery(
  principal: AuthPrincipal | undefined,
  requested?: { state?: string; city?: string; pincode?: string },
): Record<string, unknown> {
  if (!principal) {
    return { _id: null };
  }

  const reqFilters: Record<string, unknown> = {};
  if (requested?.state && requested.state !== 'ALL') reqFilters.state = requested.state;
  if (requested?.city && requested.city !== 'ALL') reqFilters.city = requested.city;
  if (requested?.pincode) reqFilters.pincode = requested.pincode;

  if (principal.scopeType === 'GLOBAL' || principal.portalScope === 'super-admin') {
    return reqFilters;
  }

  const orClauses: Array<Record<string, unknown>> = [];
  if (principal.assignedStates.length > 0) {
    orClauses.push({ state: { $in: principal.assignedStates } });
  }
  if (principal.assignedCities.length > 0) {
    orClauses.push({ city: { $in: principal.assignedCities } });
  }
  if (principal.assignedPincodes.length > 0) {
    orClauses.push({ pincode: { $in: principal.assignedPincodes } });
  }

  // Empty regional assignments NEVER grant global access
  if (orClauses.length === 0) {
    return { _id: null };
  }

  if (Object.keys(reqFilters).length === 0) {
    return { $or: orClauses };
  }

  return { $and: [{ $or: orClauses }, reqFilters] };
}

export function isResourceInRegion(
  principal: AuthPrincipal | undefined,
  resource: { state?: string; city?: string; pincode?: string },
): boolean {
  if (!principal) return false;
  if (principal.scopeType === 'GLOBAL' || principal.portalScope === 'super-admin') {
    return true;
  }
  if (resource.state && principal.assignedStates.includes(resource.state)) return true;
  if (resource.city && principal.assignedCities.includes(resource.city)) return true;
  if (resource.pincode && principal.assignedPincodes.includes(resource.pincode)) return true;
  return false;
}

export async function recordAuditLog(
  req: Request,
  entry: {
    action: string;
    resourceType: string;
    resourceId: string;
    result?: 'SUCCESS' | 'DENIED';
    summary: string;
  },
): Promise<void> {
  try {
    await AuditLogModel.create({
      correlationId: req.correlationId ?? 'unknown',
      actorId: req.principal?.userId ?? 'anonymous',
      actorEmail: req.principal?.email ?? 'anonymous',
      actorRole: req.principal?.role ?? 'ANONYMOUS',
      portal: req.principal?.portalScope ?? 'unknown',
      action: entry.action,
      resourceType: entry.resourceType,
      resourceId: entry.resourceId,
      result: entry.result ?? 'SUCCESS',
      summary: entry.summary,
    });
  } catch {
    // Ignore audit write errors when DB is disconnected in isolated unit tests
  }
}
