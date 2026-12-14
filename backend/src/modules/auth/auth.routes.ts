import { Router, type Router as RouterType } from 'express';
import argon2 from 'argon2';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { UserModel } from '../../models/User.js';
import {
  CustomerAccountModel,
  CustomerPatientModel,
  OtpChallengeModel,
} from '../../models/CustomerBooking.js';
import { AppError } from '../../middleware/errorHandler.js';
import { authenticatePortal, recordAuditLog } from '../../middleware/auth.js';
import { sendSuccess } from '../../utils/response.js';
import {
  clearCustomerSessionCookie,
  getAuthenticatedCustomer,
  setCustomerSessionCookie,
  toPublicCustomer,
} from '../../middleware/customerAuth.js';

export const authRouter: RouterType = Router();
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

function decodeBase32(secret: string): Buffer | undefined {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const normalized = secret.toUpperCase().replace(/[\s=]/g, '');
  if (!normalized || [...normalized].some((character) => !alphabet.includes(character)))
    return undefined;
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
    if (!challenge)
      throw new AppError('The verification code expired or was not requested.', 400, 'OTP_EXPIRED');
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
    if (!updated)
      throw new AppError('Request a new verification code.', 429, 'OTP_ATTEMPTS_EXCEEDED');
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
    let customer = isDemoPhone ? await ensureDemoCustomer() : await CustomerAccountModel.findOne({ phone });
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

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  portal: z.enum(['admin', 'super-admin']).optional(),
});

const verifyMfaSchema = z.object({
  mfaToken: z.string().min(10),
  code: z.string().regex(/^\d{6}$/, 'MFA code must be 6 digits'),
  portal: z.enum(['admin', 'super-admin']).optional(),
});

authRouter.post('/admin/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const user = await UserModel.findOne({ email: parsed.email.toLowerCase() });
    if (!user || !['admin', 'super-admin'].includes(user.portalScope)) {
      throw new AppError('Invalid credentials or portal access', 401, 'INVALID_CREDENTIALS');
    }
    if (user.status !== 'ACTIVE') {
      throw new AppError('Account is suspended or inactive', 403, 'ACCOUNT_INACTIVE');
    }

    const valid = await argon2.verify(user.passwordHash, parsed.password);
    if (!valid) {
      throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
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

    const accessToken = jwt.sign(
      {
        userId: String(user._id),
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        portalScope: user.portalScope,
        scopeType: user.scopeType,
        assignedStates: user.assignedStates,
        assignedCities: user.assignedCities,
        assignedPincodes: user.assignedPincodes,
        permissions: user.permissions,
        assignedRegions: user.assignedRegions,
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '8h', audience: user.portalScope },
    );

    user.lastLoginAt = new Date();
    await user.save();

    sendSuccess(req, res, {
      mfaRequired: false,
      accessToken,
      user: {
        id: String(user._id),
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        portalScope: user.portalScope,
        scopeType: user.scopeType,
        assignedStates: user.assignedStates,
        assignedCities: user.assignedCities,
        assignedPincodes: user.assignedPincodes,
        permissions: user.permissions,
        assignedRegions: user.assignedRegions,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/admin/verify-mfa', async (req, res, next) => {
  try {
    const parsed = verifyMfaSchema.parse(req.body);
    const decoded = jwt.verify(parsed.mfaToken, env.JWT_ACCESS_SECRET, {
      audience: ['admin', 'super-admin'],
    }) as { userId: string; portalScope: string; stage: string };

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

    const accessToken = jwt.sign(
      {
        userId: String(user._id),
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        portalScope: user.portalScope,
        scopeType: user.scopeType,
        assignedStates: user.assignedStates,
        assignedCities: user.assignedCities,
        assignedPincodes: user.assignedPincodes,
        permissions: user.permissions,
        assignedRegions: user.assignedRegions,
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '8h', audience: user.portalScope },
    );

    user.lastLoginAt = new Date();
    await user.save();

    req.principal = {
      userId: String(user._id),
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      portalScope: user.portalScope as 'admin' | 'super-admin',
      scopeType: user.scopeType,
      assignedStates: user.assignedStates,
      assignedCities: user.assignedCities,
      assignedPincodes: user.assignedPincodes,
      permissions: user.permissions,
      assignedRegions: user.assignedRegions,
    };

    await recordAuditLog(req, {
      action: 'ADMIN_MFA_LOGIN',
      resourceType: 'Session',
      resourceId: String(user._id),
      summary: `${user.email} signed in with MFA`,
    });

    sendSuccess(req, res, {
      accessToken,
      user: {
        id: String(user._id),
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        portalScope: user.portalScope,
        scopeType: user.scopeType,
        assignedStates: user.assignedStates,
        assignedCities: user.assignedCities,
        assignedPincodes: user.assignedPincodes,
        permissions: user.permissions,
        assignedRegions: user.assignedRegions,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', authenticatePortal(['admin', 'super-admin']), (req, res) => {
  sendSuccess(req, res, { user: req.principal });
});
