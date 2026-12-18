import mongoose, { Schema, type Document } from 'mongoose';

export type ContentDocType =
  | 'POLICY'
  | 'PAGE_SECTION'
  | 'ANNOUNCEMENT'
  | 'FAQ'
  | 'SITE_SETTING';

export interface IContentDocument extends Document {
  createdAt?: Date;
  updatedAt?: Date;
  key: string;
  slug: string;
  title: string;
  type: ContentDocType;
  language: string;
  draftVersion?: mongoose.Types.ObjectId;
  publishedVersion?: mongoose.Types.ObjectId;
  createdBy?: string;
  updatedBy?: string;
}

const contentDocumentSchema = new Schema<IContentDocument>(
  {
    key: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    title: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['POLICY', 'PAGE_SECTION', 'ANNOUNCEMENT', 'FAQ', 'SITE_SETTING'],
      required: true,
      index: true,
    },
    language: { type: String, default: 'en', trim: true },
    draftVersion: { type: Schema.Types.ObjectId, ref: 'ContentVersion' },
    publishedVersion: { type: Schema.Types.ObjectId, ref: 'ContentVersion' },
    createdBy: { type: String },
    updatedBy: { type: String },
  },
  { timestamps: true },
);

export const ContentDocumentModel = mongoose.model<IContentDocument>(
  'ContentDocument',
  contentDocumentSchema,
);

export interface IContentVersion extends Document {
  createdAt?: Date;
  updatedAt?: Date;
  document: mongoose.Types.ObjectId;
  versionNumber: number;
  content: string;
  contentFormat: 'html' | 'json' | 'text';
  effectiveDate?: Date;
  changeSummary?: string;
  meta?: Record<string, unknown>;
  createdBy?: string;
  publishedBy?: string;
  publishedAt?: Date;
  isPublishedSnapshot: boolean;
}

const contentVersionSchema = new Schema<IContentVersion>(
  {
    document: { type: Schema.Types.ObjectId, ref: 'ContentDocument', required: true, index: true },
    versionNumber: { type: Number, required: true },
    content: { type: String, default: '' },
    contentFormat: { type: String, enum: ['html', 'json', 'text'], default: 'html' },
    effectiveDate: { type: Date },
    changeSummary: { type: String, default: '' },
    meta: { type: Schema.Types.Mixed, default: {} },
    createdBy: { type: String },
    publishedBy: { type: String },
    publishedAt: { type: Date },
    isPublishedSnapshot: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);
contentVersionSchema.index({ document: 1, versionNumber: -1 }, { unique: true });

export const ContentVersionModel = mongoose.model<IContentVersion>(
  'ContentVersion',
  contentVersionSchema,
);

export interface IAnnouncement extends Document {
  title: string;
  message: string;
  announcementType: 'BANNER' | 'DASHBOARD' | 'MAINTENANCE' | 'HOLIDAY' | 'SERVICE_UPDATE';
  targetAudience: 'ALL' | 'CUSTOMER' | 'ADMIN' | 'LAB' | 'AGENT';
  targetLocations: string[];
  startDate?: Date;
  endDate?: Date;
  ctaLabel?: string;
  ctaUrl?: string;
  status: 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'EXPIRED' | 'DISABLED';
  createdBy?: string;
  updatedBy?: string;
}

const announcementSchema = new Schema<IAnnouncement>(
  {
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    announcementType: {
      type: String,
      enum: ['BANNER', 'DASHBOARD', 'MAINTENANCE', 'HOLIDAY', 'SERVICE_UPDATE'],
      default: 'BANNER',
    },
    targetAudience: {
      type: String,
      enum: ['ALL', 'CUSTOMER', 'ADMIN', 'LAB', 'AGENT'],
      default: 'ALL',
      index: true,
    },
    targetLocations: { type: [String], default: [] },
    startDate: { type: Date },
    endDate: { type: Date },
    ctaLabel: { type: String, trim: true },
    ctaUrl: { type: String, trim: true },
    status: {
      type: String,
      enum: ['DRAFT', 'SCHEDULED', 'ACTIVE', 'EXPIRED', 'DISABLED'],
      default: 'DRAFT',
      index: true,
    },
    createdBy: { type: String },
    updatedBy: { type: String },
  },
  { timestamps: true },
);
announcementSchema.index({ status: 1, targetAudience: 1, startDate: 1, endDate: 1 });

export const AnnouncementModel = mongoose.model<IAnnouncement>('Announcement', announcementSchema);
