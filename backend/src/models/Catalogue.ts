import mongoose, { Schema, type Document } from 'mongoose';

export interface IHealthCategory extends Document {
  name: string;
  slug: string;
  categoryType: 'HEALTH_CONCERN' | 'ORGAN' | 'LIFE_STAGE' | 'DISEASE';
  shortDescription?: string;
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
      enum: ['HEALTH_CONCERN', 'ORGAN', 'LIFE_STAGE', 'DISEASE'],
      default: 'HEALTH_CONCERN',
      index: true,
    },
    shortDescription: { type: String, default: '' },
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

export interface ITestParameterItem {
  parameterCode?: string;
  name: string;
  abbreviation?: string;
  description?: string;
  unit?: string;
  specimenType?: string;
  methodology?: string;
  referenceRangeNote?: string;
  interpretationNotes?: string;
  displayOrder: number;
  isActive: boolean;
}

export interface ITestParameterGroup {
  groupId: string;
  title: string;
  sampleType?: string;
  displayOrder: number;
  isActive: boolean;
  parameters: ITestParameterItem[];
}

export interface ITestReferenceSource {
  sourceName: string;
  sourceUrl: string;
  sourceType: string;
  retrievedAt?: Date;
  lastVerifiedAt?: Date;
  verificationStatus: 'VERIFIED' | 'MISMATCHED' | 'INACCESSIBLE' | 'PENDING';
  reviewedBy?: string;
  reviewNotes?: string;
}

export interface ITestFaq {
  question: string;
  answer: string;
  displayOrder: number;
  reviewStatus: 'DRAFT' | 'PENDING_REVIEW' | 'REVIEWED';
  isActive: boolean;
}

export interface ITest extends Document {
  code: string;
  name: string;
  slug: string;
  shortName?: string;
  aliases: string[];
  categorySlug: string;
  categorySlugs: string[];
  testType: 'INDIVIDUAL' | 'PANEL' | 'COMBINED_PANEL';
  shortDescription?: string;
  aboutTest?: string;
  clinicalPurpose?: string;
  indications: string[];
  whatItMeasures?: string;
  sampleType: string;
  parameterCount: number;
  fastingRequired: boolean;
  fastingHours?: number;
  preparation: string;
  generalResultInformation?: string;
  limitations?: string;
  reportTurnaroundHours: number;
  homeCollectionAvailable: boolean;
  labVisitAvailable: boolean;
  collectionChargesPaise: number;
  mrpPaise: number;
  pricePaise: number;
  laboratoryId?: mongoose.Types.ObjectId;
  laboratoryName: string;
  clinicalReviewed: boolean;
  contentReviewStatus: 'DRAFT' | 'PENDING_REVIEW' | 'REVIEWED';
  reviewedBy?: string;
  reviewedAt?: Date;
  configurationVersion: number;
  effectiveFrom?: Date;
  showDoctorSection: boolean;
  medicalReviewer?: {
    name: string;
    qualification: string;
    specialization: string;
    verifiedCredentials?: string;
    profileImage?: string;
    isActive: boolean;
  };
  referenceSources: ITestReferenceSource[];
  faqs: ITestFaq[];
  parameterGroups: ITestParameterGroup[];
  isActive: boolean;
  businessModel: 'COLLABORATION' | 'FRANCHISE';
  sourceImportRef?: string;
  parameters: ITestParameterItem[];
}

