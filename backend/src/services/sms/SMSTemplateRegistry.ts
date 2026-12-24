import { env } from '../../config/env.js';
import { SmsTemplateModel, type DltMappingStatus, type DltTemplateKey } from '../../models/SmsNotification.js';
import type { SmsTemplateDefinition } from './types.js';

export const STATIC_WHITELISTED_URL = 'www.pathline.in';
export const DYNAMIC_WHITELISTED_LOGIN_URL = 'https://pathline.in/login?';

// Exact 19-digit DLT Template IDs stored strictly as strings (exceeds JS Number.MAX_SAFE_INTEGER)
export const APPROVED_BHASH_TEMPLATE_IDS: Record<DltTemplateKey, string> = {
  SAMPLE_DROP_OTP: '1777179748968523192',
  SAMPLE_PICK_OTP: '1777179751617492491',
  REPORT_DELIVERY: '1777179751625148888',
  BOOKING_CANCELLATION: '1777179751631838603',
  COLLECTION_RESCHEDULED: '1777179751641225286',
  REPORT_REMINDER: '1777179757674843182',
  BOOKING_CONFIRMATION: '1777179757720002951',
  PHLEBO_ASSIGNMENT: '1777179757761302504',
  SIGNUP_OTP: '1777179803123926550',
  SIGNIN_OTP: '1777179803129637106',
  FORGOT_PASSWORD_OTP: '1777179803134834373',
};

// Exact BHASH Manage Templates displayed content (do not silently alter approved text)
export const APPROVED_BHASH_TEMPLATE_CONTENTS: Record<DltTemplateKey, string> = {
  SAMPLE_DROP_OTP:
    'Dear {#alp#}, your Sample receiving OTP is {{1}} Share it with the assigned phlebo only after sample receipt. Visit www.pathline.in',
  SAMPLE_PICK_OTP:
    'Dear {#alp#}, Sample Pickup OTP: {{1}}. Share only after collection. Visit us www.pathline.in',
  REPORT_DELIVERY:
    'Dear {#alp#}, reports for {#alp#} are ready. View/download: {#urg#} | Visit us www.pathline.in',
  BOOKING_CANCELLATION:
    'Dear {#alp#}, your booking is cancelled. Refund, if applicable, will be processed within 24 hrs as per policy. Visit us www.pathline.in',
  COLLECTION_RESCHEDULED:
    'Dear {#alp#}, booking {#alp#} rescheduled to {#alp#} at {#alp#}. Visit www.pathline.in',
  REPORT_REMINDER:
    'Dear {#alp#}, your reports for booking {#alp#} are under processing. We%27ll notify you when ready. Visit www.pathline.in',
  BOOKING_CONFIRMATION:
    'Dear {#alp#}, your booking {#alp#} for {#alp#} is confirmed. Amount: Rs. {{1}}. Thanks for choosing us. Visit us www.pathline.in',
  PHLEBO_ASSIGNMENT:
    'Dear {{#alp#}, new sample collection assigned. Booking ID: {#alp#} Patient: {#alp#} Mobile: {#cbn#} Pickup Address: {#alp#} Pickup Time: {#alp#} Drop Location: {#alp#} Lab Address: {#alp#} Lab Contact: {#cbn#} Visit us on www.pathline.in',
  SIGNUP_OTP:
    'Dear User, Your OTP for registration on PATHLINE DIAGNOSTIC LAB is {{1}}. This OTP is valid for 5 minutes. Visit www.pathline.in',
  SIGNIN_OTP:
    'Your login OTP is {{1}}. Valid for 5 minutes. Visit www.pathline.in',
  FORGOT_PASSWORD_OTP:
    'Dear User, Your OTP to reset your Pathline Diagnostic Lab account password is {{1}}. This OTP is valid for 5 minutes. visit www.pathline.in',
};

