import { Router, type NextFunction, type Request, type Response, type Router as RouterType } from 'express';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { extractBearerOrCookieToken, recordAuditLog } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { BookingModel } from '../../models/Operations.js';
import { WorkflowOtpChallengeModel } from '../../models/SmsNotification.js';
import { emitSyncEvent } from '../../sockets/realtime.js';
import { sendSuccess } from '../../utils/response.js';
import { OTPService } from '../../services/sms/OTPService.js';
import { authenticateAgentMiddleware, getAgentPrincipal } from '../agent/agentAuthContext.js';
import { buildLabScopeQuery, type LabTokenPayload } from '../laboratory/labAuth.js';
import { verifySessionToken } from '../../middleware/sessionToken.js';

export const otpWorkflowRouter: RouterType = Router();

const otpSendLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { code: 'OTP_RATE_LIMITED', message: 'Too many OTP requests. Try again shortly.' } },
});

const otpVerifyLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { code: 'OTP_VERIFY_RATE_LIMITED', message: 'Too many verification attempts. Try again shortly.' } },
});

const bookingIdBodySchema = z.object({
  bookingId: z.string().min(12),
  sampleId: z.string().optional(),
});

const verifyOtpBodySchema = z.object({
  sampleId: z.string().optional(),
  bookingId: z.string().min(12),
  otp: z.string().regex(/^\d{4,8}$/, 'Enter a valid numeric OTP'),
});

// Sample Pickup OTP (Patient receives SMS, Agent enters OTP after collection)
otpWorkflowRouter.post(
  '/sample-pickup/send',
  authenticateAgentMiddleware as never,
  otpSendLimiter,
  async (req, res, next) => {
    try {
      const principal = getAgentPrincipal(req);
      const body = bookingIdBodySchema.parse(req.body);
      const data = await OTPService.sendOrResendChallenge({
        purpose: 'SAMPLE_PICKUP',
        bookingId: body.bookingId,
        sampleId: body.sampleId,
        actorId: principal.agentId,
        actorRole: 'COLLECTION_AGENT',
        isResend: false,
      });

      await recordAuditLog(req, {
        action: 'SEND_SAMPLE_PICKUP_OTP',
        resourceType: 'Booking',
        resourceId: body.bookingId,
        summary: `Phlebotomist ${principal.fullName} triggered Sample Pickup OTP (${data.challengeId})`,
      });
      emitSyncEvent('booking:updated', { bookingId: data.bookingId, bookingNumber: data.bookingNumber });
      sendSuccess(req, res, data);
    } catch (err) {
      next(err);
    }
  },
);

otpWorkflowRouter.post(
  '/sample-pickup/resend',
  authenticateAgentMiddleware as never,
  otpSendLimiter,
  async (req, res, next) => {
    try {
      const principal = getAgentPrincipal(req);
      const body = bookingIdBodySchema.parse(req.body);
      const data = await OTPService.sendOrResendChallenge({
        purpose: 'SAMPLE_PICKUP',
        bookingId: body.bookingId,
        sampleId: body.sampleId,
        actorId: principal.agentId,
        actorRole: 'COLLECTION_AGENT',
        isResend: true,
      });

      await recordAuditLog(req, {
        action: 'RESEND_SAMPLE_PICKUP_OTP',
        resourceType: 'Booking',
        resourceId: body.bookingId,
        summary: `Phlebotomist ${principal.fullName} resent Sample Pickup OTP (${data.challengeId})`,
      });
      sendSuccess(req, res, data);
    } catch (err) {
      next(err);
    }
  },
);

otpWorkflowRouter.post(
  '/sample-pickup/verify',
  authenticateAgentMiddleware as never,
  otpVerifyLimiter,
  async (req, res, next) => {
    try {
      const principal = getAgentPrincipal(req);
      const body = verifyOtpBodySchema.parse(req.body);
      const data = await OTPService.verifyChallenge({
        purpose: 'SAMPLE_PICKUP',
        bookingId: body.bookingId,
        otp: body.otp,
        actorId: principal.agentId,
        actorRole: 'COLLECTION_AGENT',
        actorName: principal.fullName,
      });

      await recordAuditLog(req, {
        action: 'VERIFY_SAMPLE_PICKUP_OTP',
        resourceType: 'Booking',
        resourceId: body.bookingId,
        summary: `Sample Pickup OTP verified for ${data.bookingNumber} by ${principal.fullName}`,
      });
      emitSyncEvent('booking:updated', { bookingId: data.bookingId, bookingNumber: data.bookingNumber });
      sendSuccess(req, res, data);
    } catch (err) {
      next(err);
    }
  },
);

// Sample Drop OTP (Authorized Lab Receiver receives SMS, Agent enters OTP after lab drop receipt)
otpWorkflowRouter.post(
  '/sample-drop/send',
  authenticateAgentMiddleware as never,
  otpSendLimiter,
  async (req, res, next) => {
    try {
      const principal = getAgentPrincipal(req);
      const body = bookingIdBodySchema.parse(req.body);
      const data = await OTPService.sendOrResendChallenge({
        purpose: 'SAMPLE_DROPOFF',
        bookingId: body.bookingId,
        sampleId: body.sampleId,
        actorId: principal.agentId,
        actorRole: 'COLLECTION_AGENT',
        isResend: false,
      });

      await recordAuditLog(req, {
        action: 'SEND_SAMPLE_DROP_OTP',
        resourceType: 'Booking',
        resourceId: body.bookingId,
        summary: `Phlebotomist ${principal.fullName} triggered Sample Drop OTP (${data.challengeId})`,
      });
      emitSyncEvent('booking:updated', { bookingId: data.bookingId, bookingNumber: data.bookingNumber });
      sendSuccess(req, res, data);
    } catch (err) {
      next(err);
    }
  },
);

