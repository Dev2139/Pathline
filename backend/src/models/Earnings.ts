import mongoose, { Schema, type Document } from 'mongoose';

export interface ICompensationRule extends Document {
  name: string;
  baseFeePaise: number;
  perKmPaise: number;
  minDistanceKm?: number;
  incentiveRules: Array<{
    label: string;
    type: 'FLAT' | 'PERCENT';
    valuePaise?: number;
    valuePercent?: number;
    condition: 'ON_TIME' | 'RUSH_HOUR' | 'NIGHT' | 'WEEKEND' | 'BULK';
  }>;
  cancellationCompensationPaise: number;
  sampleOnlyFeePaise?: number;
  leadCommissionPaise?: number;
  minWithdrawalPaise?: number;
  dailyCollectionTarget?: number;
  dispatchPoolTimerMinutes?: number;
  tierPolicies?: {
    goldTarget180d?: number;
    goldReward?: string;
    goldCountsSampleOnly?: boolean;
    silverTarget90d?: number;
    silverReward?: string;
    leadTarget?: number;
    leadReward?: string;
  };
  effectiveFrom: Date;
  effectiveTo?: Date;
  isActive: boolean;
  updatedBy?: string;
}

const compensationRuleSchema = new Schema<ICompensationRule>(
  {
    name: { type: String, required: true, trim: true },
    baseFeePaise: { type: Number, required: true, min: 0 },
    perKmPaise: { type: Number, required: true, min: 0 },
    minDistanceKm: { type: Number, min: 0, default: 0 },
    incentiveRules: {
      type: [
        {
          label: { type: String, required: true },
          type: { type: String, enum: ['FLAT', 'PERCENT'], required: true },
          valuePaise: { type: Number, min: 0 },
          valuePercent: { type: Number, min: 0, max: 100 },
          condition: {
            type: String,
            enum: ['ON_TIME', 'RUSH_HOUR', 'NIGHT', 'WEEKEND', 'BULK'],
            required: true,
          },
        },
      ],
      default: [],
    },
    cancellationCompensationPaise: { type: Number, default: 0, min: 0 },
    sampleOnlyFeePaise: { type: Number, min: 0 },
    leadCommissionPaise: { type: Number, min: 0 },
    minWithdrawalPaise: { type: Number, min: 0 },
    dailyCollectionTarget: { type: Number, min: 1 },
    dispatchPoolTimerMinutes: { type: Number, min: 1 },
    tierPolicies: {
      type: {
        goldTarget180d: { type: Number, min: 1 },
        goldReward: { type: String },
        goldCountsSampleOnly: { type: Boolean },
        silverTarget90d: { type: Number, min: 1 },
        silverReward: { type: String },
        leadTarget: { type: Number, min: 1 },
        leadReward: { type: String },
      },
      _id: false,
    },
    effectiveFrom: { type: Date, required: true, default: () => new Date() },
    effectiveTo: { type: Date },
    isActive: { type: Boolean, default: true, index: true },
    updatedBy: { type: String },
  },
  { timestamps: true },
);

export const CompensationRuleModel =
  (mongoose.models.CompensationRule as mongoose.Model<ICompensationRule> | undefined) ??
  mongoose.model<ICompensationRule>('CompensationRule', compensationRuleSchema);

export type EarningStatus = 'PENDING' | 'APPROVED' | 'PAID' | 'CANCELLED';

export interface IEarningTransaction extends Document {
  agentId: mongoose.Types.ObjectId;
  bookingId: mongoose.Types.ObjectId;
  bookingNumber: string;
  baseFeePaise: number;
  distanceFeePaise: number;
  distanceKm?: number;
  incentivesPaise: number;
  adjustmentsPaise: number;
  totalPaise: number;
  status: EarningStatus;
  generatedAt: Date;
  approvedAt?: Date;
  paidAt?: Date;
  payoutId?: mongoose.Types.ObjectId;
  remarks?: string;
}

const earningTransactionSchema = new Schema<IEarningTransaction>(
  {
    agentId: { type: Schema.Types.ObjectId, ref: 'CollectionAgent', required: true, index: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    bookingNumber: { type: String, required: true, index: true },
    baseFeePaise: { type: Number, required: true, min: 0 },
    distanceFeePaise: { type: Number, required: true, min: 0 },
    distanceKm: { type: Number, min: 0 },
    incentivesPaise: { type: Number, default: 0, min: 0 },
    adjustmentsPaise: { type: Number, default: 0 },
    totalPaise: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'PAID', 'CANCELLED'],
      default: 'PENDING',
      index: true,
    },
    generatedAt: { type: Date, default: () => new Date() },
    approvedAt: { type: Date },
    paidAt: { type: Date },
    payoutId: { type: Schema.Types.ObjectId, ref: 'Payout', index: true },
    remarks: { type: String, trim: true },
  },
  { timestamps: true },
);
earningTransactionSchema.index({ agentId: 1, bookingId: 1 }, { unique: true });

export const EarningTransactionModel =
  (mongoose.models.EarningTransaction as mongoose.Model<IEarningTransaction> | undefined) ??
  mongoose.model<IEarningTransaction>('EarningTransaction', earningTransactionSchema);

export type PayoutStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface IPayout extends Document {
  agentId: mongoose.Types.ObjectId;
  periodLabel: string;
  periodStart: Date;
  periodEnd: Date;
  totalPaise: number;
  status: PayoutStatus;
  payoutMethod?: 'BANK_TRANSFER' | 'UPI';
  destinationMasked?: string;
  requestedByAgentId?: mongoose.Types.ObjectId;
  requestedAt?: Date;
  initiatedAt?: Date;
  completedAt?: Date;
  utr?: string;
  rejectionReason?: string;
  carryForwardTransactionId?: mongoose.Types.ObjectId;
  earningIds: mongoose.Types.ObjectId[];
  createdBy: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
}

const payoutSchema = new Schema<IPayout>(
  {
    agentId: { type: Schema.Types.ObjectId, ref: 'CollectionAgent', required: true, index: true },
    periodLabel: { type: String, required: true },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    totalPaise: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'],
      default: 'PENDING',
      index: true,
    },
    payoutMethod: { type: String, enum: ['BANK_TRANSFER', 'UPI'], default: 'UPI' },
    destinationMasked: { type: String, trim: true },
    requestedByAgentId: { type: Schema.Types.ObjectId, ref: 'CollectionAgent' },
    requestedAt: { type: Date },
    initiatedAt: { type: Date },
    completedAt: { type: Date },
    utr: { type: String, trim: true },
    rejectionReason: { type: String, trim: true },
    carryForwardTransactionId: { type: Schema.Types.ObjectId, ref: 'EarningTransaction' },
    earningIds: { type: [{ type: Schema.Types.ObjectId, ref: 'EarningTransaction' }], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: 'Admin', required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'Admin' },
  },
  { timestamps: true },
);

export const PayoutModel =
  (mongoose.models.Payout as mongoose.Model<IPayout> | undefined) ??
  mongoose.model<IPayout>('Payout', payoutSchema);
