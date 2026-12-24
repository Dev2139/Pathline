import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface ICustomerAccount extends Document {
  userId?: mongoose.Types.ObjectId;
  phone: string;
  phoneVerifiedAt?: Date;
  fullName?: string;
  email?: string;
  dateOfBirth?: Date;
  gender?: 'Male' | 'Female' | 'Other';
  isDemoAccount: boolean;
  status: 'ACTIVE' | 'SUSPENDED';
  payAtHomeAuthorized?: boolean;
  collectionPinCiphertext?: string;
  collectionPinVerifier?: string;
  collectionPinUpdatedAt?: Date;
  collectionPinResetCount: number;
  pinFailedAttempts?: number;
  pinLockedUntil?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const customerAccountSchema = new Schema<ICustomerAccount>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    phone: { type: String, required: true, unique: true, trim: true, index: true },
    phoneVerifiedAt: { type: Date },
    fullName: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true, sparse: true, unique: true },
    dateOfBirth: { type: Date },
    gender: { type: String, enum: ['Male', 'Female', 'Other'] },
    isDemoAccount: { type: Boolean, default: false, index: true },
    status: { type: String, enum: ['ACTIVE', 'SUSPENDED'], default: 'ACTIVE', index: true },
    payAtHomeAuthorized: { type: Boolean, default: false },
    collectionPinCiphertext: { type: String, select: false },
    collectionPinVerifier: { type: String, select: false },
    collectionPinUpdatedAt: { type: Date },
    collectionPinResetCount: { type: Number, default: 0, min: 0 },
    pinFailedAttempts: { type: Number, default: 0, min: 0 },
    pinLockedUntil: { type: Date },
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
  location?: { type: 'Point'; coordinates: [number, number] };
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
    location: {
      type: {
        type: String,
        enum: ['Point'],
      },
      coordinates: { type: [Number], default: undefined },
      _id: false,
    },
  },
  { timestamps: true },
);
customerAddressSchema.index({ customerId: 1, isDefault: 1 });
customerAddressSchema.index({ location: '2dsphere' });

export const CustomerAddressModel =
  (mongoose.models.CustomerAddress as Model<ICustomerAddress> | undefined) ??
  mongoose.model<ICustomerAddress>('CustomerAddress', customerAddressSchema);

