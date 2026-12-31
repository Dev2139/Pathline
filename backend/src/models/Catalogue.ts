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

export interface IClinicalParameter extends Document {
  name: string;
  normalizedName: string;
  abbreviation?: string;
  specimenType?: string;
  unit?: string;
  referenceRangeNote?: string;
  description?: string;
  isActive: boolean;
}

const clinicalParameterSchema = new Schema<IClinicalParameter>(
  {
    name: { type: String, required: true, trim: true },
    normalizedName: { type: String, required: true, unique: true, lowercase: true, trim: true },
    abbreviation: { type: String, trim: true },
    specimenType: { type: String, trim: true },
    unit: { type: String, trim: true },
    referenceRangeNote: { type: String, trim: true },
    description: { type: String, trim: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export const ClinicalParameterModel = mongoose.model<IClinicalParameter>(
  'ClinicalParameter',
  clinicalParameterSchema,
);

export interface ITestParameterItem {
  clinicalParameterId?: string;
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
  b2bCostPaise?: number;
  prePromoPricePaise?:number;
  specialDiscountPercent?: number;
  catalogueState?: string;
  categoryId?: mongoose.Types.ObjectId;
  diagnosticBrand?: string;
  performingLaboratoryIds?: mongoose.Types.ObjectId[];
  isRecommended?: boolean;
  coveredPincodes?: string[];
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
  isStandaloneBookable?: boolean;
  businessModel: 'COLLABORATION' | 'FRANCHISE';
  sourceImportRef?: string;
  parameters: ITestParameterItem[];
}

const parameterItemSchema = new Schema<ITestParameterItem>(
  {
    clinicalParameterId: { type: String, ref:'ClinicalParameter' },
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
    b2bCostPaise: { type: Number, min: 0,select:false },
    prePromoPricePaise:{type:Number,min:0},
    specialDiscountPercent: { type: Number, min: 0, max: 100, default: 0 },
    catalogueState: {type:String, trim:true, index:true},
    categoryId: {type:Schema.Types.ObjectId, ref:'HealthCategory',index:true},
    diagnosticBrand: { type: String, trim: true, default: 'PATHLINE Diagnostics' },
    performingLaboratoryIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Laboratory' }],
      default: [],
    },
    isRecommended: { type: Boolean, default: false },
    coveredPincodes: { type: [String], default: [] },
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
    isStandaloneBookable: { type: Boolean, default: true, index: true },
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

testSchema.index({ isActive: 1, categorySlug: 1, name: 1 });
testSchema.index({ isActive: 1, isRecommended: -1, pricePaise: 1 });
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

export interface IPackageContentBlock {
  blockId: string;
  sectionKey: string;
  heading: string;
  contentType: 'PARAGRAPH' | 'RICH_TEXT' | 'NUMBERED_LIST' | 'BULLET_LIST' | 'TABLE' | 'INFO_NOTE' | 'WARNING_NOTE';
  content: string;
  listItems?: string[];
  tableRows?: Array<{ label: string; value: string }>;
  displayOrder: number;
  visibility: boolean;
  reviewStatus: 'DRAFT' | 'PENDING_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED' | 'PUBLISHED' | 'ARCHIVED';
  reviewedBy?: string;
  reviewedAt?: Date;
  version: number;
}

export interface IPackageFaq {
  faqId: string;
  question: string;
  answer: string;
  displayOrder: number;
  reviewStatus: 'DRAFT' | 'PENDING_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED' | 'PUBLISHED' | 'ARCHIVED';
  isActive: boolean;
}

export interface IPackageReferenceRange {
  parameterName: string;
  unit?: string;
  lowerLimit?: string;
  upperLimit?: string;
  comparator?: string;
  qualitativeReference?: string;
  ageRange?: string;
  applicableSex?: string;
  physiologicalContext?: string;
  methodology?: string;
  approvalStatus: 'PENDING' | 'APPROVED';
  reviewedBy?: string;
}

export interface IPackageLocationOffering {
  city: string;
  state?: string;
  laboratoryId?: mongoose.Types.ObjectId;
  laboratoryName?: string;
  sellingPricePaise: number;
  originalPricePaise?: number;
  collectionChargesPaise?: number;
  homeCollectionAvailable: boolean;
  labVisitAvailable: boolean;
  reportTurnaroundHours?: number;
  fastingRequired?: boolean;
  fastingHours?: number;
  preparation?: string;
  effectiveFrom?: Date;
  effectiveTo?: Date;
  availabilityStatus: 'AVAILABLE' | 'UNAVAILABLE';
  isActive: boolean;
}

export interface IPackageIncludedTestConfig {
  testId: mongoose.Types.ObjectId;
  displayOrder: number;
  isRequired: boolean;
  isActive: boolean;
  configurationVersion: number;
}

export interface IHealthPackage extends Document {
  packageCode?: string;
  name: string;
  slug: string;
  shortName?: string;
  aliases: string[];
  categorySlug: string;
  businessModel: 'COLLABORATION' | 'FRANCHISE';
  parameterCount: number;
  testCount?: number;
  includedTestNames: string[];
  includedTestsConfig: IPackageIncludedTestConfig[];
  laboratoryName: string;
  mrpPaise: number;
  prePromoPricePaise?: number;
  pricePaise: number;
  b2bCostPaise?: number;
  specialDiscountPercent?: number;
  catalogueState?: string;
  categoryId?: mongoose.Types.ObjectId;
  diagnosticBrand?: string;
  performingLaboratoryIds?: mongoose.Types.ObjectId[];
  isRecommended?: boolean;
  coveredPincodes?: string[];
  fastingRequired: boolean;
  fastingHours?: number;
  preparation: string;
  recommendedPatientGroup?: string;
  recommendedAudiences: string[];
  displayCategories: string[];
  sexApplicability: 'ALL' | 'MALE' | 'FEMALE';
  clinicalEligibilityNotes?: string;
  contraindications?: string;
  maxMembers: number;
  memberPricingTiers: Array<{
    memberCount: 1 | 2 | 3 | 4;
    totalPricePaise: number;
    discountPercent?: number;
  }>;
  recommendationPriority: number;
  reportTurnaroundHours: number;
  twoMemberPricePaise?: number;
  homeCollection: boolean;
  labVisitAvailable: boolean;
  collectionChargesPaise: number;
  sampleTypes: string[];
  shortDescription?: string;
  description?: string;
  includedTestIds: mongoose.Types.ObjectId[];
  minimumAge?: number;
  maximumAge?: number;
  genderEligibility?: string;
  featured: boolean;
  displayOrder: number;
  configurationVersion: number;
  relatedPackageSlugs: string[];
  showDoctorSection: boolean;
  medicalReviewer?: {
    name: string;
    qualification: string;
    specialization: string;
    registrationNumber?: string;
    designation?: string;
    profileImage?: string;
    lastReviewedAt?: Date;
    isActive: boolean;
  };
  medicalContentBlocks: IPackageContentBlock[];
  faqs: IPackageFaq[];
  referenceRanges: IPackageReferenceRange[];
  locationOfferings: IPackageLocationOffering[];
  referenceSources: ITestReferenceSource[];
  seo: {
    metaTitle?: string;
    metaDescription?: string;
    canonicalUrl?: string;
    socialImage?: string;
    indexable: boolean;
  };
  publicationStatus: 'DRAFT' | 'PENDING_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED' | 'PUBLISHED' | 'ARCHIVED';
  medicalReviewStatus: 'NOT_REQUIRED' | 'PENDING' | 'CHANGES_REQUESTED' | 'APPROVED';
  reviewedBy?: string;
  reviewedAt?: Date;
  reviewNotes?: string;
  isActive: boolean;
}

const packageSchema = new Schema<IHealthPackage>(
  {
    packageCode: { type: String, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    shortName: { type: String, trim: true },
    aliases: { type: [String], default: [] },
    categorySlug: { type: String, required: true, index: true },
    businessModel: {
      type: String,
      enum: ['COLLABORATION', 'FRANCHISE'],
      default: 'COLLABORATION',
      index: true,
    },
    catalogueState: {type:String, trim:true, index:true},
    categoryId: {type:Schema.Types.ObjectId, ref:'HealthCategory',index:true},
    diagnosticBrand: { type: String, trim: true, default: 'PATHLINE Diagnostics' },
    performingLaboratoryIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Laboratory' }],
      default: [],
    },
    parameterCount: { type: Number, required: true },
    testCount: { type: Number, min: 0, default: 0 },
    includedTestNames: { type: [String], default: [] },
    includedTestsConfig: {
      type: [
        {
          testId: { type: Schema.Types.ObjectId, ref: 'Test', required: true },
          displayOrder: { type: Number, default: 0 },
          isRequired: { type: Boolean, default: true },
          isActive: { type: Boolean, default: true },
          configurationVersion: { type: Number, default: 1 },
        },
      ],
      default: [],
    },
    laboratoryName: { type: String, required: true },
    mrpPaise: { type: Number, required: true },
    prePromoPricePaise: {type:Number,min:0},
    specialDiscountPercent: {type:Number,min:0,max:100,default:0},
    pricePaise: { type: Number, required: true },
    b2bCostPaise: { type: Number, min: 0,select:false },
    isRecommended: { type: Boolean, default: false },
    coveredPincodes: { type: [String], default: [] },
    fastingRequired: { type: Boolean, default: false },
    fastingHours: { type: Number, min: 1 },
    preparation: { type: String, default: 'No special preparation details provided.' },
    recommendedPatientGroup: { type: String, trim: true },
    recommendedAudiences: { type: [String], default: ['Everyone'] },
    displayCategories: { type: [String], default: [] },
    sexApplicability: { type: String, enum: ['ALL', 'MALE', 'FEMALE'], default: 'ALL' },
    clinicalEligibilityNotes: { type: String, trim: true },
    contraindications: { type: String, trim: true },
    maxMembers: { type: Number, default: 4, min: 1, max: 4 },
    memberPricingTiers: {
      type: [
        {
          memberCount: { type: Number, enum: [1, 2, 3, 4], required: true },
          totalPricePaise: { type: Number, required: true, min: 100 },
          discountPercent: { type: Number, min: 0, max: 90 },
        },
      ],
      default: [],
    },
    recommendationPriority: { type: Number, default: 50, min: 0, max: 100 },
    reportTurnaroundHours: { type: Number, default: 24, min: 1 },
    twoMemberPricePaise: { type: Number, min: 100 },
    homeCollection: { type: Boolean, default: true },
    labVisitAvailable: { type: Boolean, default: true },
    collectionChargesPaise: { type: Number, default: 0, min: 0 },
    sampleTypes: { type: [String], default: [] },
    shortDescription: { type: String, trim: true },
    description: { type: String, trim: true },
    includedTestIds: { type: [{ type: Schema.Types.ObjectId, ref: 'Test' }], default: [] },
    minimumAge: { type: Number, min: 0 },
    maximumAge: { type: Number, min: 0 },
    genderEligibility: { type: String, trim: true },
    featured: { type: Boolean, default: false },
    displayOrder: { type: Number, default: 0 },
    configurationVersion: { type: Number, default: 1, min: 1 },
    relatedPackageSlugs: { type: [String], default: [] },
    showDoctorSection: { type: Boolean, default: false },
    medicalReviewer: {
      name: { type: String, trim: true },
      qualification: { type: String, trim: true },
      specialization: { type: String, trim: true },
      registrationNumber: { type: String, trim: true },
      designation: { type: String, trim: true },
      profileImage: { type: String, trim: true },
      lastReviewedAt: { type: Date },
      isActive: { type: Boolean, default: false },
    },
    medicalContentBlocks: {
      type: [
        {
          blockId: { type: String, required: true },
          sectionKey: { type: String, required: true },
          heading: { type: String, required: true },
          contentType: {
            type: String,
            enum: ['PARAGRAPH', 'RICH_TEXT', 'NUMBERED_LIST', 'BULLET_LIST', 'TABLE', 'INFO_NOTE', 'WARNING_NOTE'],
            default: 'PARAGRAPH',
          },
          content: { type: String, default: '' },
          listItems: { type: [String], default: [] },
          tableRows: {
            type: [{ label: { type: String }, value: { type: String } }],
            default: [],
          },
          displayOrder: { type: Number, default: 0 },
          visibility: { type: Boolean, default: true },
          reviewStatus: {
            type: String,
            enum: ['DRAFT', 'PENDING_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'PUBLISHED', 'ARCHIVED'],
            default: 'PENDING_REVIEW',
          },
          reviewedBy: { type: String },
          reviewedAt: { type: Date },
          version: { type: Number, default: 1 },
        },
      ],
      default: [],
    },
    faqs: {
      type: [
        {
          faqId: { type: String, required: true },
          question: { type: String, required: true },
          answer: { type: String, required: true },
          displayOrder: { type: Number, default: 0 },
          reviewStatus: {
            type: String,
            enum: ['DRAFT', 'PENDING_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'PUBLISHED', 'ARCHIVED'],
            default: 'PENDING_REVIEW',
          },
          isActive: { type: Boolean, default: true },
        },
      ],
      default: [],
    },
    referenceRanges: {
      type: [
        {
          parameterName: { type: String, required: true },
          unit: { type: String },
          lowerLimit: { type: String },
          upperLimit: { type: String },
          comparator: { type: String },
          qualitativeReference: { type: String },
          ageRange: { type: String },
          applicableSex: { type: String },
          physiologicalContext: { type: String },
          methodology: { type: String },
          approvalStatus: { type: String, enum: ['PENDING', 'APPROVED'], default: 'PENDING' },
          reviewedBy: { type: String },
        },
      ],
      default: [],
    },
    locationOfferings: {
      type: [
        {
          city: { type: String, required: true, trim: true },
          state: { type: String, trim: true },
          laboratoryId: { type: Schema.Types.ObjectId, ref: 'Laboratory' },
          laboratoryName: { type: String, trim: true },
          sellingPricePaise: { type: Number, required: true, min: 100 },
          originalPricePaise: { type: Number, min: 100 },
          collectionChargesPaise: { type: Number, default: 0, min: 0 },
          homeCollectionAvailable: { type: Boolean, default: true },
          labVisitAvailable: { type: Boolean, default: true },
          reportTurnaroundHours: { type: Number, min: 1 },
          fastingRequired: { type: Boolean },
          fastingHours: { type: Number, min: 1 },
          preparation: { type: String },
          effectiveFrom: { type: Date },
          effectiveTo: { type: Date },
          availabilityStatus: { type: String, enum: ['AVAILABLE', 'UNAVAILABLE'], default: 'AVAILABLE' },
          isActive: { type: Boolean, default: true },
        },
      ],
      default: [],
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
    seo: {
      metaTitle: { type: String, trim: true },
      metaDescription: { type: String, trim: true },
      canonicalUrl: { type: String, trim: true },
      socialImage: { type: String, trim: true },
      indexable: { type: Boolean, default: true },
    },
    publicationStatus: {
      type: String,
      enum: ['DRAFT', 'PENDING_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'PUBLISHED', 'ARCHIVED'],
      default: 'APPROVED',
      index: true,
    },
    medicalReviewStatus: {
      type: String,
      enum: ['NOT_REQUIRED', 'PENDING', 'CHANGES_REQUESTED', 'APPROVED'],
      default: 'NOT_REQUIRED',
    },
    reviewedBy: { type: String, trim: true },
    reviewedAt: { type: Date },
    reviewNotes: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

packageSchema.index({packageCode:1},{unique:true,partialFilterExpression:{packageCode:{$type:'string',$gt:''}}});
packageSchema.index({ publicationStatus: 1, isActive: 1, displayOrder: 1 });
packageSchema.index({ categorySlug: 1, publicationStatus: 1, isActive: 1 });

export const HealthPackageModel = mongoose.model<IHealthPackage>('HealthPackage', packageSchema);

// Apply only to public discovery and checkout. Historical and administrative records stay intact.
export const publicCatalogueFilter = {
  isFixture: { $ne: true }, isDevSeed: { $ne: true }, isInternalTest: { $ne: true },
  isPublished: { $ne: false }, contentReviewStatus: { $ne: 'DRAFT' as const },
  $nor: [{ slug: /^e2e[-_]/i }, { code: /^E2E[-_]/i }, { packageCode: /^E2E[-_]/i }],
};

export const standaloneTestFilter = {
  ...publicCatalogueFilter,
  isStandaloneBookable: { $ne: false },
};
