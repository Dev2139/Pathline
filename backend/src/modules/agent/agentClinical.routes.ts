import {transition} from '../../services/bookingLifecycle.js';
import { dropBinding } from '../../services/sms/dropContext.js';
import { Router, type Router as RouterType } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import {
  DOORSTEP_PAYMENT_MODES,
  SPECIMEN_CONDITIONS,
  type BookingState,
} from '@pathline/shared-types';
import { BookingModel, SampleModel } from '../../models/Operations.js';
import { CollectionAgentModel } from '../../models/Partner.js';
import { CustomerPaymentModel } from '../../models/CustomerBooking.js';
import { UserModel } from '../../models/User.js';
import { AppError } from '../../middleware/errorHandler.js';
import { recordAuditLog } from '../../middleware/auth.js';
import { dispatchNotification } from '../../services/notificationService.js';
import { sendSuccess } from '../../utils/response.js';
import { emitSyncEvent } from '../../sockets/realtime.js';
import { getAgentPrincipal } from './agentAuthContext.js';

export const agentClinicalRouter: RouterType = Router();

const collectPaymentSchema = z.object({
  mode: z.enum(DOORSTEP_PAYMENT_MODES),
  transactionRef: z.string().trim().max(120).optional(),
  amountPaise: z.number().int().positive(),
  notes: z.string().trim().max(300).optional(),
});

const collectSampleSchema = z.object({
  containerType: z.string().trim().min(1).max(80),
  fastingConfirmed: z.boolean(),
  quantityMl: z.number().min(0.5).max(5000),
  barcode: z.string().trim().min(3).max(80).optional(),
  condition: z.enum(SPECIMEN_CONDITIONS).default('GOOD'),
  notes: z.string().trim().max(500).optional(),
  startTransit: z.boolean().optional(),
});

const labHandoverSchema = z.object({
  verificationMethod: z.enum(['OTP', 'MANUAL_PHOTO']).default('OTP'),
  receiverName: z.string().trim().min(2).max(120),
  receiverStaffId: z.string().trim().max(60).optional(),
  receiverMobile: z.string().trim().max(24).optional(),
  receiverPhotoDataUrl: z
    .string()
    .max(1_500_000)
    .regex(
      /^(?:https?:\/\/.+|data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+)$/,
      'Invalid receiver photo format',
    )
    .optional(),
  sealIntact: z.literal(true),
  coldChainConfirmed: z.boolean(),
  specimenCondition: z.enum(SPECIMEN_CONDITIONS).default('GOOD'),
  signatureDataUrl: z
    .string()
    .max(250_000)
    .refine((v) => v.startsWith('data:image/'), 'Invalid signature format')
    .optional(),
  notes: z.string().trim().max(500).optional(),
});

