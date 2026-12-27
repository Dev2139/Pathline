import crypto, { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { OtpLimitModel, OtpChallengeModel } from '../models/CustomerBooking.js';
import type { DltTemplateKey } from '../models/SmsNotification.js';
import { bhashSmsProvider } from './sms/BhashSMSProvider.js';
import { SMSTemplateRegistry } from './sms/SMSTemplateRegistry.js';
import { SMSTemplateRenderer } from './sms/SMSTemplateRenderer.js';

export const mobile = z
  .string()
  .max(24)
  .transform((value) => value.replace(/[ ()-]/g, '').replace(/^(?:\+91|91|0)(?=\d{10}$)/, ''))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid Indian mobile number.'));
export const otpCode = z.string().regex(/^\d{6}$/);
type Purpose = 'login' | 'register' | 'reset';

const PURPOSE_TEMPLATE_KEY: Record<Purpose, DltTemplateKey> = {
  register: 'SIGNUP_OTP',
  login: 'SIGNIN_OTP',
  reset: 'FORGOT_PASSWORD_OTP',
};

function digest(phone: string, purpose: Purpose, sentAt: Date, code: string) {
  if (!env.OTP_HASH_SECRET && !['test', 'development'].includes(env.NODE_ENV)) {
    throw new AppError('SMS verification is unavailable.', 503, 'OTP_SECRET_REQUIRED');
  }
  return createHmac('sha256', env.OTP_HASH_SECRET ?? env.JWT_ACCESS_SECRET)
    .update(['customer', purpose, phone, sentAt.getTime(), code].join(':'))
    .digest('hex');
}

export async function limitOtpIp(ip: string | undefined, action: 'send' | 'verify') {
  const width = 15 * 60_000;
  const bucket = Math.floor(Date.now() / width);
  const key = createHmac('sha256', env.OTP_HASH_SECRET ?? env.JWT_ACCESS_SECRET)
    .update([action, ip || 'unknown', bucket].join(':'))
    .digest('hex');
  const row = await OtpLimitModel.findOneAndUpdate(
    { _id: key },
    {
      $inc: { count: 1 },
      $setOnInsert: { expiresAt: new Date((bucket + 1) * width) },
    },
    { upsert: true, new: true },
  ).lean();
  if (row.count > (action === 'send' ? 10 : 20)) {
    throw new AppError('Too many attempts. Try later.', 429, 'OTP_RATE_LIMIT');
  }
}

export async function requestOtp(phone: string, purpose: Purpose) {
  const now = new Date();
  const windowMs = 15 * 60_000;
  const previous = await OtpChallengeModel.findOne({ phone }).lean();
  const limited = new AppError(
    'Please wait before requesting another code.',
    429,
    'OTP_SEND_LIMIT',
  );
  const inWindow = previous && now.getTime() - previous.windowStartedAt.getTime() < windowMs;
  if (
    previous &&
    (now.getTime() - previous.sentAt.getTime() < env.OTP_RESEND_COOLDOWN_SECONDS * 1000 ||
      (inWindow && previous.sendCount >= 5))
  )
    throw limited;

  const code = String(randomInt(100000, 1000000));
  const codeHash = digest(phone, purpose, now, code);
  const effectiveExpirySeconds = Math.max(env.OTP_EXPIRY_SECONDS, 600);
  const validUntil = new Date(now.getTime() + effectiveExpirySeconds * 1000);
  // Retain the rate window after expiry and consumption. The existing TTL index handles cleanup.
  const fields = {
    phone,
    purpose,
    codeHash,
    accepted: false,
    sentAt: now,
    validUntil,
    expiresAt: new Date(now.getTime() + windowMs),
    windowStartedAt: inWindow ? previous.windowStartedAt : now,
    sendCount: inWindow ? previous.sendCount + 1 : 1,
    verificationAttempts: 0,
  };
  try {
    if (previous) {
      const result = await OtpChallengeModel.updateOne(
        { _id: previous._id, sentAt: previous.sentAt },
        { $set: fields },
      );
      if (!result.matchedCount) throw limited;
    } else await OtpChallengeModel.create(fields);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 11000) throw limited;
    throw error;
  }

  const failed = new AppError(
    'SMS verification is unavailable. Try again later.',
    502,
    'OTP_DELIVERY_FAILED',
  );
  try {
    const templateKey = PURPOSE_TEMPLATE_KEY[purpose];
    const template = await SMSTemplateRegistry.getMerged(templateKey);
    const rendered = SMSTemplateRenderer.render(
      template,
      { otpCode: code },
      { allowTestSimulationWithoutDltMapping: !env.SMS_ENABLED },
    );
    const result = await bhashSmsProvider.sendSms({
      phone10: phone,
      text: rendered.renderedText,
      senderId: rendered.senderId,
      dltTemplateId: rendered.dltTemplateId || undefined,
      templateKey,
      idempotencyKey: `auth-otp:${purpose}:${phone}:${crypto.randomUUID()}`,
      isTest: !env.SMS_ENABLED || env.SMS_TEST_MODE,
    });
    if (!result.accepted && !result.simulated) throw failed;
  } catch (error) {
    if (error instanceof AppError && error.code === 'OTP_PROVIDER_NOT_CONFIGURED') throw error;
    throw failed;
  }
  const ready = await OtpChallengeModel.updateOne(
    { phone, codeHash, validUntil: { $gt: new Date() } },
    { $set: { accepted: true } },
  );
  if (!ready.matchedCount) throw failed;
  return {
    expiresInSeconds: effectiveExpirySeconds,
    resendInSeconds: env.OTP_RESEND_COOLDOWN_SECONDS,
  };
}

