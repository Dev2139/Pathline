import { syncOrder, transition } from '../../services/bookingLifecycle.js';
import mongoose from 'mongoose';
import type { BookingState } from '@pathline/shared-types';
import {
  BookingModel,
  SampleModel,
  MedicalReportModel,
  type IMedicalReport,
} from '../../models/Operations.js';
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
    const stored = await MedicalReportModel.findOne({
      _id: report._id,
      bookingNumber: booking.bookingNumber,
      laboratoryId: booking.laboratoryId,
    }).session(session);
    if (
      !stored ||
      stored.__v !== report.get('__v') ||
      stored.get('updatedAt')?.getTime() !== report.get('updatedAt')?.getTime()
    )
      throw new AppError('Report changed. Refresh first.', 409, 'STALE_REPORT');
    const samples = await SampleModel.find({ bookingId: booking._id })
      .select('status laboratoryId bookingNumber')
      .session(session);
    if (
      !samples.length ||
      samples.some(
        (s) =>
          s.status !== 'ACCEPTED' ||
          s.bookingNumber !== booking.bookingNumber ||
          String(s.laboratoryId) !== String(booking.laboratoryId),
      )
    ) {
      throw new AppError(
        'All specimens must be accepted first.',
        409,
        'SAMPLE_ACCEPTANCE_REQUIRED',
      );
    }
    const reopening =
      report.version > 1 && ['COMPLETED', 'REPORT_PUBLISHED'].includes(booking.status);
    if (
      !reopening &&
      !['PROCESSING', 'REPORT_UNDER_REVIEW', 'REPORT_APPROVED'].includes(booking.status)
    ) {
      throw new AppError('This booking is not in clinical processing.', 409, 'INVALID_STAGE');
    }
    const advance = (to: BookingState) =>
      transition(booking, to, { actorId: principal.userId, actorRole: principal.role });
    const siblings = await MedicalReportModel.find({
      bookingNumber: booking.bookingNumber,
      _id: { $ne: report._id },
    }).session(session);
    if (
      siblings.some(
        (r) =>
          String(r.laboratoryId) !== String(booking.laboratoryId) ||
          (r.bookingId && String(r.bookingId) !== String(booking._id)),
      )
    )
      throw new AppError('Report relationship mismatch.', 409, 'BOOKING_MISMATCH');
    const reports = [report, ...siblings];
    const released = reports.every(
      (r) => ['PUBLISHED', 'CORRECTED'].includes(r.status) && r.publishedAt,
    );
    const approved = reports.every((r) =>
      ['APPROVED', 'PUBLISHED', 'CORRECTED'].includes(r.status),
    );
    const reviewed = reports.every((r) =>
      ['AWAITING_CLINICAL_REVIEW', 'APPROVED', 'PUBLISHED', 'CORRECTED'].includes(r.status),
    );
    if (
      stage === 'REPORT_PUBLISHED' &&
      (!report.verifiedAt ||
        !report.publishedAt ||
        !report.publishedByUserId ||
        !['AWAITING_CLINICAL_REVIEW', 'APPROVED'].includes(stored.status) ||
        stored.resultsIsDraft)
    )
      throw new AppError('Signatory review required.', 409, 'INVALID_STAGE');
    if (!reviewed) advance('PROCESSING');
    else {
      if (!approved || booking.status === 'PROCESSING') advance('REPORT_UNDER_REVIEW');
      if (approved) advance('REPORT_APPROVED');
      if (released) {
        advance('REPORT_PUBLISHED');
        advance('COMPLETED');
      }
    }
    // Serialize concurrent sibling updates even when the aggregate stage stays the same.
    booking.markModified('status');
    report.customerId = booking.customerId;
    report.bookingId = booking._id;
    await report.save({ session });
    await booking.save({ session });
    await syncOrder(booking, session);
    return booking;
  });
}
