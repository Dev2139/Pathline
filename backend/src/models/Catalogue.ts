import mongoose, { Schema, type Document } from 'mongoose';

export interface IHealthCategory extends Document {
  name: string;
  slug: string;
  categoryType: 'HEALTH_CONCERN' | 'ORGAN' | 'LIFE_STAGE';
  description: string;
  illustrationKey: string;
  featuredTestName?: string;
  ageRangeLabel?: string;
  displayOrder: number;
  isActive: boolean;
}

const categorySchema = new Schema<IHealthCategory>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    categoryType: {
      type: String,
      enum: ['HEALTH_CONCERN', 'ORGAN', 'LIFE_STAGE'],
      default: 'HEALTH_CONCERN',
      index: true,
    },
    description: { type: String, default: '' },
    illustrationKey: { type: String, default: 'default' },
    featuredTestName: { type: String },
    ageRangeLabel: { type: String },
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const HealthCategoryModel = mongoose.model<IHealthCategory>('HealthCategory', categorySchema);

export interface ITest extends Document {
  code: string;
  name: string;
  slug: string;
  categorySlug: string;
  sampleType: string;
  parameterCount: number;
  fastingRequired: boolean;
  preparation: string;
  reportTurnaroundHours: number;
  mrpPaise: number;
  pricePaise: number;
  laboratoryId?: mongoose.Types.ObjectId;
  laboratoryName: string;
  clinicalReviewed: boolean;
  isActive: boolean;
  businessModel: 'COLLABORATION' | 'FRANCHISE';
  sourceImportRef?: string;
  parameters: Array<{ name: string; displayOrder: number; isActive: boolean }>;
}

const testSchema = new Schema<ITest>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    categorySlug: { type: String, required: true, index: true },
    sampleType: { type: String, required: true },
    parameterCount: { type: Number, required: true, min: 1 },
    fastingRequired: { type: Boolean, default: false },
    preparation: { type: String, default: 'No special preparation required.' },
    reportTurnaroundHours: { type: Number, default: 12 },
    mrpPaise: { type: Number, required: true, min: 0 },
    pricePaise: { type: Number, required: true, min: 0 },
    laboratoryId: { type: Schema.Types.ObjectId, ref: 'Laboratory', index: true },
    laboratoryName: { type: String, required: true },
    clinicalReviewed: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    businessModel: {
      type: String,
      enum: ['COLLABORATION', 'FRANCHISE'],
      default: 'COLLABORATION',
      index: true,
    },
    sourceImportRef: { type: String },
    parameters: {
      type: [
        {
          name: { type: String, required: true, trim: true },
          displayOrder: { type: Number, default: 0 },
          isActive: { type: Boolean, default: true },
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

export const TestModel = mongoose.model<ITest>('Test', testSchema);

export interface IHealthPackage extends Document {
  name: string;
  slug: string;
  categorySlug: string;
  parameterCount: number;
  testCount?: number;
  includedTestNames: string[];
  laboratoryName: string;
  mrpPaise: number;
  pricePaise: number;
  fastingRequired: boolean;
  fastingHours?: number;
  preparation: string;
  recommendedPatientGroup?: string;
  reportTurnaroundHours: number;
  twoMemberPricePaise?: number;
  homeCollection: boolean;
  shortDescription?: string;
  description?: string;
  includedTestIds: mongoose.Types.ObjectId[];
  minimumAge?: number;
  maximumAge?: number;
  genderEligibility?: string;
  featured: boolean;
  publicationStatus: 'DRAFT' | 'PENDING_REVIEW' | 'APPROVED';
  medicalReviewStatus: 'NOT_REQUIRED' | 'PENDING' | 'APPROVED';
  isActive: boolean;
}

const packageSchema = new Schema<IHealthPackage>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    categorySlug: { type: String, required: true, index: true },
    parameterCount: { type: Number, required: true },
    testCount: { type: Number, min: 0, default: 0 },
    includedTestNames: { type: [String], default: [] },
    laboratoryName: { type: String, required: true },
    mrpPaise: { type: Number, required: true },
    pricePaise: { type: Number, required: true },
    fastingRequired: { type: Boolean, default: false },
    fastingHours: { type: Number, min: 1 },
    preparation: { type: String, default: 'No special preparation details provided.' },
    recommendedPatientGroup: { type: String, trim: true },
    reportTurnaroundHours: { type: Number, default: 24, min: 1 },
    twoMemberPricePaise: { type: Number, min: 100 },
    homeCollection: { type: Boolean, default: true },
    shortDescription: { type: String, trim: true },
    description: { type: String, trim: true },
    includedTestIds: { type: [{ type: Schema.Types.ObjectId, ref: 'Test' }], default: [] },
    minimumAge: { type: Number, min: 0 },
    maximumAge: { type: Number, min: 0 },
    genderEligibility: { type: String, trim: true },
    featured: { type: Boolean, default: false },
    publicationStatus: { type: String, enum: ['DRAFT', 'PENDING_REVIEW', 'APPROVED'], default: 'APPROVED' },
    medicalReviewStatus: { type: String, enum: ['NOT_REQUIRED', 'PENDING', 'APPROVED'], default: 'NOT_REQUIRED' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const HealthPackageModel = mongoose.model<IHealthPackage>('HealthPackage', packageSchema);
