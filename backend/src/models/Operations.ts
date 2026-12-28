import mongoose, { Schema, type Document } from 'mongoose';
import type {
  BookingState,
  DoorstepPaymentMode,
  LeadSource,
  SpecimenCondition,
} from '@pathline/shared-types';

export interface IBooking extends Document {
  submissionKey?: string;
  sourceCallbackId?: string;
  manualPayment?: 'CASH_PAID' | 'MANUAL_UPI' | 'PAY_AT_COLLECTION';
  manualSlotId?: mongoose.Types.ObjectId;
  bookingNumber: string;
  customerId?: mongoose.Types.ObjectId;
  customerName: string;
  customerPhoneMasked: string;
  patientName: string;
  state: string;
  city: string;
  pincode: string;
  addressSummary: string;
  collectionMethod?: 'HOME' | 'LAB_VISIT';
  declinedAgentIds?: mongoose.Types.ObjectId[];
  collectionLocation?: { type: 'Point'; coordinates: [number, number] };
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
  originalTotalPaise?: number;
  adminDiscountPercent?: number;
  adminDiscountPaise?: number;
  adminDiscountRemark?: string;
  packageId?: string;
  orderId?: mongoose.Types.ObjectId;
  isInternalTest?: boolean;
  configurationVersion?: number;
  packageSnapshot?: {
    preparation?:string;
    name: string;
    configurationVersion: number;
    includedTests: string[];
    parameterCount: number;
    unitPricePaise: number;
    collectionChargesPaise: number;
  };
  memberCount: 1 | 2 | 3 | 4;
  createdByAdminId?: string;
  managingAdminId?: mongoose.Types.ObjectId;
  dedicatedAgentUserId?: mongoose.Types.ObjectId;
  acceptanceStatus?: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CLARIFICATION_REQUESTED';
  acceptanceDeadline?: Date;
  agentAcceptedAt?: Date;
  acceptedAt?: Date;
  acceptedByUserId?: mongoose.Types.ObjectId;
  rejectionReason?: string;
  clarificationNote?: string;
  pinVerifiedAt?: Date;
  pinVerifiedByAgentId?: mongoose.Types.ObjectId;
  pickupOtpVerifiedAt?: Date;
  pickupOtpVerifiedByAgentId?: mongoose.Types.ObjectId;
  dropoffOtpBinding?: string;
  dropoffOtpVerifiedAt?: Date;
  dropoffOtpVerifiedByUserId?: mongoose.Types.ObjectId;
  dropoffOtpVerifiedByName?: string;
  smsLifecycle?: {
    confirmationSentAt?: Date;
    assignmentSentAt?: Date;
    rescheduledSentAt?: Date;
    cancellationSentAt?: Date;
    reportDeliveredSentAt?: Date;
    reminderSentCount?: number;
    lastReminderAt?: Date;
    lastSmsStatus?: string;
  };
  createdByAgentId?: mongoose.Types.ObjectId;
  createdByAgentName?: string;
  leadSource?: LeadSource;
  paymentCollectedByAgentId?: mongoose.Types.ObjectId;
  paymentCollectionMode?: DoorstepPaymentMode;
  paymentCollectionRef?: string;
  paymentCollectedAt?: Date;
  cashSettledToLab?: boolean;
  cashSettledAt?: Date;
  cashSettlementRef?: string;
  cashSettlementNote?: string;
  cashSettledBy?: string;
  collectionFailureReason?: string;
  handover?: {
    verificationMethod?: 'OTP' | 'MANUAL_PHOTO';
    receiverName: string;
    receiverStaffId?: string;
    receiverMobile?: string;
    receiverPhotoUrl?: string;
    sealIntact: boolean;
    coldChainConfirmed: boolean;
    specimenCondition: SpecimenCondition;
    signatureDataUrl?: string;
    notes?: string;
    handedOverAt: Date;
    handedOverByAgentId: mongoose.Types.ObjectId;
  };
  statusHistory: Array<{
    from: string;
    to: string;
    actorId: string;
    actorName?: string;
    actorRole: string;
    reason?: string;
    timestamp: Date;
  }>;
}