// Shared by all serverless instances. Only keyed, time-bucketed identifiers are retained.
const otpLimitSchema = new Schema({
  _id: { type: String, required: true },
  count: { type: Number, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});
export const OtpLimitModel = mongoose.model('OtpLimit', otpLimitSchema);

export interface IOtpChallenge extends Document {
  phone: string;
  purpose: 'login' | 'register' | 'reset';
  validUntil: Date;
  accepted: boolean;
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
    purpose: { type: String, enum: ['login', 'register', 'reset'], required: true },
    validUntil: { type: Date, required: true },
    accepted: { type: Boolean, default: false },
    codeHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    sentAt: { type: Date, required: true },
    windowStartedAt: { type: Date, required: true },
    sendCount: { type: Number, default: 1, min: 1, max: 5 },
    verificationAttempts: { type: Number, default: 0, min: 0, max: 10 },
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
  memberCount: 1 | 2 | 3 | 4;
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
    packageId: { type: Schema.Types.ObjectId, ref: 'HealthPackage' },
    testId: { type: Schema.Types.ObjectId, ref: 'Test' },
    laboratoryId: { type: Schema.Types.ObjectId, ref: 'Laboratory' },
    configurationVersion: { type: Number, default: 1 },
    memberCount: { type: Number, enum: [1, 2, 3, 4], default: 1 },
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

export interface ICustomerCartItem {
  itemKey: string;
  itemType: 'PACKAGE' | 'TEST';
  itemId: mongoose.Types.ObjectId;
  slug: string;
  name: string;
  memberCount: 1 | 2 | 3 | 4;
  assignedPatientIds: mongoose.Types.ObjectId[];
  collectionMethod: 'HOME' | 'LAB_VISIT';
  city?: string;
  pincode?: string;
  addedAt: Date;
}

export interface ICustomerCart extends Document {
  customerId: mongoose.Types.ObjectId;
  items: ICustomerCartItem[];
  couponCode?: string;
  city?: string;
  pincode?: string;
}

const customerCartSchema = new Schema<ICustomerCart>(
  {
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'CustomerAccount',
      required: true,
      unique: true,
      index: true,
    },
    items: {
      type: [
        {
          itemKey: { type: String, required: true },
          itemType: { type: String, enum: ['PACKAGE', 'TEST'], required: true },
          itemId: { type: Schema.Types.ObjectId, required: true },
          slug: { type: String, required: true },
          name: { type: String, required: true },
          memberCount: { type: Number, enum: [1, 2, 3, 4], default: 1 },
          assignedPatientIds: { type: [{ type: Schema.Types.ObjectId, ref: 'CustomerPatient' }], default: [] },
          collectionMethod: { type: String, enum: ['HOME', 'LAB_VISIT'], default: 'HOME' },
          city: { type: String, trim: true },
          pincode: { type: String, trim: true },
          addedAt: { type: Date, default: () => new Date() },
        },
      ],
      default: [],
    },
    couponCode: { type: String, uppercase: true, trim: true },
    city: { type: String, trim: true },
    pincode: { type: String, trim: true },
  },
  { timestamps: true },
);

export const CustomerCartModel =
  (mongoose.models.CustomerCart as Model<ICustomerCart> | undefined) ??
  mongoose.model<ICustomerCart>('CustomerCart', customerCartSchema);

export interface ICustomerOrder extends Document {
  orderNumber: string;
  customerId: mongoose.Types.ObjectId;
  idempotencyKey?: string;
  addressId: mongoose.Types.ObjectId;
  addressSummary: string;
  city: string;
  state: string;
  pincode: string;
  appointmentDate: string;
  appointmentSlot: string;
  collectionSlotId?: mongoose.Types.ObjectId;
  items: Array<{
    itemType: 'PACKAGE' | 'TEST';
    itemId: mongoose.Types.ObjectId;
    name: string;
    slug: string;
    memberCount: number;
    assignedPatients: Array<{ patientId: mongoose.Types.ObjectId; fullName: string }>;
    collectionMethod: 'HOME' | 'LAB_VISIT';
    laboratoryId?: mongoose.Types.ObjectId;
    laboratoryName: string;
    unitPricePaise: number;
    groupDiscountPaise: number;
    lineTotalPaise: number;
    includedTestNames: string[];
  }>;
  overlappingTests: Array<{
    patientId: string;
    patientName: string;
    testName: string;
    packageNames: string[];
  }>;
  bookingIds: mongoose.Types.ObjectId[];
  subtotalPaise: number;
  groupDiscountPaise: number;
  couponDiscountPaise: number;
  collectionChargesPaise: number;
  taxPaise: number;
  totalPaise: number;
  couponCode?: string;
  paymentMethod: 'PAY_AT_COLLECTION' | 'ONLINE';
  paymentStatus: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
  status: 'CONFIRMED' | 'PARTIAL' | 'COMPLETED' | 'CANCELLED';
}

const customerOrderSchema = new Schema<ICustomerOrder>(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'CustomerAccount', required: true, index: true },
    idempotencyKey: { type: String, sparse: true, unique: true },
    addressId: { type: Schema.Types.ObjectId, ref: 'CustomerAddress', required: true },
    addressSummary: { type: String, required: true },
    city: { type: String, required: true, index: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true, index: true },
    appointmentDate: { type: String, required: true },
    appointmentSlot: { type: String, required: true },
    collectionSlotId: { type: Schema.Types.ObjectId, ref: 'CollectionSlot' },
    items: {
      type: [
        {
          itemType: { type: String, enum: ['PACKAGE', 'TEST'], required: true },
          itemId: { type: Schema.Types.ObjectId, required: true },
          name: { type: String, required: true },
          slug: { type: String, required: true },
          memberCount: { type: Number, required: true, min: 1, max: 4 },
          assignedPatients: {
            type: [
              {
                patientId: { type: Schema.Types.ObjectId, ref: 'CustomerPatient', required: true },
                fullName: { type: String, required: true },
              },
            ],
            default: [],
          },
          collectionMethod: { type: String, enum: ['HOME', 'LAB_VISIT'], default: 'HOME' },
          laboratoryId: { type: Schema.Types.ObjectId, ref: 'Laboratory' },
          laboratoryName: { type: String, required: true },
          unitPricePaise: { type: Number, required: true },
          groupDiscountPaise: { type: Number, default: 0 },
          lineTotalPaise: { type: Number, required: true },
          includedTestNames: { type: [String], default: [] },
        },
      ],
      default: [],
    },
    overlappingTests: {
      type: [
        {
          patientId: { type: String, required: true },
          patientName: { type: String, required: true },
          testName: { type: String, required: true },
          packageNames: { type: [String], default: [] },
        },
      ],
      default: [],
    },
    bookingIds: { type: [{ type: Schema.Types.ObjectId, ref: 'Booking' }], default: [] },
    subtotalPaise: { type: Number, required: true, min: 0 },
    groupDiscountPaise: { type: Number, default: 0, min: 0 },
    couponDiscountPaise: { type: Number, default: 0, min: 0 },
    collectionChargesPaise: { type: Number, default: 0, min: 0 },
    taxPaise: { type: Number, default: 0, min: 0 },
    totalPaise: { type: Number, required: true, min: 0 },
    couponCode: { type: String, uppercase: true, trim: true },
    paymentMethod: { type: String, enum: ['PAY_AT_COLLECTION', 'ONLINE'], required: true },
    paymentStatus: { type: String, enum: ['PENDING', 'PAID', 'FAILED', 'REFUNDED'], default: 'PENDING' },
    status: { type: String, enum: ['CONFIRMED', 'PARTIAL', 'COMPLETED', 'CANCELLED'], default: 'CONFIRMED' },
  },
  { timestamps: true },
);

export const CustomerOrderModel =
  (mongoose.models.CustomerOrder as Model<ICustomerOrder> | undefined) ??
  mongoose.model<ICustomerOrder>('CustomerOrder', customerOrderSchema);
