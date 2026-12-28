import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../middleware/errorHandler.js';
import { CustomerAccountModel } from '../../models/CustomerBooking.js';
import { UserModel } from '../../models/User.js';
import { BookingModel, SampleModel } from '../../models/Operations.js';
import { LaboratoryModel } from '../../models/Partner.js';
import {
  WorkflowOtpChallengeModel,
  type IWorkflowOtpChallenge,
  type WorkflowOtpPurpose,
} from '../../models/SmsNotification.js';
import { maskIndianMobile, normalizeIndianMobile10 } from './SMSConfigurationValidator.js';
import { bhashSmsProvider } from './BhashSMSProvider.js';
import {transition} from '../bookingLifecycle.js';
import { dropBinding, testReceiverStatus } from './dropContext.js';
import { APPROVED_BHASH_TEMPLATE_IDS, APPROVED_BHASH_TEMPLATE_CONTENTS, SMSTemplateRegistry } from './SMSTemplateRegistry.js';
import { SMSTemplateRenderer } from './SMSTemplateRenderer.js';
import { SmsNotificationRecordModel } from '../../models/SmsNotification.js';

const runtimeFallbackOtpSecret = crypto.randomBytes(32).toString('hex');

function getOtpKeySecret(): string {
  const configured = env.OTP_HASH_SECRET?.trim();
  if (configured) return configured;
  if (env.NODE_ENV === 'production' || env.NODE_ENV === 'staging') {
    throw new AppError('OTP_HASH_SECRET must be configured in production/staging.', 503, 'OTP_CONFIG_MISSING');
  }
  return env.JWT_ACCESS_SECRET || runtimeFallbackOtpSecret;
}

export function hashOtpValue(otp: string, challengeId: string, purpose: WorkflowOtpPurpose): string {
  return crypto
    .createHmac('sha256', getOtpKeySecret())
    .update(`${purpose}:${challengeId}:${otp}`)
    .digest('hex');
}

export function hashPhoneReference(phone10: string): string {
  return crypto
    .createHmac('sha256', getOtpKeySecret())
    .update(`phone:${phone10}`)
    .digest('hex');
}

export function constantTimeHexEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

export function generateNumericOtp(length = env.OTP_LENGTH): string {
  const max = 10 ** length;
  const min = 10 ** (length - 1);
  return String(crypto.randomInt(min, max));
}

export interface SendWorkflowOtpInput {
  purpose: WorkflowOtpPurpose;
  bookingId: string;
  sampleId?: string;
  actorId: string;
  actorRole: string;
  isResend?: boolean;
}

export interface WorkflowOtpChallengeView {
  challengeId: string;
  purpose: WorkflowOtpPurpose;
  bookingId: string;
  bookingNumber: string;
  maskedRecipientPhone: string;
  authorizedRecipientName: string;
  expiresAt: string;
  resendAvailableAt: string;
  resendCount: number;
  maxResends: number;
  failedAttempts: number;
  maxAttempts: number;
  status: string;
  smsStatus: string;
  simulated: boolean;
  testReceiver?: boolean;
}

export class OTPService {
  static async invalidateBookingOtps(
    bookingId: mongoose.Types.ObjectId | string,
    reason: string,
  ): Promise<number> {
    const res = await WorkflowOtpChallengeModel.updateMany(
      { bookingId: new mongoose.Types.ObjectId(String(bookingId)), status: 'PENDING' },
      { $set: { status: 'REVOKED', revokedReason: reason } },
    );
    return res.modifiedCount ?? 0;
  }

