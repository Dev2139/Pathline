import { Router, type NextFunction, type Request, type Response, type Router as RouterType } from 'express';
import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { z } from 'zod';
import { canTransitionBookingState, type BookingState } from '@pathline/shared-types';
import { env } from '../../config/env.js';
import { UserModel } from '../../models/User.js';
import { CollectionAgentModel } from '../../models/Partner.js';
import { CollectionPartnerApplicationModel } from '../../models/CollectionOnboarding.js';
import { BookingModel, SampleModel } from '../../models/Operations.js';
import { CustomerAccountModel } from '../../models/CustomerBooking.js';
import { PhleboAreaRequestModel } from '../../models/ControlTower.js';
import { SupportTicketModel } from '../../models/Finance.js';
import { EarningTransactionModel } from '../../models/Earnings.js';
import { NotificationModel } from '../../models/Identity.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';
import { emitSyncEvent } from '../../sockets/realtime.js';

import { extractBearerOrCookieToken, recordAuditLog } from '../../middleware/auth.js';
import { createAuthenticatedSession, normalizePhoneInput } from '../../services/identityService.js';
import { dispatchNotification } from '../../services/notificationService.js';
import {
  generateEarningForBooking,
  getDailyEarningsSummary,
  getWeeklyEarningsSummary,
  getMonthlyEarningsSummary,
  getPayoutHistory,
  generateEarningsCsv,
  getEarningsOverview,
  approveEarningsForPayout,
  completePayout
} from '../../services/earningsService.js';
import { dispatchBookingToAgents, isOfferValid, redispatchBooking } from '../../services/dispatchService.js';
import { getDrivingRoute } from '../../services/routingService.js';
import { collectionPinVerifier, encryptCollectionPin, generateCollectionPin } from '../../utils/collectionPin.js';

export const agentRouter: RouterType = Router();

interface AgentTokenPayload {
  userId: string;
  email: string;
  fullName: string;
  portalScope: 'agent';
  agentId: string;
  city: string;
  tokenVersion?: number;
}

function authenticateAgent(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerOrCookieToken(req);
  if (!token) {
    next(new AppError('Agent authentication required', 401, 'UNAUTHORIZED'));
    return;
  }
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      audience: 'agent',
    }) as AgentTokenPayload;
    void (async () => {
      const [user, agent] = await Promise.all([
        UserModel.findById(decoded.userId).select('status tokenVersion').lean(),
        CollectionAgentModel.findById(decoded.agentId).select('approvalStatus').lean(),
      ]);
      if (
        !user ||
        user.status !== 'ACTIVE' ||
        (typeof decoded.tokenVersion === 'number' &&
          typeof user.tokenVersion === 'number' &&
          decoded.tokenVersion !== user.tokenVersion) ||
        (agent && agent.approvalStatus !== 'APPROVED')
      ) {
        next(
          new AppError(
            'Technician Portal access requires an approved active account.',
            403,
            'ACCOUNT_NOT_APPROVED',
          ),
        );
        return;
      }
      (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal = decoded;
      next();
    })().catch(next);
  } catch {
    next(new AppError('Invalid or expired agent session', 401, 'INVALID_TOKEN'));
  }
}

agentRouter.post('/auth/login', async (req, res, next) => {
  try {
    const { email, password } = z
      .object({ email: z.string().min(3), password: z.string().min(6) })
      .parse(req.body);

    const normalizedPhone = normalizePhoneInput(email);
    const user = await UserModel.findOne({
      ...(email.includes('@') ? { email: email.toLowerCase() } : normalizedPhone ? { phone: normalizedPhone } : { email: email.toLowerCase() }),
      $or: [{ portalScope: 'agent' }, { portalScopes: 'agent' }],
    });
    if (!user || !user.passwordHash) {
      throw new AppError('Invalid collection partner credentials', 401, 'INVALID_CREDENTIALS');
    }
    const ok = await argon2.verify(user.passwordHash, password);
    if (!ok) {
      throw new AppError('Invalid collection partner credentials', 401, 'INVALID_CREDENTIALS');
    }

    if (user.status !== 'ACTIVE') {
      const app = await CollectionPartnerApplicationModel.findOne({ linkedUserId: user._id })
        .select('applicationReference status correctionReason rejectionReason')
        .lean();

      if (app) {
        const statusMsgMap: Record<string, string> = {
          PENDING_VERIFICATION: `Application ${app.applicationReference} is Pending Verification. Technician Portal access is enabled after admin approval.`,
          UNDER_REVIEW: `Application ${app.applicationReference} is currently Under Review by Admin Operations.`,
          CORRECTION_REQUIRED: `Application ${app.applicationReference} requires updates: ${app.correctionReason ?? 'Please contact onboarding support.'}`,
          REJECTED: `Application ${app.applicationReference} was not approved.${app.rejectionReason ? ` Reason: ${app.rejectionReason}` : ''}`,
        };
        throw new AppError(
          statusMsgMap[app.status] ?? 'Your onboarding application is awaiting verification.',
          403,
          `APPLICATION_${app.status}`,
        );
      }

      throw new AppError(
        'Your collection partner account is pending administrative approval.',
        403,
        'ACCOUNT_PENDING_APPROVAL',
      );
    }

    const sessionResult = await createAuthenticatedSession({
      req,
      res,
      user,
      activePortalScope: 'agent',
      rememberMe: true,
    });
    const agentDoc = await CollectionAgentModel.findOne({
      $or: [{ _id: sessionResult.user.collectionAgentId }, { phone: user.phone ?? '9876500002' }],
    }).lean();

    sendSuccess(req, res, {
      accessToken: sessionResult.accessToken,
      agent: {
        id: agentDoc ? String(agentDoc._id) : sessionResult.user.id,
        fullName: user.fullName,
        email: user.email,
        city: agentDoc?.city ?? 'Ahmedabad',
        zone: agentDoc?.zone ?? 'Satellite-Vastrapur',
        agentType: agentDoc?.agentType ?? 'PHLEBOTOMIST',
        qualification: agentDoc?.qualification ?? 'Certified Phlebotomist',
        availability: agentDoc?.availability ?? 'ONLINE',
      },
      user: sessionResult.user,
    });
  } catch (err) {
    next(err);
  }
});

