import { createHash, randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import {
  DEFAULT_ROLE_PERMISSIONS,
  resolveCanonicalRole,
  resolveDashboardPath,
  resolvePortalAudienceForRole,
  type AuthUserSummary,
  type PortalAudience,
} from '@pathline/shared-types';
import { env } from '../config/env.js';
import { UserModel, type IUser } from '../models/User.js';
import { SessionModel } from '../models/Identity.js';
import { CollectionAgentModel, LaboratoryModel } from '../models/Partner.js';
import { CustomerAccountModel } from '../models/CustomerBooking.js';
import { setCustomerSessionCookie, clearCustomerSessionCookie } from '../middleware/customerAuth.js';
import { AppError } from '../middleware/errorHandler.js';

export const UNIFIED_SESSION_COOKIE = 'pathline_session';
export const UNIFIED_REFRESH_COOKIE = 'pathline_refresh';
const ACCESS_TTL_SECONDS = 4 * 60 * 60; // 4h
const REFRESH_TTL_REMEMBER_MS = 30 * 24 * 60 * 60 * 1000; // 30d
const REFRESH_TTL_SHORT_MS = 24 * 60 * 60 * 1000; // 1d

export function sha256Hex(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

export function generateOpaqueToken(byteLength = 32): string {
  return randomBytes(byteLength).toString('base64url');
}

export function normalizePhoneInput(raw: string): string | null {
  const digits = raw.replace(/^\+91/, '').replace(/\D/g, '');
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

const STAFF_EFFECTIVE_PERMISSIONS = [
  'agents.read',
  'analytics.read',
  'bookings.assign',
  'bookings.manage',
  'bookings.read',
  'catalogue.manage',
  'catalogue.publish',
  'catalogue.read',
  'collection_partners.manage',
  'customers.read',
  'finance.view',
  'laboratories.manage',
  'laboratories.read',
  'medical.review',
  'payments.read',
  'reports.metadata.read',
  'samples.read',
];

export function getEffectivePermissions(user: IUser): string[] {
  if (['lab-ops-staff', 'support-admin'].includes((user.role ?? '').toLowerCase())) {
    return Array.from(new Set([...(user.permissions ?? []), ...STAFF_EFFECTIVE_PERMISSIONS]));
  }
  if (user.permissions && user.permissions.length > 0) {
    return Array.from(new Set(user.permissions));
  }
  const roleUpper = (user.role ?? '').toUpperCase();
  const defaults = DEFAULT_ROLE_PERMISSIONS[roleUpper] ?? [];
  return [...defaults];
}

export function getUserRoles(user: IUser): string[] {
  const set = new Set<string>([user.role, ...(user.roles ?? [])].filter(Boolean));
  return Array.from(set);
}

export function getUserPortalScopes(user: IUser): PortalAudience[] {
  const scopes = new Set<PortalAudience>();
  if (user.portalScope) scopes.add(user.portalScope);
  for (const s of user.portalScopes ?? []) scopes.add(s);
  for (const r of getUserRoles(user)) {
    scopes.add(resolvePortalAudienceForRole(r, null));
  }
  return Array.from(scopes);
}

export function toAuthUserSummary(
  user: IUser,
  overrideScope?: PortalAudience,
  extras?: {
    agentType?: 'PHLEBOTOMIST' | 'COURIER';
    agentZone?: string;
    agentAvailability?: 'ONLINE' | 'BUSY' | 'OFFLINE';
    laboratoryId?: string;
    laboratoryName?: string;
    collectionAgentId?: string;
    customerAccountId?: string;
  },
): AuthUserSummary {
  const activeScope = overrideScope ?? user.portalScope;
  const roles = getUserRoles(user);
  const matchingRole =
    roles.find((r) => resolvePortalAudienceForRole(r, null) === activeScope) ?? user.role;
  const canonicalRole = resolveCanonicalRole(matchingRole, activeScope);

  return {
    id: String(user._id),
    fullName: user.fullName,
    email: user.email ?? '',
    phone: user.phone ?? undefined,
    role: matchingRole,
    canonicalRole,
    roles,
    portalScope: activeScope,
    portalScopes: getUserPortalScopes(user),
    scopeType: user.scopeType,
    status: user.status,
    assignedStates: user.assignedStates ?? [],
    assignedCities: user.assignedCities ?? [],
    assignedPincodes: user.assignedPincodes ?? [],
    assignedLaboratoryIds: (user.assignedLaboratoryIds ?? []).map(String),
    assignedAgentIds: (user.assignedAgentIds ?? []).map(String),
    laboratoryId: extras?.laboratoryId ?? (user.laboratoryId ? String(user.laboratoryId) : undefined),
    laboratoryName: extras?.laboratoryName ?? user.laboratoryName,
    collectionAgentId:
      extras?.collectionAgentId ??
      (user.collectionAgentId ? String(user.collectionAgentId) : undefined),
    customerAccountId:
      extras?.customerAccountId ??
      (user.customerAccountId ? String(user.customerAccountId) : undefined),
    agentType: extras?.agentType,
    agentZone: extras?.agentZone,
    agentAvailability: extras?.agentAvailability,
    permissions: getEffectivePermissions(user),
    allowedSections:
      Array.isArray(user.allowedSections) && user.allowedSections.length > 0
        ? user.allowedSections
        : undefined,
    staffType: user.staffType ?? undefined,
    mfaEnabled: Boolean(user.mfaEnabled),
    dashboardPath: resolveDashboardPath(matchingRole, activeScope, {
      userId: String(user._id),
      laboratoryId: extras?.laboratoryId ?? (user.laboratoryId ? String(user.laboratoryId) : undefined),
      collectionAgentId:
        extras?.collectionAgentId ??
        (user.collectionAgentId ? String(user.collectionAgentId) : undefined),
    }),
  };
}

export async function resolveUserOperationalContext(user: IUser) {
  let laboratoryId = user.laboratoryId ? String(user.laboratoryId) : undefined;
  let laboratoryName = user.laboratoryName;
  let collectionAgentId = user.collectionAgentId ? String(user.collectionAgentId) : undefined;
  let customerAccountId = user.customerAccountId ? String(user.customerAccountId) : undefined;
  let agentType: 'PHLEBOTOMIST' | 'COURIER' | undefined;
  let agentZone: string | undefined;
  let agentAvailability: 'ONLINE' | 'BUSY' | 'OFFLINE' | undefined;
  let agentCity: string | undefined;

  const scopes = getUserPortalScopes(user);

  if (scopes.includes('laboratory')) {
    const lab = user.laboratoryId
      ? await LaboratoryModel.findById(user.laboratoryId).lean()
      : user.laboratoryName
        ? await LaboratoryModel.findOne({ name: user.laboratoryName }).lean()
        : null;
    if (lab) {
      if (lab.verificationStatus !== 'APPROVED' || !lab.isActive) {
        if (user.portalScope === 'laboratory') {
          throw new AppError(
            'Your laboratory organization is not approved or currently suspended.',
            403,
            'LAB_NOT_APPROVED',
          );
        }
      }
      laboratoryId = String(lab._id);
      laboratoryName = lab.name;
    } else if (user.portalScope === 'laboratory') {
      throw new AppError('Laboratory assignment required.', 403, 'LAB_NOT_ASSIGNED');
    }
  }

  if (scopes.includes('agent')) {
    const agent = user.collectionAgentId
      ? await CollectionAgentModel.findById(user.collectionAgentId).lean()
      : await CollectionAgentModel.findOne({
          $or: [{ userId: user._id }, ...(user.phone ? [{ phone: user.phone }] : [])],
        }).lean();
    if (agent) {
      if (agent.approvalStatus !== 'APPROVED' && user.portalScope === 'agent') {
        throw new AppError(
          'Your collection partner profile is awaiting approval or suspended.',
          403,
          'ACCOUNT_NOT_APPROVED',
        );
      }
      collectionAgentId = String(agent._id);
      agentType = agent.agentType;
      agentZone = agent.zone;
      agentAvailability = agent.availability;
      agentCity = agent.city;
    }
  }

  if (scopes.includes('customer')) {
    let customer = user.customerAccountId
      ? await CustomerAccountModel.findById(user.customerAccountId)
      : user.phone
        ? await CustomerAccountModel.findOne({ phone: user.phone })
        : user.email
          ? await CustomerAccountModel.findOne({ email: user.email.toLowerCase() })
          : null;

    if (!customer && user.phone) {
      customer = await CustomerAccountModel.create({
        userId: user._id,
        phone: user.phone,
        email: user.email,
        fullName: user.fullName,
        status: 'ACTIVE',
      });

    }

    if (customer) {
      if (customer.status !== 'ACTIVE' && user.portalScope === 'customer') {
        throw new AppError('This customer account is unavailable.', 403, 'ACCOUNT_INACTIVE');
      }
      if (!customer.userId) {
        customer.userId = user._id as mongoose.Types.ObjectId;
        await customer.save();
      }
      customerAccountId = String(customer._id);
    }
  }

  return {
    laboratoryId,
    laboratoryName,
    collectionAgentId,
    customerAccountId,
    agentType,
    agentZone,
    agentAvailability,
    agentCity,
  };
}

export function setUnifiedCookies(
  res: Response,
  accessToken: string,
  refreshToken: string,
  rememberMe: boolean,
  customerAccountId?: string,
): void {
  const prod = env.NODE_ENV === 'production';
  const maxAge = rememberMe ? REFRESH_TTL_REMEMBER_MS : REFRESH_TTL_SHORT_MS;

  res.cookie(UNIFIED_SESSION_COOKIE, accessToken, {
    httpOnly: true,
    secure: prod,
    sameSite: prod ? 'none' : 'lax',
    path: '/api/v1',
    maxAge: ACCESS_TTL_SECONDS * 1000,
  });

  res.cookie(UNIFIED_REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    secure: prod,
    sameSite: prod ? 'none' : 'lax',
    path: '/api/v1/auth',
    maxAge,
  });

  if (customerAccountId) {
    setCustomerSessionCookie(res, customerAccountId);
  }
}

export function clearUnifiedCookies(res: Response): void {
  const prod = env.NODE_ENV === 'production';
  res.clearCookie(UNIFIED_SESSION_COOKIE, {
    httpOnly: true,
    secure: prod,
    sameSite: prod ? 'none' : 'lax',
    path: '/api/v1',
  });
  res.clearCookie(UNIFIED_REFRESH_COOKIE, {
    httpOnly: true,
    secure: prod,
    sameSite: prod ? 'none' : 'lax',
    path: '/api/v1/auth',
  });
  clearCustomerSessionCookie(res);
}

export function signUnifiedAccessToken(
  user: IUser,
  activePortalScope: PortalAudience,
  extras?: Awaited<ReturnType<typeof resolveUserOperationalContext>>,
): string {
  const roles = getUserRoles(user);
  const matchingRole =
    roles.find((r) => resolvePortalAudienceForRole(r, null) === activePortalScope) ?? user.role;
  const permissions = getEffectivePermissions(user);

  const payload = {
    userId: String(user._id),
    email: user.email ?? '',
    phone: user.phone ?? '',
    fullName: user.fullName,
    role: matchingRole,
    roles,
    portalScope: activePortalScope,
    portalScopes: getUserPortalScopes(user),
    scopeType: user.scopeType,
    tokenVersion: user.tokenVersion ?? 0,
    assignedStates: user.assignedStates ?? [],
    assignedCities: user.assignedCities ?? [],
    assignedPincodes: user.assignedPincodes ?? [],
    assignedLaboratoryIds: (user.assignedLaboratoryIds ?? []).map(String),
    assignedAgentIds: (user.assignedAgentIds ?? []).map(String),
    assignedRegions: user.assignedRegions ?? [],
    permissions,
    laboratoryId: extras?.laboratoryId ?? (user.laboratoryId ? String(user.laboratoryId) : undefined),
    laboratoryName: extras?.laboratoryName ?? user.laboratoryName,
    agentId:
      extras?.collectionAgentId ??
      (user.collectionAgentId ? String(user.collectionAgentId) : String(user._id)),
    city: extras?.agentCity ?? user.assignedCities?.[0],
    customerAccountId:
      extras?.customerAccountId ??
      (user.customerAccountId ? String(user.customerAccountId) : undefined),
  };

  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    subject: String(user._id),
    expiresIn: ACCESS_TTL_SECONDS,
    audience: activePortalScope,
  });
}

