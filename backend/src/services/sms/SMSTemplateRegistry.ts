import { env } from '../../config/env.js';
import { SmsTemplateModel, type DltMappingStatus, type DltTemplateKey } from '../../models/SmsNotification.js';
import type { SmsTemplateDefinition } from './types.js';

export const STATIC_WHITELISTED_URL = 'www.pathline.in';
export const DYNAMIC_WHITELISTED_LOGIN_URL = 'https://pathline.in/login?';

const EXACT_SAMPLE_PICK_OTP_CONTENT =
  'Dear {#alp#}, Sample Pickup OTP: {#num#}. Share only after collection. Visit us www.pathline.in';
const EXACT_SAMPLE_DROP_OTP_CONTENT =
  'Dear {#alp#}, your Sample receiving OTP is {#num#} Share it with the assigned phlebo only after sample receipt. Visit www.pathline.in';

function computeMappingStatus(templateId: string, content: string): DltMappingStatus {
  if (!content.trim()) return 'PENDING_CONTENT';
  if (!templateId.trim()) return 'PENDING_MAPPING';
  if (!env.BHASH_PASSWORD?.trim() || !env.DLT_PE_ID?.trim()) return 'PENDING_ACTIVATION';
  return env.SMS_ENABLED && !env.SMS_TEST_MODE ? 'CONFIGURED' : 'READY_FOR_TESTING';
}

