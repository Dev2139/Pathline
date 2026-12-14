import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface ICustomerAccount extends Document {
  phone: string;
  phoneVerifiedAt?: Date;
  fullName?: string;
  email?: string;
  dateOfBirth?: Date;
  gender?: 'Male' | 'Female' | 'Other';
  isDemoAccount: boolean;
  status: 'ACTIVE' | 'SUSPENDED';
}

const customerAccountSchema = new Schema<ICustomerAccount>(
  {
    phone: { type: String, required: true, unique: true, trim: true, index: true },
    phoneVerifiedAt: { type: Date },
    fullName: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true, sparse: true, unique: true },
    dateOfBirth: { type: Date },
    gender: { type: String, enum: ['Male', 'Female', 'Other'] },
    isDemoAccount: { type: Boolean, default: false, index: true },
    status: { type: String, enum: ['ACTIVE', 'SUSPENDED'], default: 'ACTIVE', index: true },
  },
  { timestamps: true },
);

export const CustomerAccountModel =
  (mongoose.models.CustomerAccount as Model<ICustomerAccount> | undefined) ??
  mongoose.model<ICustomerAccount>('CustomerAccount', customerAccountSchema);

export type PatientRelationship =
  | 'Self'
  | 'Spouse'
  | 'Father'
  | 'Mother'
  | 'Son'
  | 'Daughter'
  | 'Brother'
  | 'Sister'
  | 'Grandfather'
  | 'Grandmother'
  | 'Other';

export interface ICustomerPatient extends Document {
  customerId: mongoose.Types.ObjectId;
  fullName: string;
  relationship: PatientRelationship;
  dateOfBirth: Date;
  gender: 'Male' | 'Female' | 'Other';
  phone?: string;
  consentConfirmed: boolean;
  isActive: boolean;
}

const customerPatientSchema = new Schema<ICustomerPatient>(
  {
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'CustomerAccount',
      required: true,
      index: true,
    },
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    relationship: {
      type: String,
      enum: [
        'Self',
        'Spouse',
        'Father',
        'Mother',
        'Son',
        'Daughter',
        'Brother',
        'Sister',
        'Grandfather',
        'Grandmother',
        'Other',
      ],
      required: true,
    },
    dateOfBirth: { type: Date, required: true },
    gender: { type: String, enum: ['Male', 'Female', 'Other'], required: true },
    phone: { type: String, trim: true },
    consentConfirmed: { type: Boolean, required: true, default: false },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);
customerPatientSchema.index(
  { customerId: 1, relationship: 1 },
  { unique: true, partialFilterExpression: { relationship: 'Self', isActive: true } },
);

export const CustomerPatientModel =
  (mongoose.models.CustomerPatient as Model<ICustomerPatient> | undefined) ??
  mongoose.model<ICustomerPatient>('CustomerPatient', customerPatientSchema);

export interface ICustomerAddress extends Document {
  customerId: mongoose.Types.ObjectId;
  label: 'Home' | 'Office' | 'Other';
  houseNumber: string;
  buildingName?: string;
  street: string;
  area: string;
  landmark?: string;
  pincode: string;
  city: string;
  state: string;
  isDefault: boolean;
  serviceable: boolean;
  serviceabilityCheckedAt?: Date;
  isActive: boolean;
}

const customerAddressSchema = new Schema<ICustomerAddress>(
  {
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'CustomerAccount',
      required: true,
      index: true,
    },
    label: { type: String, enum: ['Home', 'Office', 'Other'], required: true },
    houseNumber: { type: String, required: true, trim: true, maxlength: 120 },
    buildingName: { type: String, trim: true, maxlength: 160 },
    street: { type: String, required: true, trim: true, maxlength: 240 },
    area: { type: String, required: true, trim: true, maxlength: 160 },
    landmark: { type: String, trim: true, maxlength: 160 },
    pincode: { type: String, required: true, match: /^[1-9]\d{5}$/, index: true },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    state: { type: String, required: true, trim: true, maxlength: 100 },
    isDefault: { type: Boolean, default: false },
    serviceable: { type: Boolean, default: false },
    serviceabilityCheckedAt: { type: Date },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);
