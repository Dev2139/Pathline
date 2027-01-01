import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';
import { AuditLogModel } from '../models/Governance.js';
import { UserModel } from '../models/User.js';
import { verifySessionToken } from './sessionToken.js';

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
  assignedLaboratoryIds: string[];
  assignedAgentIds: string[];
  permissions: string[];
  assignedRegions: string[];
  tokenVersion?: number;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      principal?: AuthPrincipal;
    }
  }
}

export function extractBearerOrCookieToken(req: Request): string | null {
  const authHeader = req.header('Authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookieToken = req.cookies?.pathline_session as string | undefined;
  return cookieToken ?? null;
}

export function authenticatePortal(allowedPortals: Array<'admin' | 'super-admin'>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const token = extractBearerOrCookieToken(req);
    if (!token) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
      return;
    }

    try {
      const decoded = verifySessionToken(token) as AuthPrincipal & {
        aud?: string;
        tokenVersion?: number;
      };
      const effectivePortal = decoded.portalScope ?? (decoded.aud as AuthPrincipal['portalScope']);
      if (!effectivePortal || !allowedPortals.includes(effectivePortal)) {
        next(new AppError('Token audience not valid for this portal', 403, 'FORBIDDEN_PORTAL'));
        return;
      }

      const verifyLiveAccount = async () => {
        if (mongoose.connection.readyState === 1 && mongoose.Types.ObjectId.isValid(decoded.userId)) {
          const liveUser = await UserModel.findById(decoded.userId)
            .select(
              'status tokenVersion permissions scopeType assignedStates assignedCities assignedPincodes assignedLaboratoryIds assignedAgentIds assignedRegions portalScope portalScopes',
            )
            .lean();
          if (!liveUser || liveUser.status !== 'ACTIVE') {
            throw new AppError('Account is suspended or inactive.', 403, 'ACCOUNT_INACTIVE');
          }
          if (
            typeof decoded.tokenVersion === 'number' &&
            typeof liveUser.tokenVersion === 'number' &&
            liveUser.tokenVersion !== decoded.tokenVersion
          ) {
            throw new AppError('Session has been revoked. Sign in again.', 401, 'SESSION_REVOKED');
          }
          req.principal = {
            userId: decoded.userId,
            email: decoded.email,
            fullName: decoded.fullName,
            role: decoded.role,
            portalScope: effectivePortal,
            scopeType:
              liveUser.scopeType ??
              decoded.scopeType ??
              (effectivePortal === 'super-admin' ? 'GLOBAL' : 'REGIONAL'),
            assignedStates: liveUser.assignedStates ?? decoded.assignedStates ?? [],
            assignedCities: liveUser.assignedCities ?? decoded.assignedCities ?? [],
            assignedPincodes: liveUser.assignedPincodes ?? decoded.assignedPincodes ?? [],
            assignedLaboratoryIds: (liveUser.assignedLaboratoryIds ?? []).map(String),
            assignedAgentIds: (liveUser.assignedAgentIds ?? []).map(String),
            permissions:
              liveUser.permissions && liveUser.permissions.length > 0
                ? liveUser.permissions
                : decoded.permissions ?? [],
            assignedRegions: liveUser.assignedRegions ?? decoded.assignedRegions ?? [],
            tokenVersion: liveUser.tokenVersion ?? decoded.tokenVersion,
          };
          return;
        }

        req.principal = {
          userId: decoded.userId,
          email: decoded.email,
          fullName: decoded.fullName,
          role: decoded.role,
          portalScope: effectivePortal,
          scopeType: decoded.scopeType ?? (effectivePortal === 'super-admin' ? 'GLOBAL' : 'REGIONAL'),
          assignedStates: decoded.assignedStates ?? [],
          assignedCities: decoded.assignedCities ?? [],
          assignedPincodes: decoded.assignedPincodes ?? [],
          assignedLaboratoryIds: decoded.assignedLaboratoryIds ?? [],
          assignedAgentIds: decoded.assignedAgentIds ?? [],
          permissions: decoded.permissions ?? [],
          assignedRegions: decoded.assignedRegions ?? [],
          tokenVersion: decoded.tokenVersion,
        };
      };

      void verifyLiveAccount()
        .then(() => next())
        .catch(next);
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
  options?: { entityKind?: 'BOOKING' | 'LAB' | 'AGENT' },
): Record<string, unknown> {
  if (!principal) {
    return { _id: null };
  }

  const reqFilters: Record<string, unknown> = {};
  if (requested?.state && requested.state !== 'ALL') reqFilters.state = requested.state;
  if (requested?.city && requested.city !== 'ALL') reqFilters.city = requested.city;
  if (requested?.pincode) reqFilters.pincode = requested.pincode;

  if (principal.scopeType === 'GLOBAL' || principal.portalScope === 'super-admin') {
    if (options?.entityKind === 'BOOKING' && principal.portalScope === 'admin') {
      return { ...reqFilters, $or: [{ dedicatedAgentUserId: null }, { managingAdminId: new mongoose.Types.ObjectId(principal.userId) }] };
    }
    return reqFilters;
  }

  const orClauses: Array<Record<string, unknown>> = [];

  // Strict per-admin ownership hierarchy clauses
  if (mongoose.Types.ObjectId.isValid(principal.userId)) {
    const adminObjId = new mongoose.Types.ObjectId(principal.userId);
    if (options?.entityKind === 'LAB') {
      orClauses.push({ managingAdminId: adminObjId });
      orClauses.push({ authorizedAdminIds: adminObjId });
      if (principal.assignedLaboratoryIds.length > 0) {
        orClauses.push({
          _id: {
            $in: principal.assignedLaboratoryIds
              .filter((id) => mongoose.Types.ObjectId.isValid(id))
              .map((id) => new mongoose.Types.ObjectId(id)),
          },
        });
      }
      if (Object.keys(reqFilters).length === 0) {
        return { $or: orClauses };
      }
      return { $and: [{ $or: orClauses }, reqFilters] };
    }

    if (options?.entityKind === 'AGENT') {
      orClauses.push({ managingAdminId: adminObjId });
      orClauses.push({ authorizedAdminIds: adminObjId });
      if (principal.assignedAgentIds.length > 0) {
        orClauses.push({
          _id: {
            $in: principal.assignedAgentIds
              .filter((id) => mongoose.Types.ObjectId.isValid(id))
              .map((id) => new mongoose.Types.ObjectId(id)),
          },
        });
      }
      if (Object.keys(reqFilters).length === 0) {
        return { $or: orClauses };
      }
      return { $and: [{ $or: orClauses }, reqFilters] };
    }

    if (options?.entityKind === 'BOOKING') {
      const bookingClauses: Array<Record<string, unknown>> = [{ managingAdminId: adminObjId }];
      const territoryOr: Array<Record<string, unknown>> = [];
      if (principal.assignedStates.length > 0) {
        territoryOr.push({ state: { $in: principal.assignedStates } });
      }
      if (principal.assignedCities.length > 0) {
        territoryOr.push({ city: { $in: principal.assignedCities } });
      }
      if (principal.assignedPincodes.length > 0) {
        territoryOr.push({ pincode: { $in: principal.assignedPincodes } });
      }
      if (principal.assignedLaboratoryIds.length > 0) {
        territoryOr.push({
          laboratoryId: {
            $in: principal.assignedLaboratoryIds
              .filter((id) => mongoose.Types.ObjectId.isValid(id))
              .map((id) => new mongoose.Types.ObjectId(id)),
          },
        });
      }
      if (territoryOr.length > 0) {
        bookingClauses.push({
          managingAdminId: null,
          dedicatedAgentUserId: null,
          $or: territoryOr,
        });
      }
      if (Object.keys(reqFilters).length === 0) {
        return { $or: bookingClauses };
      }
      return { $and: [{ $or: bookingClauses }, reqFilters] };
    }
  }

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
  resource: {
    state?: string;
    city?: string;
    pincode?: string;
    _id?: unknown;
    laboratoryId?: unknown;
    managingAdminId?: unknown;
    dedicatedAgentUserId?: unknown;
    authorizedAdminIds?: unknown[];
  },
): boolean {
  if (!principal) return false;
  if (resource.dedicatedAgentUserId && principal.portalScope === 'admin') {
    return String(resource.managingAdminId) === principal.userId;
  }
  if (principal.scopeType === 'GLOBAL' || principal.portalScope === 'super-admin') {
    return true;
  }
  if (resource.managingAdminId && String(resource.managingAdminId) === principal.userId) return true;
  if (
    Array.isArray(resource.authorizedAdminIds) &&
    resource.authorizedAdminIds.some((id) => String(id) === principal.userId)
  ) {
    return true;
  }
  // Never allow a regional admin to access a record explicitly owned by a different admin
  if (resource.managingAdminId && String(resource.managingAdminId) !== principal.userId) {
    return false;
  }
  if (resource._id && (principal.assignedLaboratoryIds.includes(String(resource._id)) || principal.assignedAgentIds.includes(String(resource._id)))) {
    return true;
  }
  if (resource.laboratoryId && principal.assignedLaboratoryIds.includes(String(resource.laboratoryId))) {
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