export function buildEnvTemplateDefinitions(): Record<DltTemplateKey, SmsTemplateDefinition> {
  const specs: Array<Omit<SmsTemplateDefinition, 'providerMappingStatus' | 'hasExactApprovedContent' | 'enabled'>> = [
    {
      key: 'PHLEBO_ASSIGNMENT',
      dltTemplateName: 'For Phlebo Sample Collection Asign',
      dltTemplateId: env.DLT_TEMPLATE_PHLEBO_ASSIGNMENT,
      approvedContent: env.DLT_CONTENT_PHLEBO_ASSIGNMENT,
      senderId: env.BHASH_SENDER_ID || 'PATHLI',
      category: 'Health',
      templateType: 'Service Implicit',
      recipientRole: 'PHLEBOTOMIST',
      businessEvent: 'Sample collection assigned to phlebotomist',
      variables: [
        { name: 'phleboName', type: 'ALP', maxLength: 30, required: true, description: 'Assigned phlebotomist name' },
        { name: 'bookingNumber', type: 'ALP', maxLength: 24, required: true, description: 'Booking reference' },
        { name: 'schedule', type: 'ALP', maxLength: 30, required: true, description: 'Collection date and slot' },
        { name: 'cityPin', type: 'ALP', maxLength: 24, required: true, description: 'Locality / PIN' },
      ],
    },
    {
      key: 'BOOKING_CONFIRMATION',
      dltTemplateName: 'BOOKING CONFIRMATION',
      dltTemplateId: env.DLT_TEMPLATE_BOOKING_CONFIRMATION,
      approvedContent: env.DLT_CONTENT_BOOKING_CONFIRMATION,
      senderId: env.BHASH_SENDER_ID || 'PATHLI',
      category: 'Health',
      templateType: 'Service Implicit',
      recipientRole: 'PATIENT',
      businessEvent: 'Booking confirmed',
      variables: [
        { name: 'patientName', type: 'ALP', maxLength: 30, required: true, description: 'Patient display name' },
        { name: 'bookingNumber', type: 'ALP', maxLength: 24, required: true, description: 'Booking reference' },
        { name: 'appointmentWindow', type: 'ALP', maxLength: 30, required: true, description: 'Date & time window' },
      ],
    },
    {
      key: 'REPORT_REMINDER',
      dltTemplateName: 'Report Reminder',
      dltTemplateId: env.DLT_TEMPLATE_REPORT_REMINDER,
      approvedContent: env.DLT_CONTENT_REPORT_REMINDER,
      senderId: env.BHASH_SENDER_ID || 'PATHLI',
      category: 'Health',
      templateType: 'Service Implicit',
      recipientRole: 'PATIENT',
      businessEvent: 'Scheduled pending report processing reminder',
      variables: [
        { name: 'patientName', type: 'ALP', maxLength: 30, required: true, description: 'Patient name' },
        { name: 'bookingNumber', type: 'ALP', maxLength: 24, required: true, description: 'Booking reference' },
      ],
    },
    {
      key: 'SAMPLE_PICK_OTP',
      dltTemplateName: 'Sample Pick OTP',
      dltTemplateId: env.DLT_TEMPLATE_SAMPLE_PICK_OTP,
      approvedContent: env.DLT_CONTENT_SAMPLE_PICK_OTP || EXACT_SAMPLE_PICK_OTP_CONTENT,
      senderId: env.BHASH_SENDER_ID || 'PATHLI',
      category: 'Health',
      templateType: 'Service Implicit',
      recipientRole: 'PATIENT',
      businessEvent: 'Doorstep sample pickup verification OTP',
      variables: [
        { name: 'patientName', type: 'ALP', maxLength: 30, required: true, description: 'Patient name' },
        { name: 'otpCode', type: 'NUM', maxLength: 6, required: true, description: '6-digit sample pickup OTP' },
      ],
    },
    {
      key: 'REPORT_DELIVERY',
      dltTemplateName: 'Report Delivery',
      dltTemplateId: env.DLT_TEMPLATE_REPORT_DELIVERY,
      approvedContent: env.DLT_CONTENT_REPORT_DELIVERY,
      senderId: env.BHASH_SENDER_ID || 'PATHLI',
      category: 'Health',
      templateType: 'Service Implicit',
      recipientRole: 'PATIENT',
      businessEvent: 'Verified diagnostic report published',
      variables: [
        { name: 'patientName', type: 'ALP', maxLength: 30, required: true, description: 'Patient name' },
        { name: 'bookingNumber', type: 'ALP', maxLength: 24, required: true, description: 'Booking reference' },
        { name: 'reportUrl', type: 'ALP', maxLength: 120, required: false, description: 'Whitelisted login/report link' },
      ],
    },
    {
      key: 'BOOKING_CANCELLATION',
      dltTemplateName: 'Booking Cancellation',
      dltTemplateId: env.DLT_TEMPLATE_BOOKING_CANCELLATION,
      approvedContent: env.DLT_CONTENT_BOOKING_CANCELLATION,
      senderId: env.BHASH_SENDER_ID || 'PATHLI',
      category: 'Health',
      templateType: 'Service Implicit',
      recipientRole: 'PATIENT',
      businessEvent: 'Booking cancelled',
      variables: [
        { name: 'patientName', type: 'ALP', maxLength: 30, required: true, description: 'Patient name' },
        { name: 'bookingNumber', type: 'ALP', maxLength: 24, required: true, description: 'Cancelled booking reference' },
      ],
    },
    {
      key: 'COLLECTION_RESCHEDULED',
      dltTemplateName: 'Collection Rescheduled',
      dltTemplateId: env.DLT_TEMPLATE_COLLECTION_RESCHEDULED,
      approvedContent: env.DLT_CONTENT_COLLECTION_RESCHEDULED,
      senderId: env.BHASH_SENDER_ID || 'PATHLI',
      category: 'Health',
      templateType: 'Service Implicit',
      recipientRole: 'PATIENT',
      businessEvent: 'Collection slot/date rescheduled',
      variables: [
        { name: 'patientName', type: 'ALP', maxLength: 30, required: true, description: 'Patient name' },
        { name: 'bookingNumber', type: 'ALP', maxLength: 24, required: true, description: 'Booking reference' },
        { name: 'newSchedule', type: 'ALP', maxLength: 30, required: true, description: 'Updated date & slot' },
      ],
    },
    {
      key: 'SAMPLE_DROP_OTP',
      dltTemplateName: 'Sample Drop OTP',
      dltTemplateId: env.DLT_TEMPLATE_SAMPLE_DROP_OTP,
      approvedContent: env.DLT_CONTENT_SAMPLE_DROP_OTP || EXACT_SAMPLE_DROP_OTP_CONTENT,
      senderId: env.BHASH_SENDER_ID || 'PATHLI',
      category: 'Health',
      templateType: 'Service Implicit',
      recipientRole: 'LAB_RECEIVER',
      businessEvent: 'Laboratory sample drop-off receiving OTP',
      variables: [
        {
          name: 'receiverName',
          type: 'ALP',
          maxLength: 30,
          required: true,
          description: 'Authorized lab receiver name',
        },
        { name: 'otpCode', type: 'NUM', maxLength: 6, required: true, description: '6-digit sample receiving OTP' },
      ],
    },
  ];

  const record = {} as Record<DltTemplateKey, SmsTemplateDefinition>;
  for (const s of specs) {
    const hasExactApprovedContent = Boolean(s.approvedContent.trim());
    record[s.key] = {
      ...s,
      hasExactApprovedContent,
      enabled: true,
      providerMappingStatus: computeMappingStatus(s.dltTemplateId, s.approvedContent),
    };
  }
  return record;
}

