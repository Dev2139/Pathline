import mongoose, { Schema, type Document } from 'mongoose';
import {
  COLLECTION_APPLICATION_STATUSES,
  KYC_DOCUMENT_SIDES,
  KYC_DOCUMENT_TYPES,
  KYC_DOCUMENT_VERIFICATION_STATUSES,
  MAX_PREFERRED_PINCODES,
  type CollectionApplicationStatus,
  type EngagementType,
  type KycDocumentSide,
  type KycDocumentType,
  type KycDocumentVerificationStatus,
  type VehicleLicenseStatus,
} from '@pathline/validation';

export interface IPartnerKycDocument extends Document {
  uploadToken: string;
  applicationId?: mongoose.Types.ObjectId | null;
  documentType: KycDocumentType;
  side: KycDocumentSide;
  originalName: string;
  sanitizedName: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  sha256: string;
  encryptedPayload: string;
  verificationStatus: KycDocumentVerificationStatus;
  reviewerRemarks?: string;
  reviewedBy?: string;
  reviewedAt?: Date;
  expiresAt?: Date;
}

const partnerKycDocumentSchema = new Schema<IPartnerKycDocument>(
  {
    uploadToken: { type: String, required: true, unique: true, index: true },
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: 'CollectionPartnerApplication',
      default: null,
      index: true,
    },
    documentType: { type: String, enum: KYC_DOCUMENT_TYPES, required: true, index: true },
    side: { type: String, enum: KYC_DOCUMENT_SIDES, default: 'SINGLE' },
    originalName: { type: String, required: true, trim: true },
    sanitizedName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true },
    extension: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 1 },
    sha256: { type: String, required: true },
    encryptedPayload: { type: String, required: true, select: false },
    verificationStatus: {
      type: String,
      enum: KYC_DOCUMENT_VERIFICATION_STATUSES,
      default: 'PENDING',
    },
    reviewerRemarks: { type: String, trim: true },
    reviewedBy: { type: String },
    reviewedAt: { type: Date },
    expiresAt: { type: Date, default: () => new Date(Date.now() + 24 * 60 * 60 * 1000) },
  },
  { timestamps: true },
);

partnerKycDocumentSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const PartnerKycDocumentModel = mongoose.model<IPartnerKycDocument>(
  'PartnerKycDocument',
  partnerKycDocumentSchema,
);

export interface ICollectionPartnerApplicationDocRef {
  documentId: mongoose.Types.ObjectId;
  uploadToken: string;
  documentType: KycDocumentType;
  side: KycDocumentSide;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  verificationStatus: KycDocumentVerificationStatus;
  reviewerRemarks?: string;
  reviewedBy?: string;
  reviewedAt?: Date;
}

export interface ICollectionPartnerApplication extends Document {
  applicationReference: string;
  idempotencyKey?: string;
  fullName: string;
  phone: string;
  email: string;
  passwordHash: string;
  dateOfBirth: Date;
  gender?: string;
  residentialAddress: string;
  city: string;
  state: string;
  residentialPincode: string;
  designation: string;
  customDesignation?: string;
  specialization?: string;
  totalExperienceYears: number;
  educationalQualification: string;
  certification?: string;
  professionalRegNumber?: string;
  engagementType: EngagementType;
  preferredPincodes: string[];
  approvedPincodes: string[];
  languagesKnown: string[];
  regionalLanguages: string[];
  vehicleLicenseStatus: VehicleLicenseStatus;
  drivingLicenseNumber?: string;
  declarationAccepted: boolean;
  termsAccepted: boolean;
  consentTimestamp: Date;
  termsVersion: string;
  privacyPolicyVersion: string;
  documents: ICollectionPartnerApplicationDocRef[];
  status: CollectionApplicationStatus;
  submittedAt: Date;
  reviewedAt?: Date;
  reviewedBy?: string;
  reviewRemarks?: string;
  correctionReason?: string;
  rejectionReason?: string;
  linkedUserId?: mongoose.Types.ObjectId;
  linkedAgentId?: mongoose.Types.ObjectId;
  reviewHistory: Array<{
    fromStatus: string;
    toStatus: string;
    actorId: string;
    actorName: string;
    actorRole: string;
    note?: string;
    timestamp: Date;
  }>;
}

