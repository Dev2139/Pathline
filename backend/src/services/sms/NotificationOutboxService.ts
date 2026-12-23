import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import {
  NotificationOutboxModel,
  SmsNotificationRecordModel,
  type DltTemplateKey,
} from '../../models/SmsNotification.js';
import { bhashSmsProvider } from './BhashSMSProvider.js';
import { maskIndianMobile, normalizeIndianMobile10 } from './SMSConfigurationValidator.js';
import { SMSTemplateRegistry } from './SMSTemplateRegistry.js';
import { SMSTemplateRenderer } from './SMSTemplateRenderer.js';

const runtimeOutboxSecret = crypto.randomBytes(32);

function deriveEncryptionKey(): Buffer {
  const secret = env.OTP_HASH_SECRET?.trim() || env.COLLECTION_PIN_ENCRYPTION_KEY?.trim() || env.JWT_ACCESS_SECRET;
  if (!secret) return runtimeOutboxSecret;
  return crypto.createHash('sha256').update(`pathline-outbox:${secret}`).digest();
}

export function encryptOutboxPayload(payload: object): string {
  const key = deriveEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const serialized = JSON.stringify(payload);
  const encrypted = Buffer.concat([cipher.update(serialized, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}.${tag.toString('hex')}.${encrypted.toString('hex')}`;
}

export function decryptOutboxPayload<T = Record<string, unknown>>(token: string): T {
  const [ivHex, tagHex, dataHex] = token.split('.');
  if (!ivHex || !tagHex || !dataHex) {
    throw new Error('Corrupt encrypted outbox payload');
  }
  const key = deriveEncryptionKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]).toString('utf8');
  return JSON.parse(decrypted) as T;
}

export interface EnqueueOutboxPayload {
  eventType: string;
  templateKey: DltTemplateKey;
  resourceType: string;
  resourceId: string;
  bookingId?: mongoose.Types.ObjectId | string;
  bookingNumber?: string;
  sampleId?: mongoose.Types.ObjectId | string;
  recipientRole: 'PHLEBOTOMIST' | 'PATIENT' | 'LAB_RECEIVER' | 'ADMIN_TEST';
  recipientPhone: string;
  variables: Record<string, string | number | undefined>;
  idempotencyKey: string;
  expiresAt?: Date;
  processImmediately?: boolean;
}

interface StoredOutboxSecretPayload {
  phone10: string;
  bookingNumber?: string;
  variables: Record<string, string | number | undefined>;
}

const BACKOFF_MS = [30_000, 120_000, 600_000];

export class NotificationOutboxService {
  static async enqueue(input: EnqueueOutboxPayload): Promise<{
    enqueued: boolean;
    duplicate: boolean;
    eventId?: string;
  }> {
    const phone10 = normalizeIndianMobile10(input.recipientPhone);
    if (!phone10) {
      logger.warn(
        { templateKey: input.templateKey, resourceId: input.resourceId },
        'Skipping SMS outbox enqueue due to invalid Indian mobile number',
      );
      return { enqueued: false, duplicate: false };
    }

    const eventId = `OUT-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
    const masked = maskIndianMobile(phone10);
    const encryptedPayload = encryptOutboxPayload({
      phone10,
      bookingNumber: input.bookingNumber,
      variables: input.variables,
    } satisfies StoredOutboxSecretPayload);

    try {
      await NotificationOutboxModel.create({
        eventId,
        eventType: input.eventType,
        templateKey: input.templateKey,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        bookingId: input.bookingId ? new mongoose.Types.ObjectId(String(input.bookingId)) : undefined,
        sampleId: input.sampleId ? new mongoose.Types.ObjectId(String(input.sampleId)) : undefined,
        recipientRole: input.recipientRole,
        idempotencyKey: input.idempotencyKey,
        maskedRecipient: masked,
        encryptedPayload,
        expiresAt: input.expiresAt,
        processingStatus: 'PENDING',
        retryCount: 0,
        maxRetries: 3,
        nextRetryAt: new Date(),
      });
    } catch (err) {
      if (err instanceof Error && 'code' in err && (err as { code?: number }).code === 11000) {
        return { enqueued: false, duplicate: true };
      }
      throw err;
    }

    if (input.processImmediately !== false) {
      await this.processOneByEventId(eventId).catch((err) => {
        logger.warn({ eventId, err }, 'Immediate outbox dispatch failed; item stays queued for retry');
      });
    }

    return { enqueued: true, duplicate: false, eventId };
  }

  static async cancelPendingForBooking(
    bookingId: mongoose.Types.ObjectId | string,
    templateKeys?: DltTemplateKey[],
  ): Promise<number> {
    const filter: Record<string, unknown> = {
      bookingId: new mongoose.Types.ObjectId(String(bookingId)),
      processingStatus: { $in: ['PENDING', 'RETRY_SCHEDULED'] },
    };
    if (templateKeys?.length) {
      filter.templateKey = { $in: templateKeys };
    }
    const res = await NotificationOutboxModel.updateMany(filter, {
      $set: {
        processingStatus: 'DEAD_LETTER',
        lastErrorCode: 'CANCELLED_BY_WORKFLOW',
      },
      $unset: { encryptedPayload: '' },
    });
    return res.modifiedCount ?? 0;
  }

  static async processOneByEventId(eventId: string, workerId = 'inline-worker'): Promise<void> {
    const now = new Date();
    const locked = await NotificationOutboxModel.findOneAndUpdate(
      {
        eventId,
        processingStatus: { $in: ['PENDING', 'RETRY_SCHEDULED'] },
        nextRetryAt: { $lte: now },
      },
      {
        $set: {
          processingStatus: 'PROCESSING',
          lockedAt: now,
          lockedBy: workerId,
        },
      },
      { new: true },
    );
    if (!locked) return;
    await this.executeClaimedItem(locked);
  }

  static async processPendingBatch(limit = 20, workerId = 'scheduler-worker'): Promise<{
    processed: number;
    completed: number;
    requeued: number;
    deadLettered: number;
  }> {
    let processed = 0;
    let completed = 0;
    let requeued = 0;
    let deadLettered = 0;

    for (let i = 0; i < limit; i++) {
      const now = new Date();
      // Recover stale PROCESSING locks older than 3 minutes
      const claimed = await NotificationOutboxModel.findOneAndUpdate(
        {
          $or: [
            { processingStatus: { $in: ['PENDING', 'RETRY_SCHEDULED'] }, nextRetryAt: { $lte: now } },
            { processingStatus: 'PROCESSING', lockedAt: { $lt: new Date(now.getTime() - 180_000) } },
          ],
        },
        {
          $set: {
            processingStatus: 'PROCESSING',
            lockedAt: now,
            lockedBy: workerId,
          },
        },
        { sort: { nextRetryAt: 1, createdAt: 1 }, new: true },
      );

      if (!claimed) break;
      processed += 1;
      const outcome = await this.executeClaimedItem(claimed);
      if (outcome === 'COMPLETED') completed += 1;
      else if (outcome === 'RETRY_SCHEDULED') requeued += 1;
      else deadLettered += 1;
    }

    return { processed, completed, requeued, deadLettered };
  }

  private static async executeClaimedItem(
    item: InstanceType<typeof NotificationOutboxModel>,
  ): Promise<'COMPLETED' | 'RETRY_SCHEDULED' | 'DEAD_LETTER'> {
    const now = new Date();

    if (item.expiresAt && new Date(item.expiresAt).getTime() <= now.getTime()) {
      await NotificationOutboxModel.updateOne(
        { _id: item._id },
        {
          $set: { processingStatus: 'DEAD_LETTER', lastErrorCode: 'EXPIRED_BEFORE_SEND' },
          $unset: { encryptedPayload: '' },
        },
      );
      return 'DEAD_LETTER';
    }

    if (!item.encryptedPayload) {
      await NotificationOutboxModel.updateOne(
        { _id: item._id },
        { $set: { processingStatus: 'DEAD_LETTER', lastErrorCode: 'MISSING_PAYLOAD' } },
      );
      return 'DEAD_LETTER';
    }

    let secret: StoredOutboxSecretPayload;
    try {
      secret = decryptOutboxPayload<StoredOutboxSecretPayload>(item.encryptedPayload);
    } catch {
      await NotificationOutboxModel.updateOne(
        { _id: item._id },
        {
          $set: { processingStatus: 'DEAD_LETTER', lastErrorCode: 'DECRYPT_ERROR' },
          $unset: { encryptedPayload: '' },
        },
      );
      return 'DEAD_LETTER';
    }

    const template = await SMSTemplateRegistry.getMerged(item.templateKey);
    let rendered;
    try {
      rendered = SMSTemplateRenderer.render(template, secret.variables, {
        allowTestSimulationWithoutDltMapping: !env.SMS_ENABLED,
      });
    } catch (err) {
      const code = 'TEMPLATE_RENDER_BLOCKED';
      await this.upsertRecord(item, secret.bookingNumber, {
        senderId: template.senderId || 'PATHLI',
        dltTemplateId: template.dltTemplateId,
        provider: env.SMS_ENABLED ? 'BHASH' : 'BHASH_TEST_ADAPTER',
        status: 'PERMANENT_FAILURE',
        errorCode: code,
        errorMessage: err instanceof Error ? err.message : 'Template validation failed.',
      });
      await NotificationOutboxModel.updateOne(
        { _id: item._id },
        {
          $set: { processingStatus: 'DEAD_LETTER', lastErrorCode: code },
          $unset: { encryptedPayload: '' },
        },
      );
      return 'DEAD_LETTER';
    }

    const providerRes = await bhashSmsProvider.sendSms({
      phone10: secret.phone10,
      text: rendered.renderedText,
      senderId: rendered.senderId,
      dltTemplateId: rendered.dltTemplateId || undefined,
      templateKey: item.templateKey,
      idempotencyKey: item.idempotencyKey,
    });

    if (providerRes.accepted) {
      const recId = await this.upsertRecord(item, secret.bookingNumber, {
        senderId: rendered.senderId,
        dltTemplateId: rendered.dltTemplateId,
        provider: providerRes.provider,
        providerMessageId: providerRes.providerMessageId,
        status: providerRes.simulated ? 'SIMULATED' : 'API_ACCEPTED',
      });
      await NotificationOutboxModel.updateOne(
        { _id: item._id },
        {
          $set: {
            processingStatus: 'COMPLETED',
            notificationRecordId: recId,
          },
          $unset: { encryptedPayload: '' },
        },
      );
      return 'COMPLETED';
    }

    // Crucial safety rule: Do NOT blindly retry ambiguous timeouts (provider may already have accepted SMS)
    if (providerRes.ambiguousTimeout) {
      const recId = await this.upsertRecord(item, secret.bookingNumber, {
        senderId: rendered.senderId,
        dltTemplateId: rendered.dltTemplateId,
        provider: providerRes.provider,
        status: 'UNKNOWN_DELIVERY',
        errorCode: providerRes.errorCode,
        errorMessage: providerRes.errorMessage,
      });
      await NotificationOutboxModel.updateOne(
        { _id: item._id },
        {
          $set: {
            processingStatus: 'DEAD_LETTER',
            lastErrorCode: providerRes.errorCode ?? 'AMBIGUOUS_TIMEOUT',
            notificationRecordId: recId,
          },
          $unset: { encryptedPayload: '' },
        },
      );
      return 'DEAD_LETTER';
    }

    const nextRetryCount = item.retryCount + 1;
    const isDead = providerRes.permanentFailure || nextRetryCount >= item.maxRetries;

    const recId = await this.upsertRecord(item, secret.bookingNumber, {
      senderId: rendered.senderId,
      dltTemplateId: rendered.dltTemplateId,
      provider: providerRes.provider,
      status: isDead ? 'PERMANENT_FAILURE' : 'FAILED',
      errorCode: providerRes.errorCode,
      errorMessage: providerRes.errorMessage,
    });

    if (isDead) {
      await NotificationOutboxModel.updateOne(
        { _id: item._id },
        {
          $set: {
            processingStatus: 'DEAD_LETTER',
            retryCount: nextRetryCount,
            lastErrorCode: providerRes.errorCode ?? 'PERMANENT_FAILURE',
            notificationRecordId: recId,
          },
          $unset: { encryptedPayload: '' },
        },
      );
      return 'DEAD_LETTER';
    }

    const delayMs = BACKOFF_MS[Math.min(nextRetryCount - 1, BACKOFF_MS.length - 1)] ?? 60_000;
    await NotificationOutboxModel.updateOne(
      { _id: item._id },
      {
        $set: {
          processingStatus: 'RETRY_SCHEDULED',
          retryCount: nextRetryCount,
          nextRetryAt: new Date(Date.now() + delayMs),
          lastErrorCode: providerRes.errorCode ?? 'TRANSIENT_ERROR',
          notificationRecordId: recId,
        },
      },
    );
    return 'RETRY_SCHEDULED';
  }

  private static async upsertRecord(
    item: InstanceType<typeof NotificationOutboxModel>,
    bookingNumber: string | undefined,
    result: {
      senderId: string;
      dltTemplateId?: string;
      provider: 'BHASH' | 'BHASH_TEST_ADAPTER';
      providerMessageId?: string;
      status:
        | 'API_ACCEPTED'
        | 'SIMULATED'
        | 'FAILED'
        | 'PERMANENT_FAILURE'
        | 'UNKNOWN_DELIVERY';
      errorCode?: string;
      errorMessage?: string;
    },
  ): Promise<string> {
    const existing = await SmsNotificationRecordModel.findOne({ idempotencyKey: item.idempotencyKey });
    if (existing) {
      existing.status = result.status;
      existing.attemptCount += 1;
      existing.providerMessageId = result.providerMessageId ?? existing.providerMessageId;
      existing.sanitizedErrorCode = result.errorCode;
      existing.sanitizedErrorMessage = result.errorMessage;
      existing.sentAt = new Date();
      await existing.save();
      return existing.notificationId;
    }
    const notificationId = `SMS-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
    await SmsNotificationRecordModel.create({
      notificationId,
      idempotencyKey: item.idempotencyKey,
      businessEventId: item.eventId,
      bookingId: item.bookingId,
      bookingNumber,
      sampleId: item.sampleId,
      templateKey: item.templateKey,
      recipientRole: item.recipientRole,
      maskedRecipient: item.maskedRecipient,
      senderId: result.senderId,
      dltTemplateId: result.dltTemplateId || undefined,
      provider: result.provider,
      providerMessageId: result.providerMessageId,
      status: result.status,
      attemptCount: 1,
      sanitizedErrorCode: result.errorCode,
      sanitizedErrorMessage: result.errorMessage,
      sentAt: new Date(),
      isTestDispatch: result.provider === 'BHASH_TEST_ADAPTER' || env.SMS_TEST_MODE,
    });
    return notificationId;
  }
}
