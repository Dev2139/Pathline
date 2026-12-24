import mongoose, { Schema, type Document } from 'mongoose';

export type DltTemplateKey =
  | 'PHLEBO_ASSIGNMENT'
  | 'BOOKING_CONFIRMATION'
  | 'REPORT_REMINDER'
  | 'SAMPLE_PICK_OTP'
  | 'REPORT_DELIVERY'
  | 'BOOKING_CANCELLATION'
  | 'COLLECTION_RESCHEDULED'
  | 'SAMPLE_DROP_OTP'
  | 'SIGNUP_OTP'
  | 'SIGNIN_OTP'
  | 'FORGOT_PASSWORD_OTP';

export type DltMappingStatus =
  | 'PENDING_ACTIVATION'
  | 'PENDING_CONTENT'
  | 'PENDING_MAPPING'
  | 'CONFIGURED'
  | 'READY_FOR_TESTING';

export interface ISmsTemplateVariableDef {
  name: string;
  type: 'ALP' | 'NUM' | 'CBN' | 'URG';
  maxLength: number;
  required: boolean;
  allowDecimal?: boolean;
  description: string;
}

export interface ISmsTemplate extends Document {
  key: DltTemplateKey;
  dltTemplateName: string;
  dltTemplateId?: string;
  approvedContent?: string;
  bhashApproved: boolean;
  discrepancyNotes: string[];
  senderId: string;
  category: string;
  templateType: string;
  variables: ISmsTemplateVariableDef[];
  recipientRole: 'PHLEBOTOMIST' | 'PATIENT' | 'LAB_RECEIVER';
  businessEvent: string;
  enabled: boolean;
  providerMappingStatus: DltMappingStatus;
  lastTestedAt?: Date;
  lastTestStatus?: string;
  createdAt: Date;
  updatedAt: Date;
}

const smsTemplateSchema = new Schema<ISmsTemplate>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      enum: [
        'PHLEBO_ASSIGNMENT',
        'BOOKING_CONFIRMATION',
        'REPORT_REMINDER',
        'SAMPLE_PICK_OTP',
        'REPORT_DELIVERY',
        'BOOKING_CANCELLATION',
        'COLLECTION_RESCHEDULED',
        'SAMPLE_DROP_OTP',
        'SIGNUP_OTP',
        'SIGNIN_OTP',
        'FORGOT_PASSWORD_OTP',
      ],
    },
    dltTemplateName: { type: String, required: true, trim: true },
    dltTemplateId: { type: String, trim: true },
    approvedContent: { type: String, trim: true },
    bhashApproved: { type: Boolean, default: true },
    discrepancyNotes: { type: [String], default: [] },
    senderId: { type: String, default: 'PATHLI', trim: true },
    category: { type: String, default: 'Health' },
    templateType: { type: String, default: 'Service Implicit' },
    variables: {
      type: [
        {
          name: { type: String, required: true },
          type: { type: String, enum: ['ALP', 'NUM', 'CBN', 'URG'], required: true },
          maxLength: { type: Number, required: true, default: 30 },
          required: { type: Boolean, default: true },
          allowDecimal: { type: Boolean, default: false },
          description: { type: String, default: '' },
        },
      ],
      default: [],
    },
    recipientRole: {
      type: String,
      enum: ['PHLEBOTOMIST', 'PATIENT', 'LAB_RECEIVER'],
      required: true,
    },
    businessEvent: { type: String, required: true },
    enabled: { type: Boolean, default: true },
    providerMappingStatus: {
      type: String,
      enum: ['PENDING_ACTIVATION', 'PENDING_CONTENT', 'PENDING_MAPPING', 'CONFIGURED', 'READY_FOR_TESTING'],
      default: 'PENDING_ACTIVATION',
    },
    lastTestedAt: { type: Date },
    lastTestStatus: { type: String },
  },
  { timestamps: true },
);

export const SmsTemplateModel = mongoose.model<ISmsTemplate>('SmsTemplate', smsTemplateSchema);

export type SmsNotificationStatus =
  | 'QUEUED'
  | 'DISPATCHING'
  | 'API_ACCEPTED'
  | 'DELIVERED'
  | 'FAILED'
  | 'PERMANENT_FAILURE'
  | 'UNKNOWN_DELIVERY'
  | 'SIMULATED';