const parameterItemSchema = new Schema<ITestParameterItem>(
  {
    parameterCode: { type: String, trim: true },
    name: { type: String, required: true, trim: true },
    abbreviation: { type: String, trim: true },
    description: { type: String, trim: true },
    unit: { type: String, trim: true },
    specimenType: { type: String, trim: true },
    methodology: { type: String, trim: true },
    referenceRangeNote: { type: String, trim: true },
    interpretationNotes: { type: String, trim: true },
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { _id: false },
);

const parameterGroupSchema = new Schema<ITestParameterGroup>(
  {
    groupId: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    sampleType: { type: String, trim: true },
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    parameters: { type: [parameterItemSchema], default: [] },
  },
  { _id: false },
);

const testSchema = new Schema<ITest>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    shortName: { type: String, trim: true },
    aliases: { type: [String], default: [] },
    categorySlug: { type: String, required: true, index: true },
    categorySlugs: { type: [String], default: [], index: true },
    testType: {
      type: String,
      enum: ['INDIVIDUAL', 'PANEL', 'COMBINED_PANEL'],
      default: 'INDIVIDUAL',
    },
    shortDescription: { type: String, default: '' },
    aboutTest: { type: String, default: '' },
    clinicalPurpose: { type: String, default: '' },
    indications: { type: [String], default: [] },
    whatItMeasures: { type: String, default: '' },
    sampleType: { type: String, required: true },
    parameterCount: { type: Number, required: true, min: 1 },
    fastingRequired: { type: Boolean, default: false },
    fastingHours: { type: Number, min: 1 },
    preparation: { type: String, default: 'No special preparation required.' },
    generalResultInformation: { type: String, default: '' },
    limitations: { type: String, default: '' },
    reportTurnaroundHours: { type: Number, default: 12 },
    homeCollectionAvailable: { type: Boolean, default: true },
    labVisitAvailable: { type: Boolean, default: true },
    collectionChargesPaise: { type: Number, default: 0, min: 0 },
    mrpPaise: { type: Number, required: true, min: 0 },
    pricePaise: { type: Number, required: true, min: 0 },
    laboratoryId: { type: Schema.Types.ObjectId, ref: 'Laboratory', index: true },
    laboratoryName: { type: String, required: true },
    clinicalReviewed: { type: Boolean, default: true },
    contentReviewStatus: {
      type: String,
      enum: ['DRAFT', 'PENDING_REVIEW', 'REVIEWED'],
      default: 'PENDING_REVIEW',
      index: true,
    },
    reviewedBy: { type: String, trim: true },
    reviewedAt: { type: Date },
    configurationVersion: { type: Number, default: 1, min: 1 },
    effectiveFrom: { type: Date },
    showDoctorSection: { type: Boolean, default: false },
    medicalReviewer: {
      name: { type: String, trim: true },
      qualification: { type: String, trim: true },
      specialization: { type: String, trim: true },
      verifiedCredentials: { type: String, trim: true },
      profileImage: { type: String, trim: true },
      isActive: { type: Boolean, default: false },
    },
    referenceSources: {
      type: [
        {
          sourceName: { type: String, required: true },
          sourceUrl: { type: String, required: true },
          sourceType: { type: String, default: 'CLINICAL_REFERENCE' },
          retrievedAt: { type: Date },
          lastVerifiedAt: { type: Date },
          verificationStatus: {
            type: String,
            enum: ['VERIFIED', 'MISMATCHED', 'INACCESSIBLE', 'PENDING'],
            default: 'PENDING',
          },
          reviewedBy: { type: String },
          reviewNotes: { type: String },
        },
      ],
      default: [],
    },
    faqs: {
      type: [
        {
          question: { type: String, required: true },
          answer: { type: String, required: true },
          displayOrder: { type: Number, default: 0 },
          reviewStatus: {
            type: String,
            enum: ['DRAFT', 'PENDING_REVIEW', 'REVIEWED'],
            default: 'PENDING_REVIEW',
          },
          isActive: { type: Boolean, default: true },
        },
      ],
      default: [],
    },
    parameterGroups: {
      type: [parameterGroupSchema],
      default: [],
    },
    isActive: { type: Boolean, default: true },
    businessModel: {
      type: String,
      enum: ['COLLABORATION', 'FRANCHISE'],
      default: 'COLLABORATION',
      index: true,
    },
    sourceImportRef: { type: String },
    parameters: {
      type: [parameterItemSchema],
      default: [],
    },
  },
  { timestamps: true },
);

export const TestModel = mongoose.model<ITest>('Test', testSchema);

export interface IDiseaseCategoryTestMap extends Document {
  categoryId: mongoose.Types.ObjectId;
  categorySlug: string;
  testId: mongoose.Types.ObjectId;
  displayOrder: number;
  isActive: boolean;
}

const diseaseCategoryTestMapSchema = new Schema<IDiseaseCategoryTestMap>(
  {
    categoryId: { type: Schema.Types.ObjectId, ref: 'HealthCategory', required: true, index: true },
    categorySlug: { type: String, required: true, lowercase: true, trim: true, index: true },
    testId: { type: Schema.Types.ObjectId, ref: 'Test', required: true, index: true },
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

diseaseCategoryTestMapSchema.index({ categoryId: 1, testId: 1 }, { unique: true });

export const DiseaseCategoryTestMapModel = mongoose.model<IDiseaseCategoryTestMap>(
  'DiseaseCategoryTestMap',
  diseaseCategoryTestMapSchema,
);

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
