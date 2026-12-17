import { Router, type Router as RouterType } from 'express';
import argon2 from 'argon2';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import {
  DEFAULT_ROLE_PERMISSIONS,
  PORTAL_AUDIENCES,
  type PortalAudience,
} from '@pathline/shared-types';
import {
  acceptInvitationSchema,
  forgotPasswordSchema,
  patientRegisterSchema,
  pkceAuthorizeSchema,
  pkceTokenSchema,
  resetPasswordSchema,
  unifiedLoginSchema,
  verifyMfaLoginSchema,
  workspaceSwitchSchema,
} from '@pathline/validation';
import { env } from '../../config/env.js';
import { UserModel, type IUser } from '../../models/User.js';
import {
  AccountInvitationModel,
  AuthAuthorizationCodeModel,
  PasswordResetTokenModel,
  SessionModel,
} from '../../models/Identity.js';
import {
  CustomerAccountModel,
  CustomerPatientModel,
  OtpChallengeModel,
} from '../../models/CustomerBooking.js';
import { CollectionAgentModel, LaboratoryModel } from '../../models/Partner.js';
import { CollectionPartnerApplicationModel } from '../../models/CollectionOnboarding.js';
import { AppError } from '../../middleware/errorHandler.js';
import { extractBearerOrCookieToken, recordAuditLog } from '../../middleware/auth.js';
import { sendSuccess } from '../../utils/response.js';
import {
  clearCustomerSessionCookie,
  getAuthenticatedCustomer,
  setCustomerSessionCookie,
  toPublicCustomer,
} from '../../middleware/customerAuth.js';
import {
  clearUnifiedCookies,
  createAuthenticatedSession,
  findOrProvisionCustomerUser,
  generateOpaqueToken,
  getUserPortalScopes,
  normalizePhoneInput,
  resolveUserOperationalContext,
  revokeAllUserSessions,
  sha256Hex,
  toAuthUserSummary,
  UNIFIED_REFRESH_COOKIE,
} from '../../services/identityService.js';
import { dispatchNotification } from '../../services/notificationService.js';

export const authRouter: RouterType = Router();

const authAttemptRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

const otpRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

const otpVerificationRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
});

const approvedOtpTestPhones = new Set(
  env.OTP_TEST_ALLOWED_PHONES.split(',')
    .map((phone) => phone.trim())
    .filter(Boolean),
);

function hashOtp(phone: string, code: string): string {
  return createHmac('sha256', env.JWT_ACCESS_SECRET).update(`${phone}:${code}`).digest('hex');
}

function normalizePhone(phone: string): string {
  return phone.replace(/^\+91/, '').replace(/\D/g, '');
}

function isAllowedPkceRedirectUri(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.pathname.endsWith('/auth/callback')) return false;
    const configured = env.CORS_ORIGINS.split(',')
      .map((origin) => origin.trim().replace(/\/+$/, ''))
      .filter(Boolean);
    const origin = parsed.origin.replace(/\/+$/, '');
    if (configured.includes(origin)) return true;
    if (
      env.NODE_ENV !== 'production' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function authenticateUserCredentials(identifierInput: string, password: string): Promise<IUser> {
  const trimmed = identifierInput.trim();
  const normalizedPhone = normalizePhoneInput(trimmed);
  const query = trimmed.includes('@')
    ? { email: trimmed.toLowerCase() }
    : normalizedPhone
      ? { phone: normalizedPhone }
      : { email: trimmed.toLowerCase() };

  const user = await UserModel.findOne(query);
  if (!user || !user.passwordHash) {
    throw new AppError('Invalid email/mobile number or password.', 401, 'INVALID_CREDENTIALS');
  }

  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    throw new AppError(
      'Too many failed sign-in attempts. Please try again in a few minutes.',
      429,
      'ACCOUNT_TEMPORARILY_LOCKED',
    );
  }

  const valid = await argon2.verify(user.passwordHash, password);
  if (!valid) {
    const nextAttempts = (user.failedLoginAttempts ?? 0) + 1;
    user.failedLoginAttempts = nextAttempts;
    if (nextAttempts >= 5) {
      user.lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
    }
    await user.save();
    throw new AppError('Invalid email/mobile number or password.', 401, 'INVALID_CREDENTIALS');
  }

  if (user.status !== 'ACTIVE') {
    if (user.portalScope === 'agent' || getUserPortalScopes(user).includes('agent')) {
      const app = await CollectionPartnerApplicationModel.findOne({ linkedUserId: user._id })
        .select('applicationReference status correctionReason rejectionReason')
        .lean();
      if (app) {
        const statusMsgMap: Record<string, string> = {
          PENDING_VERIFICATION: `Application ${app.applicationReference} is Pending Verification. Access is enabled after admin approval.`,
          UNDER_REVIEW: `Application ${app.applicationReference} is currently Under Review.`,
          CORRECTION_REQUIRED: `Application ${app.applicationReference} requires corrections: ${app.correctionReason ?? 'Please contact support.'}`,
          REJECTED: `Application ${app.applicationReference} was not approved.${app.rejectionReason ? ` Reason: ${app.rejectionReason}` : ''}`,
        };
        throw new AppError(
          statusMsgMap[app.status] ?? 'Your partner onboarding application is pending approval.',
          403,
          `APPLICATION_${app.status}`,
        );
      }
    }
    if (user.status === 'SUSPENDED' || user.status === 'DISABLED') {
      throw new AppError('Your account has been suspended or disabled.', 403, 'ACCOUNT_SUSPENDED');
    }
    throw new AppError('Your account is awaiting activation or approval.', 403, 'ACCOUNT_INACTIVE');
  }

  if (user.portalScope === 'agent') {
    const agent = user.collectionAgentId
      ? await CollectionAgentModel.findById(user.collectionAgentId).select('approvalStatus').lean()
      : await CollectionAgentModel.findOne({ phone: user.phone }).select('approvalStatus').lean();
    if (agent && agent.approvalStatus !== 'APPROVED') {
      throw new AppError(
        'Your collection partner profile is awaiting administrative approval.',
        403,
        'ACCOUNT_NOT_APPROVED',
      );
    }
  }

  if (user.portalScope === 'laboratory') {
    const lab = user.laboratoryId
      ? await LaboratoryModel.findById(user.laboratoryId).select('verificationStatus isActive').lean()
      : user.laboratoryName
        ? await LaboratoryModel.findOne({ name: user.laboratoryName })
            .select('verificationStatus isActive')
            .lean()
        : null;
    if (lab && (lab.verificationStatus !== 'APPROVED' || !lab.isActive)) {
      throw new AppError(
        'Your laboratory organization is awaiting approval or suspended.',
        403,
        'LAB_NOT_APPROVED',
      );
    }
  }

  return user;
}