export async function createAuthenticatedSession(params: {
  req: Request;
  res: Response;
  user: IUser;
  activePortalScope?: PortalAudience;
  rememberMe?: boolean;
}) {
  const { req, res, user, rememberMe = true } = params;
  const activeScope = params.activePortalScope ?? user.portalScope;
  const extras = await resolveUserOperationalContext(user);

  const accessToken = signUnifiedAccessToken(user, activeScope, extras);
  const rawRefresh = generateOpaqueToken(40);
  const expiresAt = new Date(
    Date.now() + (rememberMe ? REFRESH_TTL_REMEMBER_MS : REFRESH_TTL_SHORT_MS),
  );

  const session = await SessionModel.create({
    userId: user._id,
    tokenHash: sha256Hex(rawRefresh),
    activeRole:
      getUserRoles(user).find((r) => resolvePortalAudienceForRole(r, null) === activeScope) ??
      user.role,
    activePortalScope: activeScope,
    rememberMe,
    userAgent: req.header('user-agent')?.slice(0, 240),
    ipAddress: req.ip,
    expiresAt,
  });

  user.lastLoginAt = new Date();
  user.failedLoginAttempts = 0;
  user.lockedUntil = undefined;
  if (extras.laboratoryId && !user.laboratoryId) {
    user.laboratoryId = new mongoose.Types.ObjectId(extras.laboratoryId);
  }
  if (extras.collectionAgentId && !user.collectionAgentId) {
    user.collectionAgentId = new mongoose.Types.ObjectId(extras.collectionAgentId);
  }
  if (extras.customerAccountId && !user.customerAccountId) {
    user.customerAccountId = new mongoose.Types.ObjectId(extras.customerAccountId);
  }
  await user.save();

  setUnifiedCookies(res, accessToken, rawRefresh, rememberMe, extras.customerAccountId);

  return {
    accessToken,
    refreshTokenExpiresAt: expiresAt.toISOString(),
    sessionId: String(session._id),
    user: toAuthUserSummary(user, activeScope, extras),
  };
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await Promise.all([
    UserModel.findByIdAndUpdate(userId, { $inc: { tokenVersion: 1 } }),
    SessionModel.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date() } }),
  ]);
}

