import mongoose from 'mongoose';
import type { BookingState } from '@pathline/shared-types';
import { BookingModel, type IMedicalReport } from '../../models/Operations.js';
import { AppError } from '../../middleware/errorHandler.js';
import { buildLabScopeQuery, type LabTokenPayload } from './labAuth.js';

// A clinical release must not commit without its matching booking, or change payment state.
export async function saveReportStage(
  report: IMedicalReport,
  principal: LabTokenPayload,
  stage: 'PROCESSING' | 'REPORT_UNDER_REVIEW' | 'REPORT_APPROVED' | 'REPORT_PUBLISHED',
) {
  return mongoose.connection.transaction(async (session) => {
    const booking = await BookingModel.findOne({
      ...buildLabScopeQuery(principal, { excludeInternalTest: false }),
      bookingNumber: report.bookingNumber,
      ...(report.bookingId ? { _id: report.bookingId } : {}),
    }).session(session);
    if (!booking)
      throw new AppError('Matching laboratory booking required.', 409, 'BOOKING_MISMATCH');
    const reopening =
      report.version > 1 && ['COMPLETED', 'REPORT_PUBLISHED'].includes(booking.status);
    if (
      !reopening &&
      !['PROCESSING', 'REPORT_UNDER_REVIEW', 'REPORT_APPROVED'].includes(booking.status)
    ) {
      throw new AppError('This booking is not in clinical processing.', 409, 'INVALID_STAGE');
    }
    const advance = (to: BookingState) => {
      if (booking.status === to) return;
      booking.statusHistory.push({
        from: booking.status,
        to,
        actorId: principal.userId,
        actorRole: principal.role,
        timestamp: new Date(),
      });
      booking.status = to;
    };
    if (stage === 'REPORT_PUBLISHED') {
      if (!['REPORT_UNDER_REVIEW', 'REPORT_APPROVED'].includes(booking.status)) {
        throw new AppError('Report must be submitted for review.', 409, 'INVALID_STAGE');
      }
      advance('REPORT_APPROVED');
      advance('REPORT_PUBLISHED');
      advance('COMPLETED');
    } else {
      advance(stage);
    }
    report.customerId = booking.customerId;
    report.bookingId = booking._id;
    await report.save({ session });
    await booking.save({ session });
    return booking;
  });
}
