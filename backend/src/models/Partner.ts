import mongoose, { Schema, type Document } from 'mongoose';

export interface ILaboratory extends Document {
  name: string;
  slug: string;
  state: string;
  city: string;
  branchArea: string;
  pincodes: string[];
  accreditations: string[];
  verificationStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  isActive: boolean;
  rating: number | null;
  reviewCount: number;
  reportTurnaroundHours: number;
  commissionBps: number;
  businessModel: 'COLLABORATION' | 'FRANCHISE';
}

const laboratorySchema = new Schema<ILaboratory>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    state: { type: String, default: 'Maharashtra', index: true },
    city: { type: String, required: true, index: true },
    branchArea: { type: String, required: true },
    pincodes: { type: [String], default: [] },
    accreditations: { type: [String], default: [] },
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
  },
  { timestamps: true },
);

export const LaboratoryModel = mongoose.model<ILaboratory>('Laboratory', laboratorySchema);

export interface ICollectionAgent extends Document {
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
}

const agentSchema = new Schema<ICollectionAgent>(
  {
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
  },
  { timestamps: true },
);

export const CollectionAgentModel = mongoose.model<ICollectionAgent>('CollectionAgent', agentSchema);