export class SMSTemplateRegistry {
  static getAllSync(): SmsTemplateDefinition[] {
    return Object.values(buildEnvTemplateDefinitions());
  }

  static getSync(key: DltTemplateKey): SmsTemplateDefinition {
    return buildEnvTemplateDefinitions()[key];
  }

  static async getMerged(key: DltTemplateKey): Promise<SmsTemplateDefinition> {
    const base = this.getSync(key);
    try {
      const dbDoc = await SmsTemplateModel.findOne({ key }).lean();
      if (!dbDoc) return base;
      const dltTemplateId = dbDoc.dltTemplateId?.trim() || base.dltTemplateId;
      const approvedContent = dbDoc.approvedContent?.trim() || base.approvedContent;
      const enabled = dbDoc.enabled ?? base.enabled;
      return {
        ...base,
        dltTemplateId,
        approvedContent,
        enabled,
        hasExactApprovedContent: Boolean(approvedContent),
        providerMappingStatus: computeMappingStatus(dltTemplateId, approvedContent),
      };
    } catch {
      return base;
    }
  }

  static async listMerged(): Promise<
    Array<SmsTemplateDefinition & { lastTestedAt?: Date; lastTestStatus?: string }>
  > {
    const baseList = this.getAllSync();
    let dbDocs: Array<{
      key: DltTemplateKey;
      dltTemplateId?: string;
      approvedContent?: string;
      enabled?: boolean;
      lastTestedAt?: Date;
      lastTestStatus?: string;
    }> = [];
    try {
      dbDocs = await SmsTemplateModel.find({}).lean();
    } catch {
      dbDocs = [];
    }
    const dbMap = new Map(dbDocs.map((d) => [d.key, d]));
    return baseList.map((base) => {
      const dbDoc = dbMap.get(base.key);
      if (!dbDoc) return base;
      const dltTemplateId = dbDoc.dltTemplateId?.trim() || base.dltTemplateId;
      const approvedContent = dbDoc.approvedContent?.trim() || base.approvedContent;
      return {
        ...base,
        dltTemplateId,
        approvedContent,
        enabled: dbDoc.enabled ?? base.enabled,
        hasExactApprovedContent: Boolean(approvedContent),
        providerMappingStatus: computeMappingStatus(dltTemplateId, approvedContent),
        lastTestedAt: dbDoc.lastTestedAt,
        lastTestStatus: dbDoc.lastTestStatus,
      };
    });
  }

  static async syncDefaultsToDb(): Promise<void> {
    const all = this.getAllSync();
    await Promise.all(
      all.map((t) =>
        SmsTemplateModel.updateOne(
          { key: t.key },
          {
            $setOnInsert: {
              key: t.key,
              dltTemplateName: t.dltTemplateName,
              dltTemplateId: t.dltTemplateId || undefined,
              approvedContent: t.approvedContent || undefined,
              senderId: t.senderId,
              category: t.category,
              templateType: t.templateType,
              variables: t.variables,
              recipientRole: t.recipientRole,
              businessEvent: t.businessEvent,
              enabled: t.enabled,
              providerMappingStatus: t.providerMappingStatus,
            },
          },
          { upsert: true },
        ),
      ),
    );
  }
}
