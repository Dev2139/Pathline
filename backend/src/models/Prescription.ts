import mongoose, { Schema, type Document } from 'mongoose';

export type PrescriptionDocumentStatus =
  | 'DRAFT'
  | 'UPLOADING'
  | 'READY_FOR_REVIEW'
  | 'PUBLISHED'
  | 'SUPERSEDED'
  | 'REVOKED'
  | 'UPLOAD_FAILED';

export interface IPrescriptionDocument extends Document {
  prescriptionId: string;
  orderId: string;
  bookingId?: mongoose.Types.ObjectId;
  customerId?: mongoose.Types.ObjectId;
  patientId?: string;
  patientName?: string;
  laboratoryId?: mongoose.Types.ObjectId;
  laboratoryName?: string;
  state?: string;
  title: string;
  prescriptionDate?: string;
  prescribingDoctor?: string;
  clinicName?: string;
  referenceNumber?: string;
  description?: string;
  customerVisibleNotes?: string;
  internalNotes?: string;
  cloudinaryAssetId?: string;
  cloudinaryPublicId?: string;
  fileName?: string;
  mimeType?: string;
  format?: string;
  fileSizeBytes?: number;
  resourceType?: 'image' | 'raw';
  deliveryType?: 'upload' | 'authenticated';
  uploadedBy: string;
  uploadedByRole: string;
  publishedBy?: string;
  publishedAt?: Date;
  deliveryStatus: 'DRAFT' | 'PUBLISHED' | 'REVOKED';
  notificationStatus: 'PENDING' | 'SENT' | 'FAILED';
  documentStatus: PrescriptionDocumentStatus;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

const prescriptionSchema = new Schema<IPrescriptionDocument>(
  {
    prescriptionId: { type: String, required: true, unique: true, index: true },
    orderId: { type: String, required: true, index: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    patientId: { type: String, trim: true },
    patientName: { type: String, trim: true },
    laboratoryId: { type: Schema.Types.ObjectId, ref: 'Laboratory' },
    laboratoryName: { type: String, trim: true },
    state: { type: String, trim: true, index: true },
    title: { type: String, required: true, trim: true },
    prescriptionDate: { type: String, trim: true },
    prescribingDoctor: { type: String, trim: true },
    clinicName: { type: String, trim: true },
    referenceNumber: { type: String, trim: true },
    description: { type: String, trim: true },
    customerVisibleNotes: { type: String, trim: true },
    internalNotes: { type: String, trim: true },
    cloudinaryAssetId: { type: String, trim: true },
    cloudinaryPublicId: { type: String, trim: true },
    fileName: { type: String, trim: true },
    mimeType: { type: String, trim: true },
    format: { type: String, trim: true },
    fileSizeBytes: { type: Number },
    resourceType: { type: String, enum: ['image', 'raw'], default: 'raw' },
    deliveryType: { type: String, enum: ['upload', 'authenticated'], default: 'authenticated' },
    uploadedBy: { type: String, required: true },
    uploadedByRole: { type: String, required: true },
    publishedBy: { type: String },
    publishedAt: { type: Date },
    deliveryStatus: {
      type: String,
      enum: ['DRAFT', 'PUBLISHED', 'REVOKED'],
      default: 'DRAFT',
    },
    notificationStatus: {
      type: String,
      enum: ['PENDING', 'SENT', 'FAILED'],
      default: 'PENDING',
    },
    documentStatus: {
      type: String,
      enum: [
        'DRAFT',
        'UPLOADING',
        'READY_FOR_REVIEW',
        'PUBLISHED',
        'SUPERSEDED',
        'REVOKED',
        'UPLOAD_FAILED',
      ],
      default: 'DRAFT',
    },
    version: { type: Number, default: 1 },
  },
  { timestamps: true },
);

export const PrescriptionDocumentModel = mongoose.model<IPrescriptionDocument>(
  'PrescriptionDocument',
  prescriptionSchema,
);
