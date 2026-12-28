import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { CustomerAccountModel } from '../../models/CustomerBooking.js';
import { BookingModel, MedicalReportModel } from '../../models/Operations.js';
import { CollectionAgentModel, LaboratoryModel } from '../../models/Partner.js';
import { normalizeIndianMobile10 } from './SMSConfigurationValidator.js';
import { NotificationOutboxService } from './NotificationOutboxService.js';
import { OTPService } from './OTPService.js';
import { DYNAMIC_WHITELISTED_LOGIN_URL } from './SMSTemplateRegistry.js';

function createScopedReportLoginUrl(bookingNumber: string, reportId: string): string {
  const token = jwt.sign(
    {
      purpose: 'REPORT_ACCESS_REDIRECT',
      bookingNumber,
      reportId,
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '24h' },
  );
  // Uses exact approved dynamic whitelisted base URL: https://pathline.in/login?
  return `${DYNAMIC_WHITELISTED_LOGIN_URL}next=report&ref=${encodeURIComponent(bookingNumber)}&rt=${encodeURIComponent(token)}`;
}

async function resolvePatientPhone(booking: {
  customerId?: mongoose.Types.ObjectId;
  customerPhoneMasked?: string;
}): Promise<string | null> {
  if (booking.customerId) {
    const cust = await CustomerAccountModel.findById(booking.customerId).select('phone').lean();
    const p10 = normalizeIndianMobile10(cust?.phone ?? '');
    if (p10) return p10;
  }
  return normalizeIndianMobile10(booking.customerPhoneMasked ?? '');
}

export class NotificationEventHandler {
  static async onBookingConfirmed(bookingId: mongoose.Types.ObjectId | string): Promise<void> {
    try {
      const booking = await BookingModel.findById(bookingId).lean();
      if (!booking || ['CANCELLED', 'FAILED', 'DRAFT'].includes(booking.status)) return;
      const phone10 = await resolvePatientPhone(booking);
      if (!phone10) return;

      const descriptionSource =
        booking.packageSnapshot?.name ||
        (booking.testsSummary?.length ? booking.testsSummary.join(', ') : 'Diagnostic Order');
      const totalPaise = Number(booking.totalPaise ?? 0);
      const amountInr =
        totalPaise % 100 === 0
          ? String(Math.round(totalPaise / 100))
          : (totalPaise / 100).toFixed(2);

      const res = await NotificationOutboxService.enqueue({
        eventType: 'BOOKING_CONFIRMATION',
        templateKey: 'BOOKING_CONFIRMATION',
        resourceType: 'Booking',
        resourceId: String(booking._id),
        bookingId: booking._id,
        bookingNumber: booking.bookingNumber,
        recipientRole: 'PATIENT',
        recipientPhone: phone10,
        idempotencyKey: `booking-confirm:${String(booking._id)}`,
        variables: {
          patientName: booking.patientName,
          bookingNumber: booking.bookingNumber,
          bookingDescription: descriptionSource,
          amountInr,
        },
      });

      if (res.enqueued) {
        await BookingModel.updateOne(
          { _id: booking._id },
          {
            $set: {
              'smsLifecycle.confirmationSentAt': new Date(),
              'smsLifecycle.lastSmsStatus': 'DISPATCHED',
            },
          },
        );
      }
    } catch (err) {
      logger.warn({ bookingId: String(bookingId), err }, 'onBookingConfirmed SMS dispatch failed');
    }
  }

