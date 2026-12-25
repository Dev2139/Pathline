import mongoose, { Schema, type Document } from 'mongoose';

export type SupportScopeType = 'GLOBAL' | 'STATE' | 'DISTRICT' | 'CITY' | 'PINCODE';

export interface ISupportPhone {
  label: string;
  countryCode: string;
  number: string;
  department: string;
  hours: string;
  priority: number;
  isActive: boolean;
  isPrimary: boolean;
}

export interface ISupportWhatsapp {
  label: string;
  countryCode: string;
  number: string;
  welcomeMessage: string;
  customerMessage: string;
  agentMessage: string;
  hours: string;
  priority: number;
  isActive: boolean;
  isPrimary: boolean;
}

export interface ISupportEmail {
  label: string;
  email: string;
  department: string;
  priority: number;
  isActive: boolean;
  isPrimary: boolean;
}

export interface ISupportConfig extends Document {
  name: string;
  scopeType: SupportScopeType;
  scopeValues: string[];
  priority: number;
  status: 'DRAFT' | 'PUBLISHED' | 'INACTIVE';
  phones: ISupportPhone[];
  whatsapps: ISupportWhatsapp[];
  emails: ISupportEmail[];
  schedule: {
    workingDays: string;
    openTime: string;
    closeTime: string;
    timezone: string;
    availableMessage: string;
    afterHoursMessage: string;
  };
  features: {
    enableFloatingWidget: boolean;
    enableWhatsapp: boolean;
    enablePhone: boolean;
    enableEmail: boolean;
    enableCallback: boolean;
  };
  createdBy?: string;
  updatedBy?: string;
  publishedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const supportConfigSchema = new Schema<ISupportConfig>(
  {
    name: { type: String, required: true, trim: true },
    scopeType: {
      type: String,
      enum: ['GLOBAL', 'STATE', 'DISTRICT', 'CITY', 'PINCODE'],
      required: true,
      index: true,
    },
    scopeValues: { type: [String], default: [], index: true },
    priority: { type: Number, default: 10 },
    status: {
      type: String,
      enum: ['DRAFT', 'PUBLISHED', 'INACTIVE'],
      default: 'PUBLISHED',
      index: true,
    },
    phones: {
      type: [
        {
          label: { type: String, default: 'Customer Support' },
          countryCode: { type: String, default: '+91' },
          number: { type: String, required: true },
          department: { type: String, default: 'Customer Support' },
          hours: { type: String, default: '9:00 AM – 8:00 PM' },
          priority: { type: Number, default: 1 },
          isActive: { type: Boolean, default: true },
          isPrimary: { type: Boolean, default: false },
        },
      ],
      default: [],
    },
    whatsapps: {
      type: [
        {
          label: { type: String, default: 'WhatsApp Support' },
          countryCode: { type: String, default: '+91' },
          number: { type: String, required: true },
          welcomeMessage: { type: String, default: 'Hello Pathline Support, I need assistance.' },
          customerMessage: { type: String, default: 'Hello, I have a question about booking a diagnostic test.' },
          agentMessage: { type: String, default: 'Hello, I am a collection partner requesting support.' },
          hours: { type: String, default: '9:00 AM – 8:00 PM' },
          priority: { type: Number, default: 1 },
          isActive: { type: Boolean, default: true },
          isPrimary: { type: Boolean, default: false },
        },
      ],
      default: [],
    },
    emails: {
      type: [
        {
          label: { type: String, default: 'General Support' },
          email: { type: String, required: true },
          department: { type: String, default: 'Customer Support' },
          priority: { type: Number, default: 1 },
          isActive: { type: Boolean, default: true },
          isPrimary: { type: Boolean, default: false },
        },
      ],
      default: [],
    },
    schedule: {
      workingDays: { type: String, default: 'Monday – Sunday' },
      openTime: { type: String, default: '08:00' },
      closeTime: { type: String, default: '21:00' },
      timezone: { type: String, default: 'Asia/Kolkata' },
      availableMessage: { type: String, default: 'Our support desk is available to help.' },
      afterHoursMessage: { type: String, default: 'Leave a callback request and we will reach out during support hours.' },
    },
    features: {
      enableFloatingWidget: { type: Boolean, default: true },
      enableWhatsapp: { type: Boolean, default: true },
      enablePhone: { type: Boolean, default: true },
      enableEmail: { type: Boolean, default: true },
      enableCallback: { type: Boolean, default: true },
    },
    createdBy: { type: String },
    updatedBy: { type: String },
    publishedAt: { type: Date },
  },
  { timestamps: true },
);

supportConfigSchema.index({ status: 1, scopeType: 1, priority: -1 });

export const SupportConfigModel = mongoose.model<ISupportConfig>(
  'SupportConfig',
  supportConfigSchema,
);