export interface ISmsNotificationRecord extends Document {
  notificationId: string;
  idempotencyKey: string;
  businessEventId: string;
  bookingId?: mongoose.Types.ObjectId;
  bookingNumber?: string;
  sampleId?: mongoose.Types.ObjectId;
  templateKey: DltTemplateKey;
  recipientRole: 'PHLEBOTOMIST' | 'PATIENT' | 'LAB_RECEIVER' | 'ADMIN_TEST';
  maskedRecipient: string;
  senderId: string;
  dltTemplateId?: string;
  provider: 'BHASH' | 'BHASH_TEST_ADAPTER';
  providerMessageId?: string;
  status: SmsNotificationStatus;
  attemptCount: number;
  sanitizedErrorCode?: string;
  sanitizedErrorMessage?: string;
  dlrRawStatus?: string;
  dlrCheckCount: number;
  dlrLastCheckedAt?: Date;
  sentAt?: Date;
  deliveredAt?: Date;
  isTestDispatch: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const smsNotificationRecordSchema = new Schema<ISmsNotificationRecord>(
  {
    notificationId: { type: String, required: true, unique: true, index: true },
    idempotencyKey: { type: String, required: true, unique: true },
    businessEventId: { type: String, required: true, index: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', index: true },
    bookingNumber: { type: String, index: true },
    sampleId: { type: Schema.Types.ObjectId, ref: 'Sample', index: true },
    templateKey: { type: String, required: true, index: true },
    recipientRole: {
      type: String,
      enum: ['PHLEBOTOMIST', 'PATIENT', 'LAB_RECEIVER', 'ADMIN_TEST'],
      required: true,
    },
    maskedRecipient: { type: String, required: true },
    senderId: { type: String, required: true, default: 'PATHLI' },
    dltTemplateId: { type: String },
    provider: { type: String, enum: ['BHASH', 'BHASH_TEST_ADAPTER'], required: true },
    providerMessageId: { type: String, index: true },
    status: {
      type: String,
      enum: [
        'QUEUED',
        'DISPATCHING',
        'API_ACCEPTED',
        'DELIVERED',
        'FAILED',
        'PERMANENT_FAILURE',
        'UNKNOWN_DELIVERY',
        'SIMULATED',
      ],
      required: true,
      default: 'QUEUED',
      index: true,
    },
    attemptCount: { type: Number, default: 0 },
    sanitizedErrorCode: { type: String },
    sanitizedErrorMessage: { type: String },
    dlrRawStatus: { type: String },
    dlrCheckCount: { type: Number, default: 0 },
    dlrLastCheckedAt: { type: Date },
    sentAt: { type: Date, index: true },
    deliveredAt: { type: Date },
    isTestDispatch: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

smsNotificationRecordSchema.index({ createdAt: -1 });
smsNotificationRecordSchema.index({ status: 1, dlrCheckCount: 1, sentAt: 1 });

export const SmsNotificationRecordModel = mongoose.model<ISmsNotificationRecord>(
  'SmsNotificationRecord',
  smsNotificationRecordSchema,
);

export type WorkflowOtpPurpose = 'SAMPLE_PICKUP' | 'SAMPLE_DROPOFF';
export type WorkflowOtpStatus = 'PENDING' | 'VERIFIED' | 'EXPIRED' | 'REVOKED' | 'LOCKED';

export interface IWorkflowOtpChallenge extends Document {
  challengeId: string;
  bookingId: mongoose.Types.ObjectId;
  bookingNumber: string;
  sampleId?: mongoose.Types.ObjectId;
  purpose: WorkflowOtpPurpose;
  authorizedRecipientType: 'PATIENT' | 'LAB_RECEIVER';
  authorizedRecipientId?: mongoose.Types.ObjectId;
  authorizedRecipientName: string;
  maskedRecipientPhone: string;
  recipientPhoneHash: string;
  otpHash: string;
  expiresAt: Date;
  failedAttempts: number;
  maxAttempts: number;
  resendCount: number;
  maxResends: number;
  lastSentAt: Date;
  status: WorkflowOtpStatus;
  verifiedAt?: Date;
  consumedAt?: Date;
  revokedReason?: string;
  testReceiver?: boolean;
  dropBinding?: string;
  authorizedActorId: mongoose.Types.ObjectId;
  authorizedActorRole: string;
  smsNotificationId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const workflowOtpChallengeSchema = new Schema<IWorkflowOtpChallenge>(
  {
    challengeId: { type: String, required: true, unique: true, index: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    bookingNumber: { type: String, required: true, index: true },
    sampleId: { type: Schema.Types.ObjectId, ref: 'Sample', index: true },
    purpose: { type: String, enum: ['SAMPLE_PICKUP', 'SAMPLE_DROPOFF'], required: true, index: true },
    authorizedRecipientType: { type: String, enum: ['PATIENT', 'LAB_RECEIVER'], required: true },
    authorizedRecipientId: { type: Schema.Types.ObjectId },
    authorizedRecipientName: { type: String, required: true },
    maskedRecipientPhone: { type: String, required: true },
    recipientPhoneHash: { type: String, required: true },
    otpHash: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: true },
    failedAttempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    resendCount: { type: Number, default: 0 },
    maxResends: { type: Number, default: 3 },
    lastSentAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'EXPIRED', 'REVOKED', 'LOCKED'],
      default: 'PENDING',
      required: true,
      index: true,
    },
    verifiedAt: { type: Date },
    consumedAt: { type: Date },
    revokedReason: { type: String },
    testReceiver: Boolean,
    dropBinding: String,
    authorizedActorId: { type: Schema.Types.ObjectId, required: true, index: true },
    authorizedActorRole: { type: String, required: true },
    smsNotificationId: { type: String },
  },
  { timestamps: true },
);

workflowOtpChallengeSchema.index({ bookingId: 1, purpose: 1, status: 1 });

export const WorkflowOtpChallengeModel = mongoose.model<IWorkflowOtpChallenge>(
  'WorkflowOtpChallenge',
  workflowOtpChallengeSchema,
);

export type OutboxProcessingStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'RETRY_SCHEDULED'
  | 'DEAD_LETTER';

export interface INotificationOutbox extends Document {
  eventId: string;
  eventType: string;
  templateKey: DltTemplateKey;
  resourceType: string;
  resourceId: string;
  bookingId?: mongoose.Types.ObjectId;
  sampleId?: mongoose.Types.ObjectId;
  recipientRole: 'PHLEBOTOMIST' | 'PATIENT' | 'LAB_RECEIVER' | 'ADMIN_TEST';
  idempotencyKey: string;
  maskedRecipient: string;
  encryptedPayload?: string;
  expiresAt?: Date;
  processingStatus: OutboxProcessingStatus;
  retryCount: number;
  maxRetries: number;
  nextRetryAt: Date;
  lockedAt?: Date;
  lockedBy?: string;
  lastErrorCode?: string;
  notificationRecordId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const notificationOutboxSchema = new Schema<INotificationOutbox>(
  {
    eventId: { type: String, required: true, unique: true, index: true },
    eventType: { type: String, required: true, index: true },
    templateKey: { type: String, required: true, index: true },
    resourceType: { type: String, required: true },
    resourceId: { type: String, required: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', index: true },
    sampleId: { type: Schema.Types.ObjectId, ref: 'Sample', index: true },
    recipientRole: {
      type: String,
      enum: ['PHLEBOTOMIST', 'PATIENT', 'LAB_RECEIVER', 'ADMIN_TEST'],
      required: true,
    },
    idempotencyKey: { type: String, required: true, unique: true },
    maskedRecipient: { type: String, required: true },
    encryptedPayload: { type: String },
    expiresAt: { type: Date },
    processingStatus: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'RETRY_SCHEDULED', 'DEAD_LETTER'],
      default: 'PENDING',
      required: true,
      index: true,
    },
    retryCount: { type: Number, default: 0 },
    maxRetries: { type: Number, default: 3 },
    nextRetryAt: { type: Date, required: true, default: () => new Date(), index: true },
    lockedAt: { type: Date },
    lockedBy: { type: String },
    lastErrorCode: { type: String },
    notificationRecordId: { type: String },
  },
  { timestamps: true },
);

notificationOutboxSchema.index({ processingStatus: 1, nextRetryAt: 1 });

export const NotificationOutboxModel = mongoose.model<INotificationOutbox>(
  'NotificationOutbox',
  notificationOutboxSchema,
);