export async function findOrProvisionCustomerUser(customer: {
  _id: mongoose.Types.ObjectId;
  phone: string;
  email?: string;
  fullName?: string;
  userId?: mongoose.Types.ObjectId;
}): Promise<IUser> {
  if (customer.userId) {
    const existing = await UserModel.findById(customer.userId);
    if (existing) return existing;
  }
  const byPhoneOrEmail = await UserModel.findOne({
    $or: [
      { customerAccountId: customer._id },
      { phone: customer.phone },
      ...(customer.email ? [{ email: customer.email.toLowerCase() }] : []),
    ],
  });
  if (byPhoneOrEmail) {
    if (!byPhoneOrEmail.customerAccountId) {
      byPhoneOrEmail.customerAccountId = customer._id;
      if (!byPhoneOrEmail.portalScopes?.includes('customer')) {
        byPhoneOrEmail.portalScopes = Array.from(
          new Set([...(byPhoneOrEmail.portalScopes ?? [byPhoneOrEmail.portalScope]), 'customer']),
        );
      }
      if (!byPhoneOrEmail.roles?.includes('PATIENT')) {
        byPhoneOrEmail.roles = Array.from(
          new Set([...(byPhoneOrEmail.roles ?? [byPhoneOrEmail.role]), 'PATIENT']),
        );
      }
      await byPhoneOrEmail.save();
    }
    return byPhoneOrEmail;
  }

  return UserModel.create({
    phone: customer.phone,
    email: customer.email?.toLowerCase(),
    fullName: customer.fullName || 'Pathline Patient',
    role: 'PATIENT',
    roles: ['PATIENT'],
    portalScope: 'customer',
    portalScopes: ['customer'],
    scopeType: 'REGIONAL',
    customerAccountId: customer._id,
    permissions: [...(DEFAULT_ROLE_PERMISSIONS.PATIENT ?? [])],
    status: 'ACTIVE',
  });
}
