import mongoose, { Schema, type Document } from 'mongoose';

export interface IUser extends Document {
  email: string;
  phone?: string;
  fullName: string;
  passwordHash: string;
  role: string;
  portalScope: 'customer' | 'agent' | 'laboratory' | 'admin' | 'super-admin';
  scopeType: 'GLOBAL' | 'REGIONAL';
  laboratoryName?: string;
  assignedStates: string[];
  assignedCities: string[];
  assignedPincodes: string[];
  permissions: string[];
  assignedRegions: string[];
  mfaEnabled: boolean;
  mfaSecret?: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'INVITED';
  lastLoginAt?: Date;
}

const userSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    fullName: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, required: true },
    portalScope: {
      type: String,
      enum: ['customer', 'agent', 'laboratory', 'admin', 'super-admin'],
      required: true,
    },
    scopeType: { type: String, enum: ['GLOBAL', 'REGIONAL'], default: 'REGIONAL' },
    laboratoryName: { type: String },
    assignedStates: { type: [String], default: [] },
    assignedCities: { type: [String], default: [] },
    assignedPincodes: { type: [String], default: [] },
    permissions: { type: [String], default: [] },
    assignedRegions: { type: [String], default: [] },
    mfaEnabled: { type: Boolean, default: false },
    mfaSecret: { type: String },
    status: { type: String, enum: ['ACTIVE', 'SUSPENDED', 'INVITED'], default: 'ACTIVE' },
    lastLoginAt: { type: Date },
  },
  { timestamps: true },
);

userSchema.index({ portalScope: 1, status: 1 });

export const UserModel = mongoose.model<IUser>('User', userSchema);
