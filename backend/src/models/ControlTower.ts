import mongoose, { Schema, type Document } from 'mongoose';

export interface IPricingRule extends Document {
  name: string;
  ruleType: 'HOME_COLLECTION' | 'PLATFORM_FEE' | 'PAYMENT_GATEWAY' | 'LEGACY_SLAB';
  categoryCode?: string;
  description?: string;
  zoneCategory?: string;
  servicePincodes?:string[];
  minOrderPaise?: number;
  maxOrderPaise?: number;
  percentageBps?: number;
  paymentMethod?: string;
  sortOrder: number;
  scope: 'GLOBAL' | 'STATE' | 'CITY' | 'LABORATORY';
  regionValue: string;
  laboratoryName?: string;
  markupPaise: number;
  commissionBps: number;
  collectionChargePaise: number;
  phleboPayoutPaise: number;
  isActive: boolean;
}

const pricingRuleSchema = new Schema<IPricingRule>(
  {
    name: { type: String, required: true },
    ruleType: {
      type: String,
      enum: ['HOME_COLLECTION', 'PLATFORM_FEE', 'PAYMENT_GATEWAY', 'LEGACY_SLAB'],
      default: 'LEGACY_SLAB',
      index: true,
    },
    categoryCode: { type: String, trim: true },
    description: { type: String, trim: true },
    servicePincodes:{type:[String],default:undefined},
    zoneCategory: { type: String, trim: true },
    minOrderPaise: { type: Number, min: 0 },
    maxOrderPaise: { type: Number, min: 0 },
    percentageBps: { type: Number, min: 0, max: 10000 },
    paymentMethod: { type: String, trim: true },
    sortOrder: { type: Number, default: 10 },
    scope: { type: String, enum: ['GLOBAL', 'STATE', 'CITY', 'LABORATORY'], default: 'GLOBAL' },
    regionValue: { type: String, default: 'Uttarakhand' },
    laboratoryName: { type: String },
    markupPaise: { type: Number, required: true, min: 0, default: 0 },
    commissionBps: { type: Number, required: true, min: 0, default: 0 },
    collectionChargePaise: { type: Number, required: true, min: 0, default: 0 },
    phleboPayoutPaise: { type: Number, required: true, min: 0, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

pricingRuleSchema.index({ruleType:1,categoryCode:1},{unique:true,partialFilterExpression:{ruleType:{$in:['HOME_COLLECTION','PLATFORM_FEE','PAYMENT_GATEWAY']},categoryCode:{$type:'string'}}})
pricingRuleSchema.index({servicePincodes:1},{unique:true,partialFilterExpression:{ruleType:'HOME_COLLECTION','servicePincodes.0':{$exists:true}}})
export const PricingRuleModel = mongoose.model<IPricingRule>('PricingRule', pricingRuleSchema);

export interface IPhleboAreaRequest extends Document {
  requestCode: string;
  agentId?: string;
  phlebotomistName: string;
  state: string;
  city: string;
  currentArea: string;
  requestedArea: string;
  requestedPincodes: string[];
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'ESCALATED';
  reviewedBy?: string;
  reviewNote?: string;
}

const areaReqSchema = new Schema<IPhleboAreaRequest>(
  {
    requestCode: { type: String, required: true, unique: true },
    agentId:String,
    phlebotomistName: { type: String, required: true },
    state: { type: String, required: true, index: true },
    city: { type: String, required: true, index: true },
    currentArea: { type: String, required: true },
    requestedArea: { type: String, required: true },
    requestedPincodes: { type: [String], default: [] },
    reason: { type: String, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'ESCALATED'],
      default: 'PENDING',
    },
    reviewedBy: { type: String },
    reviewNote: { type: String },
  },
  { timestamps: true },
);

areaReqSchema.index({agentId:1,requestedPincodes:1},{unique:true,partialFilterExpression:{agentId:{$exists:true},status:'PENDING'}});
export const PhleboAreaRequestModel = mongoose.model<IPhleboAreaRequest>(
  'PhleboAreaRequest',
  areaReqSchema,
);

export interface IEscalation extends Document {
  escalationCode: string;
  bookingNumber?: string;
  slaRuleKey?: string;
  uniqueEventKey?: string;
  assignedStateAdminId?: string;
  assignedOwnerName?: string;
  state: string;
  city: string;
  category: string;
  priority: 'MEDIUM' | 'HIGH' | 'CRITICAL';
  description: string;
  raisedBy: string;
  status: 'OPEN' | 'ACKNOWLEDGED' | 'IN_REVIEW' | 'RESOLVED';
  resolutionNote?: string;
  acknowledgedAt?: Date;
  resolvedAt?: Date;
  internalNotes?: Array<{ actorEmail: string; note: string; timestamp: Date }>;
}

const escalationSchema = new Schema<IEscalation>(
  {
    escalationCode: { type: String, required: true, unique: true },
    bookingNumber: { type: String },
    slaRuleKey: { type: String },
    uniqueEventKey: { type: String, sparse: true, unique: true },
    assignedStateAdminId: { type: String, index: true },
    assignedOwnerName: { type: String },
    state: { type: String, required: true, index: true },
    city: { type: String, required: true, index: true },
    category: { type: String, required: true },
    priority: { type: String, enum: ['MEDIUM', 'HIGH', 'CRITICAL'], default: 'HIGH' },
    description: { type: String, required: true },
    raisedBy: { type: String, required: true },
    status: {
      type: String,
      enum: ['OPEN', 'ACKNOWLEDGED', 'IN_REVIEW', 'RESOLVED'],
      default: 'OPEN',
    },
    resolutionNote: { type: String },
    acknowledgedAt: { type: Date },
    resolvedAt: { type: Date },
    internalNotes: {
      type: [
        {
          actorEmail: String,
          note: String,
          timestamp: Date,
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

export const EscalationModel = mongoose.model<IEscalation>('Escalation', escalationSchema);

export interface ITroubleshootingArticle extends Document {
  title: string;
  category: string;
  summary: string;
  steps: string[];
  season?: 'ALL' | 'SUMMER' | 'WINTER';
  iconKey?: string;
  displayOrder?: number;
  published: boolean;
}

const troubleshootingSchema = new Schema<ITroubleshootingArticle>(
  {
    title: { type: String, required: true },
    category: { type: String, required: true },
    summary: { type: String, required: true },
    steps: { type: [String], default: [] },
    season: { type: String, enum: ['ALL', 'SUMMER', 'WINTER'], default: 'ALL' },
    iconKey: { type: String, trim: true },
    displayOrder: { type: Number, default: 10 },
    published: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const TroubleshootingArticleModel = mongoose.model<ITroubleshootingArticle>(
  'TroubleshootingArticle',
  troubleshootingSchema,
);

export interface IRewardLedger extends Document {
  entryCode: string;
  customerName: string;
  type: 'REWARD_POINTS' | 'REFERRAL_CREDIT' | 'GIFT_VOUCHER' | 'ADJUSTMENT';
  amountPaise: number;
  points: number;
  reason: string;
  createdBy: string;
}

const rewardLedgerSchema = new Schema<IRewardLedger>(
  {
    entryCode: { type: String, required: true, unique: true },
    customerName: { type: String, required: true },
    type: {
      type: String,
      enum: ['REWARD_POINTS', 'REFERRAL_CREDIT', 'GIFT_VOUCHER', 'ADJUSTMENT'],
      required: true,
    },
    amountPaise: { type: Number, required: true },
    points: { type: Number, default: 0 },
    reason: { type: String, required: true },
    createdBy: { type: String, required: true },
  },
  { timestamps: true },
);

export const RewardLedgerModel = mongoose.model<IRewardLedger>('RewardLedger', rewardLedgerSchema);

export type PartnerApplicationStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'CONTACTED'
  | 'DOCUMENTS_PENDING'
  | 'VERIFICATION_IN_PROGRESS'
  | 'COMMERCIAL_DISCUSSION'
  | 'TRAINING_PENDING'
  | 'READINESS_VERIFICATION'
  | 'APPROVED'
  | 'ONBOARDING_IN_PROGRESS'
  | 'ACTIVATED'
  | 'REJECTED'
  | 'WITHDRAWN';

export interface IPartnerApplication extends Document {
  applicationCode: string;
  partnerType: 'COLLECTION_PARTNER' | 'LABORATORY_PARTNER';
  applyingRole?: 'PHLEBOTOMIST' | 'SPECIMEN_TRANSPORTATION';
  applicantName: string;
  designation?: string;
  organizationName?: string;
  laboratoryType?: string;
  branchCount?: number;
  website?: string;
  yearsOfOperation?: number;
  phone: string;
  alternatePhone?: string;
  email: string;
  state: string;
  city: string;
  primaryPincode?: string;
  laboratoryAddress?: string;
  pincodes: string[];
  roleOrBranches: string;
  qualification?: string;
  otherQualification?: string;
  collectionExperience?: string;
  currentOrganization?: string;
  transportationMode?: string;
  drivingLicenceAvailable?: boolean;
  vehicleAvailable?: boolean;
  logisticsExperience?: string;
  availabilityPreference?: string;
  testingCategories?: string[];
  accreditationStatus?: string;
  dailyTestingCapacity?: number;
  additionalInformation?: string;
  consentAccepted?: boolean;
  privacyPolicyAccepted?: boolean;
  marketingConsent?: boolean;
  consentTimestamp?: Date;
  status: PartnerApplicationStatus;
}

const partnerAppSchema = new Schema<IPartnerApplication>(
  {
    applicationCode: { type: String, required: true, unique: true },
    partnerType: {
      type: String,
      enum: ['COLLECTION_PARTNER', 'LABORATORY_PARTNER'],
      required: true,
    },
    applyingRole: {
      type: String,
      enum: ['PHLEBOTOMIST', 'SPECIMEN_TRANSPORTATION'],
    },
    applicantName: { type: String, required: true, trim: true },
    designation: { type: String, trim: true },
    organizationName: { type: String, trim: true },
    laboratoryType: { type: String, trim: true },
    branchCount: { type: Number, min: 1 },
    website: { type: String, trim: true },
    yearsOfOperation: { type: Number, min: 0 },
    phone: { type: String, required: true, trim: true },
    alternatePhone: { type: String, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    state: { type: String, required: true, trim: true, index: true },
    city: { type: String, required: true, trim: true, index: true },
    primaryPincode: { type: String, trim: true },
    laboratoryAddress: { type: String, trim: true },
    pincodes: { type: [String], default: [] },
    roleOrBranches: { type: String, default: 'Phlebotomist' },
    qualification: { type: String, trim: true },
    otherQualification: { type: String, trim: true },
    collectionExperience: { type: String, trim: true },
    currentOrganization: { type: String, trim: true },
    transportationMode: { type: String, trim: true },
    drivingLicenceAvailable: { type: Boolean },
    vehicleAvailable: { type: Boolean },
    logisticsExperience: { type: String, trim: true },
    availabilityPreference: { type: String, trim: true },
    testingCategories: { type: [String], default: [] },
    accreditationStatus: { type: String, trim: true },
    dailyTestingCapacity: { type: Number, min: 0 },
    additionalInformation: { type: String, trim: true, maxlength: 1500 },
    consentAccepted: { type: Boolean, default: false },
    privacyPolicyAccepted: { type: Boolean, default: false },
    marketingConsent: { type: Boolean, default: false },
    consentTimestamp: { type: Date },
    status: {
      type: String,
      enum: [
        'SUBMITTED',
        'UNDER_REVIEW',
        'CONTACTED',
        'DOCUMENTS_PENDING',
        'VERIFICATION_IN_PROGRESS',
        'COMMERCIAL_DISCUSSION',
        'TRAINING_PENDING',
        'READINESS_VERIFICATION',
        'APPROVED',
        'ONBOARDING_IN_PROGRESS',
        'ACTIVATED',
        'REJECTED',
        'WITHDRAWN',
      ],
      default: 'SUBMITTED',
    },
  },
  { timestamps: true },
);

export const PartnerApplicationModel = mongoose.model<IPartnerApplication>(
  'PartnerApplication',
  partnerAppSchema,
);

export interface ICallbackRequest extends Document {
  bookingNumber?: string;
  source?: 'WEBSITE_HOME_COLLECTION';
  cityId?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  address?: string;
  preferredDate?: string;
  otherRequirements?: string;
  requestCode: string;
  fullName: string;
  organizationName?: string;
  phone: string;
  testOrPackage?: string;
  preferredTime?: string;
  state: string;
  city: string;
  pincode?: string;
  packageId?: string;
  prescriptionId?: string;
  prescriptionFileName?: string;
  prescriptionMimeType?: string;
  prescriptionDataUrl?: string;
  consentToContact: boolean;
  status: 'PENDING' | 'CONTACTED' | 'CONVERTED' | 'CLOSED';
}

const callbackSchema = new Schema<ICallbackRequest>(
  {
    bookingNumber: { type: String, unique: true, sparse: true },
    source: { type: String, enum: ['WEBSITE_HOME_COLLECTION'] },
    cityId: String,
    firstName: String,
    lastName: String,
    email: String,
    address: String,
    preferredDate: String,
    otherRequirements: String,
    requestCode: { type: String, required: true, unique: true },
    fullName: { type: String, required: true, trim: true },
    organizationName: { type: String, trim: true },
    phone: { type: String, required: true, trim: true },
    testOrPackage: { type: String, trim: true },
    preferredTime: { type: String, trim: true },
    state: { type: String, default: 'Gujarat', index: true },
    city: { type: String, default: 'Ahmedabad', index: true },
    pincode: { type: String, trim: true },
    packageId: { type: String, trim: true },
    prescriptionId: { type: String, trim: true, index: true },
    prescriptionFileName: { type: String, trim: true },
    prescriptionMimeType: { type: String, trim: true },
    prescriptionDataUrl: { type: String },
    consentToContact: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ['PENDING', 'CONTACTED', 'CONVERTED', 'CLOSED'],
      default: 'PENDING',
    },
  },
  { timestamps: true },
);

export const CallbackRequestModel = mongoose.model<ICallbackRequest>(
  'CallbackRequest',
  callbackSchema,
);

export interface ICustomerReview extends Document {
  bookingId?: string;
  customerId?: string;
  displayName: string;
  city: string;
  state: string;
  rating: number;
  comment: string;
  reviewTarget: 'PLATFORM' | 'COLLECTION' | 'LABORATORY';
  verifiedBooking: boolean;
  consentToPublicDisplay: boolean;
  moderationStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  moderatedBy?: string;
  moderationNote?: string;
  moderatedAt?: Date;
  isDevSeed: boolean;
}

const customerReviewSchema = new Schema<ICustomerReview>(
  {
    bookingId: { type: String, index: true },
    customerId: { type: String, index: true },
    displayName: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true, index: true },
    state: { type: String, required: true, trim: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true, maxlength: 600 },
    reviewTarget: {
      type: String,
      enum: ['PLATFORM', 'COLLECTION', 'LABORATORY'],
      default: 'PLATFORM',
    },
    verifiedBooking: { type: Boolean, default: false },
    consentToPublicDisplay: { type: Boolean, default: false },
    moderationStatus: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },
    moderatedBy: { type: String },
    moderationNote: { type: String },
    moderatedAt: { type: Date },
    isDevSeed: { type: Boolean, default: false },
  },
  { timestamps: true },
);

customerReviewSchema.index(
  { bookingId: 1, reviewTarget: 1 },
  { unique: true, partialFilterExpression: { bookingId: { $type: 'string' } } },
);

export const CustomerReviewModel = mongoose.model<ICustomerReview>(
  'CustomerReview',
  customerReviewSchema,
);