agentClinicalRouter.post('/assignments/:id/collect-payment', async (req, res, next) => {
  try {
    const principal = getAgentPrincipal(req);
    const body = collectPaymentSchema.parse(req.body);

    if (body.mode === 'UPI' && (!body.transactionRef || body.transactionRef.length < 4)) {
      throw new AppError(
        'Enter a valid UPI transaction reference ID (at least 4 characters).',
        400,
        'UPI_REF_REQUIRED',
      );
    }

    const booking = await BookingModel.findById(req.params.id);
    if (!booking) throw new AppError('Assignment not found', 404, 'NOT_FOUND');
    if (String(booking.assignedAgentId ?? '') !== principal.agentId) {
      throw new AppError('Not assigned to this agent', 403, 'FORBIDDEN');
    }
    if (
      !['PATIENT_VERIFIED', 'SAMPLE_COLLECTED', 'SAMPLE_IN_TRANSIT'].includes(booking.status)
    ) {
      throw new AppError(
        'Doorstep payment capture is available after patient PIN verification.',
        409,
        'INVALID_STAGE',
      );
    }
    if (booking.paymentStatus === 'PAID') {
      throw new AppError('This booking is already paid.', 409, 'ALREADY_PAID');
    }
    if (body.amountPaise !== booking.totalPaise) {
      throw new AppError(
        `Collected amount must match payable total (${booking.totalPaise} paise).`,
        409,
        'AMOUNT_MISMATCH',
      );
    }

    const collectedAt = new Date();
    await mongoose.connection.transaction(async (session) => {
      booking.paymentStatus = 'PAID';
      booking.paymentCollectedByAgentId = new mongoose.Types.ObjectId(principal.agentId);
      booking.paymentCollectionMode = body.mode;
      booking.paymentCollectionRef = body.transactionRef?.trim() || `CASH-${booking.bookingNumber}`;
      booking.paymentCollectedAt = collectedAt;
      booking.statusHistory.push({
        from: booking.status,
        to: booking.status,
        actorId: principal.userId,
        actorName: principal.fullName,
        actorRole: 'COLLECTION_AGENT',
        reason: `Doorstep ${body.mode} payment collected${body.notes ? `: ${body.notes}` : ''}`,
        timestamp: collectedAt,
      });
      await booking.save({ session });

      await CustomerPaymentModel.updateMany(
        { bookingId: booking._id, status: { $in: ['PENDING', 'CREATED'] } },
        {
          $set: {
            status: 'SUCCEEDED',
            verifiedAt: collectedAt,
            ...(body.transactionRef ? { gatewayPaymentId: body.transactionRef.trim() } : {}),
          },
        },
        { session },
      );
    });

    await recordAuditLog(req, {
      action: 'AGENT_DOORSTEP_PAYMENT_COLLECTED',
      resourceType: 'Booking',
      resourceId: String(booking._id),
      summary: `Collected ₹${(booking.totalPaise / 100).toFixed(2)} via ${body.mode} for ${booking.bookingNumber}`,
    });

    emitSyncEvent('booking:updated', {
      bookingNumber: booking.bookingNumber,
      paymentStatus: 'PAID',
    });

    sendSuccess(req, res, {
      bookingNumber: booking.bookingNumber,
      paymentStatus: booking.paymentStatus,
      paymentCollectionMode: booking.paymentCollectionMode,
      paymentCollectionRef: booking.paymentCollectionRef,
      paymentCollectedAt: booking.paymentCollectedAt,
    });
  } catch (err) {
    next(err);
  }
});