const bookingSchema = new Schema<IBooking>(
  {
    submissionKey: {type:String, unique:true, sparse:true},
    sourceCallbackId: {type:String, unique:true, sparse:true},
    manualPayment: String,
    manualSlotId: Schema.Types.ObjectId,
    bookingNumber: { type: String, required: true, unique: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'CustomerAccount', index: true },
    customerName: { type: String, required: true },
    customerPhoneMasked: { type: String, required: true },
    patientName: { type: String, required: true },
    state: { type: String, default: 'Maharashtra', index: true },
    city: { type: String, required: true, index: true },
    pincode: { type: String, required: true, index: true },
    addressSummary: { type: String, required: true },
    collectionMethod: { type: String, enum: ['HOME', 'LAB_VISIT'], default: 'HOME' },
    declinedAgentIds: [{ type: Schema.Types.ObjectId, ref: 'CollectionAgent' }],
    collectionLocation: {
      type: {
        type: String,
        enum: ['Point'],
      },
      coordinates: { type: [Number], default: undefined },
      _id: false,
    },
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
    originalTotalPaise: { type: Number, min: 0 },
    adminDiscountPercent: { type: Number, min: 0, max: 100 },
    adminDiscountPaise: { type: Number, min: 0 },
    adminDiscountRemark: { type: String, trim: true, maxlength: 300 },
    packageId: { type: String },
    orderId: { type: Schema.Types.ObjectId, ref: 'CustomerOrder', index: true },
    isInternalTest: { type: Boolean, default: false, index: true },
    configurationVersion: { type: Number },
    packageSnapshot: {
      type: {
        preparation:{type:String},
        name: { type: String },
        configurationVersion: { type: Number },
        includedTests: { type: [String], default: [] },
        parameterCount: { type: Number },
        unitPricePaise: { type: Number },
        collectionChargesPaise: { type: Number },
      },
      _id: false,
    },
    memberCount: { type: Number, enum: [1, 2, 3, 4], default: 1 },
    createdByAdminId: { type: String },
    managingAdminId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    dedicatedAgentUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    acceptanceStatus: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'CLARIFICATION_REQUESTED'],
      default: 'PENDING',
    },
    acceptanceDeadline: { type: Date },
    agentAcceptedAt: Date,
    acceptedAt: { type: Date },
    acceptedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    rejectionReason: { type: String },
    clarificationNote: { type: String },
    pinVerifiedAt: { type: Date },
    pinVerifiedByAgentId: { type: Schema.Types.ObjectId, ref: 'CollectionAgent', index: true },
    pickupOtpVerifiedAt: { type: Date },
    pickupOtpVerifiedByAgentId: { type: Schema.Types.ObjectId, ref: 'CollectionAgent' },
    dropoffOtpBinding: String,
    dropoffOtpVerifiedAt: { type: Date },
    dropoffOtpVerifiedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    dropoffOtpVerifiedByName: { type: String },
    smsLifecycle: {
      type: {
        confirmationSentAt: { type: Date },
        assignmentSentAt: { type: Date },
        rescheduledSentAt: { type: Date },
        cancellationSentAt: { type: Date },
        reportDeliveredSentAt: { type: Date },
        reminderSentCount: { type: Number, default: 0 },
        lastReminderAt: { type: Date },
        lastSmsStatus: { type: String },
      },
      _id: false,
    },
    createdByAgentId: { type: Schema.Types.ObjectId, ref: 'CollectionAgent', index: true },
    createdByAgentName: { type: String, trim: true },
    leadSource: {
      type: String,
      enum: ['CUSTOMER_DIRECT', 'AGENT_SELF_COLLECT', 'AGENT_SAMPLE_ONLY', 'AGENT_LEAD_ONLY'],
      default: 'CUSTOMER_DIRECT',
      index: true,
    },
    paymentCollectedByAgentId: { type: Schema.Types.ObjectId, ref: 'CollectionAgent' },
    paymentCollectionMode: { type: String, enum: ['CASH', 'UPI'] },
    paymentCollectionRef: { type: String, trim: true },
    paymentCollectedAt: { type: Date },
    cashSettledToLab: { type: Boolean, default: false, index: true },
    cashSettledAt: { type: Date },
    cashSettlementRef: { type: String, trim: true },
    cashSettlementNote: { type: String, trim: true },
    cashSettledBy: { type: String, trim: true },
    collectionFailureReason: { type: String, trim: true },
    handover: {
      type: {
        verificationMethod: { type: String, enum: ['OTP', 'MANUAL_PHOTO'], default: 'OTP' },
        receiverName: { type: String, required: true },
        receiverStaffId: { type: String },
        receiverMobile: { type: String },
        receiverPhotoUrl: { type: String },
        sealIntact: { type: Boolean, default: true },
        coldChainConfirmed: { type: Boolean, default: true },
        specimenCondition: {
          type: String,
          enum: ['GOOD', 'HEMOLYZED', 'CLOTTED', 'INSUFFICIENT', 'LEAKAGE', 'WRONG_TUBE', 'UNLABELLED'],
          default: 'GOOD',
        },
        signatureDataUrl: { type: String },
        notes: { type: String },
        handedOverAt: { type: Date, required: true },
        handedOverByAgentId: { type: Schema.Types.ObjectId, ref: 'CollectionAgent', required: true },
      },
      _id: false,
    },
    statusHistory: {
      type: [
        {
          from: String,
          to: String,
          actorId: String,
          actorName: String,
          actorRole: String,
          reason: String,
          timestamp: Date,
        },
      ],
      default: [],
    },
  },
  { timestamps: true, optimisticConcurrency: true },
);
bookingSchema.index({assignedAgentId:1,appointmentDate:1,appointmentSlot:1,status:1});
bookingSchema.index({ status: 1, acceptanceStatus: 1, pincode: 1, appointmentDate: 1 });
bookingSchema.index({ pincode: 1, status: 1, createdAt: -1 });
bookingSchema.index({ customerId: 1, createdAt: -1 });
bookingSchema.index({ state: 1, status: 1, appointmentDate: -1 });
bookingSchema.index({ manualPayment: 1, paymentCollectionMode: 1, cashSettledToLab: 1 });
bookingSchema.index({ createdByAgentId: 1, leadSource: 1, status: 1 });
bookingSchema.index({ laboratoryId: 1, status: 1, appointmentDate: -1 });
bookingSchema.index({ status: 1, dispatchEligibleAt: 1 });
bookingSchema.index({createdAt:-1,_id:-1});
bookingSchema.index({ collectionLocation: '2dsphere' });