const applicationDocRefSchema = new Schema<ICollectionPartnerApplicationDocRef>(
  {
    documentId: { type: Schema.Types.ObjectId, ref: 'PartnerKycDocument', required: true },
    uploadToken: { type: String, required: true },
    documentType: { type: String, enum: KYC_DOCUMENT_TYPES, required: true },
    side: { type: String, enum: KYC_DOCUMENT_SIDES, default: 'SINGLE' },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    verificationStatus: {
      type: String,
      enum: KYC_DOCUMENT_VERIFICATION_STATUSES,
      default: 'PENDING',
    },
    reviewerRemarks: { type: String },
    reviewedBy: { type: String },
    reviewedAt: { type: Date },
  },
  { _id: false },
);

const collectionPartnerAppSchema = new Schema<ICollectionPartnerApplication>(
  {
    applicationReference: { type: String, required: true, unique: true, index: true },
    idempotencyKey: { type: String, sparse: true, unique: true },
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true, index: true },
    email: { type: String, required: true, trim: true, lowercase: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    dateOfBirth: { type: Date, required: true },
    gender: { type: String, trim: true },
    residentialAddress: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true, index: true },
    state: { type: String, required: true, trim: true, index: true },
    residentialPincode: { type: String, required: true, trim: true },
    designation: { type: String, required: true, trim: true },
    customDesignation: { type: String, trim: true },
    specialization: { type: String, trim: true },
    totalExperienceYears: { type: Number, required: true, min: 0 },
    educationalQualification: { type: String, required: true, trim: true },
    certification: { type: String, trim: true },
    professionalRegNumber: { type: String, trim: true },
    engagementType: {
      type: String,
      enum: ['FULL_TIME', 'PART_TIME', 'FREELANCE'],
      required: true,
      index: true,
    },
    preferredPincodes: {
      type: [String],
      required: true,
      validate: {
        validator: (pins: string[]) =>
          Array.isArray(pins) && pins.length >= 1 && pins.length <= MAX_PREFERRED_PINCODES,
        message: `Select between 1 and ${MAX_PREFERRED_PINCODES} preferred service PIN codes.`,
      },
      index: true,
    },
    approvedPincodes: { type: [String], default: [], index: true },
    languagesKnown: { type: [String], required: true },
    regionalLanguages: { type: [String], default: [] },
    vehicleLicenseStatus: {
      type: String,
      enum: ['HAS_VEHICLE_AND_LICENSE', 'HAS_LICENSE_NO_VEHICLE', 'NO_VEHICLE_OR_LICENSE'],
      required: true,
    },
    drivingLicenseNumber: { type: String, trim: true, select: false },
    declarationAccepted: { type: Boolean, required: true },
    termsAccepted: { type: Boolean, required: true },
    consentTimestamp: { type: Date, required: true },
    termsVersion: { type: String, required: true },
    privacyPolicyVersion: { type: String, required: true },
    documents: { type: [applicationDocRefSchema], default: [] },
    status: {
      type: String,
      enum: COLLECTION_APPLICATION_STATUSES,
      default: 'PENDING_VERIFICATION',
      index: true,
    },
    submittedAt: { type: Date, default: () => new Date(), index: true },
    reviewedAt: { type: Date },
    reviewedBy: { type: String },
    reviewRemarks: { type: String },
    correctionReason: { type: String },
    rejectionReason: { type: String },
    linkedUserId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    linkedAgentId: { type: Schema.Types.ObjectId, ref: 'CollectionAgent', index: true },
    reviewHistory: {
      type: [
        {
          fromStatus: { type: String, required: true },
          toStatus: { type: String, required: true },
          actorId: { type: String, required: true },
          actorName: { type: String, required: true },
          actorRole: { type: String, required: true },
          note: { type: String },
          timestamp: { type: Date, default: () => new Date() },
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

collectionPartnerAppSchema.index({ state: 1, city: 1, status: 1 });

export const CollectionPartnerApplicationModel =
  mongoose.model<ICollectionPartnerApplication>(
    'CollectionPartnerApplication',
    collectionPartnerAppSchema,
  );
