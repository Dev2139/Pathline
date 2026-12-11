import { Router, type Router as RouterType } from 'express';
import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { canTransitionBookingState, type BookingState } from '@pathline/shared-types';
import { env } from '../../config/env.js';
import { UserModel } from '../../models/User.js';
import { CollectionAgentModel } from '../../models/Partner.js';
import { BookingModel, SampleModel } from '../../models/Operations.js';
import { PhleboAreaRequestModel } from '../../models/ControlTower.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendSuccess } from '../../utils/response.js';
import { emitSyncEvent } from '../../sockets/realtime.js';

export const agentRouter: RouterType = Router();

interface AgentTokenPayload {
  userId: string;
  email: string;
  fullName: string;
  portalScope: 'agent';
  agentId: string;
  city: string;
}

function authenticateAgent(
  req: Parameters<RouterType['use']>[0] extends (req: infer R, ...args: never[]) => unknown ? R : never,
  _res: unknown,
  next: (err?: unknown) => void,
) {
  const authHeader = req.header('Authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!token) {
    next(new AppError('Agent authentication required', 401, 'UNAUTHORIZED'));
    return;
  }
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      audience: 'agent',
    }) as AgentTokenPayload;
    (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal = decoded;
    next();
  } catch {
    next(new AppError('Invalid or expired agent session', 401, 'INVALID_TOKEN'));
  }
}

agentRouter.post('/auth/login', async (req, res, next) => {
  try {
    const { email, password } = z
      .object({ email: z.string().email(), password: z.string().min(6) })
      .parse(req.body);

    const user = await UserModel.findOne({ email: email.toLowerCase(), portalScope: 'agent' });
    if (!user || user.status !== 'ACTIVE') {
      throw new AppError('Invalid collection partner credentials', 401, 'INVALID_CREDENTIALS');
    }
    const ok = await argon2.verify(user.passwordHash, password);
    if (!ok) {
      throw new AppError('Invalid collection partner credentials', 401, 'INVALID_CREDENTIALS');
    }

    const agent = await CollectionAgentModel.findOne({ phone: user.phone ?? '9876500002' });
    const accessToken = jwt.sign(
      {
        userId: String(user._id),
        email: user.email,
        fullName: user.fullName,
        portalScope: 'agent',
        agentId: agent ? String(agent._id) : String(user._id),
        city: agent?.city ?? 'Ahmedabad',
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '12h', audience: 'agent' },
    );

    sendSuccess(req, res, {
      accessToken,
      agent: {
        id: agent ? String(agent._id) : String(user._id),
        fullName: user.fullName,
        email: user.email,
        city: agent?.city ?? 'Ahmedabad',
        zone: agent?.zone ?? 'Satellite-Vastrapur',
        agentType: agent?.agentType ?? 'PHLEBOTOMIST',
        qualification: agent?.qualification ?? 'Certified Phlebotomist',
        availability: agent?.availability ?? 'ONLINE',
      },
    });
  } catch (err) {
    next(err);
  }
});

agentRouter.use(authenticateAgent as never);

agentRouter.get('/assignments', async (req, res, next) => {
  try {
    const principal = (req as unknown as { agentPrincipal: AgentTokenPayload }).agentPrincipal;
    const bookings = await BookingModel.find({
      $or: [
        { assignedAgentId: principal.agentId },
        { assignedAgentName: principal.fullName },
        { status: 'AGENT_ASSIGNMENT_PENDING', city: principal.city },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    // Hide full address & patient name before assignment acceptance
    const sanitized = bookings.map((b) => {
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
        payoutPaise: 8000,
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
            reason: 'Accepted by phlebotomist',
            timestamp: new Date(),
          },
        },
      },
      { new: true },
    );
    if (!updated) {
      throw new AppError('Assignment already claimed or unavailable', 409, 'ALREADY_ASSIGNED');
    }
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

    emitSyncEvent('booking:updated', { bookingNumber: booking.bookingNumber, status: booking.status });
    sendSuccess(req, res, booking);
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
