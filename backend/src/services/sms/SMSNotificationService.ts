import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { AppError } from '../../middleware/errorHandler.js';
import {
  NotificationOutboxModel,
  SmsNotificationRecordModel,
  SmsTemplateModel,
  type DltTemplateKey,
} from '../../models/SmsNotification.js';
import { bhashSmsProvider } from './BhashSMSProvider.js';
import {
  SMSConfigurationValidator,
  getAllowedTestPhones,
  maskIndianMobile,
  normalizeIndianMobile10,
} from './SMSConfigurationValidator.js';
import { SMSTemplateRegistry } from './SMSTemplateRegistry.js';
import { SMSTemplateRenderer } from './SMSTemplateRenderer.js';
import { NotificationOutboxService } from './NotificationOutboxService.js';

export class SMSNotificationService {
  static async getAdminStatusSummary() {
    const config = SMSConfigurationValidator.inspect();
    const templates = await SMSTemplateRegistry.listMerged();

    const [statusCounts, templateCounts, outboxPendingCount] = await Promise.all([
      SmsNotificationRecordModel.aggregate<{ _id: string; count: number }>([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      SmsNotificationRecordModel.aggregate<{
        _id: { templateKey: DltTemplateKey; status: string };
        count: number;
      }>([{ $group: { _id: { templateKey: '$templateKey', status: '$status' }, count: { $sum: 1 } } }]),
      NotificationOutboxModel.countDocuments({
        processingStatus: { $in: ['PENDING', 'RETRY_SCHEDULED', 'PROCESSING'] },
      }),
    ]);

    const countsByStatus: Record<string, number> = {};
    for (const row of statusCounts) countsByStatus[row._id] = row.count;

    const totalSubmitted = Object.values(countsByStatus).reduce((acc, n) => acc + n, 0);
    const totalAccepted =
      (countsByStatus.API_ACCEPTED ?? 0) +
      (countsByStatus.DELIVERED ?? 0);
    const totalDelivered = countsByStatus.DELIVERED ?? 0;
    const totalFailed = (countsByStatus.FAILED ?? 0) + (countsByStatus.PERMANENT_FAILURE ?? 0);
    const totalPending =
      (countsByStatus.QUEUED ?? 0) +
      (countsByStatus.DISPATCHING ?? 0) +
      (countsByStatus.API_ACCEPTED ?? 0) +
      (countsByStatus.UNKNOWN_DELIVERY ?? 0) +
      outboxPendingCount;
    const totalSimulated = countsByStatus.SIMULATED ?? 0;
    const deliveryRatePct =
      totalSubmitted - totalSimulated > 0
        ? Math.round((totalDelivered / Math.max(1, totalSubmitted - totalSimulated)) * 100)
        : 0;

    const templateStatsMap = new Map<
      DltTemplateKey,
      { submitted: number; accepted: number; delivered: number; failed: number; simulated: number }
    >();
    for (const row of templateCounts) {
      const k = row._id.templateKey;
      const cur = templateStatsMap.get(k) ?? {
        submitted: 0,
        accepted: 0,
        delivered: 0,
        failed: 0,
        simulated: 0,
      };
      cur.submitted += row.count;
      if (row._id.status === 'API_ACCEPTED' || row._id.status === 'DELIVERED') cur.accepted += row.count;
      if (row._id.status === 'DELIVERED') cur.delivered += row.count;
      if (row._id.status === 'FAILED' || row._id.status === 'PERMANENT_FAILURE') cur.failed += row.count;
      if (row._id.status === 'SIMULATED') cur.simulated += row.count;
      templateStatsMap.set(k, cur);
    }

    return {
      configuration: config,
      stats: {
        totalSubmitted,
        totalAccepted,
        totalDelivered,
        totalFailed,
        totalPending,
        totalSimulated,
        deliverySuccessRatePct: deliveryRatePct,
      },
      templates: templates.map((t) => ({
        ...t,
        stats: templateStatsMap.get(t.key) ?? {
          submitted: 0,
          accepted: 0,
          delivered: 0,
          failed: 0,
          simulated: 0,
        },
      })),
    };
  }

  static async sendAuthorizedTestSms(input: {
    templateKey: DltTemplateKey;
    recipientPhone: string;
    variables: Record<string, string | number | undefined>;
    actorId: string;
  }) {
    const phone10 = normalizeIndianMobile10(input.recipientPhone);
    if (!phone10) {
      throw new AppError('Enter a valid 10-digit Indian mobile number.', 400, 'INVALID_PHONE');
    }

    const allowedTestPhones = getAllowedTestPhones();
    if (env.SMS_ENABLED && allowedTestPhones.length > 0 && !allowedTestPhones.includes(phone10)) {
      throw new AppError(
        'Test SMS recipient must be in SMS_TEST_ALLOWED_PHONES.',
        403,
        'TEST_PHONE_NOT_ALLOWLISTED',
      );
    }
    if (env.SMS_ENABLED && allowedTestPhones.length === 0) {
      throw new AppError(
        'Configure SMS_TEST_ALLOWED_PHONES before running authorized live SMS tests.',
        400,
        'TEST_ALLOWLIST_REQUIRED',
      );
    }

    const template = await SMSTemplateRegistry.getMerged(input.templateKey);
    const rendered = SMSTemplateRenderer.render(template, input.variables, {
      allowTestSimulationWithoutDltMapping: !env.SMS_ENABLED,
    });

    const notificationId = `SMS-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
    const idempotencyKey = `admin-test:${notificationId}`;

    const providerRes = await bhashSmsProvider.sendSms({
      phone10,
      text: rendered.renderedText,
      senderId: rendered.senderId,
      dltTemplateId: rendered.dltTemplateId || undefined,
      templateKey: input.templateKey,
      idempotencyKey,
      isTest: true,
    });

    const status = providerRes.simulated
      ? 'SIMULATED'
      : providerRes.accepted
        ? 'API_ACCEPTED'
        : providerRes.permanentFailure
          ? 'PERMANENT_FAILURE'
          : 'FAILED';

    const record = await SmsNotificationRecordModel.create({
      notificationId,
      idempotencyKey,
      businessEventId: `TEST-${input.actorId}-${Date.now()}`,
      templateKey: input.templateKey,
      recipientRole: 'ADMIN_TEST',
      maskedRecipient: maskIndianMobile(phone10),
      senderId: rendered.senderId,
      dltTemplateId: rendered.dltTemplateId || undefined,
      provider: providerRes.provider,
      providerMessageId: providerRes.providerMessageId,
      status,
      attemptCount: 1,
      sanitizedErrorCode: providerRes.errorCode,
      sanitizedErrorMessage: providerRes.errorMessage,
      sentAt: new Date(),
      isTestDispatch: true,
    });

    await SmsTemplateModel.updateOne(
      { key: input.templateKey },
      {
        $set: {
          lastTestedAt: new Date(),
          lastTestStatus: status,
        },
      },
      { upsert: false },
    ).catch(() => undefined);

    return {
      notificationId: record.notificationId,
      templateKey: input.templateKey,
      maskedRecipient: record.maskedRecipient,
      status,
      simulated: providerRes.simulated,
      providerMessageId: providerRes.providerMessageId,
      isSimulatedFallbackContent: rendered.isSimulatedFallbackContent,
      missingRequirements: rendered.missingRequirements,
      errorCode: providerRes.errorCode,
      errorMessage: providerRes.errorMessage,
    };
  }

  static async retryOutboxOrNotification(recordIdOrNotificationId: string) {
    const query = recordIdOrNotificationId.startsWith('SMS-')
      ? { notificationId: recordIdOrNotificationId }
      : { _id: recordIdOrNotificationId };
    const record = await SmsNotificationRecordModel.findOne(query);
    if (!record) {
      throw new AppError('SMS notification record not found.', 404, 'SMS_RECORD_NOT_FOUND');
    }
    if (record.templateKey === 'SAMPLE_PICK_OTP' || record.templateKey === 'SAMPLE_DROP_OTP') {
      throw new AppError(
        'OTP SMS messages cannot be retried from Admin UI; the agent must issue a fresh OTP challenge.',
        409,
        'OTP_RETRY_PROHIBITED',
      );
    }
    if (['DELIVERED', 'SIMULATED'].includes(record.status)) {
      throw new AppError('This notification is already in a completed state.', 409, 'ALREADY_COMPLETED');
    }

    const outbox = await NotificationOutboxModel.findOne({ notificationRecordId: record.notificationId });
    if (!outbox || !outbox.encryptedPayload) {
      throw new AppError(
        'Retry payload expired or was cleared after permanent completion; trigger the workflow action again if needed.',
        409,
        'RETRY_PAYLOAD_UNAVAILABLE',
      );
    }

    outbox.processingStatus = 'RETRY_SCHEDULED';
    outbox.nextRetryAt = new Date();
    outbox.maxRetries = Math.max(outbox.maxRetries, outbox.retryCount + 1);
    await outbox.save();

    await NotificationOutboxService.processOneByEventId(outbox.eventId, 'admin-manual-retry');
    const updated = await SmsNotificationRecordModel.findOne({ notificationId: record.notificationId }).lean();
    return updated;
  }
}
