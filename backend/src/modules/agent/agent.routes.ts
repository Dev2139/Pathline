import { Router, type NextFunction, type Request, type Response, type Router as RouterType } from 'express';
import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { canTransitionBookingState, type BookingState } from '@pathline/shared-types';
import { env } from '../../config/env.js';
import { UserModel } from '../../models/User.js';
import { CollectionAgentModel } from '../../models/Partner.js';
import { CollectionPartnerApplicationModel } from '../../models/CollectionOnboarding.js';
import { BookingModel, SampleModel } from '../../models/Operations.js';
import { PhleboAreaRequestModel } from '../../models/ControlTower.js';
import { SupportTicketModel } from '../../models/Finance.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';
import { emitSyncEvent } from '../../sockets/realtime.js';

import { extractBearerOrCookieToken, recordAuditLog } from '../../middleware/auth.js';
import { createAuthenticatedSession, normalizePhoneInput } from '../../services/identityService.js';
import { dispatchNotification } from '../../services/notificationService.js';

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
        };
      });

    sendSuccess(req, res, sanitized);
  } catch (err) {
    next(err);
  }
});

agentRouter.post('/assignments/:id/accept', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const agent = await CollectionAgentModel.findById(principal.agentId)
      .select('pincodes city availability')
      .lean();
    if (agent && agent.availability === 'OFFLINE') {
      throw new AppError('Switch your availability to ONLINE to accept tasks.', 409, 'AGENT_OFFLINE');
    }

    const pendingBooking = await BookingModel.findById(req.params.id).lean();
    if (!pendingBooking) throw new AppError('Assignment not found', 404, 'NOT_FOUND');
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

    const updated = await BookingModel.findOneAndUpdate(
      { _id: req.params.id, status: 'AGENT_ASSIGNMENT_PENDING' },
      {
        $set: {
          assignedAgentId: principal.agentId,
          assignedAgentName: principal.fullName,
          status: 'AGENT_ASSIGNED',
        },
        $push: {
          statusHistory: {
            from: 'AGENT_ASSIGNMENT_PENDING',
            to: 'AGENT_ASSIGNED',
            actorId: principal.userId,
            actorRole: 'COLLECTION_AGENT',
            reason: 'Accepted by collection partner',
            timestamp: new Date(),
          },
        },
      },
      { new: true },
    );
    if (!updated) {
      throw new AppError('Assignment already claimed or unavailable', 409, 'ALREADY_ASSIGNED');
    }
    await CollectionAgentModel.findByIdAndUpdate(principal.agentId, { $inc: { activeAssignments: 1 } });
    await recordAuditLog(req, {
      action: 'AGENT_ACCEPT_ASSIGNMENT',
      resourceType: 'Booking',
      resourceId: String(updated._id),
      summary: `${principal.fullName} accepted ${updated.bookingNumber}`,
    });
    emitSyncEvent('booking:updated', { bookingNumber: updated.bookingNumber, status: updated.status });
    sendSuccess(req, res, updated);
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
    } else if (nextStatus === 'SAMPLE_IN_TRANSIT' || nextStatus === 'SAMPLE_RECEIVED') {
      await SampleModel.findOneAndUpdate(
        { bookingId: booking._id },
        {
          status: nextStatus === 'SAMPLE_IN_TRANSIT' ? 'IN_TRANSIT' : 'RECEIVED',
          currentCustodyHolder:
            nextStatus === 'SAMPLE_RECEIVED' ? booking.laboratoryName : principal.fullName,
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

    const updated = await CollectionAgentModel.findByIdAndUpdate(
      principal.agentId,
      { $set: { availability } },
      { new: true },
    ).lean();

    sendSuccess(req, res, { availability: updated?.availability ?? availability });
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

agentRouter.get('/earnings', async (req, res, next) => {
  try {
    sendSuccess(req, res, {
      integrationStatus: 'UNAVAILABLE',
      integrationReason: 'No collection-agent compensation ledger is configured.',
      summary: {
        todayPaise: null,
        weekPaise: null,
        monthPaise: null,
        pendingPaise: null,
        paidPaise: null,
      },
      history: [],
    });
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
    const todayIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const [offers, recentBookings] = await Promise.all([
      BookingModel.find({
        status: 'AGENT_ASSIGNMENT_PENDING',
        city: principal.city,
        appointmentDate: { $gte: todayIst },
      })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      BookingModel.find({
        $or: [{ assignedAgentId: principal.agentId }, { assignedAgentName: principal.fullName }],
      })
        .sort({ updatedAt: -1 })
        .limit(5)
        .lean(),
    ]);

    const items = [
      ...offers.map((o) => ({
        id: `offer-${String(o._id)}`,
        category: 'New Assignment',
        title: `New offer in ${o.city} (${o.pincode})`,
        message: `Home Sample Collection • ${o.appointmentDate} ${o.appointmentSlot}`,
        timestamp: (o as { createdAt?: Date }).createdAt ?? new Date(),
        tab: 'assignments' as const,
      })),
      ...recentBookings.map((b) => ({
        id: `booking-${String(b._id)}`,
        category: 'Assignment Update',
        title: `Booking #${b.bookingNumber}`,
        message: `Status: ${b.status.replace(/_/g, ' ')} • ${b.laboratoryName}`,
        timestamp: (b as { updatedAt?: Date }).updatedAt ?? new Date(),
        tab: 'assignments' as const,
      })),
    ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    sendSuccess(req, res, items);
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
