import mongoose, { Schema, type Document } from 'mongoose';
import type { AccountStatus, PortalAudience } from '@pathline/shared-types';

export interface IUser extends Document {
  email?: string;
  phone?: string;
  collectionReceiptMobile?: string;
  testContactPhone?: string;
  fullName: string;
  passwordHash?: string;
  role: string;
  roles: string[];
  portalScope: PortalAudience;
  portalScopes: PortalAudience[];
  scopeType: 'GLOBAL' | 'REGIONAL';
  laboratoryId?: mongoose.Types.ObjectId;
  laboratoryName?: string;
  collectionAgentId?: mongoose.Types.ObjectId;
  customerAccountId?: mongoose.Types.ObjectId;
  assignedStates: string[];
  assignedCities: string[];
  assignedPincodes: string[];
  assignedLaboratoryIds: mongoose.Types.ObjectId[];
  assignedAgentIds: mongoose.Types.ObjectId[];
  permissions: string[];
  allowedSections?: string[];
  staffType?: 'LAB_USER' | 'SUPPORT_ADMIN';
  assignedRegions: string[];
  canGiveDiscount?: boolean;
  maxDiscountPercent?: number;
  mfaEnabled: boolean;
  mfaSecret?: string;
  status: AccountStatus;
  tokenVersion: number;
  failedLoginAttempts: number;
  lockedUntil?: Date;
  lastLoginAt?: Date;
  suspendedReason?: string;
}

const userSchema = new Schema<IUser>(
  {
    email: { type: String, sparse: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, sparse: true, unique: true, trim: true },
    collectionReceiptMobile: { type: String, select: false },
    testContactPhone: { type: String, select: false, immutable: true },
    fullName: { type: String, required: true, trim: true },
    passwordHash: { type: String },
    role: { type: String, required: true },
    roles: { type: [String], default: [] },
    portalScope: {
      type: String,
      enum: ['customer', 'agent', 'laboratory', 'admin', 'super-admin'],
      required: true,
    },
    portalScopes: {
      type: [String],
      enum: ['customer', 'agent', 'laboratory', 'admin', 'super-admin'],
      default: [],
    },
    scopeType: { type: String, enum: ['GLOBAL', 'REGIONAL'], default: 'REGIONAL' },
    laboratoryId: { type: Schema.Types.ObjectId, ref: 'Laboratory', index: true },
    laboratoryName: { type: String },
    collectionAgentId: { type: Schema.Types.ObjectId, ref: 'CollectionAgent', index: true },
    customerAccountId: { type: Schema.Types.ObjectId, ref: 'CustomerAccount', index: true },
    assignedStates: { type: [String], default: [] },
    assignedCities: { type: [String], default: [] },
    assignedPincodes: { type: [String], default: [] },
    assignedLaboratoryIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Laboratory' }],
      default: [],
    },
    assignedAgentIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'CollectionAgent' }],
      default: [],
    },
    permissions: { type: [String], default: [] },
    allowedSections: { type: [String], default: [] },
    staffType: { type: String, enum: ['LAB_USER', 'SUPPORT_ADMIN'] },
    assignedRegions: { type: [String], default: [] },
    canGiveDiscount: { type: Boolean, default: false },
    maxDiscountPercent: { type: Number, min: 0, max: 100, default: 0 },
    mfaEnabled: { type: Boolean, default: false },
    mfaSecret: { type: String },
    status: {
      type: String,
      enum: ['INVITED', 'PENDING_ACTIVATION', 'ACTIVE', 'SUSPENDED', 'DISABLED'],
      default: 'ACTIVE',
    },
    tokenVersion: { type: Number, default: 0 },
    failedLoginAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date },
    lastLoginAt: { type: Date },
    suspendedReason: { type: String },
  },
  { timestamps: true },
);

userSchema.index({ portalScope: 1, status: 1 });
userSchema.index(
  { role: 1 },
  {
    unique: true,
    partialFilterExpression: { role: 'SUPER_ADMIN', status: 'ACTIVE' },
  },
);

export const UserModel = mongoose.model<IUser>('User', userSchema);