function computeMappingStatus(templateId: string, content: string): DltMappingStatus {
  if (!content.trim()) return 'PENDING_CONTENT';
  if (!templateId.trim()) return 'PENDING_MAPPING';
  if (!env.BHASH_PASSWORD?.trim() || !env.DLT_PE_ID?.trim() || !env.BHASH_SMS_API_URL?.trim()) {
    return 'PENDING_ACTIVATION';
  }
  return env.SMS_ENABLED && !env.SMS_TEST_MODE ? 'CONFIGURED' : 'READY_FOR_TESTING';
}

export function buildEnvTemplateDefinitions(): Record<DltTemplateKey, SmsTemplateDefinition> {
  const specs: Array<
    Omit<SmsTemplateDefinition, 'providerMappingStatus' | 'hasExactApprovedContent' | 'enabled'>
  > = [
    {
      key: 'PHLEBO_ASSIGNMENT',
      dltTemplateName: 'For Phlebo Sample Collection Asign',
      dltTemplateId: String(
        env.DLT_TEMPLATE_PHLEBO_ASSIGNMENT || APPROVED_BHASH_TEMPLATE_IDS.PHLEBO_ASSIGNMENT,
      ),
      approvedContent:
        env.DLT_CONTENT_PHLEBO_ASSIGNMENT || APPROVED_BHASH_TEMPLATE_CONTENTS.PHLEBO_ASSIGNMENT,
      bhashApproved: true,
      discrepancyNotes: [
        'Verify the extra opening brace in "Dear {{#alp#}" against the original STPL DLT approved template before live send.',
        'Confirm exact {#cbn#} parameter rules inside BHASH before production SMS.',
      ],
      senderId: env.BHASH_SENDER_ID || 'PATHLI',
      category: 'Health',
      templateType: 'Service Implicit',
      recipientRole: 'PHLEBOTOMIST',
      businessEvent: 'Sample collection assigned to phlebotomist',
      variables: [
        { name: 'phleboName', type: 'ALP', maxLength: 30, required: true, description: 'Assigned phlebotomist name' },
        { name: 'bookingNumber', type: 'ALP', maxLength: 24, required: true, description: 'Booking reference' },
        { name: 'patientName', type: 'ALP', maxLength: 30, required: true, description: 'Patient name' },
        { name: 'patientMobile', type: 'CBN', maxLength: 15, required: true, description: 'Patient mobile number' },
        { name: 'pickupAddress', type: 'ALP', maxLength: 60, required: true, description: 'Pickup address' },
        { name: 'pickupTime', type: 'ALP', maxLength: 30, required: true, description: 'Pickup date & time slot' },
        { name: 'dropLocation', type: 'ALP', maxLength: 40, required: true, description: 'Sample drop location / lab' },
        { name: 'labAddress', type: 'ALP', maxLength: 60, required: true, description: 'Laboratory address' },
        { name: 'labContact', type: 'CBN', maxLength: 15, required: true, description: 'Laboratory contact number' },
      ],
    },
    {
      key: 'BOOKING_CONFIRMATION',
      dltTemplateName: 'BOOKING CONFIRMATION',
      dltTemplateId: String(
        env.DLT_TEMPLATE_BOOKING_CONFIRMATION || APPROVED_BHASH_TEMPLATE_IDS.BOOKING_CONFIRMATION,
      ),
      approvedContent:
        env.DLT_CONTENT_BOOKING_CONFIRMATION || APPROVED_BHASH_TEMPLATE_CONTENTS.BOOKING_CONFIRMATION,
      bhashApproved: true,
      discrepancyNotes: [
        'Verify exact meaning of 3rd variable (approved booking description) and {{1}} numeric formatting against STPL DLT sample before production delivery.',
      ],
      senderId: env.BHASH_SENDER_ID || 'PATHLI',
      category: 'Health',
      templateType: 'Service Implicit',
      recipientRole: 'PATIENT',
      businessEvent: 'Booking confirmed',
      variables: [
        { name: 'patientName', type: 'ALP', maxLength: 30, required: true, description: 'Patient name' },
        { name: 'bookingNumber', type: 'ALP', maxLength: 24, required: true, description: 'Booking reference' },
        { name: 'bookingDescription', type: 'ALP', maxLength: 45, required: true, description: 'Approved booking description' },
        {
          name: 'amountInr',
          type: 'NUM',
          maxLength: 10,
          required: true,
          allowDecimal: true,
          description: 'Booking amount (INR)',
        },
      ],
    },
    {
      key: 'REPORT_REMINDER',
      dltTemplateName: 'Report Reminder',
      dltTemplateId: String(
        env.DLT_TEMPLATE_REPORT_REMINDER || APPROVED_BHASH_TEMPLATE_IDS.REPORT_REMINDER,
      ),
      approvedContent:
        env.DLT_CONTENT_REPORT_REMINDER || APPROVED_BHASH_TEMPLATE_CONTENTS.REPORT_REMINDER,
      bhashApproved: true,
      discrepancyNotes: [
        'Verify %27 apostrophe handling in "We%27ll" with BHASH/STPL scrubbing during staging test without double URL encoding.',
        'Trigger strictly while report is under processing (never after report release).',
      ],
      senderId: env.BHASH_SENDER_ID || 'PATHLI',
      category: 'Health',
      templateType: 'Service Implicit',
      recipientRole: 'PATIENT',
      businessEvent: 'Report under processing reminder',
      variables: [
        { name: 'patientName', type: 'ALP', maxLength: 30, required: true, description: 'Patient name' },
        { name: 'bookingNumber', type: 'ALP', maxLength: 24, required: true, description: 'Booking reference' },
      ],
    },
    {
      key: 'SAMPLE_PICK_OTP',
      dltTemplateName: 'Sample Pick OTP',
      dltTemplateId: String(
        env.DLT_TEMPLATE_SAMPLE_PICK_OTP || APPROVED_BHASH_TEMPLATE_IDS.SAMPLE_PICK_OTP,
      ),
      approvedContent:
        env.DLT_CONTENT_SAMPLE_PICK_OTP || APPROVED_BHASH_TEMPLATE_CONTENTS.SAMPLE_PICK_OTP,
      bhashApproved: true,
      discrepancyNotes: [
        'Confirm BHASH {{1}} positional numeric parameter mapping during staging OTP test.',
      ],
      senderId: env.BHASH_SENDER_ID || 'PATHLI',
      category: 'Health',
      templateType: 'Service Implicit',
      recipientRole: 'PATIENT',
      businessEvent: 'Doorstep sample pickup verification OTP',
      variables: [
        { name: 'patientName', type: 'ALP', maxLength: 30, required: true, description: 'Patient or collection contact name' },
        { name: 'otpCode', type: 'NUM', maxLength: 6, required: true, description: 'Generated 6-digit sample pickup OTP' },
      ],
    },
    {
      key: 'REPORT_DELIVERY',
      dltTemplateName: 'Report Delivery',
      dltTemplateId: String(
        env.DLT_TEMPLATE_REPORT_DELIVERY || APPROVED_BHASH_TEMPLATE_IDS.REPORT_DELIVERY,
      ),
      approvedContent:
        env.DLT_CONTENT_REPORT_DELIVERY || APPROVED_BHASH_TEMPLATE_CONTENTS.REPORT_DELIVERY,
      bhashApproved: true,
      discrepancyNotes: [
        'Verify exact meaning of 2nd variable (report reference vs test subject) and {#urg#} URL handling against original STPL DLT sample.',
      ],
      senderId: env.BHASH_SENDER_ID || 'PATHLI',
      category: 'Health',
      templateType: 'Service Implicit',
      recipientRole: 'PATIENT',
      businessEvent: 'Verified diagnostic report published',
      variables: [
        { name: 'patientName', type: 'ALP', maxLength: 30, required: true, description: 'Authorized report recipient name' },
        { name: 'reportReference', type: 'ALP', maxLength: 40, required: true, description: 'Approved report reference or subject' },
        { name: 'reportUrl', type: 'URG', maxLength: 240, required: true, description: 'Secure whitelisted report access URL' },
      ],
    },
    {
      key: 'BOOKING_CANCELLATION',
      dltTemplateName: 'Booking Cancellation',
      dltTemplateId: String(
        env.DLT_TEMPLATE_BOOKING_CANCELLATION || APPROVED_BHASH_TEMPLATE_IDS.BOOKING_CANCELLATION,
      ),
      approvedContent:
        env.DLT_CONTENT_BOOKING_CANCELLATION || APPROVED_BHASH_TEMPLATE_CONTENTS.BOOKING_CANCELLATION,
      bhashApproved: true,
      discrepancyNotes: [],
      senderId: env.BHASH_SENDER_ID || 'PATHLI',
      category: 'Health',
      templateType: 'Service Implicit',
      recipientRole: 'PATIENT',
      businessEvent: 'Booking cancelled',
      variables: [
        { name: 'patientName', type: 'ALP', maxLength: 30, required: true, description: 'Patient or booking contact name' },
      ],
    },
    {
      key: 'COLLECTION_RESCHEDULED',
      dltTemplateName: 'Collection Rescheduled',
      dltTemplateId: String(
        env.DLT_TEMPLATE_COLLECTION_RESCHEDULED || APPROVED_BHASH_TEMPLATE_IDS.COLLECTION_RESCHEDULED,
      ),
      approvedContent:
        env.DLT_CONTENT_COLLECTION_RESCHEDULED || APPROVED_BHASH_TEMPLATE_CONTENTS.COLLECTION_RESCHEDULED,
      bhashApproved: true,
      discrepancyNotes: [],
      senderId: env.BHASH_SENDER_ID || 'PATHLI',
      category: 'Health',
      templateType: 'Service Implicit',
      recipientRole: 'PATIENT',
      businessEvent: 'Collection slot/date rescheduled',
      variables: [
        { name: 'patientName', type: 'ALP', maxLength: 30, required: true, description: 'Patient name' },
        { name: 'bookingNumber', type: 'ALP', maxLength: 24, required: true, description: 'Booking reference' },
        { name: 'appointmentDate', type: 'ALP', maxLength: 20, required: true, description: 'Updated collection date' },
        { name: 'appointmentSlot', type: 'ALP', maxLength: 25, required: true, description: 'Updated collection time' },
      ],
    },
    {
      key: 'SAMPLE_DROP_OTP',
      dltTemplateName: 'Sample Drop OTP',
      dltTemplateId: String(
        env.DLT_TEMPLATE_SAMPLE_DROP_OTP || APPROVED_BHASH_TEMPLATE_IDS.SAMPLE_DROP_OTP,
      ),
      approvedContent:
        env.DLT_CONTENT_SAMPLE_DROP_OTP || APPROVED_BHASH_TEMPLATE_CONTENTS.SAMPLE_DROP_OTP,
      bhashApproved: true,
      discrepancyNotes: [
        'Confirm BHASH {{1}} positional numeric parameter mapping during staging OTP test.',
      ],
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
          description: 'Authorized sample receiver name',
        },
        { name: 'otpCode', type: 'NUM', maxLength: 6, required: true, description: 'Generated 6-digit sample drop OTP' },
      ],
    },
    {
      key: 'SIGNUP_OTP',
      dltTemplateName: 'SIGNUP OTP',
      dltTemplateId: String(
        env.DLT_TEMPLATE_SIGNUP_OTP || APPROVED_BHASH_TEMPLATE_IDS.SIGNUP_OTP,
      ),
      approvedContent:
        env.DLT_CONTENT_SIGNUP_OTP || APPROVED_BHASH_TEMPLATE_CONTENTS.SIGNUP_OTP,
      bhashApproved: true,
      discrepancyNotes: [],
      senderId: env.BHASH_SENDER_ID || 'PATHLI',
      category: 'Health',
      templateType: 'Service Implicit',
      recipientRole: 'PATIENT',
      businessEvent: 'Patient registration OTP verification',
      variables: [
        { name: 'otpCode', type: 'NUM', maxLength: 6, required: true, description: 'Generated 6-digit signup OTP' },
      ],
    },
    {
      key: 'SIGNIN_OTP',
      dltTemplateName: 'SIGN IN OTP',
      dltTemplateId: String(
        env.DLT_TEMPLATE_SIGNIN_OTP || APPROVED_BHASH_TEMPLATE_IDS.SIGNIN_OTP,
      ),
      approvedContent:
        env.DLT_CONTENT_SIGNIN_OTP || APPROVED_BHASH_TEMPLATE_CONTENTS.SIGNIN_OTP,
      bhashApproved: true,
      discrepancyNotes: [],
      senderId: env.BHASH_SENDER_ID || 'PATHLI',
      category: 'Health',
      templateType: 'Service Implicit',
      recipientRole: 'PATIENT',
      businessEvent: 'User sign-in OTP verification',
      variables: [
        { name: 'otpCode', type: 'NUM', maxLength: 6, required: true, description: 'Generated 6-digit login OTP' },
      ],
    },
    {
      key: 'FORGOT_PASSWORD_OTP',
      dltTemplateName: 'FORGET/RESET PASSWORD',
      dltTemplateId: String(
        env.DLT_TEMPLATE_FORGOT_PASSWORD_OTP || APPROVED_BHASH_TEMPLATE_IDS.FORGOT_PASSWORD_OTP,
      ),
      approvedContent:
        env.DLT_CONTENT_FORGOT_PASSWORD_OTP || APPROVED_BHASH_TEMPLATE_CONTENTS.FORGOT_PASSWORD_OTP,
      bhashApproved: true,
      discrepancyNotes: [],
      senderId: env.BHASH_SENDER_ID || 'PATHLI',
      category: 'Health',
      templateType: 'Service Implicit',
      recipientRole: 'PATIENT',
      businessEvent: 'Forgot/reset password OTP verification',
      variables: [
        { name: 'otpCode', type: 'NUM', maxLength: 6, required: true, description: 'Generated 6-digit password reset OTP' },
      ],
    },
  ];

  const record = {} as Record<DltTemplateKey, SmsTemplateDefinition>;
  for (const s of specs) {
    const hasExactApprovedContent = Boolean(s.approvedContent.trim());
    record[s.key] = {
      ...s,
      dltTemplateId: String(s.dltTemplateId),
      hasExactApprovedContent,
      enabled: true,
      providerMappingStatus: computeMappingStatus(String(s.dltTemplateId), s.approvedContent),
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
      const dltTemplateId = String(dbDoc.dltTemplateId?.trim() || base.dltTemplateId);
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
      const dltTemplateId = String(dbDoc.dltTemplateId?.trim() || base.dltTemplateId);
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
            $set: {
              dltTemplateName: t.dltTemplateName,
              bhashApproved: t.bhashApproved,
              discrepancyNotes: t.discrepancyNotes,
              variables: t.variables,
              recipientRole: t.recipientRole,
              businessEvent: t.businessEvent,
              providerMappingStatus: t.providerMappingStatus,
            },
            $setOnInsert: {
              key: t.key,
              dltTemplateId: String(t.dltTemplateId),
              approvedContent: t.approvedContent,
              senderId: t.senderId,
              category: t.category,
              templateType: t.templateType,
              enabled: t.enabled,
            },
          },
          { upsert: true },
        ),
      ),
    );
  }
}