  private static async resolveAuthorizedRecipient(input: {
    purpose: WorkflowOtpPurpose;
    booking: InstanceType<typeof BookingModel> | Record<string, unknown>;
    actorId: string;
  }): Promise<{
    recipientType: 'PATIENT' | 'LAB_RECEIVER';
    recipientId?: mongoose.Types.ObjectId;
    recipientName: string;
    phone10: string;
    testReceiver?: boolean;
  }> {
    const b = input.booking as {
      _id: mongoose.Types.ObjectId;
      bookingNumber: string;
      status: string;
      collectionMethod?: string;
      assignedAgentId?: mongoose.Types.ObjectId;
      dedicatedAgentUserId?: mongoose.Types.ObjectId;
      customerId?: mongoose.Types.ObjectId;
      patientName: string;
      customerPhoneMasked?: string;
      laboratoryId?: mongoose.Types.ObjectId;
      laboratoryName?: string;
      isInternalTest?: boolean;
    };

    if (b.status === 'CANCELLED' || b.status === 'COMPLETED') {
      throw new AppError(`Cannot trigger OTP when booking is ${b.status}.`, 409, 'INVALID_BOOKING_STATE');
    }

    if (input.purpose === 'SAMPLE_PICKUP') {
      if (b.collectionMethod === 'LAB_VISIT') {
        throw new AppError('Sample Pickup OTP applies only to home sample collection.', 409, 'NOT_HOME_COLLECTION');
      }
      if (!b.assignedAgentId || String(b.assignedAgentId) !== String(input.actorId)) {
        throw new AppError(
          'Only the currently assigned collection agent can request Patient Pickup OTP.',
          403,
          'UNAUTHORIZED_AGENT',
        );
      }
      if (!['AGENT_ARRIVED', 'PATIENT_VERIFIED'].includes(b.status)) {
        throw new AppError(
          `Booking must be at AGENT_ARRIVED or PATIENT_VERIFIED before sending Pickup OTP (current: ${b.status}).`,
          409,
          'INVALID_PICKUP_STATE',
        );
      }
      const customer = b.customerId
        ? await CustomerAccountModel.findById(b.customerId).select('_id phone fullName').lean()
        : null;
      const phone10 = normalizeIndianMobile10(customer?.phone ?? b.customerPhoneMasked ?? '');
      if (!phone10) {
        throw new AppError(
          'Patient registered mobile number is missing or invalid for OTP dispatch.',
          422,
          'INVALID_PATIENT_PHONE',
        );
      }
      return {
        recipientType: 'PATIENT',
        recipientId: customer?._id as mongoose.Types.ObjectId | undefined,
        recipientName: b.patientName || customer?.fullName || 'Patient',
        phone10,
      };
    }

    // SAMPLE_DROPOFF -> Recipient is the authorized laboratory sample receiver
    if (!b.assignedAgentId || String(b.assignedAgentId) !== String(input.actorId)) {
      throw new AppError(
        'Only the assigned collection agent carrying the specimen can initiate Sample Drop OTP.',
        403,
        'UNAUTHORIZED_AGENT',
      );
    }
    if (!['SAMPLE_COLLECTED', 'SAMPLE_IN_TRANSIT'].includes(b.status)) {
      throw new AppError(
        `Sample must be collected or in transit before laboratory Drop-Off OTP (current: ${b.status}).`,
        409,
        'INVALID_DROPOFF_STATE',
      );
    }

    // Resolve the destination before considering a test route.
    const lab = b.laboratoryId
      ? await LaboratoryModel.findById(b.laboratoryId)
          .select('_id name state contactPersonName contactPersonMobile contactPhone +dropReceiver')
          .lean()
      : null;

    if (!lab) throw new AppError('Destination laboratory is missing.',422,'LAB_DESTINATION_MISSING');
    const routing = testReceiverStatus(b);
    if (routing === 'active') {
      const phone10 = normalizeIndianMobile10(env.LAB_DROP_OTP_TEST_MOBILE);
      if (!phone10) throw new AppError('Test receiver configuration is unavailable.',503,'TEST_RECEIVER_INVALID');
      return {recipientType:'LAB_RECEIVER', recipientName:'Test Receiver',phone10,testReceiver:true};
    }

    // An explicit inactive desk must never fall through to a generic contact.
    if (lab.dropReceiver) {
      const phone10 = normalizeIndianMobile10(lab.dropReceiver.mobile);
      if (!lab.dropReceiver.active || !phone10) throw new AppError('Laboratory receiver is inactive or invalid. Contact the laboratory administrator.',422,'LAB_RECEIVER_INACTIVE');
      return { recipientType:'LAB_RECEIVER', recipientName:lab.dropReceiver.name, phone10 };
    }
    const staff = await UserModel.findOne({
      laboratoryId: b.laboratoryId, portalScope:'laboratory', status:'ACTIVE',
      role: { $in: ['LAB_RECEPTION','LAB_TECHNICIAN','LAB_MANAGER','LAB_OWNER'] },
      phone: { $exists:true, $nin:['',null] },
    }).select('_id fullName phone').lean();
    const staffPhone = normalizeIndianMobile10(staff?.phone ?? '');
    let phone10 =
      staffPhone ||
      normalizeIndianMobile10(lab.contactPersonMobile ?? '') ||
      normalizeIndianMobile10(lab.contactPhone ?? '');
    let recipientName =
      (staffPhone && staff?.fullName) || lab.contactPersonName || lab.name || 'Authorized Lab Receiver';
    let recipientId = staffPhone ? (staff?._id as mongoose.Types.ObjectId) : undefined;

    if (!phone10 && lab.state) {
      // Fallback: route lab receipt OTP to the active Regional/State Admin managing this lab's state
      const stateAdmin = await UserModel.findOne({
        portalScope: { $in: ['admin', 'super-admin'] },
        status: 'ACTIVE',
        phone: { $exists: true, $nin: ['', null] },
        $or: [
          { assignedStates: new RegExp(`^${lab.state.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
          { portalScope: 'super-admin' },
        ],
      })
        .sort({ portalScope: 1 })
        .select('_id fullName phone')
        .lean();
      const adminPhone = normalizeIndianMobile10(stateAdmin?.phone ?? '');
      if (adminPhone) {
        phone10 = adminPhone;
        recipientName = stateAdmin?.fullName || 'Authorized Admin Receiver';
        recipientId = stateAdmin?._id as mongoose.Types.ObjectId;
      }
    }

    if (!phone10) {
      logger.warn({ laboratoryId: b.laboratoryId, testRouting: routing }, 'No lab drop OTP receiver');
      throw new AppError(
        'No receiver mobile number is configured for this laboratory or its regional admin. Contact the administrator.',
        422,
        'LAB_RECEIVER_PHONE_MISSING',
      );
    }
    return {
      recipientType: 'LAB_RECEIVER',
      recipientId,
      recipientName,
      phone10,
    };
  }

  private static async dropContext(booking: InstanceType<typeof BookingModel>, requestedId?: string) {
    const sample = await SampleModel.findOne({bookingId:booking._id,bookingNumber:booking.bookingNumber,laboratoryId:booking.laboratoryId,
      collectedByAgentId:booking.assignedAgentId,status:{$in:['COLLECTED','IN_TRANSIT']},...(requestedId?{_id:requestedId}:{})}).sort({_id:1}).select('_id barcode collectedAt laboratoryId collectedByAgentId status').lean();
    const binding = dropBinding(booking,sample);
    if (!sample || !binding || (requestedId !== undefined && String(sample._id)!==requestedId)) {
      throw new AppError('The sample does not match this laboratory or assignment. Refresh the handover queue.',409,'DROP_SAMPLE_MISMATCH');
    }
    if (booking.dropoffOtpVerifiedAt && booking.dropoffOtpBinding === binding) {
      throw new AppError('Laboratory receipt already verified.',409,'DROP_ALREADY_VERIFIED');
    }
    return { sampleId: sample._id, binding };
  }

  static async sendOrResendChallenge(input: SendWorkflowOtpInput): Promise<WorkflowOtpChallengeView> {
    if (!mongoose.Types.ObjectId.isValid(input.bookingId)) {
      throw new AppError('Invalid booking reference.', 400, 'INVALID_BOOKING_ID');
    }

    const booking = await BookingModel.findById(input.bookingId);
    if (!booking) {
      throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
    }

    if (booking.dedicatedAgentUserId && input.purpose === 'SAMPLE_PICKUP' && (booking.status !== 'AGENT_ARRIVED' || booking.pickupOtpVerifiedAt)) {
      throw new AppError('This verification stage is closed.', 409, 'INVALID_STAGE');
    }
    const resolved = await this.resolveAuthorizedRecipient({
      purpose: input.purpose,
      booking,
      actorId: input.actorId,
    });

    const now = new Date();
    const drop = input.purpose === 'SAMPLE_DROPOFF' ? await this.dropContext(booking,input.sampleId) : undefined;
    const sampleId = drop?.sampleId ?? (input.sampleId ? new mongoose.Types.ObjectId(input.sampleId) : undefined);
    const existingPending = await WorkflowOtpChallengeModel.findOne({
      bookingId: booking._id,
      purpose: input.purpose,
      status: 'PENDING',
    }).sort({ createdAt: -1 });

    if (existingPending) {
      const elapsedSec = Math.floor((now.getTime() - new Date(existingPending.lastSentAt).getTime()) / 1000);
      if (elapsedSec < env.OTP_RESEND_COOLDOWN_SECONDS) {
        const waitSec = env.OTP_RESEND_COOLDOWN_SECONDS - elapsedSec;
        throw new AppError(
          `Please wait ${waitSec} seconds before requesting another OTP.`,
          429,
          'OTP_RESEND_COOLDOWN',
        );
      }
      if (input.isResend && existingPending.resendCount >= env.OTP_MAX_RESENDS) {
        throw new AppError(
          `Maximum OTP resend limit (${env.OTP_MAX_RESENDS}) reached for this collection stage.`,
          429,
          'OTP_MAX_RESENDS_EXCEEDED',
        );
      }
    }

    const nextResendCount = existingPending ? existingPending.resendCount + 1 : 0;
    if (nextResendCount > env.OTP_MAX_RESENDS) {
      throw new AppError(
        `Maximum OTP resend limit (${env.OTP_MAX_RESENDS}) reached for this booking stage.`,
        429,
        'OTP_MAX_RESENDS_EXCEEDED',
      );
    }

    const templateKey = input.purpose === 'SAMPLE_PICKUP' ? 'SAMPLE_PICK_OTP' : 'SAMPLE_DROP_OTP';
    const template = await SMSTemplateRegistry.getMerged(templateKey);
    const allowedDropTemplateIds = new Set([
      APPROVED_BHASH_TEMPLATE_IDS.SAMPLE_DROP_OTP,
      '1777179748968520000',
    ]);
    if (drop && (template.approvedContent !== APPROVED_BHASH_TEMPLATE_CONTENTS.SAMPLE_DROP_OTP ||
      !allowedDropTemplateIds.has(template.dltTemplateId) || template.senderId !== 'PATHLI' ||
      (env.SMS_ENABLED && (env.DLT_PE_ID !== '1701179706981815201' || env.BHASH_SMS_TYPE !== 'normal')))) {
      throw new AppError('Laboratory receipt SMS configuration does not match the approved template.',503,'DROP_TEMPLATE_INVALID');
    }
    const otp = generateNumericOtp(drop ? 6 : env.OTP_LENGTH);
    const challengeId = `OTP-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
    const expiresAt = new Date(now.getTime() + env.OTP_EXPIRY_SECONDS * 1000);

    const variables =
      templateKey === 'SAMPLE_PICK_OTP'
        ? { patientName: resolved.recipientName, otpCode: otp }
        : { receiverName: resolved.recipientName, otpCode: otp };

    const rendered = SMSTemplateRenderer.render(template, variables, {
      allowTestSimulationWithoutDltMapping: !env.SMS_ENABLED,
    });

    const notificationId = `SMS-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
    const idempotencyKey = `otp:${challengeId}`;

    // Send SMS synchronously for OTP latency while storing only masked metadata (NEVER store raw OTP body)
    const otpHash = hashOtpValue(otp, challengeId, input.purpose);
    const providerRes = await bhashSmsProvider.sendSms({
      phone10: resolved.phone10,
      text: rendered.renderedText,
      senderId: rendered.senderId,
      dltTemplateId: rendered.dltTemplateId || undefined,
      templateKey,
      idempotencyKey,
    });

    const smsStatus = providerRes.simulated
      ? 'SIMULATED'
      : providerRes.accepted
        ? 'API_ACCEPTED'
        : providerRes.permanentFailure
          ? 'PERMANENT_FAILURE'
          : 'FAILED';

    await SmsNotificationRecordModel.create({
      notificationId,
      idempotencyKey,
      businessEventId: challengeId,
      bookingId: booking._id,
      bookingNumber: booking.bookingNumber,
      sampleId,
      templateKey,
      recipientRole: resolved.recipientType === 'PATIENT' ? 'PATIENT' : 'LAB_RECEIVER',
      maskedRecipient: maskIndianMobile(resolved.phone10),
      senderId: rendered.senderId,
      dltTemplateId: rendered.dltTemplateId || undefined,
      provider: providerRes.provider,
      providerMessageId: providerRes.providerMessageId,
      status: smsStatus,
      attemptCount: 1,
      sanitizedErrorCode: providerRes.errorCode,
      sanitizedErrorMessage: providerRes.errorMessage,
      sentAt: now,
      isTestDispatch: resolved.testReceiver || providerRes.simulated || env.SMS_TEST_MODE,
    });

    if (providerRes.simulated) {
      throw new AppError('SMS delivery is unavailable. Contact operations before continuing.', 503, 'SMS_UNAVAILABLE');
    }
    if (!providerRes.accepted) {
      throw new AppError(
        providerRes.errorMessage || 'Failed to dispatch OTP SMS via provider.',
        providerRes.errorCode === 'SMS_CONFIG_INCOMPLETE' ? 503 : 502,
        providerRes.errorCode || 'SMS_DISPATCH_FAILED',
      );
    }

    // Revoke previous pending OTP challenges for the same booking & purpose
    await WorkflowOtpChallengeModel.updateMany(
      { bookingId: booking._id, purpose: input.purpose, status: 'PENDING' },
      { $set: { status: 'REVOKED', revokedReason: 'REPLACED_BY_NEW_CHALLENGE' } },
    );

    const challenge = await WorkflowOtpChallengeModel.create({
      challengeId,
      bookingId: booking._id,
      bookingNumber: booking.bookingNumber,
      sampleId,
      purpose: input.purpose,
      dropBinding: drop?.binding,
      testReceiver: resolved.testReceiver,
      authorizedRecipientType: resolved.recipientType,
      authorizedRecipientId: resolved.recipientId,
      authorizedRecipientName: resolved.recipientName,
      maskedRecipientPhone: maskIndianMobile(resolved.phone10),
      recipientPhoneHash: hashPhoneReference(resolved.phone10),
      otpHash,
      expiresAt,
      failedAttempts: 0,
      maxAttempts: env.OTP_MAX_ATTEMPTS,
      resendCount: nextResendCount,
      maxResends: env.OTP_MAX_RESENDS,
      lastSentAt: now,
      status: 'PENDING',
      authorizedActorId: new mongoose.Types.ObjectId(input.actorId),
      authorizedActorRole: input.actorRole,
      smsNotificationId: notificationId,
    });

    logger.info(
      {
        challengeId: challenge.challengeId,
        purpose: challenge.purpose,
        bookingNumber: challenge.bookingNumber,
        recipient: challenge.maskedRecipientPhone,
        simulated: providerRes.simulated,
      },
      'Workflow OTP challenge dispatched',
    );

    return {
      challengeId: challenge.challengeId,
      purpose: challenge.purpose,
      bookingId: String(booking._id),
      bookingNumber: booking.bookingNumber,
      maskedRecipientPhone: challenge.maskedRecipientPhone,
      authorizedRecipientName: challenge.authorizedRecipientName,
      expiresAt: expiresAt.toISOString(),
      resendAvailableAt: new Date(now.getTime() + env.OTP_RESEND_COOLDOWN_SECONDS * 1000).toISOString(),
      resendCount: challenge.resendCount,
      maxResends: challenge.maxResends,
      failedAttempts: challenge.failedAttempts,
      maxAttempts: challenge.maxAttempts,
      status: challenge.status,
      smsStatus,
      testReceiver: resolved.testReceiver,
      simulated: providerRes.simulated,
    };
  }

  static async verifyChallenge(input: {
    purpose: WorkflowOtpPurpose;
    bookingId: string;
    otp: string;
    actorId: string;
    actorRole: string;
    actorName?: string;
    sampleBarcode?: string;
    sampleId?: string;
  }): Promise<{
    verified: boolean;
    challengeId: string;
    bookingId: string;
    bookingNumber: string;
    purpose: WorkflowOtpPurpose;
    verifiedAt: string;
    authorizedRecipientName: string;
  }> {
    if (!mongoose.Types.ObjectId.isValid(input.bookingId)) {
      throw new AppError('Invalid booking reference.', 400, 'INVALID_BOOKING_ID');
    }

    const length = input.purpose === 'SAMPLE_DROPOFF' ? 6 : env.OTP_LENGTH;
    const cleanOtp = String(input.otp ?? '').trim();
    if (!new RegExp(`^\\d{${length}}$`).test(cleanOtp)) {
      throw new AppError(`Enter a valid ${length}-digit numeric OTP.`, 400, 'INVALID_OTP_FORMAT');
    }

    const booking = await BookingModel.findById(input.bookingId);
    if (!booking) {
      throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
    }

    if (booking.status === 'CANCELLED' || booking.status === 'COMPLETED') {
      await this.invalidateBookingOtps(booking._id, `BOOKING_${booking.status}`);
      throw new AppError(`OTP cannot be verified because booking is ${booking.status}.`, 409, 'BOOKING_CLOSED');
    }

    if (!booking.assignedAgentId || String(booking.assignedAgentId) !== String(input.actorId)) {
      throw new AppError('You are not authorized to verify OTP for this booking.', 403, 'UNAUTHORIZED_ACTOR');
    }

    const challenge: IWorkflowOtpChallenge | null = await WorkflowOtpChallengeModel.findOne({
      bookingId: booking._id,
      purpose: input.purpose,
      status: 'PENDING',
    }).sort({ createdAt: -1 });

    if (!challenge) {
      throw new AppError(
        'No active OTP challenge found for this stage. Send a new OTP first.',
        409,
        'OTP_CHALLENGE_MISSING',
      );
    }

    if (String(challenge.authorizedActorId) !== String(input.actorId)) {
      throw new AppError('OTP challenge belongs to a different authorized agent.', 403, 'OTP_ACTOR_MISMATCH');
    }
    const drop = input.purpose === 'SAMPLE_DROPOFF' ? await this.dropContext(booking,input.sampleId) : undefined;
    if (drop && (challenge.dropBinding !== drop.binding || String(challenge.sampleId)!==String(drop.sampleId))) {
      throw new AppError('This code belongs to another handover. Request a new code.',409,'DROP_CONTEXT_CHANGED');
    }
    if (booking.dedicatedAgentUserId || drop) {
      const recipient = await this.resolveAuthorizedRecipient({ purpose: input.purpose, booking, actorId: input.actorId });
      if (String(challenge.authorizedRecipientId) !== String(recipient.recipientId) ||
          challenge.recipientPhoneHash !== hashPhoneReference(recipient.phone10) ||
          (input.purpose === 'SAMPLE_PICKUP' ? booking.status !== 'AGENT_ARRIVED' || booking.pickupOtpVerifiedAt
            : !['SAMPLE_COLLECTED', 'SAMPLE_IN_TRANSIT'].includes(booking.status))) {
        throw new AppError('OTP no longer matches this collection.', 409, 'OTP_NO_LONGER_VALID');
      }
      booking.$where = { status: booking.status, assignedAgentId: booking.assignedAgentId,
        ...(drop ? { laboratoryId:booking.laboratoryId, isInternalTest:booking.isInternalTest ? true : {$ne:true}, dropoffOtpVerifiedAt:booking.dropoffOtpVerifiedAt ?? null } : {}) };
    }

    const now = new Date();
    if (new Date(challenge.expiresAt).getTime() <= now.getTime()) {
      await WorkflowOtpChallengeModel.updateOne(
        { _id: challenge._id, status: 'PENDING' },
        { $set: { status: 'EXPIRED' } },
      );
      throw new AppError('OTP has expired. Request a new OTP to continue.', 409, 'OTP_EXPIRED');
    }

    if (challenge.failedAttempts >= challenge.maxAttempts) {
      await WorkflowOtpChallengeModel.updateOne(
        { _id: challenge._id, status: 'PENDING' },
        { $set: { status: 'LOCKED' } },
      );
      throw new AppError(
        'Maximum OTP verification attempts exceeded. Request a replacement OTP.',
        429,
        'OTP_MAX_ATTEMPTS_EXCEEDED',
      );
    }

    const candidateHash = hashOtpValue(cleanOtp, challenge.challengeId, input.purpose);
    const matches = constantTimeHexEqual(candidateHash, challenge.otpHash);

    if (!matches) {
      const updated = await WorkflowOtpChallengeModel.findOneAndUpdate(
        { _id: challenge._id, status: 'PENDING' },
        { $inc: { failedAttempts: 1 } },
        { new: true },
      );
      if (updated && updated.failedAttempts >= updated.maxAttempts) {
        await WorkflowOtpChallengeModel.updateOne({ _id: updated._id }, { $set: { status: 'LOCKED' } });
        throw new AppError(
          'Incorrect OTP. Maximum attempts reached — request a new OTP.',
          429,
          'OTP_LOCKED',
        );
      }
      const remaining = updated ? Math.max(0, updated.maxAttempts - updated.failedAttempts) : 0;
      throw new AppError(`Incorrect OTP. ${remaining} attempt(s) remaining.`, 400, 'OTP_MISMATCH');
    }

    booking.$where = {...booking.$where,status:booking.status,assignedAgentId:booking.assignedAgentId};
    // The challenge cannot be consumed without its booking and specimen updates.
    return mongoose.connection.transaction(async session => {
    const consumed = await WorkflowOtpChallengeModel.findOneAndUpdate(
      {
        _id: challenge._id,
        bookingId: booking._id,
        purpose: input.purpose,
        status: 'PENDING',
        expiresAt: { $gt: now },
        failedAttempts: { $lt: challenge.maxAttempts },
      },
      {
        $set: {
          status: 'VERIFIED',
          verifiedAt: now,
          consumedAt: now,
        },
      },
      { new: true, session },
    );

    if (!consumed) {
      throw new AppError('OTP challenge already used, expired, or superseded.', 409, 'OTP_ALREADY_CONSUMED');
    }

    if (input.purpose === 'SAMPLE_PICKUP') {
      booking.pickupOtpVerifiedAt = now;
      booking.pickupOtpVerifiedByAgentId = new mongoose.Types.ObjectId(input.actorId);
      booking.pinVerifiedAt = now;
      booking.pinVerifiedByAgentId = new mongoose.Types.ObjectId(input.actorId);
      if (booking.status === 'AGENT_ARRIVED') {
        transition(booking,'PATIENT_VERIFIED',{actorId:input.actorId,actorName:input.actorName,
          actorRole:input.actorRole,reason:'Sample pickup OTP verified ('+consumed.challengeId+')'},now);
      }
      await booking.save({session});
    } else {
      if (!drop) throw new AppError('Missing sample binding.',409,'DROP_SAMPLE_MISMATCH');
        const sample = await SampleModel.findOne({_id:drop.sampleId,bookingId:booking._id}).session(session);
        if (!sample || dropBinding(booking,sample)!==drop.binding) throw new AppError('Sample changed. Refresh before continuing.',409,'DROP_CONTEXT_CHANGED');
        booking.dropoffOtpVerifiedAt = now;
        booking.dropoffOtpBinding = drop.binding;
        booking.dropoffOtpVerifiedByUserId = consumed.authorizedRecipientId;
        booking.dropoffOtpVerifiedByName = consumed.authorizedRecipientName;
        await booking.save({session});
        sample.dropoffOtpVerifiedAt = now;
        sample.dropoffOtpVerifiedByUserId = consumed.authorizedRecipientId;
        sample.dropoffOtpVerifiedByName = consumed.authorizedRecipientName;
        sample.custodyEvents.push({
          eventType:'SAMPLE_DROP_OTP_VERIFIED',actorName:consumed.authorizedRecipientName,
          actorRole:'LAB_RECEIVER',notes:'Verified laboratory receipt ('+consumed.challengeId+')',timestamp:now
        });
        await sample.save({session});
    }

    return {
      verified: true,
      challengeId: consumed.challengeId,
      bookingId: String(booking._id),
      bookingNumber: booking.bookingNumber,
      purpose: consumed.purpose,
      verifiedAt: now.toISOString(),
      authorizedRecipientName: consumed.authorizedRecipientName,
    };
    });
  }
}