  static async onPhleboAssigned(input: {
    bookingId: mongoose.Types.ObjectId | string;
    agentId: mongoose.Types.ObjectId | string;
    assignmentRevision?: string | number;
  }): Promise<void> {
    try {
      const [booking, agent] = await Promise.all([
        BookingModel.findById(input.bookingId).lean(),
        CollectionAgentModel.findById(input.agentId).select('fullName phone').lean(),
      ]);
      if (!booking || !agent || booking.status === 'CANCELLED') return;
      if (String(booking.assignedAgentId) !== String(agent._id)) return;

      const agentPhone10 = normalizeIndianMobile10(agent.phone);
      if (!agentPhone10) return;

      const [patientPhone10, lab] = await Promise.all([
        resolvePatientPhone(booking),
        booking.laboratoryId
          ? LaboratoryModel.findById(booking.laboratoryId)
              .select('name branchArea address city pincode contactPhone contactPersonMobile dropReceiver.mobile')
              .lean()
          : Promise.resolve(null),
      ]);

      const labContact10 =
        normalizeIndianMobile10(lab?.contactPersonMobile || '') ||
        normalizeIndianMobile10(lab?.contactPhone || '') ||
        normalizeIndianMobile10(lab?.dropReceiver?.mobile || '') ||
        '8755245919';

      if (!patientPhone10) {
        logger.warn(
          {
            bookingNumber: booking.bookingNumber,
            hasPatientMobile: false,
          },
          'Skipping PHLEBO_ASSIGNMENT SMS: authoritative patient mobile missing/invalid',
        );
        return;
      }

      const pickupAddress = `${booking.addressSummary || booking.city}, ${booking.city} ${booking.pincode}`;
      const labAddress =
        lab?.address?.trim() ||
        [lab?.branchArea, lab?.city ?? booking.city].filter(Boolean).join(', ') ||
        booking.city;

      const rev = String(input.assignmentRevision ?? booking.acceptedAt?.getTime() ?? Date.now());
      const res = await NotificationOutboxService.enqueue({
        eventType: 'PHLEBO_ASSIGNMENT',
        templateKey: 'PHLEBO_ASSIGNMENT',
        resourceType: 'Booking',
        resourceId: String(booking._id),
        bookingId: booking._id,
        bookingNumber: booking.bookingNumber,
        recipientRole: 'PHLEBOTOMIST',
        recipientPhone: agentPhone10,
        idempotencyKey: `phlebo-assign:${String(booking._id)}:${String(agent._id)}:${rev}`,
        variables: {
          phleboName: agent.fullName,
          bookingNumber: booking.bookingNumber,
          patientName: booking.patientName,
          patientMobile: patientPhone10,
          pickupAddress,
          pickupTime: `${booking.appointmentDate} ${booking.appointmentSlot}`,
          dropLocation: lab?.name || booking.laboratoryName,
          labAddress,
          labContact: labContact10,
        },
      });

      if (res.enqueued) {
        await BookingModel.updateOne(
          { _id: booking._id },
          {
            $set: {
              'smsLifecycle.assignmentSentAt': new Date(),
              'smsLifecycle.lastSmsStatus': 'DISPATCHED',
            },
          },
        );
      }
    } catch (err) {
      logger.warn(
        { bookingId: String(input.bookingId), agentId: String(input.agentId), err },
        'onPhleboAssigned SMS dispatch failed',
      );
    }
  }

  static async onBookingCancelled(bookingId: mongoose.Types.ObjectId | string): Promise<void> {
    try {
      await OTPService.invalidateBookingOtps(bookingId, 'BOOKING_CANCELLED');
      await NotificationOutboxService.cancelPendingForBooking(bookingId, [
        'REPORT_REMINDER',
        'PHLEBO_ASSIGNMENT',
        'COLLECTION_RESCHEDULED',
      ]);

      const booking = await BookingModel.findById(bookingId).lean();
      if (!booking || booking.status !== 'CANCELLED') return;
      const phone10 = await resolvePatientPhone(booking);
      if (!phone10) return;

      const res = await NotificationOutboxService.enqueue({
        eventType: 'BOOKING_CANCELLATION',
        templateKey: 'BOOKING_CANCELLATION',
        resourceType: 'Booking',
        resourceId: String(booking._id),
        bookingId: booking._id,
        bookingNumber: booking.bookingNumber,
        recipientRole: 'PATIENT',
        recipientPhone: phone10,
        idempotencyKey: `booking-cancel:${String(booking._id)}`,
        variables: {
          patientName: booking.patientName,
        },
      });

      if (res.enqueued) {
        await BookingModel.updateOne(
          { _id: booking._id },
          {
            $set: {
              'smsLifecycle.cancellationSentAt': new Date(),
              'smsLifecycle.lastSmsStatus': 'CANCEL_SMS_DISPATCHED',
            },
          },
        );
      }
    } catch (err) {
      logger.warn({ bookingId: String(bookingId), err }, 'onBookingCancelled SMS dispatch failed');
    }
  }

  static async onCollectionRescheduled(input: {
    bookingId: mongoose.Types.ObjectId | string;
    revisionKey?: string | number;
  }): Promise<void> {
    try {
      await OTPService.invalidateBookingOtps(input.bookingId, 'COLLECTION_RESCHEDULED');
      await NotificationOutboxService.cancelPendingForBooking(input.bookingId, ['REPORT_REMINDER']);

      const booking = await BookingModel.findById(input.bookingId).lean();
      if (!booking || booking.status === 'CANCELLED') return;
      const phone10 = await resolvePatientPhone(booking);
      if (!phone10) return;

      const rev = String(
        input.revisionKey ?? `${booking.appointmentDate}_${booking.appointmentSlot}`,
      );

      const res = await NotificationOutboxService.enqueue({
        eventType: 'COLLECTION_RESCHEDULED',
        templateKey: 'COLLECTION_RESCHEDULED',
        resourceType: 'Booking',
        resourceId: String(booking._id),
        bookingId: booking._id,
        bookingNumber: booking.bookingNumber,
        recipientRole: 'PATIENT',
        recipientPhone: phone10,
        idempotencyKey: `booking-reschedule:${String(booking._id)}:${rev}`,
        variables: {
          patientName: booking.patientName,
          bookingNumber: booking.bookingNumber,
          appointmentDate: booking.appointmentDate,
          appointmentSlot: booking.appointmentSlot,
        },
      });

      if (res.enqueued) {
        await BookingModel.updateOne(
          { _id: booking._id },
          {
            $set: {
              'smsLifecycle.rescheduledSentAt': new Date(),
              'smsLifecycle.lastSmsStatus': 'RESCHEDULE_SMS_DISPATCHED',
            },
          },
        );
      }
    } catch (err) {
      logger.warn({ bookingId: String(input.bookingId), err }, 'onCollectionRescheduled SMS dispatch failed');
    }
  }