otpWorkflowRouter.post(
  '/sample-drop/resend',
  authenticateAgentMiddleware as never,
  otpSendLimiter,
  async (req, res, next) => {
    try {
      const principal = getAgentPrincipal(req);
      const body = bookingIdBodySchema.parse(req.body);
      const data = await OTPService.sendOrResendChallenge({
        purpose: 'SAMPLE_DROPOFF',
        bookingId: body.bookingId,
        sampleId: body.sampleId,
        actorId: principal.agentId,
        actorRole: 'COLLECTION_AGENT',
        isResend: true,
      });

      await recordAuditLog(req, {
        action: 'RESEND_SAMPLE_DROP_OTP',
        resourceType: 'Booking',
        resourceId: body.bookingId,
        summary: `Phlebotomist ${principal.fullName} resent Sample Drop OTP (${data.challengeId})`,
      });
      sendSuccess(req, res, data);
    } catch (err) {
      next(err);
    }
  },
);

otpWorkflowRouter.post(
  '/sample-drop/verify',
  authenticateAgentMiddleware as never,
  otpVerifyLimiter,
  async (req, res, next) => {
    try {
      const principal = getAgentPrincipal(req);
      const body = verifyOtpBodySchema.parse(req.body);
      const data = await OTPService.verifyChallenge({
        purpose: 'SAMPLE_DROPOFF',
        bookingId: body.bookingId,
        sampleId: body.sampleId,
        otp: body.otp,
        actorId: principal.agentId,
        actorRole: 'COLLECTION_AGENT',
        actorName: principal.fullName,
      });

      await recordAuditLog(req, {
        action: 'VERIFY_SAMPLE_DROP_OTP',
        resourceType: 'Booking',
        resourceId: body.bookingId,
        summary: `Sample Drop OTP verified for ${data.bookingNumber} (receiver: ${data.authorizedRecipientName})`,
      });
      emitSyncEvent('booking:updated', { bookingId: data.bookingId, bookingNumber: data.bookingNumber });
      sendSuccess(req, res, data);
    } catch (err) {
      next(err);
    }
  },
);

// Non-sensitive status lookup for Agent, Lab Receiver, or Admin (NEVER returns OTP or otpHash)
function authenticateAnyOtpViewer(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerOrCookieToken(req);
  if (!token) {
    next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    return;
  }
  try {
    const decoded = verifySessionToken(token) as {
      portalScope?: string;
      agentId?: string;
      userId?: string;
      laboratoryId?: string;
      laboratoryName?: string;
      role?: string;
    };
    (req as unknown as { otpViewer: typeof decoded }).otpViewer = decoded;
    next();
  } catch {
    next(new AppError('Invalid or expired token.', 401, 'INVALID_TOKEN'));
  }
}

otpWorkflowRouter.get('/booking/:bookingId/status', authenticateAnyOtpViewer as never, async (req, res, next) => {
  try {
    const viewer = (req as unknown as {
      otpViewer: {
        portalScope?: string;
        agentId?: string;
        laboratoryId?: string;
        laboratoryName?: string;
        role?: string;
        userId?: string;
      };
    }).otpViewer;

    const bookingId = String(req.params.bookingId ?? '');
    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      throw new AppError('Invalid booking ID.', 400, 'INVALID_BOOKING_ID');
    }

    const booking = await BookingModel.findById(bookingId)
      .select('bookingNumber assignedAgentId dedicatedAgentUserId managingAdminId laboratoryId laboratoryName status pickupOtpVerifiedAt dropoffOtpVerifiedAt dropoffOtpVerifiedByName')
      .lean();
    if (!booking) throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');

    if (booking.dedicatedAgentUserId && viewer.portalScope === 'admin' &&
        String(booking.managingAdminId) !== viewer.userId) {
      throw new AppError('Forbidden.', 403, 'FORBIDDEN');
    }
    if (viewer.portalScope === 'agent') {
      if (!booking.assignedAgentId || String(booking.assignedAgentId) !== String(viewer.agentId)) {
        throw new AppError('Unauthorized to view OTP status for this assignment.', 403, 'FORBIDDEN');
      }
    } else if (viewer.portalScope === 'laboratory') {
      const labScope = buildLabScopeQuery(viewer as LabTokenPayload, { excludeInternalTest: false });
      const labMatch = await BookingModel.exists({ _id: booking._id, ...labScope });
      if (!labMatch) {
        throw new AppError('Booking does not belong to your laboratory.', 403, 'FORBIDDEN');
      }
    } else if (!['admin', 'super-admin'].includes(viewer.portalScope ?? '')) {
      throw new AppError('Forbidden.', 403, 'FORBIDDEN');
    }

    const challenges = await WorkflowOtpChallengeModel.find({ bookingId: booking._id })
      .select(
        'challengeId purpose authorizedRecipientType authorizedRecipientName maskedRecipientPhone expiresAt failedAttempts maxAttempts resendCount maxResends lastSentAt status verifiedAt',
      )
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    sendSuccess(req, res, {
      bookingId: String(booking._id),
      bookingNumber: booking.bookingNumber,
      bookingStatus: booking.status,
      pickupOtpVerifiedAt: booking.pickupOtpVerifiedAt ?? null,
      dropoffOtpVerifiedAt: booking.dropoffOtpVerifiedAt ?? null,
      dropoffOtpVerifiedByName: booking.dropoffOtpVerifiedByName ?? null,
      challenges,
    });
  } catch (err) {
    next(err);
  }
});
