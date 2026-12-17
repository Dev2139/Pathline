import mongoose, { Schema, type Document } from 'mongoose';

export interface ILabBranch {
  branchCode: string;
  name: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone?: string;
  operatingHours?: string;
  isActive: boolean;
}

export interface ILaboratory extends Document {
  name: string;
  slug: string;
  laboratoryCode?: string;
  brandName?: string;
  laboratoryType?: string;
  state: string;
  district?: string;
  city: string;
  branchArea: string;
  address?: string;
  primaryPincode?: string;
  pincodes: string[];
  accreditations: string[];
  accreditationValidity?: string;
  dailyCapacity?: number;
  verificationStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  isActive: boolean;
  rating: number | null;
  reviewCount: number;
  reportTurnaroundHours: number;
  commissionBps: number;
  businessModel: 'COLLABORATION' | 'FRANCHISE';
  managingAdminId?: mongoose.Types.ObjectId;
  authorizedAdminIds: mongoose.Types.ObjectId[];
  contactEmail?: string;
  contactPhone?: string;
  registrationNumber?: string;
  operatingHours?: string;
  branches: ILabBranch[];
  suspensionReason?: string;
}

const labBranchSchema = new Schema<ILabBranch>(
  {
    branchCode: { type: String, required: true },
    name: { type: String, required: true },
    address: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true },
    phone: { type: String },
    operatingHours: { type: String, default: '07:00 AM - 08:00 PM' },
    isActive: { type: Boolean, default: true },
  },
  { _id: true },
);

const laboratorySchema = new Schema<ILaboratory>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    laboratoryCode: { type: String, sparse: true, unique: true, uppercase: true, trim: true },
    brandName: { type: String, trim: true },
    laboratoryType: { type: String, default: 'Diagnostic Pathology Lab' },
    state: { type: String, default: 'Maharashtra', index: true },
    district: { type: String, trim: true },
    city: { type: String, required: true, index: true },
    branchArea: { type: String, required: true },
    address: { type: String, trim: true },
    primaryPincode: { type: String, trim: true },
    pincodes: { type: [String], default: [] },
    accreditations: { type: [String], default: [] },
    accreditationValidity: { type: String, trim: true },
    dailyCapacity: { type: Number, default: 100 },
    verificationStatus: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'],
      default: 'PENDING',
      index: true,
    },
    isActive: { type: Boolean, default: true },
    rating: { type: Number, default: null },
    reviewCount: { type: Number, default: 0 },
    reportTurnaroundHours: { type: Number, default: 12 },
    commissionBps: { type: Number, default: 1500 },
    businessModel: {
      type: String,
      enum: ['COLLABORATION', 'FRANCHISE'],
      default: 'COLLABORATION',
      index: true,
    },
    managingAdminId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    authorizedAdminIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
    contactEmail: { type: String, lowercase: true, trim: true },
    contactPhone: { type: String, trim: true },
    registrationNumber: { type: String, trim: true },
    operatingHours: { type: String, default: '07:00 AM - 08:00 PM' },
    branches: { type: [labBranchSchema], default: [] },
    suspensionReason: { type: String },
  },
  { timestamps: true },
);

export const LaboratoryModel = mongoose.model<ILaboratory>('Laboratory', laboratorySchema);

export interface ICollectionAgent extends Document {
  userId?: mongoose.Types.ObjectId;
  fullName: string;
  phone: string;
  agentType: 'PHLEBOTOMIST' | 'COURIER';
  qualification: string;
  state: string;
  city: string;
  zone: string;
  pincodes: string[];
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  availability: 'ONLINE' | 'BUSY' | 'OFFLINE';
  activeAssignments: number;
  completedCollections: number;
  managingAdminId?: mongoose.Types.ObjectId;
  authorizedAdminIds: mongoose.Types.ObjectId[];
  authorizedLaboratoryIds: mongoose.Types.ObjectId[];
  lastLocation?: {
    lat: number;
    lng: number;
    accuracyMeters?: number;
    bookingNumber?: string;
    updatedAt: Date;
  };
  dispatchLocation?: { type: 'Point'; coordinates: [number, number]; updatedAt: Date };
  currentDutyStartedAt?: Date;
  lastSeenAt?: Date;
  kycVerified: boolean;
  suspensionReason?: string;
}

const agentSchema = new Schema<ICollectionAgent>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, unique: true },
    agentType: { type: String, enum: ['PHLEBOTOMIST', 'COURIER'], default: 'PHLEBOTOMIST' },
    qualification: { type: String, default: 'DMLT Certified Phlebotomist' },
    state: { type: String, default: 'Maharashtra', index: true },
    city: { type: String, required: true, index: true },
    zone: { type: String, required: true },
    pincodes: { type: [String], default: [] },
    approvalStatus: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'],
      default: 'PENDING',
      index: true,
    },
    availability: { type: String, enum: ['ONLINE', 'BUSY', 'OFFLINE'], default: 'ONLINE' },
    activeAssignments: { type: Number, default: 0 },
    completedCollections: { type: Number, default: 0 },
    managingAdminId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    authorizedAdminIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
    authorizedLaboratoryIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Laboratory' }],
      default: [],
    },
    lastLocation: {
      type: {
        lat: Number,
        lng: Number,
        accuracyMeters: Number,
        bookingNumber: String,
        updatedAt: Date,
      },
      required: false,
      _id: false,
    },
    dispatchLocation: {
      type: {
        type: { type: String, enum: ['Point'] },
        coordinates: { type: [Number] },
        updatedAt: Date,
      },
      required: false,
      _id: false,
    },
    currentDutyStartedAt: { type: Date },
    lastSeenAt: { type: Date },
    kycVerified: { type: Boolean, default: false },
    suspensionReason: { type: String },
  },
  { timestamps: true },
);

agentSchema.index({ dispatchLocation: '2dsphere' });

export const CollectionAgentModel = mongoose.model<ICollectionAgent>('CollectionAgent', agentSchema);