customerAddressSchema.index({ customerId: 1, isDefault: 1 });

export const CustomerAddressModel =
  (mongoose.models.CustomerAddress as Model<ICustomerAddress> | undefined) ??
  mongoose.model<ICustomerAddress>('CustomerAddress', customerAddressSchema);

export interface IOtpChallenge extends Document {
  phone: string;
  codeHash: string;
  expiresAt: Date;
  sentAt: Date;
  windowStartedAt: Date;
  sendCount: number;
  verificationAttempts: number;
}

const otpChallengeSchema = new Schema<IOtpChallenge>(
  {
    phone: { type: String, required: true, unique: true, index: true },
    codeHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    sentAt: { type: Date, required: true },
    windowStartedAt: { type: Date, required: true },
    sendCount: { type: Number, default: 1, min: 1, max: 5 },
    verificationAttempts: { type: Number, default: 0, min: 0, max: 5 },
  },
  { timestamps: true },
);
otpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const OtpChallengeModel =
  (mongoose.models.OtpChallenge as Model<IOtpChallenge> | undefined) ??
  mongoose.model<IOtpChallenge>('OtpChallenge', otpChallengeSchema);

export type BookingDraftStatus = 'IN_PROGRESS' | 'CONFIRMED' | 'EXPIRED';

export interface ICustomerBookingDraft extends Document {
  tokenHash: string;
  customerId?: mongoose.Types.ObjectId;
  bookingKind: 'PACKAGE' | 'TEST';
  packageId?: mongoose.Types.ObjectId;
  testId?: mongoose.Types.ObjectId;
  laboratoryId?: mongoose.Types.ObjectId;
  configurationVersion?: number;
  memberCount: 1 | 2;
  quotedTotalPaise: number;
  patientIds: mongoose.Types.ObjectId[];
  addressId?: mongoose.Types.ObjectId;
  collectionSlotId?: mongoose.Types.ObjectId;
  paymentMethod?: 'PAY_AT_COLLECTION' | 'ONLINE';
  status: BookingDraftStatus;
  currentStep: number;
  consentAccepted: boolean;
  expiresAt: Date;
  bookingId?: mongoose.Types.ObjectId;
}

