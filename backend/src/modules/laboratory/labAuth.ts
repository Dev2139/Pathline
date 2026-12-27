import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { DEFAULT_ROLE_PERMISSIONS } from '@pathline/shared-types';
import { env } from '../../config/env.js';
import { AppError } from '../../middleware/errorHandler.js';
import { extractBearerOrCookieToken } from '../../middleware/auth.js';
import { UserModel } from '../../models/User.js';
import { LaboratoryModel } from '../../models/Partner.js';
import { verifySessionToken } from '../../middleware/sessionToken.js';

export interface LabTokenPayload {
  userId: string;
  email: string;
  fullName: string;
  role: string;
  portalScope: 'laboratory';
  laboratoryId?: string;
  laboratoryName: string;
  assignedLaboratoryIds?: string[];
  permissions?: string[];
  tokenVersion?: number;
}

export const LAB_FINANCE_ROLES = new Set([
  'LAB_OWNER',
  'LAB_MANAGER',
  'LAB_PARTNER',
  'LAB_FINANCE',
]);

export const LAB_MANAGEMENT_ROLES = new Set(['LAB_OWNER', 'LAB_MANAGER', 'LAB_PARTNER']);

export const LAB_SIGNATORY_ROLES = new Set(['LAB_SIGNATORY', 'LAB_OWNER']);

export const LAB_CLINICAL_ENTRY_ROLES = new Set([
  'LAB_OWNER',
  'LAB_MANAGER',
  'LAB_PARTNER',
  'LAB_TECHNICIAN',
  'TECHNICAL_REVIEWER',
  'LAB_SIGNATORY',
]);

export function canAccessLabFinance(role: string): boolean {
  return LAB_FINANCE_ROLES.has(role.toUpperCase());
}

export function canSignClinicalReports(role: string): boolean {
  return LAB_SIGNATORY_ROLES.has(role.toUpperCase());
}

export function authenticateLab(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerOrCookieToken(req);
  if (!token) {
    next(new AppError('Laboratory authentication required', 401, 'UNAUTHORIZED'));
    return;
  }
  try {
    const decoded = verifySessionToken(token, {
      audience: 'laboratory',
    }) as LabTokenPayload;

    void (async () => {
      const user = await UserModel.findById(decoded.userId)
        .select('status tokenVersion laboratoryId laboratoryName assignedLaboratoryIds role permissions')
        .lean();
      if (
        !user ||
        user.status !== 'ACTIVE' ||
        (typeof decoded.tokenVersion === 'number' &&
          typeof user.tokenVersion === 'number' &&
          decoded.tokenVersion !== user.tokenVersion)
      ) {
        next(new AppError('Laboratory account is inactive or session revoked.', 403, 'ACCOUNT_INACTIVE'));
        return;
      }

      const requestedLabId =
        (typeof req.headers['x-lab-id'] === 'string' && req.headers['x-lab-id'].trim()) ||
        (typeof req.query.labId === 'string' && req.query.labId.trim()) ||
        (typeof req.params.labId === 'string' && req.params.labId.trim()) ||
        '';

      const authorizedIds = new Set<string>(
        [
          user.laboratoryId ? String(user.laboratoryId) : '',
          decoded.laboratoryId ?? '',
          ...(user.assignedLaboratoryIds ?? []).map((id) => String(id)),
        ].filter(Boolean),
      );

      if (requestedLabId && mongoose.isValidObjectId(requestedLabId) && authorizedIds.size > 0 && !authorizedIds.has(requestedLabId)) {
        next(new AppError('Cross-laboratory access is strictly forbidden.', 403, 'CROSS_LAB_FORBIDDEN'));
        return;
      }

      const activeLabId = requestedLabId && authorizedIds.has(requestedLabId)
        ? requestedLabId
        : user.laboratoryId
          ? String(user.laboratoryId)
          : decoded.laboratoryId;

      const lab = activeLabId && mongoose.isValidObjectId(activeLabId)
        ? await LaboratoryModel.findById(activeLabId).select('verificationStatus isActive name').lean()
        : null;
      if (!lab || lab.verificationStatus !== 'APPROVED' || !lab.isActive) {
        next(new AppError('Laboratory organization is suspended or pending approval.', 403, 'LAB_NOT_APPROVED'));
        return;
      }

      const effectiveRole = (user.role ?? decoded.role).toUpperCase();
      const effectivePermissions =
        user.permissions && user.permissions.length > 0
          ? user.permissions
          : [...(DEFAULT_ROLE_PERMISSIONS[effectiveRole] ?? [])];

      (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal = {
        ...decoded,
        role: effectiveRole,
        laboratoryId: lab ? String(lab._id) : activeLabId,
        laboratoryName: lab?.name ?? user.laboratoryName ?? decoded.laboratoryName,
        assignedLaboratoryIds: Array.from(authorizedIds),
        permissions: effectivePermissions,
      };
      next();
    })().catch(next);
  } catch {
    next(new AppError('Invalid or expired laboratory session', 401, 'INVALID_TOKEN'));
  }
}

export function requireLabRoles(allowedRoles: Set<string>, errorMessage = 'Insufficient laboratory permissions') {
  return (req: Request, _res: Response, next: NextFunction) => {
    const principal = (req as unknown as { labPrincipal: LabTokenPayload }).labPrincipal;
    if (!principal || !allowedRoles.has(principal.role.toUpperCase())) {
      next(new AppError(errorMessage, 403, 'FORBIDDEN'));
      return;
    }
    next();
  };
}

export function buildLabNameRegex(laboratoryName: string): RegExp {
  const baseName = laboratoryName.replace(/\s*\(Demo\)\s*/i, '').trim();
  const escaped = baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped}(\\s*\\(Demo\\))?$`, 'i');
}

export function buildLabScopeQuery(
  principal: LabTokenPayload,
  options?: { excludeInternalTest?: boolean },
): Record<string, unknown> {
  const orConditions: Array<Record<string, unknown>> = [];
  if (principal.laboratoryId && mongoose.isValidObjectId(principal.laboratoryId)) {
    orConditions.push({ laboratoryId: new mongoose.Types.ObjectId(principal.laboratoryId) });
  }
  if (principal.laboratoryName?.trim()) {
    orConditions.push({ laboratoryId: null, laboratoryName: buildLabNameRegex(principal.laboratoryName) });
  }
  const query: Record<string, unknown> =
    orConditions.length > 0 ? { $or: orConditions } : { laboratoryName: '__UNMATCHED__' };
  if (options?.excludeInternalTest !== false) {
    query.isInternalTest = { $ne: true };
  }
  return query;
}
