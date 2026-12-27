import mongoose, { Schema, type Model } from 'mongoose';

/** Photo or signature an agent submitted instead of the patient's OTP. Kept for audit only. */
export interface IVerificationProof {
  bookingId: mongoose.Types.ObjectId;
  agentId: mongoose.Types.ObjectId;
  proofType: 'PHOTO' | 'SIGNATURE';
  dataUrl: string;
  createdAt: Date;
}

const verificationProofSchema = new Schema<IVerificationProof>(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    agentId: { type: Schema.Types.ObjectId, ref: 'CollectionAgent', required: true },
    proofType: { type: String, enum: ['PHOTO', 'SIGNATURE'], required: true },
    dataUrl: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const VerificationProofModel =
  (mongoose.models.VerificationProof as Model<IVerificationProof> | undefined) ??
  mongoose.model<IVerificationProof>('VerificationProof', verificationProofSchema);