const customerBookingDraftSchema = new Schema<ICustomerBookingDraft>(
  {
    tokenHash: { type: String, required: true, unique: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'CustomerAccount', index: true },
    bookingKind: { type: String, enum: ['PACKAGE', 'TEST'], default: 'PACKAGE' },
    packageId: { type: Schema.Types.ObjectId, ref: 'HealthPackage', required: false },
    testId: { type: Schema.Types.ObjectId, ref: 'Test', required: false },
    laboratoryId: { type: Schema.Types.ObjectId, ref: 'Laboratory' },
    configurationVersion: { type: Number, default: 1 },
    memberCount: { type: Number, enum: [1, 2], default: 1 },
    quotedTotalPaise: { type: Number, required: true, min: 100 },
    patientIds: { type: [{ type: Schema.Types.ObjectId, ref: 'CustomerPatient' }], default: [] },
    addressId: { type: Schema.Types.ObjectId, ref: 'CustomerAddress' },
    collectionSlotId: { type: Schema.Types.ObjectId, ref: 'CollectionSlot' },
    paymentMethod: { type: String, enum: ['PAY_AT_COLLECTION', 'ONLINE'] },
    status: {
      type: String,
      enum: ['IN_PROGRESS', 'CONFIRMED', 'EXPIRED'],
      default: 'IN_PROGRESS',
      index: true,
    },
    currentStep: { type: Number, default: 0, min: 0, max: 7 },
    consentAccepted: { type: Boolean, default: false },
    expiresAt: { type: Date, required: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking' },
  },
  { timestamps: true },
);
customerBookingDraftSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const CustomerBookingDraftModel =
  (mongoose.models.CustomerBookingDraft as Model<ICustomerBookingDraft> | undefined) ??
  mongoose.model<ICustomerBookingDraft>('CustomerBookingDraft', customerBookingDraftSchema);

export interface ICollectionSlot extends Document {
  laboratoryId: mongoose.Types.ObjectId;
  pincode: string;
  date: string;
  startTime: string;
  endTime: string;
  capacity: number;
  reservedCount: number;
  bookedCount: number;
  isActive: boolean;
}

const collectionSlotSchema = new Schema<ICollectionSlot>(
  {
    laboratoryId: { type: Schema.Types.ObjectId, ref: 'Laboratory', required: true, index: true },
    pincode: { type: String, required: true, match: /^[1-9]\d{5}$/, index: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    capacity: { type: Number, required: true, min: 1 },
    reservedCount: { type: Number, default: 0, min: 0 },
    bookedCount: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);
collectionSlotSchema.index(
  { laboratoryId: 1, pincode: 1, date: 1, startTime: 1, endTime: 1 },
  { unique: true },
);

export const CollectionSlotModel =
  (mongoose.models.CollectionSlot as Model<ICollectionSlot> | undefined) ??
  mongoose.model<ICollectionSlot>('CollectionSlot', collectionSlotSchema);

export interface ISlotReservation extends Document {
  draftId: mongoose.Types.ObjectId;
  slotId: mongoose.Types.ObjectId;
  expiresAt: Date;
  status: 'HELD' | 'CONFIRMED' | 'RELEASED';
}

const slotReservationSchema = new Schema<ISlotReservation>(
  {
    draftId: {
      type: Schema.Types.ObjectId,
      ref: 'CustomerBookingDraft',
      required: true,
      unique: true,
    },
    slotId: { type: Schema.Types.ObjectId, ref: 'CollectionSlot', required: true, index: true },
    expiresAt: { type: Date, required: true, index: true },
    status: { type: String, enum: ['HELD', 'CONFIRMED', 'RELEASED'], default: 'HELD', index: true },
  },
  { timestamps: true },
);

export const SlotReservationModel =
  (mongoose.models.SlotReservation as Model<ISlotReservation> | undefined) ??
  mongoose.model<ISlotReservation>('SlotReservation', slotReservationSchema);

export interface IBookingPatient extends Document {
  bookingId: mongoose.Types.ObjectId;
  patientId: mongoose.Types.ObjectId;
  fullName: string;
  relationship: PatientRelationship;
  dateOfBirth: Date;
  gender: 'Male' | 'Female' | 'Other';
  sampleCode?: string;
}

const bookingPatientSchema = new Schema<IBookingPatient>(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'CustomerPatient', required: true },
    fullName: { type: String, required: true },
    relationship: { type: String, required: true },
    dateOfBirth: { type: Date, required: true },
    gender: { type: String, enum: ['Male', 'Female', 'Other'], required: true },
    sampleCode: { type: String },
  },
  { timestamps: true },
);
bookingPatientSchema.index({ bookingId: 1, patientId: 1 }, { unique: true });

export const BookingPatientModel =
  (mongoose.models.BookingPatient as Model<IBookingPatient> | undefined) ??
  mongoose.model<IBookingPatient>('BookingPatient', bookingPatientSchema);

export interface ICustomerPayment extends Document {
  bookingId: mongoose.Types.ObjectId;
  customerId: mongoose.Types.ObjectId;
  method: 'PAY_AT_COLLECTION' | 'ONLINE';
  amountPaise: number;
  currency: 'INR';
  status: 'PENDING' | 'CREATED' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED';
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  verifiedAt?: Date;
}

const customerPaymentSchema = new Schema<ICustomerPayment>(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'CustomerAccount',
      required: true,
      index: true,
    },
    method: { type: String, enum: ['PAY_AT_COLLECTION', 'ONLINE'], required: true },
    amountPaise: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['INR'], default: 'INR' },
    status: {
      type: String,
      enum: ['PENDING', 'CREATED', 'SUCCEEDED', 'FAILED', 'CANCELLED'],
      default: 'PENDING',
      index: true,
    },
    gatewayOrderId: { type: String, sparse: true, unique: true },
    gatewayPaymentId: { type: String, sparse: true, unique: true },
    verifiedAt: { type: Date },
  },
  { timestamps: true },
);

export const CustomerPaymentModel =
  (mongoose.models.CustomerPayment as Model<ICustomerPayment> | undefined) ??
  mongoose.model<ICustomerPayment>('CustomerPayment', customerPaymentSchema);
