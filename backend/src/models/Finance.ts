import mongoose, { Schema, type Document } from 'mongoose';

export interface ITransaction extends Document {
  transactionRef: string;
  bookingNumber: string;
  customerName: string;
  gateway: string;
  method: string;
  amountPaise: number;
  commissionPaise: number;
  status: 'SUCCESS' | 'PENDING' | 'FAILED' | 'REFUNDED';
  reconciled: boolean;
}

const transactionSchema = new Schema<ITransaction>(
  {
    transactionRef: { type: String, required: true, unique: true },
    bookingNumber: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    gateway: { type: String, default: 'Razorpay (Sandbox)' },
    method: { type: String, default: 'UPI' },
    amountPaise: { type: Number, required: true },
    commissionPaise: { type: Number, required: true },
    status: { type: String, enum: ['SUCCESS', 'PENDING', 'FAILED', 'REFUNDED'], default: 'SUCCESS' },
    reconciled: { type: Boolean, default: true },
  },
  { timestamps: true },
);

transactionSchema.index({ createdAt: -1 });
export const TransactionModel = mongoose.model<ITransaction>('Transaction', transactionSchema);

export interface ISettlement extends Document {
  settlementRef: string;
  laboratoryName: string;
  periodLabel: string;
  grossPaise: number;
  commissionPaise: number;
  netPayablePaise: number;
  status: 'PENDING' | 'UNDER_REVIEW' | 'APPROVED' | 'PAID';
}

const settlementSchema = new Schema<ISettlement>(
  {
    settlementRef: { type: String, required: true, unique: true },
    laboratoryName: { type: String, required: true },
    periodLabel: { type: String, required: true },
    grossPaise: { type: Number, required: true },
    commissionPaise: { type: Number, required: true },
    netPayablePaise: { type: Number, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'UNDER_REVIEW', 'APPROVED', 'PAID'],
      default: 'PENDING',
    },
  },
  { timestamps: true },
);

settlementSchema.index({ createdAt: -1 });
export const SettlementModel = mongoose.model<ISettlement>('Settlement', settlementSchema);

export interface ICoupon extends Document {
  code: string;
  discountType: 'PERCENT' | 'FLAT';
  value: number;
  minOrderPaise: number;
  isActive: boolean;
  usageCount: number;
}

const couponSchema = new Schema<ICoupon>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    discountType: { type: String, enum: ['PERCENT', 'FLAT'], required: true },
    value: { type: Number, required: true },
    minOrderPaise: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    usageCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const CouponModel = mongoose.model<ICoupon>('Coupon', couponSchema);

export interface ISupportTicket extends Document {
  ticketNumber: string;
  customerName: string;
  bookingNumber?: string;
  category: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  subject: string;
  description?: string;
  requesterUserId?: mongoose.Types.ObjectId;
  requesterRole?: 'CUSTOMER' | 'COLLECTION_AGENT';
  requesterName?: string;
}

const ticketSchema = new Schema<ISupportTicket>(
  {
    ticketNumber: { type: String, required: true, unique: true },
    customerName: { type: String, required: true },
    bookingNumber: { type: String },
    category: { type: String, required: true },
    priority: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'], default: 'MEDIUM' },
    status: { type: String, enum: ['OPEN', 'IN_PROGRESS', 'RESOLVED'], default: 'OPEN' },
    subject: { type: String, required: true },
    description: { type: String, trim: true },
    requesterUserId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    requesterRole: { type: String, enum: ['CUSTOMER', 'COLLECTION_AGENT'] },
    requesterName: { type: String, trim: true },
  },
  { timestamps: true },
);
ticketSchema.index({ bookingNumber: 1 });
ticketSchema.index({ status: 1, createdAt: -1 });

export const SupportTicketModel = mongoose.model<ISupportTicket>('SupportTicket', ticketSchema);