export const BookingModel = mongoose.model<IBooking>('Booking', bookingSchema);

export interface ISample extends Document {
  handover?:IBooking['handover'];
  updatedAt?:Date;
  sampleCode: string;
  bookingId: mongoose.Types.ObjectId;
  bookingNumber: string;
  sampleType: string;
  laboratoryId?: mongoose.Types.ObjectId;
  laboratoryName: string;
  collectedByAgentId?: mongoose.Types.ObjectId;
  currentCustodyHolder: string;
  status: 'LABEL_GENERATED' | 'COLLECTED' | 'IN_TRANSIT' | 'RECEIVED' | 'ACCEPTED' | 'REJECTED';
  rejectionReason?: string;
  barcode?: string;
  containerType?: string;
  fastingConfirmed?: boolean;
  quantityMl?: number;
  collectedByName?: string;
  condition?: 'GOOD' | 'HEMOLYZED' | 'CLOTTED' | 'INSUFFICIENT' | 'LEAKAGE' | 'WRONG_TUBE' | 'UNLABELLED';
  department?: string;
  storageLocation?: string;
  storageTemp?: string;
  collectedAt?: Date;
  receivedAt?: Date;
  dropoffOtpVerifiedAt?: Date;
  dropoffOtpVerifiedByUserId?: mongoose.Types.ObjectId;
  dropoffOtpVerifiedByName?: string;
  disposedAt?: Date;
  disposalMethod?: string;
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
    handover: {type:Schema.Types.Mixed,select:false},
    sampleCode: { type: String, required: true, unique: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    bookingNumber: { type: String, required: true },
    sampleType: { type: String, required: true },
    laboratoryId: { type: Schema.Types.ObjectId, ref: 'Laboratory', index: true },
    laboratoryName: { type: String, required: true },
    collectedByAgentId: { type: Schema.Types.ObjectId, ref: 'CollectionAgent', index: true },
    currentCustodyHolder: { type: String, required: true },
    status: {
      type: String,
      enum: ['LABEL_GENERATED', 'COLLECTED', 'IN_TRANSIT', 'RECEIVED', 'ACCEPTED', 'REJECTED'],
      default: 'LABEL_GENERATED',
      index: true,
    },
    rejectionReason: { type: String },
    barcode: { type: String },
    containerType: { type: String },
    fastingConfirmed: { type: Boolean },
    quantityMl: { type: Number, min: 0 },
    collectedByName: { type: String },
    condition: {
      type: String,
      enum: ['GOOD', 'HEMOLYZED', 'CLOTTED', 'INSUFFICIENT', 'LEAKAGE', 'WRONG_TUBE', 'UNLABELLED'],
      default: 'GOOD',
    },
    department: { type: String },
    storageLocation: { type: String },
    storageTemp: { type: String },
    collectedAt: { type: Date },
    receivedAt: { type: Date },
    dropoffOtpVerifiedAt: { type: Date },
    dropoffOtpVerifiedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    dropoffOtpVerifiedByName: { type: String },
    disposedAt: { type: Date },
    disposalMethod: { type: String },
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
  { timestamps: true, optimisticConcurrency: true },
);
sampleSchema.index({ bookingNumber: 1 });

export const SampleModel = mongoose.model<ISample>('Sample', sampleSchema);

export interface IReportParameterResult {
  parameterCode?: string;
  parameterName: string;
  resultType?: 'NUMERIC' | 'QUALITATIVE' | 'TEXTUAL' | 'POSITIVE_NEGATIVE' | 'DETECTED_NOT_DETECTED';
  value: string;
  numericValue?: number;
  unit?: string;
  referenceRange?: string;
  methodology?: string;
  flag: 'NORMAL' | 'LOW' | 'HIGH' | 'ABNORMAL' | 'CRITICAL';
  remarks?: string;
  enteredBy?: string;
  enteredAt?: Date;
}

export interface ICriticalAckEvent {
  recipient: string;
  method: string;
  readBackConfirmed: boolean;
  acknowledgedBy: string;
  notes?: string;
  timestamp: Date;
}

export interface IMedicalReport extends Document {
  reportNumber: string;
  bookingId?: mongoose.Types.ObjectId;
  bookingNumber: string;
  customerId?: mongoose.Types.ObjectId;
  laboratoryId?: mongoose.Types.ObjectId;
  laboratoryName: string;
  testName: string;
  patientReference: string;
  department?: string;
  priority?: 'ROUTINE' | 'URGENT' | 'STAT';
  status:
    | 'AWAITING_SAMPLE'
    | 'PROCESSING'
    | 'AWAITING_CLINICAL_REVIEW'
    | 'APPROVED'
    | 'PUBLISHED'
    | 'CORRECTED'
    | 'WITHDRAWN'
    | 'DELAYED';
  version: number;
  storageKey: string;
  encryptedPayload?: string;
  originalFileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  sha256?: string;
  assignedTechnicianId?: mongoose.Types.ObjectId;
  assignedTechnicianName?: string;
  processingStartedAt?: Date;
  processingCompletedAt?: Date;
  expectedCompletionAt?: Date;
  repeatRequested?: boolean;
  repeatReason?: string;
  processingException?: string;
  results?: IReportParameterResult[];
  resultsIsDraft?: boolean;
  criticalFlagsCount?: number;
  criticalAcknowledged?: boolean;
  criticalAckEvents?: ICriticalAckEvent[];
  clinicalRemarks?: string;
  returnedReason?: string;
  signatoryName?: string;
  signatoryQualification?: string;
  reauthVerifiedAt?: Date;
  uploadedByUserId?: mongoose.Types.ObjectId;
  verifiedByUserId?: mongoose.Types.ObjectId;
  verifiedAt?: Date;
  publishedByUserId?: mongoose.Types.ObjectId;
  publishedAt?: Date;
  versions: Array<{
    version: number;
    status: string;
    originalFileName?: string;
    notes?: string;
    actorId: string;
    actorName: string;
    timestamp: Date;
  }>;
}

const reportSchema = new Schema<IMedicalReport>(
  {
    reportNumber: { type: String, required: true, unique: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', index: true },
    bookingNumber: { type: String, required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'CustomerAccount', index: true },
    laboratoryId: { type: Schema.Types.ObjectId, ref: 'Laboratory', index: true },
    laboratoryName: { type: String, required: true },
    testName: { type: String, required: true },
    patientReference: { type: String, required: true },
    department: { type: String, default: 'General Pathology', index: true },
    priority: { type: String, enum: ['ROUTINE', 'URGENT', 'STAT'], default: 'ROUTINE' },
    status: {
      type: String,
      enum: [
        'AWAITING_SAMPLE',
        'PROCESSING',
        'AWAITING_CLINICAL_REVIEW',
        'APPROVED',
        'PUBLISHED',
        'CORRECTED',
        'WITHDRAWN',
        'DELAYED',
      ],
      default: 'PROCESSING',
      index: true,
    },
    version: { type: Number, default: 1 },
    storageKey: { type: String, required: true, select: false },
    encryptedPayload: { type: String, select: false },
    originalFileName: { type: String },
    mimeType: { type: String },
    sizeBytes: { type: Number },
    sha256: { type: String },
    assignedTechnicianId: { type: Schema.Types.ObjectId, ref: 'User' },
    assignedTechnicianName: { type: String },
    processingStartedAt: { type: Date },
    processingCompletedAt: { type: Date },
    expectedCompletionAt: { type: Date },
    repeatRequested: { type: Boolean, default: false },
    repeatReason: { type: String },
    processingException: { type: String },
    results: {
      type: [
        {
          parameterCode: String,
          parameterName: String,
          resultType: String,
          value: String,
          numericValue: Number,
          unit: String,
          referenceRange: String,
          methodology: String,
          flag: {
            type: String,
            enum: ['NORMAL', 'LOW', 'HIGH', 'ABNORMAL', 'CRITICAL'],
            default: 'NORMAL',
          },
          remarks: String,
          enteredBy: String,
          enteredAt: Date,
        },
      ],
      default: [],
    },
    resultsIsDraft: { type: Boolean, default: true },
    criticalFlagsCount: { type: Number, default: 0 },
    criticalAcknowledged: { type: Boolean, default: false },
    criticalAckEvents: {
      type: [
        {
          recipient: String,
          method: String,
          readBackConfirmed: Boolean,
          acknowledgedBy: String,
          notes: String,
          timestamp: Date,
        },
      ],
      default: [],
    },
    clinicalRemarks: { type: String },
    returnedReason: { type: String },
    signatoryName: { type: String },
    signatoryQualification: { type: String },
    reauthVerifiedAt: { type: Date },
    uploadedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    verifiedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },
    publishedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    publishedAt: { type: Date },
    versions: {
      type: [
        {
          version: Number,
          status: String,
          originalFileName: String,
          notes: String,
          actorId: String,
          actorName: String,
          timestamp: Date,
        },
      ],
      default: [],
    },
  },
  { timestamps: true, optimisticConcurrency: true },
);

export const MedicalReportModel = mongoose.model<IMedicalReport>('MedicalReport', reportSchema);
