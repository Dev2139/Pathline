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
  logoUrl?: string;
  laboratoryType?: string;
  state: string;
  district?: string;
  zoneTerritory?: string;
  city: string;
  branchArea: string;
  address?: string;
  primaryPincode?: string;
  pincodes: string[];
  latitude?: number;
  longitude?: number;
  showOnNearbyLabs?: boolean;
  accreditations: string[];
  accreditationStatus?: 'NABL' | 'ISO_15189' | 'CAP' | 'PENDING_VERIFICATION' | 'NOT_ACCREDITED';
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
  contactPersonName?: string;
  dropReceiver?: { name: string; mobile: string; staffId: string; designation: string; active: boolean };
  contactPersonMobile?: string;
  contactPersonDesignation?: string;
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
    brandName: { type: String, trim: true, default: 'PATHLINE Diagnostics' },
    logoUrl: { type: String, trim: true },
    laboratoryType: { type: String, default: 'Franchise Diagnostic Centre' },
    state: { type: String, default: 'Uttarakhand', index: true },
    district: { type: String, trim: true },
    zoneTerritory: { type: String, trim: true },
    city: { type: String, required: true, index: true },
    branchArea: { type: String, required: true },
    address: { type: String, trim: true },
    primaryPincode: { type: String, trim: true },
    pincodes: { type: [String], default: [] },
    latitude: { type: Number },
    longitude: { type: Number },
    showOnNearbyLabs: { type: Boolean, default: true },
    accreditations: { type: [String], default: [] },
    accreditationStatus: {
      type: String,
      enum: ['NABL', 'ISO_15189', 'CAP', 'PENDING_VERIFICATION', 'NOT_ACCREDITED'],
      default: 'PENDING_VERIFICATION',
    },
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
    contactPersonName: { type: String, trim: true },
    dropReceiver: {
      type: new Schema({
        name: {type:String,required:true,maxlength:30},
        mobile: {type:String,required:true,match:/^\+91[6-9]\d{9}$/},
        staffId: {type:String,required:true,maxlength:40},
        designation: {type:String,required:true,maxlength:80},
        active: {type:Boolean,required:true}
      },{_id:false}),
      select:false
    },
    contactPersonMobile: { type: String, trim: true },
    contactPersonDesignation: { type: String, trim: true },
    registrationNumber: { type: String, trim: true },
    operatingHours: { type: String, default: '07:00 AM - 08:00 PM' },
    branches: { type: [labBranchSchema], default: [] },
    suspensionReason: { type: String },
  },
  { timestamps: true },
);

export const LaboratoryModel = mongoose.model<ILaboratory>('Laboratory', laboratorySchema);

export interface ICollectionAgent extends Document {
  controlledTestOnly?: boolean;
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
  showAwardsSection?: boolean;
  suspensionReason?: string;
  employeeCode?: string;
  experienceYears?: number;
  languagesKnown?: string[];
  residentialAddress?: string;
  vehicleType?: string;
  vehicleNumber?: string;
  payoutAccount?: {
    mode: 'UPI' | 'BANK';
    upiId?: string;
    bankName?: string;
    accountHolderName?: string;
    accountNumberMasked?: string;
    ifscCode?: string;
  };
}

const agentSchema = new Schema<ICollectionAgent>(
  {
    controlledTestOnly: { type: Boolean, immutable: true },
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
      _id: false,
    },
    dispatchLocation: {
      type: { type: String, enum: ['Point'] },
      coordinates: { type: [Number], default: undefined },
      updatedAt: Date,
      _id: false,
    },
    currentDutyStartedAt: { type: Date },
    lastSeenAt: { type: Date },
    kycVerified: { type: Boolean, default: false },
    showAwardsSection: { type: Boolean, default: true },
    suspensionReason: { type: String },
    employeeCode: { type: String, trim: true },
    experienceYears: { type: Number, min: 0, max: 60 },
    languagesKnown: { type: [String], default: [] },
    residentialAddress: { type: String, trim: true },
    vehicleType: { type: String, trim: true },
    vehicleNumber: { type: String, trim: true },
    payoutAccount: {
      type: {
        mode: { type: String, enum: ['UPI', 'BANK'], default: 'UPI' },
        upiId: { type: String, trim: true },
        bankName: { type: String, trim: true },
        accountHolderName: { type: String, trim: true },
        accountNumberMasked: { type: String, trim: true },
        ifscCode: { type: String, uppercase: true, trim: true },
      },
      _id: false,
    },
  },
  { timestamps: true },
);

agentSchema.index({ approvalStatus: 1, kycVerified: 1, availability: 1, pincodes: 1 });
agentSchema.index({ state: 1, approvalStatus: 1, city: 1 });
agentSchema.index({ dispatchLocation: '2dsphere' });

export const CollectionAgentModel = mongoose.model<ICollectionAgent>('CollectionAgent', agentSchema);
