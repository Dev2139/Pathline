import { Router, type Router as RouterType } from 'express';
import { z } from 'zod';
import { authenticatePortal, recordAuditLog, requirePermission } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import {
  SmsNotificationRecordModel,
  SmsTemplateModel,
  type DltTemplateKey,
} from '../../models/SmsNotification.js';
import { bhashSmsProvider } from '../../services/sms/BhashSMSProvider.js';
import { NotificationEventHandler } from '../../services/sms/NotificationEventHandler.js';
import { NotificationOutboxService } from '../../services/sms/NotificationOutboxService.js';
import { SMSDeliveryReportService } from '../../services/sms/SMSDeliveryReportService.js';
import { SMSNotificationService } from '../../services/sms/SMSNotificationService.js';
import { SMSTemplateRegistry } from '../../services/sms/SMSTemplateRegistry.js';
import { sendSuccess } from '../../utils/response.js';

export const adminSmsRouter: RouterType = Router();

adminSmsRouter.use(authenticatePortal(['admin', 'super-admin']) as never);

const templateKeySchema = z.enum([
  'PHLEBO_ASSIGNMENT',
  'BOOKING_CONFIRMATION',
  'REPORT_REMINDER',
  'SAMPLE_PICK_OTP',
  'REPORT_DELIVERY',
  'BOOKING_CANCELLATION',
  'COLLECTION_RESCHEDULED',
  'SAMPLE_DROP_OTP',
]);

adminSmsRouter.get('/status', requirePermission('settings.read'), async (req, res, next) => {
  try {
    const summary = await SMSNotificationService.getAdminStatusSummary();
    sendSuccess(req, res, summary);
  } catch (err) {
    next(err);
  }
});

adminSmsRouter.get('/balance', requirePermission('settings.read'), async (req, res, next) => {
  try {
    const balance = await bhashSmsProvider.checkBalance();
    sendSuccess(req, res, balance);
  } catch (err) {
    next(err);
  }
});

adminSmsRouter.get('/sender-ids', requirePermission('settings.read'), async (req, res, next) => {
  try {
    const senderIds = await bhashSmsProvider.getSenderIds();
    sendSuccess(req, res, senderIds);
  } catch (err) {
    next(err);
  }
});

adminSmsRouter.get('/templates', requirePermission('settings.read'), async (req, res, next) => {
  try {
    const summary = await SMSNotificationService.getAdminStatusSummary();
    sendSuccess(req, res, summary.templates);
  } catch (err) {
    next(err);
  }
});

adminSmsRouter.patch('/templates/:key', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const key = templateKeySchema.parse(req.params.key) as DltTemplateKey;
    const body = z
      .object({
        dltTemplateId: z.string().trim().max(64).optional(),
        approvedContent: z.string().trim().max(600).optional(),
        enabled: z.boolean().optional(),
      })
      .parse(req.body);

    await SMSTemplateRegistry.syncDefaultsToDb();
    const base = SMSTemplateRegistry.getSync(key);
    const update: Record<string, unknown> = {};
    if (body.dltTemplateId !== undefined) update.dltTemplateId = body.dltTemplateId;
    if (body.approvedContent !== undefined) update.approvedContent = body.approvedContent;
    if (body.enabled !== undefined) update.enabled = body.enabled;

    await SmsTemplateModel.updateOne(
      { key },
      { $set: update, $setOnInsert: { key, dltTemplateName: base.dltTemplateName, recipientRole: base.recipientRole, businessEvent: base.businessEvent } },
      { upsert: true },
    );

    const merged = await SMSTemplateRegistry.getMerged(key);
    await recordAuditLog(req, {
      action: 'UPDATE_SMS_DLT_TEMPLATE',
      resourceType: 'SmsTemplate',
      resourceId: key,
      summary: `Updated DLT template mapping metadata for ${key} (${merged.providerMappingStatus})`,
    });
    sendSuccess(req, res, merged);
  } catch (err) {
    next(err);
  }
});

adminSmsRouter.get('/logs', requirePermission('settings.read'), async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(100, Math.max(5, Number(req.query.limit ?? 25)));
    const templateKey = String(req.query.templateKey ?? '').trim();
    const status = String(req.query.status ?? '').trim();
    const q = String(req.query.q ?? '').trim();

    const filter: Record<string, unknown> = {};
    if (templateKey) filter.templateKey = templateKey;
    if (status) filter.status = status;
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { notificationId: rx },
        { bookingNumber: rx },
        { maskedRecipient: rx },
        { providerMessageId: rx },
      ];
    }

    const [items, total] = await Promise.all([
      SmsNotificationRecordModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      SmsNotificationRecordModel.countDocuments(filter),
    ]);

    sendSuccess(req, res, {
      items,
      pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    next(err);
  }
});

adminSmsRouter.get('/delivery-status/:id', requirePermission('settings.read'), async (req, res, next) => {
  try {
    const id = String(req.params.id ?? '');
    if (!id) throw new AppError('Notification ID required.', 400, 'ID_REQUIRED');
    const result = await SMSDeliveryReportService.refreshRecordDlr(id);
    if (!result.found) throw new AppError('SMS record not found.', 404, 'SMS_RECORD_NOT_FOUND');
    sendSuccess(req, res, result);
  } catch (err) {
    next(err);
  }
});

adminSmsRouter.post('/test', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const body = z
      .object({
        templateKey: templateKeySchema,
        recipientPhone: z.string().min(10).max(16),
        variables: z.record(z.string(), z.union([z.string(), z.number()])).default({}),
      })
      .parse(req.body);

    const result = await SMSNotificationService.sendAuthorizedTestSms({
      templateKey: body.templateKey as DltTemplateKey,
      recipientPhone: body.recipientPhone,
      variables: body.variables,
      actorId: req.principal?.userId ?? 'admin',
    });

    await recordAuditLog(req, {
      action: 'SEND_AUTHORIZED_TEST_SMS',
      resourceType: 'SmsNotificationRecord',
      resourceId: result.notificationId,
      summary: `Admin ${req.principal?.fullName ?? 'Admin'} ran SMS test for ${body.templateKey} (${result.status})`,
    });

    sendSuccess(req, res, result);
  } catch (err) {
    next(err);
  }
});

adminSmsRouter.post('/retry/:id', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const id = String(req.params.id ?? '');
    const updated = await SMSNotificationService.retryOutboxOrNotification(id);
    await recordAuditLog(req, {
      action: 'RETRY_SMS_NOTIFICATION',
      resourceType: 'SmsNotificationRecord',
      resourceId: id,
      summary: `Admin initiated manual SMS retry for ${id}`,
    });
    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
});

adminSmsRouter.post('/outbox/process', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const outboxStats = await NotificationOutboxService.processPendingBatch(25, 'admin-trigger');
    sendSuccess(req, res, outboxStats);
  } catch (err) {
    next(err);
  }
});

adminSmsRouter.post('/dlr/poll', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const dlrStats = await SMSDeliveryReportService.pollPendingDeliveryReports(25);
    sendSuccess(req, res, dlrStats);
  } catch (err) {
    next(err);
  }
});

adminSmsRouter.post('/reminders/run', requirePermission('settings.manage'), async (req, res, next) => {
  try {
    const stats = await NotificationEventHandler.processDueReportReminders(25);
    sendSuccess(req, res, stats);
  } catch (err) {
    next(err);
  }
});
