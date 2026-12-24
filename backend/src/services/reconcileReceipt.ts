import mongoose, { type ClientSession } from 'mongoose';
import { BookingModel, SampleModel, MedicalReportModel } from '../models/Operations.js';
import { CustomerOrderModel } from '../models/CustomerBooking.js';
import { WorkflowOtpChallengeModel } from '../models/SmsNotification.js';
import { receiptCorrection } from './customerTracking.js';

// Only the booking summary changes. The backup and correction commit together.
export async function reconcileReceipt(id: string, approval?: string) {
  async function inspect(session: ClientSession | null) {
    const b = await BookingModel.findById(id).session(session).lean();
    if (!b) return { id, result: 'not-found' };
    const samples = await SampleModel.find({ bookingId: b._id }).session(session).lean();
    const proposal = receiptCorrection(b, samples);
    const summary = {
      id,
      from: b.status,
      samples: samples.map((s) => s.status),
      acceptance: b.acceptanceStatus,
    };
    if (!proposal || !samples[0] || samples.some((s) => s.status !== 'RECEIVED')) {
      const conflict =
        [
          'AGENT_ASSIGNED',
          'AGENT_EN_ROUTE',
          'AGENT_ARRIVED',
          'PATIENT_VERIFIED',
          'SAMPLE_COLLECTED',
          'SAMPLE_IN_TRANSIT',
        ].includes(b.status) &&
        (b.handover?.handedOverAt ||
          samples.some((s) => ['RECEIVED', 'ACCEPTED'].includes(s.status)));
      return { ...summary, result: conflict ? 'review' : 'unchanged' };
    }
    if (
      b.dedicatedAgentUserId &&
      !(await WorkflowOtpChallengeModel.exists({
        bookingId: b._id,
        bookingNumber: b.bookingNumber,
        purpose: 'SAMPLE_PICKUP',
        status: 'VERIFIED',
        authorizedActorId: b.assignedAgentId,
        verifiedAt: b.pickupOtpVerifiedAt,
        consumedAt: b.pickupOtpVerifiedAt,
      }).session(session))
    )
      return { ...summary, result: 'review' };
    const verified = await WorkflowOtpChallengeModel.exists({
      bookingId: b._id,
      bookingNumber: b.bookingNumber,
      sampleId: samples[0]._id,
      authorizedActorId: b.assignedAgentId,
      purpose: 'SAMPLE_DROPOFF',
      status: 'VERIFIED',
      verifiedAt: b.dropoffOtpVerifiedAt,
      consumedAt: b.dropoffOtpVerifiedAt,
      dropBinding: b.dropoffOtpBinding,
    }).session(session);
    if (
      !verified ||
      samples.length !== 1 ||
      (await MedicalReportModel.exists({ bookingNumber: b.bookingNumber }).session(session)) ||
      (b.orderId &&
        !(await CustomerOrderModel.exists({
          _id: b.orderId,
          customerId: b.customerId,
          bookingIds: b._id,
          status: { $in: ['CONFIRMED', 'PARTIAL'] },
        }).session(session)))
    )
      return { ...summary, result: 'review' };
    const change = { ...summary, to: proposal.status, at: proposal.at };
    if (!session) return { ...change, result: 'dry-run' };
    await mongoose.connection.collection('bookingReceiptCorrections').insertOne(
      {
        bookingId: b._id,
        correctedAt: new Date(),
        approval,
        change,
        original: b,
        samples,
      },
      { session },
    );
    const update = await BookingModel.updateOne(
      { _id: b._id, status: b.status, __v: b.__v },
      {
        $set: { status: proposal.status },
        $inc: { __v: 1 },
        ...(b.statusHistory.at(-1)?.to === proposal.status
          ? {}
          : {
              $push: {
                statusHistory: {
                  from: b.status,
                  to: proposal.status,
                  actorRole: 'SYSTEM',
                  actorId: 'receipt-reconciliation',
                  reason: 'Restored from verified custody record',
                  timestamp: proposal.at,
                },
              },
            }),
      },
      { session },
    );
    if (update.modifiedCount !== 1) throw Error('Booking changed during repair');
    return { ...change, result: 'repaired' };
  }
  return approval ? mongoose.connection.transaction(inspect) : inspect(null);
}