function decodeBase32(secret: string): Buffer | undefined {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const normalized = secret.toUpperCase().replace(/[\s=]/g, '');
  if (!normalized || [...normalized].some((character) => !alphabet.includes(character))) {
    return undefined;
  }
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const character of normalized) {
    value = (value << 5) | alphabet.indexOf(character);
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function verifyTotp(secret: string | undefined, code: string): boolean {
  if (!secret) return false;
  const key = decodeBase32(secret);
  if (!key) return false;
  const counter = Math.floor(Date.now() / 30_000);
  for (const offset of [-1, 0, 1]) {
    const message = Buffer.alloc(8);
    message.writeBigUInt64BE(BigInt(counter + offset));
    const digest = createHmac('sha1', key).update(message).digest();
    const start = digest[digest.length - 1]! & 0x0f;
    const binary =
      ((digest[start]! & 0x7f) << 24) |
      ((digest[start + 1]! & 0xff) << 16) |
      ((digest[start + 2]! & 0xff) << 8) |
      (digest[start + 3]! & 0xff);
    const expected = String(binary % 1_000_000).padStart(6, '0');
    if (timingSafeEqual(Buffer.from(expected), Buffer.from(code))) return true;
  }
  return false;
}

function shouldChallengeMfa(user: IUser): boolean {
  if (!user.mfaEnabled) return false;
  if (user.mfaSecret) return true;
  return Boolean(env.OTP_TEST_MODE && user.phone && approvedOtpTestPhones.has(normalizePhone(user.phone)));
}

// =========================================================================
// CENTRALIZED UNIFIED AUTHENTICATION (/api/v1/auth/login, /register, /me...)
// =========================================================================

authRouter.post('/login', authAttemptRateLimit, async (req, res, next) => {
  try {
    const parsed = unifiedLoginSchema.parse(req.body);
    let user: IUser;
    try {
      user = await authenticateUserCredentials(parsed.identifier, parsed.password);
    } catch (authError) {
      await recordAuditLog(req, {
        action: 'UNIFIED_LOGIN_FAILED',
        resourceType: 'Session',
        resourceId: parsed.identifier.includes('@') ? parsed.identifier.toLowerCase() : 'mobile',
        result: 'DENIED',
        summary: authError instanceof Error ? authError.message : 'Login failed',
      });
      throw authError;
    }

    if (shouldChallengeMfa(user)) {
      const mfaToken = jwt.sign(
        {
          userId: String(user._id),
          portalScope: user.portalScope,
          stage: 'mfa_pending',
          rememberMe: parsed.rememberMe,
        },
        env.JWT_ACCESS_SECRET,
        { expiresIn: '5m', audience: user.portalScope },
      );
      sendSuccess(req, res, {
        mfaRequired: true,
        mfaToken,
        maskedHint: user.email ? user.email.replace(/(^.).+(@.*$)/, '$1***$2') : undefined,
      });
      return;
    }

    const sessionResult = await createAuthenticatedSession({
      req,
      res,
      user,
      rememberMe: parsed.rememberMe,
    });

    await recordAuditLog(req, {
      action: 'UNIFIED_LOGIN_SUCCESS',
      resourceType: 'Session',
      resourceId: String(user._id),
      summary: `${user.email ?? user.phone} signed in (${sessionResult.user.canonicalRole})`,
    });

    sendSuccess(req, res, {
      mfaRequired: false,
      ...sessionResult,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/verify-mfa', authAttemptRateLimit, async (req, res, next) => {
  try {
    const parsed = verifyMfaLoginSchema.parse(req.body);
    const decoded = jwt.verify(parsed.mfaToken, env.JWT_ACCESS_SECRET) as {
      userId: string;
      portalScope: PortalAudience;
      stage: string;
      rememberMe?: boolean;
    };

    if (decoded.stage !== 'mfa_pending') {
      throw new AppError('Invalid MFA challenge', 401, 'INVALID_MFA');
    }

    const user = await UserModel.findById(decoded.userId);
    if (!user || user.status !== 'ACTIVE') {
      throw new AppError('Account not found or inactive', 401, 'UNAUTHORIZED');
    }

    const approvedTestCode =
      env.OTP_TEST_MODE &&
      Boolean(user.phone && approvedOtpTestPhones.has(normalizePhone(user.phone))) &&
      parsed.code === env.OTP_TEST_CODE;

    if (!verifyTotp(user.mfaSecret, parsed.code) && !approvedTestCode) {
      throw new AppError('Invalid 6-digit MFA verification code', 401, 'INVALID_MFA_CODE');
    }

    const sessionResult = await createAuthenticatedSession({
      req,
      res,
      user,
      rememberMe: parsed.rememberMe ?? decoded.rememberMe ?? true,
    });

    await recordAuditLog(req, {
      action: 'MFA_LOGIN_SUCCESS',
      resourceType: 'Session',
      resourceId: String(user._id),
      summary: `${user.email ?? user.phone} verified MFA (${sessionResult.user.canonicalRole})`,
    });

    sendSuccess(req, res, sessionResult);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/register', authAttemptRateLimit, async (req, res, next) => {
  try {
    if (
      req.body &&
      typeof req.body === 'object' &&
      ('role' in req.body ||
        'roles' in req.body ||
        'portalScope' in req.body ||
        'permissions' in req.body ||
        'scopeType' in req.body)
    ) {
      throw new AppError(
        'Public registration is restricted strictly to Patient accounts.',
        403,
        'ROLE_ESCALATION_FORBIDDEN',
      );
    }

    const body = patientRegisterSchema.parse(req.body);
    const normalizedEmail = body.email.toLowerCase();
    const normalizedPhone = normalizePhone(body.phone);

    const existingUser = await UserModel.findOne({
      $or: [{ email: normalizedEmail }, { phone: normalizedPhone }],
    });
    if (existingUser) {
      throw new AppError(
        'An account with this email address or mobile number already exists.',
        409,
        'ACCOUNT_ALREADY_EXISTS',
      );
    }

    const dob = body.dateOfBirth
      ? new Date(`${body.dateOfBirth}T00:00:00.000Z`)
      : new Date('1995-01-01T00:00:00.000Z');
    if (dob.getTime() > Date.now()) {
      throw new AppError('Date of birth cannot be in the future.', 400, 'INVALID_DATE_OF_BIRTH');
    }

    const passwordHash = await argon2.hash(body.password);

    let customer = await CustomerAccountModel.findOne({
      $or: [{ phone: normalizedPhone }, { email: normalizedEmail }],
    });
    if (!customer) {
      customer = await CustomerAccountModel.create({
        phone: normalizedPhone,
        email: normalizedEmail,
        fullName: body.fullName,
        dateOfBirth: dob,
        gender: body.gender ?? 'Other',
        isDemoAccount: false,
        status: 'ACTIVE',
      });
    } else {
      if (customer.status !== 'ACTIVE') {
        throw new AppError('This customer account is unavailable.', 403, 'ACCOUNT_INACTIVE');
      }
      customer.fullName = body.fullName;
      customer.email = normalizedEmail;
      customer.dateOfBirth = dob;
      if (body.gender) customer.gender = body.gender;
      await customer.save();
    }

    const user = await UserModel.create({
      email: normalizedEmail,
      phone: normalizedPhone,
      fullName: body.fullName,
      passwordHash,
      role: 'PATIENT',
      roles: ['PATIENT'],
      portalScope: 'customer',
      portalScopes: ['customer'],
      scopeType: 'REGIONAL',
      customerAccountId: customer._id,
      permissions: [...(DEFAULT_ROLE_PERMISSIONS.PATIENT ?? [])],
      status: 'ACTIVE',
      mfaEnabled: false,
    });

    customer.userId = user._id;
    await customer.save();

    await CustomerPatientModel.findOneAndUpdate(
      { customerId: customer._id, relationship: 'Self', isActive: true },
      {
        $set: {
          fullName: body.fullName,
          dateOfBirth: dob,
          gender: body.gender ?? 'Other',
          consentConfirmed: true,
        },
        $setOnInsert: { customerId: customer._id, relationship: 'Self', isActive: true },
      },
      { upsert: true, runValidators: true },
    );

    const sessionResult = await createAuthenticatedSession({
      req,
      res,
      user,
      activePortalScope: PORTAL_AUDIENCES.CUSTOMER,
      rememberMe: true,
    });

    await recordAuditLog(req, {
      action: 'PATIENT_REGISTERED',
      resourceType: 'User',
      resourceId: String(user._id),
      summary: `Patient registered: ${normalizedEmail}`,
    });

    sendSuccess(req, res, sessionResult, 201);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const rawRefresh =
      (req.cookies?.[UNIFIED_REFRESH_COOKIE] as string | undefined) ||
      (typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : undefined);
    if (!rawRefresh) {
      throw new AppError('Refresh session is missing.', 401, 'REFRESH_REQUIRED');
    }

    const tokenHash = sha256Hex(rawRefresh);
    const session = await SessionModel.findOne({
      tokenHash,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });
    if (!session) {
      clearUnifiedCookies(res);
      throw new AppError('Session expired or revoked.', 401, 'SESSION_REVOKED');
    }

    const user = await UserModel.findById(session.userId);
    if (!user || user.status !== 'ACTIVE') {
      session.revokedAt = new Date();
      await session.save();
      clearUnifiedCookies(res);
      throw new AppError('Account is inactive or suspended.', 403, 'ACCOUNT_INACTIVE');
    }

    // Rotate refresh token atomically
    session.revokedAt = new Date();
    await session.save();

    const nextSession = await createAuthenticatedSession({
      req,
      res,
      user,
      activePortalScope: session.activePortalScope,
      rememberMe: session.rememberMe,
    });

    sendSuccess(req, res, nextSession);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    const rawRefresh = req.cookies?.[UNIFIED_REFRESH_COOKIE] as string | undefined;
    if (rawRefresh) {
      await SessionModel.updateOne(
        { tokenHash: sha256Hex(rawRefresh), revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
    }

    const token = extractBearerOrCookieToken(req);
    if (token) {
      try {
        const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as { userId?: string };
        if (decoded.userId) {
          await recordAuditLog(req, {
            action: 'USER_LOGOUT',
            resourceType: 'Session',
            resourceId: decoded.userId,
            summary: 'User signed out across centralized session',
          });
        }
      } catch {
        // Ignore expired token during logout
      }
    }

    clearUnifiedCookies(res);
    sendSuccess(req, res, { loggedOut: true });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', async (req, res, next) => {
  try {
    const token =
      extractBearerOrCookieToken(req) ??
      (req.cookies?.pathline_customer_session as string | undefined) ??
      null;
    if (!token) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as {
      userId?: string;
      sub?: string;
      portalScope?: PortalAudience;
      aud?: string;
      tokenVersion?: number;
    };

    const userId = decoded.userId ?? decoded.sub;
    if (!userId) throw new AppError('Invalid session token', 401, 'INVALID_TOKEN');

    let user: IUser | null = await UserModel.findById(userId);
    if (!user && decoded.portalScope === 'customer') {
      const customer = await CustomerAccountModel.findById(userId);
      if (customer && customer.status === 'ACTIVE') {
        user = await findOrProvisionCustomerUser(customer);
      }
    }

    if (!user || user.status !== 'ACTIVE') {
      throw new AppError('Account is suspended or inactive.', 403, 'ACCOUNT_INACTIVE');
    }
    if (typeof decoded.tokenVersion === 'number' && decoded.tokenVersion !== user.tokenVersion) {
      throw new AppError('Session has been revoked.', 401, 'SESSION_REVOKED');
    }

    const activeScope = decoded.portalScope ?? user.portalScope;
    const extras = await resolveUserOperationalContext(user);
    sendSuccess(req, res, {
      user: toAuthUserSummary(user, activeScope, extras),
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/switch-workspace', async (req, res, next) => {
  try {
    const token = extractBearerOrCookieToken(req);
    if (!token) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');

    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as { userId?: string; tokenVersion?: number };
    if (!decoded.userId) throw new AppError('Invalid token', 401, 'INVALID_TOKEN');

    const { portalScope } = workspaceSwitchSchema.parse(req.body);
    const user = await UserModel.findById(decoded.userId);
    if (!user || user.status !== 'ACTIVE') {
      throw new AppError('Account is inactive or suspended.', 403, 'ACCOUNT_INACTIVE');
    }
    if (typeof decoded.tokenVersion === 'number' && decoded.tokenVersion !== user.tokenVersion) {
      throw new AppError('Session revoked.', 401, 'SESSION_REVOKED');
    }

    const allowedScopes = getUserPortalScopes(user);
    if (!allowedScopes.includes(portalScope)) {
      throw new AppError(
        'You do not have authorized access to the requested workspace.',
        403,
        'WORKSPACE_SWITCH_FORBIDDEN',
      );
    }

    const sessionResult = await createAuthenticatedSession({
      req,
      res,
      user,
      activePortalScope: portalScope,
      rememberMe: true,
    });

    await recordAuditLog(req, {
      action: 'SWITCH_WORKSPACE',
      resourceType: 'Session',
      resourceId: String(user._id),
      summary: `Switched workspace to ${portalScope}`,
    });

    sendSuccess(req, res, sessionResult);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/forgot-password', authAttemptRateLimit, async (req, res, next) => {
  try {
    const { identifier } = forgotPasswordSchema.parse(req.body);
    const trimmed = identifier.trim();
    const phone = normalizePhoneInput(trimmed);
    const user = await UserModel.findOne(
      trimmed.includes('@') ? { email: trimmed.toLowerCase() } : phone ? { phone } : { email: trimmed.toLowerCase() },
    );

    if (user && user.status === 'ACTIVE') {
      const rawToken = generateOpaqueToken(32);
      await PasswordResetTokenModel.create({
        tokenHash: sha256Hex(rawToken),
        userId: user._id,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      });

      await dispatchNotification({
        recipientUserId: user._id,
        recipientPortalScope: user.portalScope,
        type: 'PASSWORD_RESET_REQUESTED',
        title: 'Password reset requested',
        message:
          'A password reset request was received for your Pathline account. If this was not you, contact support immediately.',
        entityType: 'User',
        entityId: String(user._id),
        channels: ['IN_APP', 'EMAIL'],
      });

      await recordAuditLog(req, {
        action: 'PASSWORD_RESET_REQUESTED',
        resourceType: 'User',
        resourceId: String(user._id),
        summary: 'Generated single-use password reset token',
      });
    }

    // Anti-enumeration identical response
    sendSuccess(req, res, {
      submitted: true,
      message:
        'If a matching active account exists, password reset instructions have been issued.',
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/reset-password', authAttemptRateLimit, async (req, res, next) => {
  try {
    const body = resetPasswordSchema.parse(req.body);
    const tokenDoc = await PasswordResetTokenModel.findOneAndUpdate(
      {
        tokenHash: sha256Hex(body.token),
        usedAt: null,
        expiresAt: { $gt: new Date() },
      },
      { $set: { usedAt: new Date() } },
      { new: true },
    );

    if (!tokenDoc) {
      throw new AppError('Reset link is invalid or has expired.', 400, 'INVALID_RESET_TOKEN');
    }

    const user = await UserModel.findById(tokenDoc.userId);
    if (!user || user.status === 'SUSPENDED' || user.status === 'DISABLED') {
      throw new AppError('Account is ineligible for password reset.', 403, 'ACCOUNT_INACTIVE');
    }

    user.passwordHash = await argon2.hash(body.newPassword);
    user.failedLoginAttempts = 0;
    user.lockedUntil = undefined;
    if (user.status === 'PENDING_ACTIVATION' || user.status === 'INVITED') {
      user.status = 'ACTIVE';
    }
    await user.save();

    await revokeAllUserSessions(String(user._id));

    await recordAuditLog(req, {
      action: 'PASSWORD_RESET_COMPLETED',
      resourceType: 'User',
      resourceId: String(user._id),
      summary: 'User password reset and existing sessions revoked',
    });

    sendSuccess(req, res, {
      reset: true,
      message: 'Your password has been updated. Sign in with your new password.',
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/accept-invitation', authAttemptRateLimit, async (req, res, next) => {
  try {
    const body = acceptInvitationSchema.parse(req.body);
    const invite = await AccountInvitationModel.findOneAndUpdate(
      {
        tokenHash: sha256Hex(body.token),
        acceptedAt: null,
        expiresAt: { $gt: new Date() },
      },
      { $set: { acceptedAt: new Date() } },
      { new: true },
    );

    if (!invite) {
      throw new AppError('Invitation token is invalid or expired.', 400, 'INVALID_INVITATION');
    }

    const user = await UserModel.findById(invite.userId);
    if (!user) {
      throw new AppError('Invited account not found.', 404, 'USER_NOT_FOUND');
    }
    if (user.status === 'SUSPENDED' || user.status === 'DISABLED') {
      throw new AppError('Invited account has been suspended.', 403, 'ACCOUNT_SUSPENDED');
    }

    user.passwordHash = await argon2.hash(body.password);
    if (body.fullName) user.fullName = body.fullName;
    if (body.phone) user.phone = normalizePhone(body.phone);
    user.status = 'ACTIVE';
    await user.save();

    await recordAuditLog(req, {
      action: 'INVITATION_ACCEPTED',
      resourceType: 'User',
      resourceId: String(user._id),
      summary: `${user.email} accepted invitation for ${invite.invitedRole}`,
    });

    const sessionResult = await createAuthenticatedSession({
      req,
      res,
      user,
      activePortalScope: invite.invitedPortalScope,
      rememberMe: true,
    });

    sendSuccess(req, res, sessionResult);
  } catch (err) {
    next(err);
  }
});

// =========================================================================
// OIDC AUTHORIZATION CODE + PKCE CROSS-PORTAL EXCHANGE
// =========================================================================

authRouter.post('/pkce/authorize', async (req, res, next) => {
  try {
    const token = extractBearerOrCookieToken(req);
    if (!token) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');

    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as {
      userId?: string;
      tokenVersion?: number;
      portalScope?: PortalAudience;
    };
    if (!decoded.userId) throw new AppError('Invalid token', 401, 'INVALID_TOKEN');

    const body = pkceAuthorizeSchema.parse(req.body);
    if (!isAllowedPkceRedirectUri(body.redirectUri)) {
      throw new AppError('Untrusted redirect URI rejected.', 400, 'INVALID_REDIRECT_URI');
    }

    const user = await UserModel.findById(decoded.userId);
    if (!user || user.status !== 'ACTIVE') {
      throw new AppError('Account inactive or suspended.', 403, 'ACCOUNT_INACTIVE');
    }
    if (typeof decoded.tokenVersion === 'number' && decoded.tokenVersion !== user.tokenVersion) {
      throw new AppError('Session revoked.', 401, 'SESSION_REVOKED');
    }

    const session = await SessionModel.findOne({
      userId: user._id,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });
    if (!session) {
      throw new AppError('No active session available for authorization exchange.', 401, 'UNAUTHORIZED');
    }

    const rawCode = generateOpaqueToken(32);
    await AuthAuthorizationCodeModel.create({
      codeHash: sha256Hex(rawCode),
      codeChallenge: body.codeChallenge,
      userId: user._id,
      sessionId: session._id,
      activePortalScope: decoded.portalScope ?? user.portalScope,
      redirectUri: body.redirectUri,
      expiresAt: new Date(Date.now() + 60 * 1000),
    });

    sendSuccess(req, res, { code: rawCode, expiresInSeconds: 60 });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/pkce/token', authAttemptRateLimit, async (req, res, next) => {
  try {
    const body = pkceTokenSchema.parse(req.body);
    if (!isAllowedPkceRedirectUri(body.redirectUri)) {
      throw new AppError('Untrusted redirect URI rejected.', 400, 'INVALID_REDIRECT_URI');
    }

    const authCode = await AuthAuthorizationCodeModel.findOneAndUpdate(
      {
        codeHash: sha256Hex(body.code),
        consumedAt: null,
        expiresAt: { $gt: new Date() },
      },
      { $set: { consumedAt: new Date() } },
      { new: true },
    );
    if (!authCode || authCode.redirectUri !== body.redirectUri) {
      throw new AppError('Authorization code is invalid or expired.', 400, 'INVALID_PKCE_CODE');
    }

    const { createHash } = await import('node:crypto');
    const derivedChallenge = createHash('sha256')
      .update(body.codeVerifier)
      .digest('base64url');

    if (derivedChallenge !== authCode.codeChallenge) {
      throw new AppError('PKCE verification failed.', 403, 'PKCE_CHALLENGE_MISMATCH');
    }

    const user = await UserModel.findById(authCode.userId);
    if (!user || user.status !== 'ACTIVE') {
      throw new AppError('Account inactive or suspended.', 403, 'ACCOUNT_INACTIVE');
    }

    const sessionResult = await createAuthenticatedSession({
      req,
      res,
      user,
      activePortalScope: authCode.activePortalScope,
      rememberMe: true,
    });

    sendSuccess(req, res, sessionResult);
  } catch (err) {
    next(err);
  }
});

// =========================================================================
// LEGACY-COMPATIBLE CUSTOMER OTP & PORTAL AUTH ENDPOINTS (ROUTED THROUGH CENTRAL IAM)
// =========================================================================

async function requestCustomerOtp(
  phoneInput: string,
): Promise<{ phone: string; expiresInSeconds: number; demoMode: boolean }> {
  const phone = normalizePhone(phoneInput);
  const isDemoPhone = env.OTP_DEMO_MODE && phone === env.OTP_DEMO_PHONE;
  if (env.OTP_DEMO_MODE && !isDemoPhone) {
    throw new AppError(
      `Demo sign-in is limited to +91 ${env.OTP_DEMO_PHONE}.`,
      400,
      'DEMO_PHONE_REQUIRED',
    );
  }
  if (!isDemoPhone && !/^[6-9]\d{9}$/.test(phone)) {
    throw new AppError('Enter a valid 10-digit Indian mobile number.', 400, 'INVALID_PHONE');
  }

  const isApprovedTestPhone = env.OTP_TEST_MODE && approvedOtpTestPhones.has(phone);
  const usesTestOtp = isDemoPhone || isApprovedTestPhone;
  if (!usesTestOtp && (!env.OTP_PROVIDER_URL || !env.OTP_PROVIDER_API_KEY)) {
    throw new AppError(
      'Mobile verification is temporarily unavailable.',
      503,
      'OTP_PROVIDER_NOT_CONFIGURED',
    );
  }

  const now = new Date();
  const existing = await OtpChallengeModel.findOne({ phone });
  const withinWindow =
    existing && now.getTime() - existing.windowStartedAt.getTime() < 15 * 60 * 1000;
  if (existing && withinWindow && existing.sendCount >= 5) {
    throw new AppError(
      'Too many verification codes requested. Try again later.',
      429,
      'OTP_SEND_LIMIT',
    );
  }
  if (existing && now.getTime() - existing.sentAt.getTime() < 30_000) {
    throw new AppError(
      'Wait before requesting another verification code.',
      429,
      'OTP_RESEND_TOO_SOON',
    );
  }

  const code = isDemoPhone
    ? '123456'
    : isApprovedTestPhone
      ? env.OTP_TEST_CODE
      : String(randomInt(100_000, 1_000_000));
  const challenge = existing ?? new OtpChallengeModel({ phone });
  challenge.codeHash = hashOtp(phone, code);
  challenge.expiresAt = new Date(now.getTime() + 5 * 60 * 1000);
  challenge.sentAt = now;
  if (!withinWindow) {
    challenge.windowStartedAt = now;
    challenge.sendCount = 1;
  } else {
    challenge.sendCount += 1;
  }
  challenge.verificationAttempts = 0;
  await challenge.save();

  if (!usesTestOtp) {
    try {
      const delivery = await fetch(env.OTP_PROVIDER_URL!, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.OTP_PROVIDER_API_KEY}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(10_000),
        body: JSON.stringify({
          phone: `+91${phone}`,
          message: `Your Pathline verification code is ${code}. It expires in 5 minutes.`,
        }),
      });
      if (!delivery.ok) {
        await OtpChallengeModel.deleteOne({ _id: challenge._id });
        throw new AppError('Unable to deliver the verification code.', 502, 'OTP_DELIVERY_FAILED');
      }
    } catch (error) {
      await OtpChallengeModel.deleteOne({ _id: challenge._id });
      if (error instanceof AppError) throw error;
      throw new AppError('Unable to deliver the verification code.', 502, 'OTP_DELIVERY_FAILED');
    }
  }

  return { phone: `+91${phone}`, expiresInSeconds: 300, demoMode: isDemoPhone };
}

async function ensureDemoCustomer() {
  const phone = env.OTP_DEMO_PHONE;
  let customer = await CustomerAccountModel.findOne({ phone });
  if (customer && !customer.isDemoAccount) {
    throw new AppError(
      'The reserved demo account number is unavailable.',
      409,
      'DEMO_ACCOUNT_CONFLICT',
    );
  }
  if (!customer) {
    customer = await CustomerAccountModel.create({
      phone,
      phoneVerifiedAt: new Date(),
      isDemoAccount: true,
      fullName: 'Demo Customer',
      dateOfBirth: new Date('1990-01-01T00:00:00.000Z'),
      gender: 'Other',
    });
  } else {
    if (customer.status !== 'ACTIVE') {
      throw new AppError('This customer account is unavailable.', 403, 'ACCOUNT_INACTIVE');
    }
    customer.phoneVerifiedAt = new Date();
    await customer.save();
  }
  await CustomerPatientModel.findOneAndUpdate(
    { customerId: customer._id, relationship: 'Self', isActive: true },
    {
      $setOnInsert: {
        customerId: customer._id,
        fullName: customer.fullName || 'Demo Customer',
        relationship: 'Self',
        dateOfBirth: customer.dateOfBirth || new Date('1990-01-01T00:00:00.000Z'),
        gender: customer.gender || 'Other',
        consentConfirmed: true,
        isActive: true,
      },
    },
    { upsert: true, new: true, runValidators: true },
  );
  return customer;
}

const requestOtpSchema = z.object({ phone: z.string().min(10).max(13) });
const verifyOtpSchema = z.object({
  phone: z.string().min(10).max(13),
  code: z.string().regex(/^\d{6}$/),
});

authRouter.get('/otp-mode', (_req, res) => {
  sendSuccess(_req, res, {
    demoMode: env.OTP_DEMO_MODE,
    demoPhone: env.OTP_DEMO_MODE ? env.OTP_DEMO_PHONE : null,
  });
});

authRouter.post('/demo-session', async (req, res, next) => {
  try {
    if (!env.OTP_DEMO_MODE) {
      throw new AppError('Demo mode is disabled.', 404, 'DEMO_MODE_DISABLED');
    }
    const customer = await ensureDemoCustomer();
    await findOrProvisionCustomerUser(customer);
    const accessToken = setCustomerSessionCookie(res, String(customer._id));
    sendSuccess(req, res, { customer: toPublicCustomer(customer), accessToken });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/send-otp', otpRateLimit, async (req, res, next) => {
  try {
    const body = requestOtpSchema.parse(req.body);
    const result = await requestCustomerOtp(body.phone);
    sendSuccess(req, res, {
      phone: result.phone.replace(/^(\+91)(\d{2})\d{4}(\d{4})$/, '$1$2••••$3'),
      expiresInSeconds: result.expiresInSeconds,
      resendInSeconds: 30,
      demoMode: result.demoMode,
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/resend-otp', otpRateLimit, async (req, res, next) => {
  try {
    const body = requestOtpSchema.parse(req.body);
    const result = await requestCustomerOtp(body.phone);
    sendSuccess(req, res, {
      phone: result.phone.replace(/^(\+91)(\d{2})\d{4}(\d{4})$/, '$1$2••••$3'),
      expiresInSeconds: result.expiresInSeconds,
      resendInSeconds: 30,
      demoMode: result.demoMode,
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/verify-otp', otpVerificationRateLimit, async (req, res, next) => {
  try {
    const body = verifyOtpSchema.parse(req.body);
    const phone = normalizePhone(body.phone);
    const isDemoPhone = env.OTP_DEMO_MODE && phone === env.OTP_DEMO_PHONE;
    if (env.OTP_DEMO_MODE && !isDemoPhone) {
      throw new AppError(
        `Demo sign-in is limited to +91 ${env.OTP_DEMO_PHONE}.`,
        400,
        'DEMO_PHONE_REQUIRED',
      );
    }
    if (!isDemoPhone && !/^[6-9]\d{9}$/.test(phone)) {
      throw new AppError('Enter a valid 10-digit Indian mobile number.', 400, 'INVALID_PHONE');
    }
    const challenge = await OtpChallengeModel.findOne({ phone, expiresAt: { $gt: new Date() } });
    if (!challenge) {
      throw new AppError('The verification code expired or was not requested.', 400, 'OTP_EXPIRED');
    }
    if (challenge.verificationAttempts >= 5) {
      throw new AppError(
        'Too many incorrect verification attempts. Request a new code.',
        429,
        'OTP_ATTEMPTS_EXCEEDED',
      );
    }
    const updated = await OtpChallengeModel.findOneAndUpdate(
      { _id: challenge._id, verificationAttempts: { $lt: 5 }, expiresAt: { $gt: new Date() } },
      { $inc: { verificationAttempts: 1 } },
      { new: true },
    );
    if (!updated) {
      throw new AppError('Request a new verification code.', 429, 'OTP_ATTEMPTS_EXCEEDED');
    }
    const submittedHash = Buffer.from(hashOtp(phone, body.code), 'hex');
    const storedHash = Buffer.from(updated.codeHash, 'hex');
    if (submittedHash.length !== storedHash.length || !timingSafeEqual(submittedHash, storedHash)) {
      throw new AppError('The verification code is incorrect.', 400, 'INVALID_OTP');
    }

    const consumedChallenge = await OtpChallengeModel.findOneAndDelete({
      _id: updated._id,
      codeHash: updated.codeHash,
      expiresAt: { $gt: new Date() },
    });
    if (!consumedChallenge) {
      throw new AppError(
        'This verification code is no longer valid. Request a new code.',
        400,
        'OTP_NOT_VALID',
      );
    }
    let customer = isDemoPhone
      ? await ensureDemoCustomer()
      : await CustomerAccountModel.findOne({ phone });
    if (!isDemoPhone && !customer) {
      customer = await CustomerAccountModel.create({
        phone,
        phoneVerifiedAt: new Date(),
        isDemoAccount: false,
      });
    } else if (customer) {
      if (customer.status !== 'ACTIVE') {
        throw new AppError('This customer account is unavailable.', 403, 'ACCOUNT_INACTIVE');
      }
      if (!isDemoPhone) {
        customer.phoneVerifiedAt = new Date();
        await customer.save();
      }
    }
    if (!customer) throw new AppError('Unable to load customer account.', 500, 'CUSTOMER_NOT_READY');

    await findOrProvisionCustomerUser(customer);
    const accessToken = setCustomerSessionCookie(res, String(customer._id));
    sendSuccess(req, res, { customer: toPublicCustomer(customer), accessToken });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/customer/logout', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    await recordAuditLog(req, {
      action: 'CUSTOMER_LOGOUT',
      resourceType: 'Session',
      resourceId: String(customer._id),
      summary: 'Customer signed out',
    });
    clearCustomerSessionCookie(res);
    clearUnifiedCookies(res);
    sendSuccess(req, res, { loggedOut: true });
  } catch (error) {
    next(error);
  }
});

authRouter.get('/customer/me', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    sendSuccess(req, res, { customer: toPublicCustomer(customer) });
  } catch (error) {
    next(error);
  }
});

authRouter.patch('/customer/me', async (req, res, next) => {
  try {
    const customer = await getAuthenticatedCustomer(req);
    const body = z
      .object({
        fullName: z.string().trim().min(2).max(120),
        email: z.string().trim().email().optional().or(z.literal('')),
        dateOfBirth: z.string().date(),
        gender: z.enum(['Male', 'Female', 'Other']),
      })
      .parse(req.body);
    const dob = new Date(`${body.dateOfBirth}T00:00:00.000Z`);
    if (dob.getTime() > Date.now()) {
      throw new AppError('Date of birth cannot be in the future.', 400, 'INVALID_DATE_OF_BIRTH');
    }
    customer.fullName = body.fullName;
    customer.email = body.email || undefined;
    customer.dateOfBirth = dob;
    customer.gender = body.gender;
    await customer.save();

    if (customer.userId) {
      await UserModel.findByIdAndUpdate(customer.userId, {
        fullName: body.fullName,
        ...(body.email ? { email: body.email.toLowerCase() } : {}),
      });
    }

    await CustomerPatientModel.findOneAndUpdate(
      { customerId: customer._id, relationship: 'Self', isActive: true },
      {
        $set: {
          fullName: body.fullName,
          dateOfBirth: dob,
          gender: body.gender,
          consentConfirmed: true,
        },
        $setOnInsert: { customerId: customer._id, relationship: 'Self', isActive: true },
      },
      { upsert: true, new: true, runValidators: true },
    );
    sendSuccess(req, res, { customer: toPublicCustomer(customer) });
  } catch (error) {
    next(error);
  }
});

// Admin endpoints kept compatible for existing integrations, delegating to centralized IAM checks
const adminLegacyLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  portal: z.enum(['admin', 'super-admin']).optional(),
});

const adminLegacyMfaSchema = z.object({
  mfaToken: z.string().min(10),
  code: z.string().regex(/^\d{6}$/, 'MFA code must be 6 digits'),
  portal: z.enum(['admin', 'super-admin']).optional(),
});

authRouter.post('/admin/login', authAttemptRateLimit, async (req, res, next) => {
  try {
    const parsed = adminLegacyLoginSchema.parse(req.body);
    const user = await authenticateUserCredentials(parsed.email, parsed.password);
    if (!['admin', 'super-admin'].includes(user.portalScope)) {
      throw new AppError('Invalid credentials or portal access', 401, 'INVALID_CREDENTIALS');
    }

    if (user.mfaEnabled) {
      const mfaToken = jwt.sign(
        { userId: String(user._id), portalScope: user.portalScope, stage: 'mfa_pending' },
        env.JWT_ACCESS_SECRET,
        { expiresIn: '5m', audience: user.portalScope },
      );
      sendSuccess(req, res, { mfaRequired: true, mfaToken });
      return;
    }

    const sessionResult = await createAuthenticatedSession({ req, res, user, rememberMe: true });
    sendSuccess(req, res, { mfaRequired: false, ...sessionResult });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/admin/verify-mfa', authAttemptRateLimit, async (req, res, next) => {
  try {
    const parsed = adminLegacyMfaSchema.parse(req.body);
    const decoded = jwt.verify(parsed.mfaToken, env.JWT_ACCESS_SECRET, {
      audience: ['admin', 'super-admin'],
    }) as { userId: string; portalScope: PortalAudience; stage: string };

    if (decoded.stage !== 'mfa_pending') {
      throw new AppError('Invalid MFA challenge', 401, 'INVALID_MFA');
    }

    const user = await UserModel.findById(decoded.userId);
    if (!user || user.status !== 'ACTIVE') {
      throw new AppError('Account not found or inactive', 401, 'UNAUTHORIZED');
    }
    const approvedTestCode =
      env.OTP_TEST_MODE &&
      Boolean(user.phone && approvedOtpTestPhones.has(normalizePhone(user.phone))) &&
      parsed.code === env.OTP_TEST_CODE;
    if (!verifyTotp(user.mfaSecret, parsed.code) && !approvedTestCode) {
      throw new AppError('Invalid 6-digit MFA verification code', 401, 'INVALID_MFA_CODE');
    }

    const sessionResult = await createAuthenticatedSession({ req, res, user, rememberMe: true });
    await recordAuditLog(req, {
      action: 'ADMIN_MFA_LOGIN',
      resourceType: 'Session',
      resourceId: String(user._id),
      summary: `${user.email} signed in with MFA`,
    });

    sendSuccess(req, res, sessionResult);
  } catch (err) {
    next(err);
  }
});
