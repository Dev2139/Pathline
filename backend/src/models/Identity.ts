import mongoose, { Schema, type Document } from 'mongoose';
import type { PortalAudience } from '@pathline/shared-types';

export interface ISession extends Document {
  userId: mongoose.Types.ObjectId;
  tokenHash: string;
  activeRole: string;
  activePortalScope: PortalAudience;
  rememberMe: boolean;
  userAgent?: string;
  ipAddress?: string;
  lastUsedAt: Date;
  expiresAt: Date;
  revokedAt?: Date;
}

const sessionSchema = new Schema<ISession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    activeRole: { type: String, required: true },
    activePortalScope: {
      type: String,
      enum: ['customer', 'agent', 'laboratory', 'admin', 'super-admin'],
      required: true,
    },
    rememberMe: { type: Boolean, default: true },
    userAgent: { type: String },
    ipAddress: { type: String },
    lastUsedAt: { type: Date, default: () => new Date() },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const SessionModel = mongoose.model<ISession>('Session', sessionSchema);

export interface IAccountInvitation extends Document {
  tokenHash: string;
  userId: mongoose.Types.ObjectId;
  email: string;
  invitedRole: string;
  invitedPortalScope: PortalAudience;
  invitedBy: mongoose.Types.ObjectId;
  expiresAt: Date;
  acceptedAt?: Date;
}

const invitationSchema = new Schema<IAccountInvitation>(
  {
    tokenHash: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    invitedRole: { type: String, required: true },
    invitedPortalScope: {
      type: String,
      enum: ['customer', 'agent', 'laboratory', 'admin', 'super-admin'],
      required: true,
    },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    expiresAt: { type: Date, required: true },
    acceptedAt: { type: Date },
  },
  { timestamps: true },
);
invitationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AccountInvitationModel = mongoose.model<IAccountInvitation>(
  'AccountInvitation',
  invitationSchema,
);

export interface IPasswordResetToken extends Document {
  tokenHash: string;
  userId: mongoose.Types.ObjectId;
  expiresAt: Date;
  usedAt?: Date;
}

const passwordResetSchema = new Schema<IPasswordResetToken>(
  {
    tokenHash: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date },
  },
  { timestamps: true },
);
passwordResetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const PasswordResetTokenModel = mongoose.model<IPasswordResetToken>(
  'PasswordResetToken',
  passwordResetSchema,
);

export interface IAuthAuthorizationCode extends Document {
  codeHash: string;
  codeChallenge: string;
  userId: mongoose.Types.ObjectId;
  sessionId: mongoose.Types.ObjectId;
  activePortalScope: PortalAudience;
  redirectUri: string;
  expiresAt: Date;
  consumedAt?: Date;
}

const pkceCodeSchema = new Schema<IAuthAuthorizationCode>(
  {
    codeHash: { type: String, required: true, unique: true },
    codeChallenge: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    sessionId: { type: Schema.Types.ObjectId, ref: 'Session', required: true },
    activePortalScope: {
      type: String,
      enum: ['customer', 'agent', 'laboratory', 'admin', 'super-admin'],
      required: true,
    },
    redirectUri: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    consumedAt: { type: Date },
  },
  { timestamps: true },
);
pkceCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AuthAuthorizationCodeModel = mongoose.model<IAuthAuthorizationCode>(
  'AuthAuthorizationCode',
  pkceCodeSchema,
);

export interface IEntityAssignmentHistory extends Document {
  entityType: 'LABORATORY' | 'COLLECTION_PARTNER' | 'LAB_AGENT_LINK';
  entityId: mongoose.Types.ObjectId;
  entityName: string;
  fromAdminId?: mongoose.Types.ObjectId;
  toAdminId?: mongoose.Types.ObjectId;
  relatedLabId?: mongoose.Types.ObjectId;
  assignedBy: string;
  reason?: string;
  isPrimary: boolean;
  effectiveFrom: Date;
  effectiveTo?: Date;
}

const assignmentHistorySchema = new Schema<IEntityAssignmentHistory>(
  {
    entityType: {
      type: String,
      enum: ['LABORATORY', 'COLLECTION_PARTNER', 'LAB_AGENT_LINK'],
      required: true,
      index: true,
    },
    entityId: { type: Schema.Types.ObjectId, required: true, index: true },
    entityName: { type: String, required: true },
    fromAdminId: { type: Schema.Types.ObjectId, ref: 'User' },
    toAdminId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    relatedLabId: { type: Schema.Types.ObjectId, ref: 'Laboratory' },
    assignedBy: { type: String, required: true },
    reason: { type: String },
    isPrimary: { type: Boolean, default: true },
    effectiveFrom: { type: Date, default: () => new Date() },
    effectiveTo: { type: Date },
  },
  { timestamps: true },
);

export const EntityAssignmentHistoryModel = mongoose.model<IEntityAssignmentHistory>(
  'EntityAssignmentHistory',
  assignmentHistorySchema,
);

export interface INotification extends Document {
  recipientUserId?: mongoose.Types.ObjectId;
  recipientPortalScope: PortalAudience;
  type: string;
  title: string;
  message: string;
  entityType?: string;
  entityId?: string;
  isRead: boolean;
  readAt?: Date;
  deliveryChannels: string[];
  deliveryStatus: 'SENT' | 'LOGGED_LOCAL' | 'FAILED';
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    recipientUserId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    recipientPortalScope: {
      type: String,
      enum: ['customer', 'agent', 'laboratory', 'admin', 'super-admin'],
      required: true,
      index: true,
    },
    type: { type: String, required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    entityType: { type: String },
    entityId: { type: String },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
    deliveryChannels: { type: [String], default: ['IN_APP'] },
    deliveryStatus: {
      type: String,
      enum: ['SENT', 'LOGGED_LOCAL', 'FAILED'],
      default: 'SENT',
    },
  },
  { timestamps: true },
);
notificationSchema.index({ recipientUserId: 1, createdAt: -1 });
notificationSchema.index({ recipientPortalScope: 1, recipientUserId: 1, createdAt: -1 });

export const NotificationModel = mongoose.model<INotification>('Notification', notificationSchema);
