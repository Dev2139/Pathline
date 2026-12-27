import mongoose, { Schema, type Document } from 'mongoose';

export interface IAuditLog extends Document {
  correlationId: string;
  actorId: string;
  actorEmail: string;
  actorRole: string;
  portal: string;
  action: string;
  resourceType: string;
  resourceId: string;
  result: 'SUCCESS' | 'DENIED';
  summary: string;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    correlationId: { type: String, required: true },
    actorId: { type: String, required: true, index: true },
    actorEmail: { type: String, required: true },
    actorRole: { type: String, required: true },
    portal: { type: String, required: true },
    action: { type: String, required: true, index: true },
    resourceType: { type: String, required: true },
    resourceId: { type: String, required: true },
    result: { type: String, enum: ['SUCCESS', 'DENIED'], default: 'SUCCESS' },
    summary: { type: String, required: true },
  },
  { timestamps: true },
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ result: 1, createdAt: -1 });
auditLogSchema.index({ portal: 1, createdAt: -1 });
export const AuditLogModel = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);

export interface IFeatureFlag extends Document {
  key: string;
  description: string;
  enabled: boolean;
  updatedBy: string;
}

const featureFlagSchema = new Schema<IFeatureFlag>(
  {
    key: { type: String, required: true, unique: true },
    description: { type: String, required: true },
    enabled: { type: Boolean, default: false },
    updatedBy: { type: String, default: 'system' },
  },
  { timestamps: true },
);

export const FeatureFlagModel = mongoose.model<IFeatureFlag>('FeatureFlag', featureFlagSchema);

export interface IPlatformSetting extends Document {
  key: string;
  category: string;
  value: string;
  description: string;
}

const platformSettingSchema = new Schema<IPlatformSetting>(
  {
    key: { type: String, required: true, unique: true },
    category: { type: String, required: true },
    value: { type: String, required: true },
    description: { type: String, default: '' },
  },
  { timestamps: true },
);

export const PlatformSettingModel = mongoose.model<IPlatformSetting>(
  'PlatformSetting',
  platformSettingSchema,
);