agentClinicalRouter.post('/assignments/:id/collect', async (req, res, next) => {
  try {
    const principal = getAgentPrincipal(req);
    const body = collectSampleSchema.parse(req.body);

    const initialBooking = await BookingModel.findById(req.params.id);
    if (!initialBooking) throw new AppError('Assignment not found', 404, 'NOT_FOUND');
    if (String(initialBooking.assignedAgentId ?? '') !== principal.agentId) {
      throw new AppError('Not assigned to this agent', 403, 'FORBIDDEN');
    }

    if (['SAMPLE_COLLECTED','SAMPLE_IN_TRANSIT'].includes(initialBooking.status)) {
      const prior=await SampleModel.findOne({bookingId:initialBooking._id,bookingNumber:initialBooking.bookingNumber,
        collectedByAgentId:principal.agentId,laboratoryId:initialBooking.laboratoryId,
        containerType:body.containerType,quantityMl:body.quantityMl,fastingConfirmed:body.fastingConfirmed,
        condition:body.condition,...(body.barcode?{barcode:body.barcode.toUpperCase()}:{}),
        status:body.startTransit?'IN_TRANSIT':'COLLECTED'});
      if(prior) return sendSuccess(req,res,{collected:true,bookingStatus:initialBooking.status,sample:prior});
    }
    if (
      !initialBooking.pinVerifiedAt ||
      String(initialBooking.pinVerifiedByAgentId ?? '') !== principal.agentId ||
      initialBooking.status !== 'PATIENT_VERIFIED'
    ) {
      throw new AppError(
        'Patient PIN verification is required before collection can be recorded.',
        409,
        'PATIENT_VERIFICATION_REQUIRED',
      );
    }

    if (initialBooking.dedicatedAgentUserId && (!initialBooking.pickupOtpVerifiedAt ||
        String(initialBooking.pickupOtpVerifiedByAgentId) !== principal.agentId)) {
      throw new AppError('Verify the pickup OTP first.', 409, 'PICKUP_OTP_REQUIRED');
    }
    const cleanBarcode =
      body.barcode?.trim().toUpperCase() ||
      `BAR-${initialBooking.bookingNumber.slice(-6)}-${Date.now().toString().slice(-4)}`;

    const duplicateBarcode = await SampleModel.exists({
      barcode: cleanBarcode,
      bookingId: { $ne: initialBooking._id },
    });
    if (duplicateBarcode) {
      throw new AppError(
        `Tube barcode ${cleanBarcode} is already bound to another order. Scan a fresh tube.`,
        409,
        'BARCODE_IN_USE',
      );
    }

    const nextBookingStatus: BookingState = body.startTransit
      ? 'SAMPLE_IN_TRANSIT'
      : 'SAMPLE_COLLECTED';
    const nextSampleStatus = body.startTransit ? 'IN_TRANSIT' : 'COLLECTED';
    const now = new Date();

    const { booking, savedSample } = await mongoose.connection.transaction(async (session) => {
      // A MongoDB transaction retry must not reuse an already mutated booking.
      const booking = await BookingModel.findOne({
        _id: initialBooking._id,
        status: initialBooking.status,
        assignedAgentId: principal.agentId,
        pickupOtpVerifiedAt: initialBooking.pickupOtpVerifiedAt ?? null,
        dropoffOtpVerifiedAt: initialBooking.dropoffOtpVerifiedAt ?? null,
      }).session(session);
      if (!booking) throw new AppError('Assignment changed. Refresh before continuing.', 409, 'ASSIGNMENT_CHANGED');
      const sample = await SampleModel.findOneAndUpdate(
        { bookingId: booking._id, bookingNumber:booking.bookingNumber,laboratoryId:booking.laboratoryId,status:'LABEL_GENERATED' },
        {
          $setOnInsert: {
            bookingNumber: booking.bookingNumber,
            sampleCode: `SMP-${new mongoose.Types.ObjectId().toString().slice(-10).toUpperCase()}`,
            laboratoryId: booking.laboratoryId,
            laboratoryName: booking.laboratoryName,
          },
          $set: {
            barcode: cleanBarcode,
            containerType: body.containerType,
            sampleType: body.containerType,
            fastingConfirmed: body.fastingConfirmed,
            quantityMl: body.quantityMl,
            condition: body.condition,
            collectedByName: principal.fullName,
            collectedByAgentId: new mongoose.Types.ObjectId(principal.agentId),
            status: nextSampleStatus,
            collectedAt: now,
            currentCustodyHolder: principal.fullName,
          },
          $push: {
            custodyEvents: {
              eventType: body.startTransit ? 'SAMPLE_COLLECTED_AND_IN_TRANSIT' : 'SAMPLE_COLLECTED',
              actorName: principal.fullName,
              actorRole: 'COLLECTION_AGENT',
              notes: `${body.containerType} • ${body.quantityMl}mL • Barcode ${cleanBarcode}${body.notes ? ` • ${body.notes}` : ''}`,
              timestamp: now,
            },
          },
        },
        { upsert: true, new: true, session },
      );

      const actor={actorId:principal.userId,actorName:principal.fullName,actorRole:'COLLECTION_AGENT'};
      transition(booking,'SAMPLE_COLLECTED',actor,now);
      if(body.startTransit) transition(booking,'SAMPLE_IN_TRANSIT',actor,now);
      await booking.save({session});
      return { booking, savedSample: sample };
    });

    if (booking.customerId) {
      const custUser = await UserModel.findOne({ customerAccountId: booking.customerId })
        .select('_id')
        .lean();
      await dispatchNotification({
        recipientUserId: custUser?._id,
        recipientPortalScope: 'customer',
        type: `COLLECTION_${nextBookingStatus}`,
        title: `Sample Collected (#${booking.bookingNumber})`,
        message: `${principal.fullName} sealed sample ${cleanBarcode}${body.startTransit ? ' and started transit to lab.' : '.'}`,
        entityType: 'Booking',
        entityId: String(booking._id),
      }).catch(() => undefined);
    }

    await recordAuditLog(req, {
      action: 'AGENT_SAMPLE_COLLECTED',
      resourceType: 'Booking',
      resourceId: String(booking._id),
      summary: `Collected specimen ${cleanBarcode} (${body.containerType}, ${body.quantityMl}mL) for ${booking.bookingNumber}`,
    });

    emitSyncEvent('booking:updated', {
      bookingNumber: booking.bookingNumber,
      status: booking.status,
    });

    sendSuccess(req, res, {
      collected: true,
      bookingStatus: booking.status,
      sample: savedSample,
    });
  } catch (err) {
    next(err);
  }
});