agentRouter.use(authenticateAgent as never);

agentRouter.get('/profile', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const [user, agent] = await Promise.all([
      UserModel.findById(principal.userId).select('-passwordHash -mfaSecret').lean(),
      CollectionAgentModel.findById(principal.agentId).lean(),
    ]);
    sendSuccess(req, res, { user, agent });
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/dashboard', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const agent = await CollectionAgentModel.findById(principal.agentId).lean();
    const pendingAreaFilter =
      agent?.pincodes && agent.pincodes.length > 0
        ? { status: 'AGENT_ASSIGNMENT_PENDING', pincode: { $in: agent.pincodes } }
        : { status: 'AGENT_ASSIGNMENT_PENDING', city: principal.city };
    const [bookings, samples] = await Promise.all([
      BookingModel.find({
        $or: [
          { assignedAgentId: principal.agentId },
          { assignedAgentName: principal.fullName },
          pendingAreaFilter,
        ],
      }).lean(),
      SampleModel.find({ collectedByAgentId: principal.agentId }).lean(),
    ]);

    const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    const today = istNow.toISOString().slice(0, 10);
    const owned = bookings.filter((booking) =>
      String(booking.assignedAgentId ?? '') === principal.agentId ||
      booking.assignedAgentName === principal.fullName,
    );
    const todayAssigned = owned.filter((booking) => booking.appointmentDate === today);
    const completedStatuses = new Set([
      'SAMPLE_COLLECTED',
      'SAMPLE_IN_TRANSIT',
      'SAMPLE_RECEIVED',
      'SAMPLE_ACCEPTED',
      'PROCESSING',
      'REPORT_PUBLISHED',
      'COMPLETED',
    ]);
    const todayCompleted = todayAssigned.filter((booking) => completedStatuses.has(booking.status));
    const pendingStatuses = new Set([
      'AGENT_ASSIGNMENT_PENDING',
      'AGENT_ASSIGNED',
      'AGENT_EN_ROUTE',
      'AGENT_ARRIVED',
      'PATIENT_VERIFIED',
    ]);
    const pending = todayAssigned.filter((booking) => pendingStatuses.has(booking.status));
    const actionable = bookings
      .filter((booking) => booking.appointmentDate >= today)
      .sort((a, b) => {
        const dateCompare = a.appointmentDate.localeCompare(b.appointmentDate);
        return dateCompare !== 0 ? dateCompare : a.appointmentSlot.localeCompare(b.appointmentSlot);
      });
    const nextAssignment = actionable.find((booking) =>
      ['AGENT_ASSIGNMENT_PENDING', 'AGENT_ASSIGNED', 'AGENT_EN_ROUTE', 'AGENT_ARRIVED', 'PATIENT_VERIFIED'].includes(booking.status),
    );

    sendSuccess(req, res, {
      profile: {
        id: String(agent?._id ?? principal.agentId),
        name: agent?.fullName ?? principal.fullName,
        city: agent?.city ?? principal.city,
        state: agent?.state ?? 'India',
        zone: agent?.zone ?? '',
        availability: agent?.availability ?? 'OFFLINE',
        agentType: agent?.agentType ?? 'PHLEBOTOMIST',
        qualification: agent?.qualification ?? '',
      },
      summary: {
        todayAssigned: todayAssigned.length,
        todayCompleted: todayCompleted.length,
        pending: pending.length,
        awaitingHandover: samples.filter((sample) =>
          ['COLLECTED', 'IN_TRANSIT'].includes(sample.status),
        ).length,
        delayed: owned.filter((booking) =>
          booking.appointmentDate < today &&
          !['COMPLETED', 'CANCELLED', 'REPORT_PUBLISHED'].includes(booking.status),
        ).length,
      },
      nextAssignment: nextAssignment
        ? {
            _id: nextAssignment._id,
            bookingNumber: nextAssignment.bookingNumber,
            patientName: nextAssignment.status === 'AGENT_ASSIGNMENT_PENDING'
              ? 'Verified patient (revealed after acceptance)'
              : nextAssignment.patientName,
            addressSummary: nextAssignment.status === 'AGENT_ASSIGNMENT_PENDING'
              ? `${nextAssignment.city} - PIN ${nextAssignment.pincode}`
              : nextAssignment.addressSummary,
            appointmentDate: nextAssignment.appointmentDate,
            appointmentSlot: nextAssignment.appointmentSlot,
            status: nextAssignment.status,
            laboratoryName: nextAssignment.laboratoryName,
            testsSummary: nextAssignment.testsSummary,
            paymentStatus: nextAssignment.paymentStatus,
            acceptanceDeadline: nextAssignment.acceptanceDeadline,
          }
        : null,
      synchronizedAt: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/assignments', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const agent = await CollectionAgentModel.findById(principal.agentId).select('pincodes city').lean();
    const pendingAreaFilter =
      agent?.pincodes && agent.pincodes.length > 0
        ? { status: 'AGENT_ASSIGNMENT_PENDING', pincode: { $in: agent.pincodes } }
        : { status: 'AGENT_ASSIGNMENT_PENDING', city: principal.city };
    const bookings = await BookingModel.find({
      $or: [
        { assignedAgentId: principal.agentId },
        { assignedAgentName: principal.fullName },
        pendingAreaFilter,
      ],
    })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    // Hide full address & patient name before assignment acceptance, and exclude expired offers
    const todayIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const sanitized = bookings
      .filter((b) => {
        if (b.status !== 'AGENT_ASSIGNMENT_PENDING') return true;
        return !b.appointmentDate || b.appointmentDate >= todayIst;
      })
      .map((b) => {
        const isPendingOffer = b.status === 'AGENT_ASSIGNMENT_PENDING';
        return {
          _id: b._id,
          bookingNumber: b.bookingNumber,
          status: b.status,
          city: b.city,
          pincode: b.pincode,
          appointmentDate: b.appointmentDate,
          appointmentSlot: b.appointmentSlot,
          laboratoryName: b.laboratoryName,
          testsSummary: b.testsSummary,
          addressSummary: isPendingOffer ? `${b.city} • PIN ${b.pincode}` : b.addressSummary,
          patientName: isPendingOffer ? 'Verified Patient (Shown after accept)' : b.patientName,
          collectionLocation: isPendingOffer ? null : b.collectionLocation ?? null,
          payoutPaise: b.packageSnapshot?.collectionChargesPaise ?? 0,
        };
      });

    sendSuccess(req, res, sanitized);
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/offers', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const agent = await CollectionAgentModel.findById(principal.agentId).lean();
    if (!agent || agent.approvalStatus !== 'APPROVED' || agent.availability !== 'ONLINE') {
      sendSuccess(req, res, []);
      return;
    }
    const todayIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const pendingFilter =
      agent.pincodes.length > 0
        ? { pincode: { $in: agent.pincodes } }
        : { city: agent.city };
    const offers = await BookingModel.find({
      status: 'AGENT_ASSIGNMENT_PENDING',
      appointmentDate: { $gte: todayIst },
      $or: [{ acceptanceDeadline: { $gt: new Date() } }, { acceptanceDeadline: null }],
      ...pendingFilter,
    })
      .sort({ appointmentDate: 1, appointmentSlot: 1 })
      .limit(20)
      .lean();

    const distanceKm = (booking: { collectionLocation?: { coordinates?: [number, number] } }) => {
      if (!agent.dispatchLocation?.coordinates || !booking.collectionLocation?.coordinates) return null;
      const [lng1, lat1] = agent.dispatchLocation.coordinates;
      const [lng2, lat2] = booking.collectionLocation.coordinates;
      const toRad = (value: number) => (value * Math.PI) / 180;
      const earthRadius = 6371;
      const dLat = toRad(lat2 - lat1);
      const dLng = toRad(lng2 - lng1);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
      return Math.round(earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
    };

    sendSuccess(req, res, offers.map((booking) => ({
      _id: booking._id,
      bookingNumber: booking.bookingNumber,
      collectionType: 'Home sample collection',
      locality: `${booking.city} · PIN ${booking.pincode}`,
      appointmentDate: booking.appointmentDate,
      appointmentSlot: booking.appointmentSlot,
      testsSummary: booking.testsSummary,
      laboratoryName: booking.laboratoryName,
      paymentStatus: booking.paymentStatus,
      distanceKm: distanceKm(booking),
      expiresAt: booking.acceptanceDeadline ?? null,
    })));
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/offers/:id/skip', async (req, res, next) => {
  try {
    sendSuccess(req, res, { skipped: true, offerId: req.params.id });
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/active-assignment', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const booking = await BookingModel.findOne({
      assignedAgentId: principal.agentId,
      status: {
        $in: [
          'AGENT_ASSIGNED',
          'AGENT_EN_ROUTE',
          'AGENT_ARRIVED',
          'PATIENT_VERIFIED',
          'SAMPLE_COLLECTED',
          'SAMPLE_IN_TRANSIT',
          'SAMPLE_RECEIVED',
        ],
      },
    }).sort({ updatedAt: -1 }).lean();
    sendSuccess(req, res, booking ?? null);
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/assignments/:id/accept', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const { pin } = z.object({ pin: z.string().regex(/^\d{4}$/).optional() }).parse(req.body);

    const agent = await CollectionAgentModel.findById(principal.agentId)
      .select('pincodes city availability activeAssignments')
      .lean();
    if (agent && agent.availability === 'OFFLINE') {
      throw new AppError('Switch your availability to ONLINE to accept tasks.', 409, 'AGENT_OFFLINE');
    }

    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const pendingBooking = await BookingModel.findById(req.params.id).session(session);
      if (!pendingBooking) throw new AppError('Assignment not found', 404, 'NOT_FOUND');
      if (pendingBooking.status !== 'AGENT_ASSIGNMENT_PENDING') {
        throw new AppError('Assignment no longer available for acceptance', 409, 'NOT_PENDING');
      }

      // Check offer validity (not expired, not already assigned)
      const offerCheck = await isOfferValid(pendingBooking._id, principal.agentId);
      if (!offerCheck.valid) {
        throw new AppError(offerCheck.reason || 'Offer no longer valid', 409, 'OFFER_INVALID');
      }

      if (agent) {
        const pincodeAllowed =
          agent.pincodes.length === 0 || agent.pincodes.includes(pendingBooking.pincode);
        const cityAllowed = agent.city.toLowerCase() === pendingBooking.city.toLowerCase();
        if (!pincodeAllowed && !cityAllowed) {
          throw new AppError(
            'This assignment is outside your approved service PIN codes.',
            403,
            'OUTSIDE_SERVICE_AREA',
          );
        }
      }

      // If customer has PIN configured, verify it now (atomic with acceptance)
      let pinVerified = false;
      if (pendingBooking.customerId && pin) {
        const customer = await CustomerAccountModel.findById(pendingBooking.customerId)
          .select('+collectionPinCiphertext +collectionPinVerifier')
          .session(session);

        if (customer?.collectionPinVerifier) {
          if (customer.pinLockedUntil && customer.pinLockedUntil > new Date()) {
            throw new AppError('Customer verification is temporarily locked due to repeated failed attempts.', 429, 'PIN_LOCKED');
          }

          if (collectionPinVerifier(pin) !== customer.collectionPinVerifier) {
            const failedAttempts = (customer.pinFailedAttempts ?? 0) + 1;
            const lockThreshold = 5;
            const lockedUntil = failedAttempts >= lockThreshold
              ? new Date(Date.now() + 5 * 60 * 1000)
              : undefined;

            await CustomerAccountModel.findByIdAndUpdate(customer._id, {
              $set: { pinFailedAttempts: failedAttempts, pinLockedUntil: lockedUntil },
            }, { session });

            await session.commitTransaction();
            await session.endSession();

            await recordAuditLog(req, {
              action: 'COLLECTION_PIN_VERIFY_FAILED',
              resourceType: 'Booking',
              resourceId: String(pendingBooking._id),
              summary: `Incorrect collection verification PIN entered during acceptance (attempt ${failedAttempts})`,
              result: 'DENIED',
            });
            throw new AppError('The collection verification PIN is incorrect.', 401, 'INVALID_COLLECTION_PIN');
          }

          // Successful verification
          await CustomerAccountModel.findByIdAndUpdate(customer._id, {
            $set: { pinFailedAttempts: 0, pinLockedUntil: null },
          }, { session });
          pinVerified = true;
        }
      }

      // Atomic assignment
      pendingBooking.assignedAgentId = new mongoose.Types.ObjectId(principal.agentId);
      pendingBooking.assignedAgentName = principal.fullName;
      pendingBooking.status = 'AGENT_ASSIGNED';
      pendingBooking.statusHistory.push({
        from: 'AGENT_ASSIGNMENT_PENDING',
        to: 'AGENT_ASSIGNED',
        actorId: principal.userId,
        actorRole: 'COLLECTION_AGENT',
        reason: pinVerified ? 'Accepted by collection partner with PIN verification' : 'Accepted by collection partner',
        timestamp: new Date(),
      });

      if (pinVerified) {
        pendingBooking.status = 'PATIENT_VERIFIED';
        pendingBooking.statusHistory.push({
          from: 'AGENT_ASSIGNED',
          to: 'PATIENT_VERIFIED',
          actorId: principal.userId,
          actorRole: 'COLLECTION_AGENT',
          reason: 'Permanent collection verification PIN confirmed',
          timestamp: new Date(),
        });
        pendingBooking.pinVerifiedAt = new Date();
        pendingBooking.pinVerifiedByAgentId = new mongoose.Types.ObjectId(principal.agentId);
      }

      await pendingBooking.save({ session });

      await CollectionAgentModel.findByIdAndUpdate(
        principal.agentId,
        { $inc: { activeAssignments: 1 } },
        { session }
      );

      // Reserve earnings record (idempotent)
      await generateEarningForBooking({ bookingId: pendingBooking._id, agentId: principal.agentId });

      await session.commitTransaction();
      await session.endSession();

      await recordAuditLog(req, {
        action: 'AGENT_ACCEPT_ASSIGNMENT',
        resourceType: 'Booking',
        resourceId: String(pendingBooking._id),
        summary: `${principal.fullName} accepted ${pendingBooking.bookingNumber}${pinVerified ? ' with PIN verification' : ''}`,
      });

      emitSyncEvent('booking:updated', {
        bookingNumber: pendingBooking.bookingNumber,
        status: pendingBooking.status,
        pinVerified
      });

      sendSuccess(req, res, { ...pendingBooking.toObject(), pinVerified });
    } catch (err) {
      await session.abortTransaction();
      await session.endSession();
      throw err;
    }
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/assignments/:id/decline', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const { reason } = z.object({ reason: z.string().trim().min(3).max(500) }).parse(req.body);
    const updated = await BookingModel.findOneAndUpdate(
      { _id: req.params.id, status: 'AGENT_ASSIGNMENT_PENDING' },
      {
        $set: {
          status: 'ASSIGNMENT_FAILED',
          rejectionReason: reason,
          acceptanceStatus: 'REJECTED',
        },
        $push: {
          statusHistory: {
            from: 'AGENT_ASSIGNMENT_PENDING',
            to: 'ASSIGNMENT_FAILED',
            actorId: principal.userId,
            actorRole: 'COLLECTION_AGENT',
            reason,
            timestamp: new Date(),
          },
        },
      },
      { new: true },
    );
    if (!updated) {
      throw new AppError('Assignment is no longer available', 409, 'ASSIGNMENT_UNAVAILABLE');
    }
    await recordAuditLog(req, {
      action: 'AGENT_DECLINE_ASSIGNMENT',
      resourceType: 'Booking',
      resourceId: String(updated._id),
      summary: `${principal.fullName} declined ${updated.bookingNumber}`,
    });
    emitSyncEvent('booking:updated', { bookingNumber: updated.bookingNumber, status: updated.status });
    sendSuccess(req, res, updated);
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/assignments/:id/verify-pin', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const { pin } = z.object({ pin: z.string().regex(/^\d{4}$/) }).parse(req.body);
    const booking = await BookingModel.findById(req.params.id);
    if (!booking) throw new AppError('Assignment not found', 404, 'NOT_FOUND');
    const isOwner =
      (booking.assignedAgentId && String(booking.assignedAgentId) === principal.agentId) ||
      booking.assignedAgentName === principal.fullName;
    if (!isOwner) {
      throw new AppError('This assignment is not assigned to you.', 403, 'NOT_ASSIGNED_TO_AGENT');
    }
    if (booking.status !== 'AGENT_ARRIVED') {
      throw new AppError('PIN verification is allowed only after arrival.', 409, 'INVALID_STAGE');
    }
    if (!booking.customerId) {
      throw new AppError('Customer verification cannot be completed for this booking.', 422, 'CUSTOMER_NOT_FOUND');
    }
    const customer = await CustomerAccountModel.findById(booking.customerId).select(
      '+collectionPinCiphertext +collectionPinVerifier',
    );
    if (!customer?.collectionPinVerifier) {
      throw new AppError('Customer verification PIN is not configured.', 409, 'PIN_NOT_CONFIGURED');
    }
    if (customer.pinLockedUntil && customer.pinLockedUntil > new Date()) {
      throw new AppError(
        'Customer verification is temporarily locked due to repeated failed attempts. Please try again later or contact support.',
        429,
        'PIN_LOCKED',
      );
    }
    if (collectionPinVerifier(pin) !== customer.collectionPinVerifier) {
      const failedAttempts = (customer.pinFailedAttempts ?? 0) + 1;
      const lockThreshold = 5;
      const lockedUntil =
        failedAttempts >= lockThreshold
          ? new Date(Date.now() + 5 * 60 * 1000)
          : undefined;
      await CustomerAccountModel.findByIdAndUpdate(customer._id, {
        $set: {
          pinFailedAttempts: failedAttempts,
          pinLockedUntil: lockedUntil,
        },
      });
      await recordAuditLog(req, {
        action: 'COLLECTION_PIN_VERIFY_FAILED',
        resourceType: 'Booking',
        resourceId: String(booking._id),
        summary: `Incorrect collection verification PIN entered (attempt ${failedAttempts})`,
        result: 'DENIED',
      });
      throw new AppError('The collection verification PIN is incorrect.', 401, 'INVALID_COLLECTION_PIN');
    }

    // Successful verification resets attempts.
    await CustomerAccountModel.findByIdAndUpdate(customer._id, {
      $set: { pinFailedAttempts: 0, pinLockedUntil: null },
    });

    booking.status = 'PATIENT_VERIFIED';
    booking.statusHistory.push({
      from: 'AGENT_ARRIVED',
      to: 'PATIENT_VERIFIED',
      actorId: principal.userId,
      actorRole: 'COLLECTION_AGENT',
      reason: 'Permanent collection verification PIN confirmed',
      timestamp: new Date(),
    });
    booking.pinVerifiedAt = new Date();
    booking.pinVerifiedByAgentId = booking.assignedAgentId;
    await booking.save();
    await recordAuditLog(req, {
      action: 'COLLECTION_PIN_VERIFY_SUCCESS',
      resourceType: 'Booking',
      resourceId: String(booking._id),
      summary: 'Collection verification PIN confirmed',
    });
    emitSyncEvent('booking:updated', { bookingNumber: booking.bookingNumber, status: booking.status });
    sendSuccess(req, res, { verified: true, status: booking.status });
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/assignments/:id/status', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const { nextStatus, barcode, notes } = z
      .object({
        nextStatus: z.string().min(2),
        barcode: z.string().optional(),
        notes: z.string().optional(),
      })
      .parse(req.body);

    const booking = await BookingModel.findById(req.params.id);
    if (!booking) throw new AppError('Booking not found', 404, 'NOT_FOUND');

    const isOwner =
      (booking.assignedAgentId && String(booking.assignedAgentId) === principal.agentId) ||
      booking.assignedAgentName === principal.fullName;
    if (!isOwner) {
      throw new AppError(
        'You are not authorized to update an assignment belonging to another partner.',
        403,
        'NOT_ASSIGNED_TO_AGENT',
      );
    }

    if (!canTransitionBookingState(booking.status, nextStatus as BookingState)) {
      throw new AppError(
        `Invalid transition from ${booking.status} to ${nextStatus}`,
        400,
        'INVALID_TRANSITION',
      );
    }

    // Agents cannot mark lab-side transitions; only the laboratory may receive/accept.
    const agentForbidden = new Set([
      'SAMPLE_RECEIVED',
      'SAMPLE_ACCEPTED',
      'PROCESSING',
      'REPORT_UNDER_REVIEW',
      'REPORT_APPROVED',
      'REPORT_PUBLISHED',
      'COMPLETED',
    ]);
    if (agentForbidden.has(nextStatus)) {
      throw new AppError(
        'Only the receiving laboratory can confirm sample receipt and acceptance.',
        409,
        'AGENT_CANNOT_CONFIRM_LAB_RECEIPT',
      );
    }

    const prev = booking.status;
    booking.status = nextStatus as BookingState;
    booking.statusHistory.push({
      from: prev,
      to: nextStatus,
      actorId: principal.userId,
      actorRole: 'COLLECTION_AGENT',
      reason: notes ?? `Updated by ${principal.fullName}`,
      timestamp: new Date(),
    });
    await booking.save();

    if (nextStatus === 'SAMPLE_COLLECTED') {
      const sampleCode = barcode?.trim() || `SMP-${Date.now().toString().slice(-6)}`;
      await SampleModel.findOneAndUpdate(
        { bookingId: booking._id },
        {
          sampleCode,
          bookingId: booking._id,
          bookingNumber: booking.bookingNumber,
          sampleType: 'Venous Blood / Specimen',
          laboratoryName: booking.laboratoryName,
          currentCustodyHolder: principal.fullName,
          status: 'COLLECTED',
          $push: {
            custodyEvents: {
              eventType: 'COLLECTED',
              actorName: principal.fullName,
              actorRole: 'COLLECTION_AGENT',
              notes: notes ?? 'Patient identity verified and sample sealed',
              timestamp: new Date(),
            },
          },
        },
        { upsert: true },
      );
    } else if (nextStatus === 'SAMPLE_IN_TRANSIT') {
      await SampleModel.findOneAndUpdate(
        { bookingId: booking._id },
        {
          status: 'IN_TRANSIT',
          currentCustodyHolder: principal.fullName,
          $push: {
            custodyEvents: {
              eventType: nextStatus,
              actorName: principal.fullName,
              actorRole: 'COLLECTION_AGENT',
              notes,
              timestamp: new Date(),
            },
          },
        },
      );
    }

    if (['AGENT_EN_ROUTE', 'SAMPLE_COLLECTED', 'SAMPLE_RECEIVED', 'COLLECTION_FAILED'].includes(nextStatus)) {
      if (booking.customerId) {
        const custUser = await UserModel.findOne({ customerAccountId: booking.customerId })
          .select('_id')
          .lean();
        await dispatchNotification({
          recipientUserId: custUser?._id,
          recipientPortalScope: 'customer',
          type: `COLLECTION_${nextStatus}`,
          title: `Booking #${booking.bookingNumber} Update`,
          message: `Collection status updated to ${nextStatus.replace(/_/g, ' ')}.`,
          entityType: 'Booking',
          entityId: String(booking._id),
          channels: ['IN_APP', 'SMS'],
        });
      }
      if (nextStatus === 'SAMPLE_RECEIVED') {
        await dispatchNotification({
          recipientPortalScope: 'laboratory',
          type: 'SAMPLE_DELIVERED_TO_LAB',
          title: `Sample Delivered (#${booking.bookingNumber})`,
          message: `Collected specimen handed over to ${booking.laboratoryName} by ${principal.fullName}.`,
          entityType: 'Booking',
          entityId: String(booking._id),
        });
      }
    }

    emitSyncEvent('booking:updated', { bookingNumber: booking.bookingNumber, status: booking.status });
    sendSuccess(req, res, booking);
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/support/tickets', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const tickets = await SupportTicketModel.find({
      $or: [{ requesterUserId: principal.userId }, { requesterRole: 'COLLECTION_AGENT', subject: { $regex: principal.fullName, $options: 'i' } }],
    })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();
    sendSuccess(req, res, tickets);
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/support/tickets', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const body = z.object({
      category: z.string().min(2).max(80),
      subject: z.string().trim().min(3).max(160),
      description: z.string().trim().min(10).max(2000),
      bookingReference: z.string().trim().optional(),
      priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
    }).parse(req.body);

    const created = await SupportTicketModel.create({
      ticketNumber: `CAT-${Date.now().toString().slice(-8)}`,
      customerName: principal.fullName,
      bookingNumber: body.bookingReference,
      requesterUserId: principal.userId,
      requesterRole: 'COLLECTION_AGENT',
      requesterName: principal.fullName,
      category: body.category,
      subject: body.subject,
      description: body.description,
      bookingReference: body.bookingReference,
      priority: body.priority,
      status: 'OPEN',
    });
    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/area-requests', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const body = z
      .object({
        state: z.string().default('Gujarat'),
        city: z.string().default(principal.city),
        currentArea: z.string().min(2),
        requestedArea: z.string().min(2),
        requestedPincodes: z.array(z.string()).min(1),
        reason: z.string().min(3),
      })
      .parse(req.body);

    const created = await PhleboAreaRequestModel.create({
      ...body,
      requestCode: `PAR-${Date.now().toString().slice(-6)}`,
      phlebotomistName: principal.fullName,
      status: 'PENDING',
    });
    sendSuccess(req, res, created, 201);
  } catch (err) {
    next(err);
  }
});

