import mongoose from 'mongoose';
import {
  consumeOtp,
  issueRegistrationVerificationToken,
  limitOtpIp,
  mobile,
  otpCode,
  requestOtp,
  verifyRegistrationVerificationToken,
} from '../../services/customerOtp.js';
import { Router, type Router as RouterType } from 'express';
import argon2 from 'argon2';
import { createHmac, timingSafeEqual } from 'node:crypto';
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
import { verifySessionToken } from '../../middleware/sessionToken.js';

export const authRouter: RouterType = Router();

const authAttemptRateLimit = rateLimit({
  message: { success: false, error: { code: 'AUTH_RATE_LIMIT', message: 'Too many attempts. Try later.' } },
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

const otpRateLimit = rateLimit({
  message: { success: false, error: { code: 'OTP_SEND_LIMIT', message: 'Please wait before requesting another code.' } },
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

const otpVerificationRateLimit = rateLimit({
  message: { success: false, error: { code: 'OTP_ATTEMPTS_EXCEEDED', message: 'Too many attempts. Try later.' } },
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

    // Password Login completes directly without mandatory 2FA OTP.
    // Mobile OTP Login remains available independently via /send-otp + /verify-otp.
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
      phone10?: string;
      rememberMe?: boolean;
    };

    if (decoded.stage !== 'mfa_pending' && decoded.stage !== 'sms_otp_pending') {
      throw new AppError('Invalid MFA challenge', 401, 'INVALID_MFA');
    }

    const user = await UserModel.findById(decoded.userId);
    if (!user || user.status !== 'ACTIVE') {
      throw new AppError('Account not found or inactive', 401, 'UNAUTHORIZED');
    }

    if (decoded.stage === 'sms_otp_pending') {
      if (!decoded.phone10) {
        throw new AppError('Invalid SMS OTP challenge. Sign in again.', 401, 'INVALID_MFA');
      }
      await limitOtpIp(req.ip, 'verify');
      await consumeOtp(decoded.phone10, 'login', parsed.code);
    } else {
      const approvedTestCode =
        env.OTP_TEST_MODE &&
        Boolean(user.phone && approvedOtpTestPhones.has(normalizePhone(user.phone))) &&
        parsed.code === env.OTP_TEST_CODE;

      if (!verifyTotp(user.mfaSecret, parsed.code) && !approvedTestCode) {
        throw new AppError('Invalid 6-digit MFA verification code', 401, 'INVALID_MFA_CODE');
      }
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

authRouter.post('/register/verify-otp', otpRateLimit, async (req, res, next) => {
  try {
    const body = z.object({ phone: mobile, code: otpCode }).parse(req.body);
    await limitOtpIp(req.ip, 'verify');
    await consumeOtp(body.phone, 'register', body.code);
    const issued = issueRegistrationVerificationToken(body.phone);
    sendSuccess(req, res, {
      verified: true,
      verificationToken: issued.verificationToken,
      expiresInSeconds: issued.expiresInSeconds,
    });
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

    const body = patientRegisterSchema
      .extend({
        phone: mobile,
        code: otpCode.optional(),
        verificationToken: z.string().min(10).optional(),
      })
      .parse(req.body);
    const dob = body.dateOfBirth
      ? new Date(`${body.dateOfBirth}T00:00:00.000Z`)
      : undefined;
    if (dob && dob.getTime() > Date.now()) {
      throw new AppError('Date of birth cannot be in the future.', 400, 'INVALID_DATE_OF_BIRTH');
    }
    const normalizedEmail = body.email.trim().toLowerCase();
    const normalizedPhone = normalizePhone(body.phone);

    // Check duplicates BEFORE consuming the OTP so users don't lose a valid OTP on email/phone conflicts
    const [existingByEmail, existingByPhone, customerByEmail, customerByPhone] = await Promise.all([
      UserModel.exists({ email: normalizedEmail }),
      UserModel.exists({ phone: normalizedPhone }),
      CustomerAccountModel.exists({ email: normalizedEmail }),
      CustomerAccountModel.exists({ phone: normalizedPhone }),
    ]);
    if (existingByEmail || customerByEmail) {
      throw new AppError(
        'This email address is already registered. Please use a different email or sign in.',
        409,
        'EMAIL_ALREADY_EXISTS',
      );
    }
    if (existingByPhone || customerByPhone) {
      throw new AppError(
        'This mobile number is already registered. Please sign in instead.',
        409,
        'PHONE_ALREADY_EXISTS',
      );
    }

    const hasValidVerificationToken =
      Boolean(body.verificationToken) &&
      verifyRegistrationVerificationToken(body.verificationToken!, body.phone);

    if (body.verificationToken && !hasValidVerificationToken) {
      throw new AppError(
        'Mobile verification session expired. Please verify your OTP again.',
        400,
        'OTP_VERIFICATION_EXPIRED',
      );
    }

    if (!hasValidVerificationToken && body.code) {
      await limitOtpIp(req.ip, 'verify');
      await consumeOtp(body.phone, 'register', body.code);
    }

    const phoneVerified = hasValidVerificationToken || Boolean(body.code);

    const passwordHash = await argon2.hash(body.password);
    const customer = await CustomerAccountModel.create({
        ...(phoneVerified ? { phoneVerifiedAt: new Date() } : {}),
        phone: normalizedPhone,
        email: normalizedEmail,
        fullName: body.fullName,
        dateOfBirth: dob,
        gender: body.gender ?? 'Other',
        isDemoAccount: false,
        status: 'ACTIVE',
        payAtHomeAuthorized: true,
      });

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

    if (dob) await CustomerPatientModel.findOneAndUpdate(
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
      summary: 'Patient registered',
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
        const decoded = verifySessionToken(token) as { userId?: string };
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

async function resolveAuthenticatedUserFromRequest(req: Parameters<typeof extractBearerOrCookieToken>[0]): Promise<{
  user: IUser;
  activeScope: PortalAudience;
}> {
  const token =
    extractBearerOrCookieToken(req) ??
    (req.cookies?.pathline_customer_session as string | undefined) ??
    null;
  if (!token) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }

  const decoded = verifySessionToken(token) as {
    userId?: string;
    sub?: string;
    portalScope?: PortalAudience;
    aud?: string;
    tokenVersion?: number;
  };

  const userId = decoded.userId ?? decoded.sub;
  if (!userId||!mongoose.isObjectIdOrHexString(userId)) throw new AppError('Invalid session token', 401, 'INVALID_TOKEN');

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

  return { user, activeScope: decoded.portalScope ?? user.portalScope };
}

const updateSelfProfileSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  })
  .strict();

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(128),
  })
  .strict();

authRouter.get('/me', async (req, res, next) => {
  try {
    const { user, activeScope } = await resolveAuthenticatedUserFromRequest(req);
    const extras = await resolveUserOperationalContext(user);
    sendSuccess(req, res, {
      user: toAuthUserSummary(user, activeScope, extras),
    });
  } catch (err) {
    next(err);
  }
});

authRouter.patch('/me', async (req, res, next) => {
  try {
    const { user, activeScope } = await resolveAuthenticatedUserFromRequest(req);
    const body = z
      .object({
        fullName: z.string().trim().min(2).max(120).optional(),
        email: z.string().trim().email().max(160).optional().or(z.literal('')),
        phone: z.string().trim().max(20).optional().or(z.literal('')),
      })
      .parse(req.body);

    if (body.fullName !== undefined) {
      user.fullName = body.fullName;
    }

    if (body.email !== undefined) {
      const normalizedEmail = body.email.trim().toLowerCase();
      if (normalizedEmail && normalizedEmail !== (user.email ?? '').toLowerCase()) {
        const dup = await UserModel.exists({
          _id: { $ne: user._id },
          email: normalizedEmail,
        });
        if (dup) {
          throw new AppError('This email address is already linked to another account.', 409, 'EMAIL_EXISTS');
        }
        user.email = normalizedEmail;
      }
    }

    if (body.phone !== undefined) {
      const digits = body.phone.replace(/\D/g, '');
      const normalizedPhone = digits.length >= 10 ? digits.slice(-10) : '';
      if (body.phone.trim() && !/^[6-9]\d{9}$/.test(normalizedPhone)) {
        throw new AppError('Enter a valid 10-digit Indian mobile number.', 400, 'INVALID_PHONE');
      }
      if (normalizedPhone && normalizedPhone !== (user.phone ?? '').replace(/\D/g, '').slice(-10)) {
        const dup = await UserModel.exists({
          _id: { $ne: user._id },
          phone: normalizedPhone,
        });
        if (dup) {
          throw new AppError('This mobile number is already linked to another account.', 409, 'PHONE_EXISTS');
        }
        user.phone = normalizedPhone;
      }
    }

    await user.save();

    const syncPatch: Record<string, unknown> = {};
    if (body.fullName !== undefined) syncPatch.fullName = user.fullName;
    if (body.email !== undefined && user.email) syncPatch.email = user.email;
    if (body.phone !== undefined && user.phone) syncPatch.phone = user.phone;

    if (Object.keys(syncPatch).length > 0) {
      if (user.customerAccountId) {
        await CustomerAccountModel.findByIdAndUpdate(user.customerAccountId, syncPatch);
      }
      if (user.collectionAgentId) {
        await CollectionAgentModel.findByIdAndUpdate(user.collectionAgentId, syncPatch);
      }
    }

    await recordAuditLog(req, {
      action: 'SELF_PROFILE_UPDATED',
      resourceType: 'User',
      resourceId: String(user._id),
      summary: `${user.email ?? user.phone} updated profile details`,
    });

    const extras = await resolveUserOperationalContext(user);
    sendSuccess(req, res, {
      user: toAuthUserSummary(user, activeScope, extras),
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/change-password', authAttemptRateLimit, async (req, res, next) => {
  try {
    const { user, activeScope } = await resolveAuthenticatedUserFromRequest(req);
    const body = changePasswordSchema.parse(req.body);

    if (!user.passwordHash) {
      throw new AppError(
        'Password login is not configured for this account.',
        400,
        'PASSWORD_NOT_SET',
      );
    }

    const matchesCurrent = await argon2.verify(user.passwordHash, body.currentPassword);
    if (!matchesCurrent) {
      throw new AppError('Current password is incorrect.', 401, 'INVALID_PASSWORD');
    }

    if (body.currentPassword === body.newPassword) {
      throw new AppError(
        'New password must be different from your current password.',
        400,
        'PASSWORD_UNCHANGED',
      );
    }

    user.passwordHash = await argon2.hash(body.newPassword);
    user.failedLoginAttempts = 0;
    user.lockedUntil = undefined;
    await user.save();

    await revokeAllUserSessions(String(user._id));
    const freshUser = await UserModel.findById(user._id);
    if (!freshUser) {
      throw new AppError('Account not found.', 404, 'USER_NOT_FOUND');
    }

    const sessionResult = await createAuthenticatedSession({
      req,
      res,
      user: freshUser,
      activePortalScope: activeScope,
      rememberMe: true,
    });

    await recordAuditLog(req, {
      action: 'SELF_PASSWORD_CHANGED',
      resourceType: 'User',
      resourceId: String(freshUser._id),
      summary: `${freshUser.email ?? freshUser.phone} changed account password`,
    });

    sendSuccess(req, res, {
      changed: true,
      ...sessionResult,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/switch-workspace', async (req, res, next) => {
  try {
    const token = extractBearerOrCookieToken(req);
    if (!token) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');

    const decoded = verifySessionToken(token) as { userId?: string; tokenVersion?: number };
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

    const decoded = verifySessionToken(token) as {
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

const requestOtpSchema = z.object({
  phone: mobile, purpose: z.enum(['login', 'register', 'reset']).default('login'),
});

authRouter.post(['/send-otp', '/resend-otp'], otpRateLimit, async (req, res, next) => {
  try {
    const { phone, purpose } = requestOtpSchema.parse(req.body);
    if (purpose === 'register') {
      const normalizedPhone = normalizePhone(phone);
      const [existingUser, existingCustomer] = await Promise.all([
        UserModel.exists({ phone: normalizedPhone }),
        CustomerAccountModel.exists({ phone: normalizedPhone }),
      ]);
      if (existingUser || existingCustomer) {
        throw new AppError(
          'This mobile number is already registered. Please sign in instead.',
          409,
          'PHONE_ALREADY_EXISTS',
        );
      }
    }
    await limitOtpIp(req.ip, 'send');
    sendSuccess(req, res, await requestOtp(phone, purpose));
  } catch (error) {
    next(error);
  }
});

// Unified Passwordless OTP Login (supports Email OR Indian Mobile Number across all roles)
async function resolveUserForOtpLogin(identifierRaw: string) {
  const trimmed = identifierRaw.trim();
  const isEmail = trimmed.includes('@');
  if (isEmail) {
    const user = await UserModel.findOne({ email: trimmed.toLowerCase() });
    if (!user || user.status !== 'ACTIVE') {
      throw new AppError('Unable to send OTP for this account. Check your details.', 400, 'OTP_ACCOUNT_UNAVAILABLE');
    }
    return user;
  }
  const phone10 = normalizePhoneInput(trimmed);
  if (!phone10) {
    throw new AppError('Enter a valid email address or 10-digit Indian mobile number.', 400, 'INVALID_IDENTIFIER');
  }
  const matches = await UserModel.find({ phone: phone10, status: 'ACTIVE' }).limit(2);
  if (matches.length === 0) {
    throw new AppError('Unable to send OTP for this account. Check your details.', 400, 'OTP_ACCOUNT_UNAVAILABLE');
  }
  if (matches.length > 1) {
    throw new AppError(
      'Multiple accounts share this mobile number. Please enter your registered email address to receive your OTP.',
      409,
      'AMBIGUOUS_MOBILE_IDENTIFIER',
    );
  }
  return matches[0]!;
}

authRouter.post('/otp-login/send', otpRateLimit, async (req, res, next) => {
  try {
    const { identifier } = z
      .object({ identifier: z.string().min(4).max(160) })
      .strict()
      .parse(req.body);
    await limitOtpIp(req.ip, 'send');
    const user = await resolveUserForOtpLogin(identifier);
    const phone10 = user.phone ? normalizePhoneInput(user.phone) : null;
    if (!phone10) {
      throw new AppError('No verified mobile number is linked to this account.', 400, 'PHONE_REQUIRED');
    }
    const otpMeta = await requestOtp(phone10, 'login');
    const maskedPhone = `••••••${phone10.slice(-4)}`;
    sendSuccess(req, res, {
      ...otpMeta,
      maskedPhone,
      message: `OTP sent to your registered mobile (${maskedPhone}).`,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/otp-login/verify', otpVerificationRateLimit, async (req, res, next) => {
  try {
    const body = z
      .object({
        identifier: z.string().min(4).max(160),
        code: otpCode,
        rememberMe: z.boolean().default(true),
      })
      .strict()
      .parse(req.body);
    await limitOtpIp(req.ip, 'verify');
    const user = await resolveUserForOtpLogin(body.identifier);
    const phone10 = user.phone ? normalizePhoneInput(user.phone) : null;
    if (!phone10) {
      throw new AppError('No verified mobile number is linked to this account.', 400, 'PHONE_REQUIRED');
    }
    await consumeOtp(phone10, 'login', body.code);

    const sessionResult = await createAuthenticatedSession({
      req,
      res,
      user,
      rememberMe: body.rememberMe,
    });

    await recordAuditLog(req, {
      action: 'UNIFIED_OTP_LOGIN_SUCCESS',
      resourceType: 'Session',
      resourceId: String(user._id),
      summary: `${user.email ?? user.phone} signed in via SMS OTP (${sessionResult.user.canonicalRole})`,
    });

    sendSuccess(req, res, sessionResult);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/forgot-password/verify-otp-reset', otpVerificationRateLimit, async (req, res, next) => {
  try {
    const body = z
      .object({
        phone: mobile,
        code: otpCode,
        newPassword: z.string().min(8, 'Password must be at least 8 characters.').max(128),
      })
      .strict()
      .parse(req.body);

    await limitOtpIp(req.ip, 'verify');
    await consumeOtp(body.phone, 'reset', body.code);

    const user = await UserModel.findOne({ phone: body.phone });
    if (!user || user.status === 'SUSPENDED' || user.status === 'DISABLED') {
      throw new AppError('Account not found or ineligible for password reset.', 404, 'ACCOUNT_NOT_FOUND');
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
      action: 'PASSWORD_RESET_OTP_COMPLETED',
      resourceType: 'User',
      resourceId: String(user._id),
      summary: 'User password reset via SMS OTP and existing sessions revoked',
    });

    sendSuccess(req, res, {
      reset: true,
      message: 'Your password has been updated. Sign in with your new password.',
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/verify-otp', otpVerificationRateLimit, async (req, res, next) => {
  try {
    const { phone, code } = z.object({ phone: mobile, code: otpCode }).strict().parse(req.body);
    await limitOtpIp(req.ip, 'verify');
    await consumeOtp(phone, 'login', code);
    const customer = await CustomerAccountModel.findOneAndUpdate(
      { phone }, { $setOnInsert: { phone, isDemoAccount: false } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    if (customer.status !== 'ACTIVE' || customer.isDemoAccount) {
      throw new AppError('Customer sign-in unavailable.', 403, 'ACCOUNT_INACTIVE');
    }
    const user = await findOrProvisionCustomerUser(customer);
    if (user.status !== 'ACTIVE' || user.mfaEnabled || String(user.customerAccountId) !== String(customer._id)) {
      throw new AppError('Use account sign-in to continue.', 403, 'CUSTOMER_SIGN_IN_REQUIRED');
    }
    customer.userId = user._id;
    customer.phoneVerifiedAt = new Date();
    await customer.save();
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