agentClinicalRouter.post('/assignments/:id/handover', async (req, res, next) => {
  try {
    const principal = getAgentPrincipal(req);
    const body = labHandoverSchema.parse(req.body);

    const initialBooking = await BookingModel.findById(req.params.id);
    if (!initialBooking) throw new AppError('Assignment not found', 404, 'NOT_FOUND');
    if (String(initialBooking.assignedAgentId ?? '') !== principal.agentId) {
      throw new AppError('Not assigned to this agent', 403, 'FORBIDDEN');
    }

    if (initialBooking.status === 'SAMPLE_RECEIVED' && initialBooking.handover?.handedOverAt &&
        initialBooking.handover.receiverName === body.receiverName) {
      return sendSuccess(req,res,{handedOver:true,bookingNumber:initialBooking.bookingNumber,status:initialBooking.status});
    }
    if (!['SAMPLE_COLLECTED', 'SAMPLE_IN_TRANSIT'].includes(initialBooking.status)) {
      throw new AppError(
        'Formal Lab Handover requires specimen status to be Collected or In Transit.',
        409,
        'INVALID_HANDOVER_STAGE',
      );
    }

    const now = new Date();
    const isManualPhoto = body.verificationMethod === 'MANUAL_PHOTO';
    const normalizedReceiverMobile = (body.receiverMobile ?? '').replace(/\D/g, '').slice(-10);
    if (isManualPhoto) {
      if (!/^[6-9]\d{9}$/.test(normalizedReceiverMobile) && !/^\d{10}$/.test(normalizedReceiverMobile)) {
        throw new AppError(
          'Enter a valid 10-digit lab receiver mobile number.',
          400,
          'RECEIVER_MOBILE_REQUIRED',
        );
      }
      if (!body.receiverPhotoDataUrl) {
        throw new AppError(
          'Upload or capture a photo of the lab receiver to complete verification without OTP.',
          400,
          'RECEIVER_PHOTO_REQUIRED',
        );
      }
    } else if (!initialBooking.dropoffOtpVerifiedAt || !initialBooking.dropoffOtpBinding) {
      throw new AppError('Verify the laboratory receiver OTP before handover.', 409, 'DROP_OTP_REQUIRED');
    }
    const { booking, updatedSample } = await mongoose.connection.transaction(async (session) => {
      // A MongoDB transaction retry must not reuse an already mutated booking.
      const bookingFilter: Record<string, unknown> = {
        _id: initialBooking._id,
        status: initialBooking.status,
        assignedAgentId: principal.agentId,
        pickupOtpVerifiedAt: initialBooking.pickupOtpVerifiedAt ?? null,
      };
      if (!isManualPhoto) {
        bookingFilter.dropoffOtpVerifiedAt = initialBooking.dropoffOtpVerifiedAt ?? null;
      }
      const booking = await BookingModel.findOne(bookingFilter).session(session);
      if (!booking) throw new AppError('Assignment changed. Refresh before continuing.', 409, 'ASSIGNMENT_CHANGED');
      const sampleFilter: Record<string, unknown> = {
        bookingId: booking._id,
        bookingNumber: booking.bookingNumber,
        laboratoryId: booking.laboratoryId,
        collectedByAgentId: principal.agentId,
      };
      if (!isManualPhoto) {
        sampleFilter.dropoffOtpVerifiedAt = booking.dropoffOtpVerifiedAt;
      }
      const sample = await SampleModel.findOne(sampleFilter).session(session);
      if (!sample) {
        throw new AppError(
          'Collected specimen record missing. Complete sample collection details first.',
          409,
          'SAMPLE_MISSING',
        );
      }

      if (!isManualPhoto) {
        if (!booking.dropoffOtpBinding || dropBinding(booking,sample) !== booking.dropoffOtpBinding ||
            !sample.dropoffOtpVerifiedAt || sample.dropoffOtpVerifiedAt.getTime() !== booking.dropoffOtpVerifiedAt?.getTime()) {
          throw new AppError('Verify this sample with the destination laboratory before handover.',409,'DROP_OTP_REQUIRED');
        }
      }
      sample.status = 'RECEIVED';
      sample.receivedAt = now;
      sample.condition = body.specimenCondition;
      sample.currentCustodyHolder = `${body.receiverName.trim()} (${booking.laboratoryName})`;
      sample.custodyEvents.push({
        eventType: 'LAB_HANDOVER_COMPLETED',
        actorName: principal.fullName,
        actorRole: 'COLLECTION_AGENT',
        notes: `Handed to ${body.receiverName.trim()}${body.receiverStaffId ? ` [ID: ${body.receiverStaffId}]` : ''}${isManualPhoto ? ` • Verified via Photo + Mobile (+91 ${normalizedReceiverMobile})` : ' • Verified via OTP'} • Seal: OK • Cold-chain: ${body.coldChainConfirmed ? '2–8°C Verified' : 'Ambient/Logged'}${body.notes ? ` • ${body.notes}` : ''}`,
        timestamp: now,
      });
      await sample.save({ session });

      const handover = {
        verificationMethod: isManualPhoto ? ('MANUAL_PHOTO' as const) : ('OTP' as const),
        receiverName: body.receiverName.trim(),
        receiverStaffId: body.receiverStaffId?.trim() || undefined,
        receiverMobile: isManualPhoto ? normalizedReceiverMobile : undefined,
        receiverPhotoUrl: isManualPhoto ? body.receiverPhotoDataUrl : undefined,
        sealIntact: body.sealIntact,
        coldChainConfirmed: body.coldChainConfirmed,
        specimenCondition: body.specimenCondition,
        signatureDataUrl: body.signatureDataUrl,
        notes: body.notes?.trim() || undefined,
        handedOverAt: now,
        handedOverByAgentId: new mongoose.Types.ObjectId(principal.agentId),
      };
      const remaining = await SampleModel.exists({bookingId:booking._id,status:{$ne:'RECEIVED'}}).session(session);
      if (remaining) {
        await SampleModel.updateOne({_id:sample._id},{$set:{handover}},{session});
        booking.dropoffOtpBinding=undefined;
        booking.dropoffOtpVerifiedAt=undefined;
        booking.dropoffOtpVerifiedByName=undefined;
        booking.dropoffOtpVerifiedByUserId=undefined;
        await booking.save({session});
        return {booking,updatedSample:sample};
      }
      booking.handover=handover;
      transition(booking,'SAMPLE_RECEIVED',{actorId:principal.userId,actorRole:'COLLECTION_AGENT',
        actorName:principal.fullName,reason:'Verified laboratory handover'},now);
      await booking.save({ session });

      await CollectionAgentModel.findOneAndUpdate(
        { _id: principal.agentId, activeAssignments: { $gt: 0 } },
        { $inc: { activeAssignments: -1, completedCollections: 1 } },
        { session },
      );

      return { booking, updatedSample: sample };
    });

    if (booking.status === 'SAMPLE_RECEIVED') {
      const handoverMsg = `${principal.fullName} submitted sample #${booking.bookingNumber} to ${body.receiverName.trim()} (${booking.laboratoryName}). Ready to accept & enter Lab ID.`;
      const notifPayload = {
        type: 'SAMPLE_DELIVERED_TO_LAB' as const,
        title: `Sample Submitted (#${booking.bookingNumber})`,
        message: handoverMsg,
        entityType: 'Booking',
        entityId: String(booking._id),
      };
      await Promise.allSettled([
        dispatchNotification({
          ...notifPayload,
          recipientPortalScope: 'admin',
          recipientUserId: booking.managingAdminId,
        }),
        ...(!booking.dedicatedAgentUserId
          ? [
              dispatchNotification({
                ...notifPayload,
                recipientPortalScope: 'laboratory',
              }),
            ]
          : []),
      ]);
    }

    await recordAuditLog(req, {
      action: 'AGENT_LAB_HANDOVER_COMPLETED',
      resourceType: 'Booking',
      resourceId: String(booking._id),
      summary: `CoC handover completed for ${booking.bookingNumber} -> ${body.receiverName.trim()}`,
    });

    emitSyncEvent('booking:updated', {
      bookingNumber: booking.bookingNumber,
      status: booking.status,
    });

    sendSuccess(req, res, {
      handedOver: true,
      bookingNumber: booking.bookingNumber,
      status: booking.status,
      handover: booking.handover,
      sample: updatedSample,
    });
  } catch (err) {
    next(err);
  }
});
