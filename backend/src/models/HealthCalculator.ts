import mongoose, { Schema, type Document } from 'mongoose';

export interface IHealthCalculatorConfig extends Document {
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  displayOrder: number;
  isEnabled: boolean;
  showOnHomepage: boolean;
  status: 'DRAFT' | 'UNDER_REVIEW' | 'PUBLISHED' | 'DISABLED';
  reviewStatus: 'PENDING_REVIEW' | 'CLINICALLY_REVIEWED';
  lastReviewedAt?: Date;
  formulaVersion: string;
  disclaimer?: string;
}

const healthCalculatorConfigSchema = new Schema<IHealthCalculatorConfig>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    shortTitle: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    displayOrder: { type: Number, default: 1, index: true },
    isEnabled: { type: Boolean, default: true, index: true },
    showOnHomepage: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ['DRAFT', 'UNDER_REVIEW', 'PUBLISHED', 'DISABLED'],
      default: 'PUBLISHED',
      index: true,
    },
    reviewStatus: {
      type: String,
      enum: ['PENDING_REVIEW', 'CLINICALLY_REVIEWED'],
      default: 'PENDING_REVIEW',
    },
    lastReviewedAt: { type: Date },
    formulaVersion: { type: String, default: '1.0' },
    disclaimer: { type: String },
  },
  { timestamps: true },
);

export const HealthCalculatorConfigModel = mongoose.model<IHealthCalculatorConfig>(
  'HealthCalculatorConfig',
  healthCalculatorConfigSchema,
);