export async function consumeOtp(phone: string, purpose: Purpose, code: string) {
  const query = { phone, purpose, accepted: true, validUntil: { $gt: new Date() } };
  const challenge = await OtpChallengeModel.findOneAndUpdate(
    { ...query, verificationAttempts: { $lt: env.OTP_MAX_ATTEMPTS } },
    { $inc: { verificationAttempts: 1 } },
    { new: true },
  ).lean();
  if (!challenge) {
    if (await OtpChallengeModel.exists(query))
      throw new AppError('Request a new code.', 429, 'OTP_ATTEMPTS_EXCEEDED');
    throw new AppError('Code expired or unavailable. Request a new code.', 400, 'OTP_EXPIRED');
  }
  const supplied = digest(phone, purpose, challenge.sentAt, code);
  if (!timingSafeEqual(Buffer.from(supplied), Buffer.from(challenge.codeHash))) {
    throw new AppError('Incorrect verification code.', 400, 'INVALID_OTP');
  }
  const result = await OtpChallengeModel.updateOne(
    { ...query, validUntil: { $gt: new Date() }, codeHash: supplied },
    { $set: { accepted: false }, $unset: { codeHash: 1 } },
  );
  if (!result.modifiedCount) throw new AppError('Request a new code.', 400, 'OTP_NOT_VALID');
}

const REG_TOKEN_TTL_SECONDS = 900; // 15 minutes to finish Step 3 details

export function issueRegistrationVerificationToken(phone: string): {
  verificationToken: string;
  expiresInSeconds: number;
} {
  const secret = env.OTP_HASH_SECRET ?? env.JWT_ACCESS_SECRET;
  const exp = Math.floor(Date.now() / 1000) + REG_TOKEN_TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ phone, purpose: 'register', exp })).toString('base64url');
  const sig = createHmac('sha256', secret).update(payload).digest('base64url');
  return { verificationToken: `${payload}.${sig}`, expiresInSeconds: REG_TOKEN_TTL_SECONDS };
}

export function verifyRegistrationVerificationToken(token: string, expectedPhone: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  const secret = env.OTP_HASH_SECRET ?? env.JWT_ACCESS_SECRET;
  const expectedSig = createHmac('sha256', secret).update(payload).digest('base64url');
  if (sig.length !== expectedSig.length) return false;
  if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      phone?: string;
      purpose?: string;
      exp?: number;
    };
    return (
      parsed.purpose === 'register' &&
      parsed.phone === expectedPhone &&
      typeof parsed.exp === 'number' &&
      parsed.exp > Math.floor(Date.now() / 1000)
    );
  } catch {
    return false;
  }
}