  static async onReportDelivered(input: {
    bookingId: mongoose.Types.ObjectId | string;
    reportId: mongoose.Types.ObjectId | string;
    redeliveryKey?: string;
  }): Promise<void> {
    try {
      const [booking, report] = await Promise.all([
        BookingModel.findById(input.bookingId).lean(),
        MedicalReportModel.findById(input.reportId).lean(),
      ]);
      if (!booking || !report) return;
      if (report.status !== 'PUBLISHED' || report.resultsIsDraft) {
        return;
      }

      await NotificationOutboxService.cancelPendingForBooking(booking._id, ['REPORT_REMINDER']);
      const phone10 = await resolvePatientPhone(booking);
      if (!phone10) return;

      const deliveryKey = input.redeliveryKey
        ? `report-delivery:${String(report._id)}:v${report.version ?? 1}:${input.redeliveryKey}`
        : `report-delivery:${String(report._id)}:v${report.version ?? 1}`;

      const reportReference = report.testName
        ? `${report.reportNumber} (${report.testName})`
        : report.bookingNumber;

      const res = await NotificationOutboxService.enqueue({
        eventType: 'REPORT_DELIVERY',
        templateKey: 'REPORT_DELIVERY',
        resourceType: 'MedicalReport',
        resourceId: String(report._id),
        bookingId: booking._id,
        bookingNumber: booking.bookingNumber,
        recipientRole: 'PATIENT',
        recipientPhone: phone10,
        idempotencyKey: deliveryKey,
        variables: {
          patientName: booking.patientName,
          reportReference,
          reportUrl: createScopedReportLoginUrl(booking.bookingNumber, String(report._id)),
        },
      });

      if (res.enqueued) {
        await BookingModel.updateOne(
          { _id: booking._id },
          {
            $set: {
              'smsLifecycle.reportDeliveredSentAt': new Date(),
              'smsLifecycle.lastSmsStatus': 'REPORT_SMS_DISPATCHED',
            },
          },
        );
      }
    } catch (err) {
      logger.warn({ reportId: String(input.reportId), err }, 'onReportDelivered SMS dispatch failed');
    }
  }

  static async processDueReportReminders(limit = 20): Promise<{ checked: number; queued: number }> {
    const intervalMs = env.REPORT_REMINDER_INTERVAL_HOURS * 3600 * 1000;
    const cutoff = new Date(Date.now() - intervalMs);

    // Strictly target bookings genuinely under lab processing (not published or cancelled)
    const pendingBookings = await BookingModel.find({
      status: { $in: ['SAMPLE_RECEIVED', 'SAMPLE_ACCEPTED', 'PROCESSING', 'REPORT_UNDER_REVIEW'] },
      updatedAt: { $lte: cutoff },
      $or: [
        { 'smsLifecycle.lastReminderAt': { $exists: false } },
        { 'smsLifecycle.lastReminderAt': { $lte: cutoff } },
      ],
    })
      .sort({ updatedAt: 1 })
      .limit(limit)
      .lean();

    let queued = 0;
    for (const b of pendingBookings) {
      const report = await MedicalReportModel.findOne({ bookingNumber: b.bookingNumber })
        .select('status')
        .lean();

      if (report && ['PUBLISHED', 'WITHDRAWN', 'APPROVED'].includes(report.status)) {
        continue;
      }

      const phone10 = await resolvePatientPhone(b);
      if (!phone10) continue;

      const currentCount = b.smsLifecycle?.reminderSentCount ?? 0;
      const dayBucket = Math.floor(Date.now() / intervalMs);

      const enq = await NotificationOutboxService.enqueue({
        eventType: 'REPORT_REMINDER',
        templateKey: 'REPORT_REMINDER',
        resourceType: 'Booking',
        resourceId: String(b._id),
        bookingId: b._id,
        bookingNumber: b.bookingNumber,
        recipientRole: 'PATIENT',
        recipientPhone: phone10,
        idempotencyKey: `report-reminder:${String(b._id)}:${dayBucket}`,
        variables: {
          patientName: b.patientName,
          bookingNumber: b.bookingNumber,
        },
      });

      if (enq.enqueued) {
        queued += 1;
        await BookingModel.updateOne(
          { _id: b._id },
          {
            $set: {
              'smsLifecycle.lastReminderAt': new Date(),
              'smsLifecycle.reminderSentCount': currentCount + 1,
            },
          },
        );
      }
    }

    return { checked: pendingBookings.length, queued };
  }
}
