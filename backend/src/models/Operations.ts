import mongoose, { Schema, type Document } from 'mongoose';
import type { BookingState } from '@pathline/shared-types';

export interface IBooking extends Document {
  bookingNumber: string;
  customerId?: mongoose.Types.ObjectId;
  customerName: string;
  customerPhoneMasked: string;
  patientName: string;
  state: string;
  city: string;
  pincode: string;
  addressSummary: string;
  laboratoryId?: mongoose.Types.ObjectId;
  laboratoryName: string;
  assignedAgentId?: mongoose.Types.ObjectId;
  assignedAgentName?: string;
  testsSummary: string[];
  appointmentDate: string;
  appointmentSlot: string;
  dispatchEligibleAt: Date;
  status: BookingState;
  paymentStatus: 'PAID' | 'PENDING' | 'FAILED' | 'REFUNDED';
  totalPaise: number;
  packageId?: string;
  orderId?: mongoose.Types.ObjectId;
  isInternalTest?: boolean;
  configurationVersion?: number;
  packageSnapshot?: {
    name: string;
    configurationVersion: number;
    includedTests: string[];
    parameterCount: number;
    unitPricePaise: number;
    collectionChargesPaise: number;
  };
  memberCount: 1 | 2 | 3 | 4;
  createdByAdminId?: string;
  statusHistory: Array<{
    from: string;
    to: string;
    actorId: string;
    actorRole: string;
    reason?: string;
    timestamp: Date;
  }>;
}

const bookingSchema = new Schema<IBooking>(
  {
    bookingNumber: { type: String, required: true, unique: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'CustomerAccount', index: true },
    customerName: { type: String, required: true },
    customerPhoneMasked: { type: String, required: true },
    patientName: { type: String, required: true },
    state: { type: String, default: 'Maharashtra', index: true },
    city: { type: String, required: true, index: true },
    pincode: { type: String, required: true, index: true },
    addressSummary: { type: String, required: true },
    laboratoryId: { type: Schema.Types.ObjectId, ref: 'Laboratory', index: true },
    laboratoryName: { type: String, required: true },
    assignedAgentId: { type: Schema.Types.ObjectId, ref: 'CollectionAgent', index: true },
    assignedAgentName: { type: String },
    testsSummary: { type: [String], default: [] },
    appointmentDate: { type: String, required: true, index: true },
    appointmentSlot: { type: String, required: true },
    dispatchEligibleAt: { type: Date, default: () => new Date() },
    status: { type: String, required: true, index: true },
    paymentStatus: {
      type: String,
      enum: ['PAID', 'PENDING', 'FAILED', 'REFUNDED'],
      default: 'PAID',
    },
    totalPaise: { type: Number, required: true, min: 0 },
    packageId: { type: String },
    orderId: { type: Schema.Types.ObjectId, ref: 'CustomerOrder', index: true },
    isInternalTest: { type: Boolean, default: false, index: true },
    configurationVersion: { type: Number },
    packageSnapshot: {
      type: {
        name: { type: String },
        configurationVersion: { type: Number },
        includedTests: { type: [String], default: [] },
        parameterCount: { type: Number },
        unitPricePaise: { type: Number },
        collectionChargesPaise: { type: Number },
      },
      required: false,
      _id: false,
    },
    memberCount: { type: Number, enum: [1, 2, 3, 4], default: 1 },
    createdByAdminId: { type: String },
    statusHistory: {
      type: [
        {
          from: String,
          to: String,
          actorId: String,
          actorRole: String,
          reason: String,
          timestamp: Date,
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

export const BookingModel = mongoose.model<IBooking>('Booking', bookingSchema);

export interface ISample extends Document {
  sampleCode: string;
  bookingId: mongoose.Types.ObjectId;
  bookingNumber: string;
  sampleType: string;
  laboratoryName: string;
  currentCustodyHolder: string;
  status: 'LABEL_GENERATED' | 'COLLECTED' | 'IN_TRANSIT' | 'RECEIVED' | 'ACCEPTED' | 'REJECTED';
  custodyEvents: Array<{
    eventType: string;
    actorName: string;
    actorRole: string;
    notes?: string;
    timestamp: Date;
  }>;
}

const sampleSchema = new Schema<ISample>(
  {
    sampleCode: { type: String, required: true, unique: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    bookingNumber: { type: String, required: true },
    sampleType: { type: String, required: true },
    laboratoryName: { type: String, required: true },
    currentCustodyHolder: { type: String, required: true },
    status: {
      type: String,
      enum: ['LABEL_GENERATED', 'COLLECTED', 'IN_TRANSIT', 'RECEIVED', 'ACCEPTED', 'REJECTED'],
      default: 'LABEL_GENERATED',
      index: true,
    },
    custodyEvents: {
      type: [
        {
          eventType: String,
          actorName: String,
          actorRole: String,
          notes: String,
          timestamp: Date,
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

export const SampleModel = mongoose.model<ISample>('Sample', sampleSchema);

export interface IMedicalReport extends Document {
  reportNumber: string;
  bookingNumber: string;
  laboratoryName: string;
  testName: string;
  patientReference: string;
  status:
    | 'AWAITING_SAMPLE'
    | 'PROCESSING'
    | 'AWAITING_CLINICAL_REVIEW'
    | 'APPROVED'
    | 'PUBLISHED'
    | 'DELAYED';
  version: number;
  storageKey: string;
  publishedAt?: Date;
}

const reportSchema = new Schema<IMedicalReport>(
  {
    reportNumber: { type: String, required: true, unique: true },
    bookingNumber: { type: String, required: true, index: true },
    laboratoryName: { type: String, required: true },
    testName: { type: String, required: true },
    patientReference: { type: String, required: true },
    status: {
      type: String,
      enum: [
        'AWAITING_SAMPLE',
        'PROCESSING',
        'AWAITING_CLINICAL_REVIEW',
        'APPROVED',
        'PUBLISHED',
        'DELAYED',
      ],
      default: 'PROCESSING',
      index: true,
    },
    version: { type: Number, default: 1 },
    storageKey: { type: String, required: true, select: false },
    publishedAt: { type: Date },
  },
  { timestamps: true },
);

export const MedicalReportModel = mongoose.model<IMedicalReport>('MedicalReport', reportSchema);