agentRouter.patch('/availability', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const { availability } = z
      .object({ availability: z.enum(['ONLINE', 'OFFLINE', 'BUSY']) })
      .parse(req.body);

    if (availability === 'OFFLINE') {
      const activeAssignment = await BookingModel.findOne({
        assignedAgentId: principal.agentId,
        status: {
          $in: [
            'AGENT_ASSIGNED',
            'AGENT_EN_ROUTE',
            'AGENT_ARRIVED',
            'PATIENT_VERIFIED',
            'SAMPLE_COLLECTED',
            'SAMPLE_IN_TRANSIT',
          ],
        },
      })
        .select('bookingNumber status')
        .lean();
      if (activeAssignment) {
        throw new AppError(
          `Cannot go offline while assignment ${activeAssignment.bookingNumber} is active. Complete, cancel, or contact support.`,
          409,
          'ACTIVE_ASSIGNMENT_BLOCKS_OFFLINE',
        );
      }
    }

    const update: Record<string, unknown> = { availability };
    if (availability === 'ONLINE') {
      update.currentDutyStartedAt = new Date();
    } else if (availability === 'OFFLINE') {
      update.currentDutyStartedAt = null;
    }
    update.lastSeenAt = new Date();

    const updated = await CollectionAgentModel.findByIdAndUpdate(
      principal.agentId,
      { $set: update },
      { new: true },
    ).lean();

    sendSuccess(req, res, {
      availability: updated?.availability ?? availability,
      currentDutyStartedAt: updated?.currentDutyStartedAt ?? null,
    });
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/samples', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const bookings = await BookingModel.find({
      $or: [{ assignedAgentId: principal.agentId }, { assignedAgentName: principal.fullName }],
    })
      .select('bookingNumber laboratoryName city pincode appointmentDate status')
      .lean();

    const bookingNumbers = bookings.map((b) => b.bookingNumber);
    const samples = await SampleModel.find({ bookingNumber: { $in: bookingNumbers } })
      .sort({ updatedAt: -1 })
      .lean();

    const bookingMap = new Map(bookings.map((b) => [b.bookingNumber, b]));
    const enriched = samples.map((s) => ({
      ...s,
      laboratoryName: bookingMap.get(s.bookingNumber)?.laboratoryName ?? 'Partner Laboratory',
      bookingStatus: bookingMap.get(s.bookingNumber)?.status ?? 'SAMPLE_COLLECTED',
    }));

    sendSuccess(req, res, enriched);
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/assignments/:id/collect', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const { id } = req.params;
    const body = z
      .object({
        containerType: z.string().min(1).max(80),
        fastingConfirmed: z.boolean(),
        quantityMl: z.number().min(0).max(5000),
        notes: z.string().max(500).optional(),
      })
      .parse(req.body);

    const booking = await BookingModel.findById(id);
    if (!booking) throw new AppError('Assignment not found', 404, 'NOT_FOUND');
    if (
      booking.assignedAgentId?.toString() !== principal.agentId &&
      booking.assignedAgentName !== principal.fullName
    ) {
      throw new AppError('Not assigned to this agent', 403, 'FORBIDDEN');
    }

    if (booking.status !== 'PATIENT_VERIFIED' && booking.status !== 'SAMPLE_COLLECTED') {
      throw new AppError(
        'Patient verification is required before collection can be recorded',
        409,
        'PATIENT_VERIFICATION_REQUIRED',
      );
    }

    await SampleModel.findOneAndUpdate(
      { bookingId: booking._id },
      {
        containerType: body.containerType,
        fastingConfirmed: body.fastingConfirmed,
        quantityMl: body.quantityMl,
        collectedByName: principal.fullName,
        collectedByAgentId: principal.agentId,
        status: 'COLLECTED',
        collectedAt: new Date(),
        currentCustodyHolder: principal.fullName,
        $push: {
          custodyEvents: {
            eventType: 'SAMPLE_COLLECTED',
            actorName: principal.fullName,
            actorRole: 'COLLECTION_AGENT',
            notes: body.notes,
            timestamp: new Date(),
          },
        },
      },
      { upsert: true, new: true },
    );

    if (booking.status !== 'SAMPLE_COLLECTED') {
      booking.status = 'SAMPLE_COLLECTED';
      booking.statusHistory.push({
        from: 'PATIENT_VERIFIED',
        to: 'SAMPLE_COLLECTED',
        actorId: principal.userId,
        actorName: principal.fullName,
        actorRole: 'COLLECTION_AGENT',
        timestamp: new Date(),
      });
      await booking.save();
      emitSyncEvent('booking:updated', { bookingNumber: booking.bookingNumber });
    }

    sendSuccess(req, res, { collected: true });
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/heartbeat', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const body = z
      .object({
        lat: z.number().min(-90).max(90).optional(),
        lng: z.number().min(-180).max(180).optional(),
        accuracyMeters: z.number().min(0).optional(),
      })
      .parse(req.body);
    const $set: Record<string, unknown> = {
      'lastLocation.updatedAt': new Date(),
    };
    if (typeof body.lat === 'number' && typeof body.lng === 'number') {
      $set.lastLocation = {
        lat: body.lat,
        lng: body.lng,
        accuracyMeters: body.accuracyMeters,
        updatedAt: new Date(),
      };
      $set.dispatchLocation = {
        type: 'Point',
        coordinates: [body.lng, body.lat],
        updatedAt: new Date(),
      };
    }
    await CollectionAgentModel.findByIdAndUpdate(principal.agentId, { $set });
    sendSuccess(req, res, { heartbeatAt: new Date().toISOString() });
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/performance', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const [owned, samples] = await Promise.all([
      BookingModel.find({
        $or: [{ assignedAgentId: principal.agentId }, { assignedAgentName: principal.fullName }],
      }).lean(),
      SampleModel.find({ collectedByAgentId: principal.agentId }).lean(),
    ]);
    const completedStatuses = new Set([
      'SAMPLE_COLLECTED',
      'SAMPLE_IN_TRANSIT',
      'SAMPLE_RECEIVED',
      'SAMPLE_ACCEPTED',
      'PROCESSING',
      'REPORT_PUBLISHED',
      'COMPLETED',
    ]);
    const accepted = owned.filter((booking) =>
      !['AGENT_ASSIGNMENT_PENDING', 'ASSIGNMENT_FAILED', 'CANCELLED'].includes(booking.status),
    );
    const completed = owned.filter((booking) => completedStatuses.has(booking.status));
    const rejected = samples.filter((sample) => sample.status === 'REJECTED').length;
    sendSuccess(req, res, {
      timezone: 'Asia/Kolkata',
      metrics: {
        totalAssignments: owned.length,
        acceptedAssignments: accepted.length,
        completedCollections: completed.length,
        completionRate:
          accepted.length > 0 ? Math.round((completed.length / accepted.length) * 100) : null,
        acceptanceRate:
          owned.length > 0 ? Math.round((accepted.length / owned.length) * 100) : null,
        onTimeArrivalRate: null,
        averageCollectionDurationMinutes: null,
        sampleHandoverCompliance: null,
        sampleRejectionRate:
          samples.length > 0 ? Math.round((rejected / samples.length) * 100) : null,
        recollectionCount: owned.filter((booking) => booking.status === 'RECOLLECTION_REQUIRED').length,
        verifiedRatings: null,
        totalDistanceKm: null,
      },
      outcomes: {
        completed: completed.length,
        pending: accepted.filter((booking) => !completedStatuses.has(booking.status)).length,
        failed: owned.filter((booking) => ['COLLECTION_FAILED', 'ASSIGNMENT_FAILED'].includes(booking.status)).length,
        cancelled: owned.filter((booking) => booking.status === 'CANCELLED').length,
      },
      samples: {
        collected: samples.filter((sample) => sample.status === 'COLLECTED').length,
        inTransit: samples.filter((sample) => sample.status === 'IN_TRANSIT').length,
        accepted: samples.filter((sample) => sample.status === 'ACCEPTED').length,
        rejected,
      },
    });
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/history', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const from = typeof req.query.from === 'string' ? req.query.from : '';
    const to = typeof req.query.to === 'string' ? req.query.to : '';
    const filter: Record<string, unknown> = {
      $or: [{ assignedAgentId: principal.agentId }, { assignedAgentName: principal.fullName }],
      status: {
        $in: [
          'SAMPLE_COLLECTED',
          'SAMPLE_IN_TRANSIT',
          'SAMPLE_RECEIVED',
          'SAMPLE_ACCEPTED',
          'PROCESSING',
          'REPORT_PUBLISHED',
          'COMPLETED',
          'CANCELLED',
          'COLLECTION_FAILED',
          'ASSIGNMENT_FAILED',
          'RECOLLECTION_REQUIRED',
        ],
      },
    };
    if (status) filter.status = status;
    if (q) {
      filter.$and = [
        {
          $or: [
            { bookingNumber: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
            { patientName: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
          ],
        },
      ];
    }
    if (from || to) {
      filter.appointmentDate = {};
      if (from) (filter.appointmentDate as Record<string, string>).$gte = from;
      if (to) (filter.appointmentDate as Record<string, string>).$lte = to;
    }
    const [items, total] = await Promise.all([
      BookingModel.find(filter).sort({ appointmentDate: -1, updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      BookingModel.countDocuments(filter),
    ]);
    sendSuccess(req, res, { items, page, limit, total, pages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/earnings', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const overview = await getEarningsOverview(principal.agentId);
    sendSuccess(req, res, {
      integrationStatus: 'ACTIVE',
      summary: {
        todayPaise: overview.today.totalPaise,
        weekPaise: overview.week.totalPaise,
        monthPaise: overview.month.totalPaise,
        pendingPaise: overview.pendingPaise,
        paidPaise: 0, // will be calculated from history
      },
      today: { totalPaise: overview.today.totalPaise, completedCount: overview.today.completedCount },
      week: { totalPaise: overview.week.totalPaise, completedCount: overview.week.completedCount },
      month: { totalPaise: overview.month.totalPaise, completedCount: overview.month.completedCount },
    });
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/earnings/daily', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const date = req.query.date ? new Date(req.query.date as string) : new Date();
    const summary = await getDailyEarningsSummary(principal.agentId, date);
    sendSuccess(req, res, summary);
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/earnings/weekly', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const date = req.query.date ? new Date(req.query.date as string) : new Date();
    const summary = await getWeeklyEarningsSummary(principal.agentId, date);
    sendSuccess(req, res, summary);
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/earnings/monthly', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const date = req.query.date ? new Date(req.query.date as string) : new Date();
    const summary = await getMonthlyEarningsSummary(principal.agentId, date);
    sendSuccess(req, res, summary);
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/earnings/payouts', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));
    const offset = Math.max(0, Number(req.query.offset ?? 0));
    const status = req.query.status as string | undefined;
    const history = await getPayoutHistory(principal.agentId, { limit, offset, status });
    sendSuccess(req, res, history);
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/earnings/export', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const startDate = req.query.startDate ? new Date(req.query.startDate as string) : undefined;
    const endDate = req.query.endDate ? new Date(req.query.endDate as string) : undefined;
    const includePending = req.query.includePending !== 'false';
    const csv = await generateEarningsCsv(principal.agentId, { startDate, endDate, includePending });
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="earnings-${new Date().toISOString().split('T')[0]}.csv"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/service-area', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const agent = await CollectionAgentModel.findById(principal.agentId).lean();
    const requests = await PhleboAreaRequestModel.find({ phlebotomistName: principal.fullName })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    sendSuccess(req, res, {
      country: 'India',
      state: agent?.state ?? 'Gujarat',
      city: agent?.city ?? principal.city,
      zone: agent?.zone ?? 'Satellite-Vastrapur',
      pincodes: agent?.pincodes ?? ['380015'],
      approvalStatus: agent?.approvalStatus ?? 'APPROVED',
      requests,
    });
  } catch (err) {
    next(err);
  }
});

agentRouter.get('/notifications', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const docs = await NotificationModel.find({
      $or: [
        { recipientUserId: new mongoose.Types.ObjectId(principal.userId) },
        { recipientPortalScope: 'agent' },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(60)
      .lean();

    const items = docs.map((n) => ({
      id: String(n._id),
      category: n.type,
      title: n.title,
      message: n.message,
      timestamp: n.createdAt,
      isRead: n.isRead,
      tab: (n.entityType === 'Booking' ? 'assignments' : 'updates') as 'assignments' | 'updates',
    }));

    sendSuccess(req, res, items);
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/notifications/:id/read', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const updated = await NotificationModel.findOneAndUpdate(
      {
        _id: req.params.id,
        $or: [
          { recipientUserId: new mongoose.Types.ObjectId(principal.userId) },
          { recipientPortalScope: 'agent' },
        ],
      },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true },
    );
    if (!updated) throw new AppError('Notification not found', 404, 'NOT_FOUND');
    sendSuccess(req, res, { isRead: true });
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/notifications/read-all', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    await NotificationModel.updateMany(
      {
        $or: [
          { recipientUserId: new mongoose.Types.ObjectId(principal.userId) },
          { recipientPortalScope: 'agent' },
        ],
        isRead: false,
      },
      { $set: { isRead: true, readAt: new Date() } },
    );
    sendSuccess(req, res, { ok: true });
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/routing/route', async (req, res, next) => {
  try {
    const { from, to } = z
      .object({
        from: z.object({ lat: z.number(), lng: z.number() }),
        to: z.object({ lat: z.number(), lng: z.number() }),
      })
      .parse(req.body);
    const route = await getDrivingRoute(from, to);
    sendSuccess(req, res, route);
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/location', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const { lat, lng, accuracyMeters, bookingNumber } = z
      .object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        accuracyMeters: z.number().optional(),
        bookingNumber: z.string().optional(),
      })
      .parse(req.body);

    const updatedAt = new Date().toISOString();
    await CollectionAgentModel.findByIdAndUpdate(principal.agentId, {
      $set: {
        lastLocation: {
          lat,
          lng,
          accuracyMeters: accuracyMeters ?? undefined,
          bookingNumber: bookingNumber ?? undefined,
          updatedAt: new Date(updatedAt),
        },
        dispatchLocation: {
          type: 'Point',
          coordinates: [lng, lat],
          updatedAt: new Date(updatedAt),
        },
      },
    }).catch(() => null);

    emitSyncEvent(
      'location:updated',
      {
        agentId: principal.agentId,
        agentName: principal.fullName,
        bookingNumber: bookingNumber ?? null,
        lat,
        lng,
        accuracyMeters: accuracyMeters ?? null,
        updatedAt,
      },
      { portalScope: 'admin' },
    );

    sendSuccess(req, res, { lat, lng, updatedAt });
  } catch (err) {
    next(err);
  }
});
