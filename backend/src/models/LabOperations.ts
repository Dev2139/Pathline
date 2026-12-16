import mongoose, { Schema, type Document } from 'mongoose';

export interface ILabQualityIncident extends Document {
  laboratoryId?: mongoose.Types.ObjectId;
  laboratoryName: string;
  incidentCode: string;
  category: string;
  affectedSampleCode?: string;
  affectedBookingNumber?: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  rootCause?: string;
  assignedOwner?: string;
  correctiveAction?: string;
  preventiveAction?: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  reviewHistory: Array<{
    actorName: string;
    actorRole: string;
    note: string;
    status: string;
    timestamp: Date;
  }>;
}

const labQualityIncidentSchema = new Schema<ILabQualityIncident>(
  {
    laboratoryId: { type: Schema.Types.ObjectId, ref: 'Laboratory', index: true },
    laboratoryName: { type: String, required: true, index: true },
    incidentCode: { type: String, required: true, unique: true },
    category: { type: String, required: true },
    affectedSampleCode: { type: String },
    affectedBookingNumber: { type: String },
    severity: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], default: 'MEDIUM' },
    rootCause: { type: String },
    assignedOwner: { type: String },
    correctiveAction: { type: String },
    preventiveAction: { type: String },
    status: { type: String, enum: ['OPEN', 'IN_PROGRESS', 'RESOLVED'], default: 'OPEN' },
    reviewHistory: {
      type: [
        {
          actorName: String,
          actorRole: String,
          note: String,
          status: String,
          timestamp: Date,
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

export const LabQualityIncidentModel = mongoose.model<ILabQualityIncident>(
  'LabQualityIncident',
  labQualityIncidentSchema,
);

export interface ILabQcRecord extends Document {
  laboratoryId?: mongoose.Types.ObjectId;
  laboratoryName: string;
  recordType: 'IQC' | 'EQA' | 'CALIBRATION' | 'REAGENT';
  department: string;
  testOrAnalyzer: string;
  lotNumber?: string;
  status: 'PASS' | 'WARNING' | 'FAIL';
  notes?: string;
  recordedBy: string;
  recordedAt: Date;
}

const labQcRecordSchema = new Schema<ILabQcRecord>(
  {
    laboratoryId: { type: Schema.Types.ObjectId, ref: 'Laboratory', index: true },
    laboratoryName: { type: String, required: true, index: true },
    recordType: {
      type: String,
      enum: ['IQC', 'EQA', 'CALIBRATION', 'REAGENT'],
      default: 'IQC',
    },
    department: { type: String, required: true },
    testOrAnalyzer: { type: String, required: true },
    lotNumber: { type: String },
    status: { type: String, enum: ['PASS', 'WARNING', 'FAIL'], default: 'PASS' },
    notes: { type: String },
    recordedBy: { type: String, required: true },
    recordedAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true },
);

export const LabQcRecordModel = mongoose.model<ILabQcRecord>('LabQcRecord', labQcRecordSchema);

export interface ILabSettings extends Document {
  laboratoryId?: mongoose.Types.ObjectId;
  laboratoryName: string;
  departments: string[];
  acceptanceSlaMinutes: number;
  sampleRetentionHours: number;
  reportHeaderNote?: string;
  criticalNotificationPolicy?: string;
  notificationPreferences: {
    newBookingAlert: boolean;
    slaWarningAlert: boolean;
    criticalResultAlert: boolean;
    settlementAlert: boolean;
  };
}

const labSettingsSchema = new Schema<ILabSettings>(
  {
    laboratoryId: { type: Schema.Types.ObjectId, ref: 'Laboratory', unique: true, sparse: true },
    laboratoryName: { type: String, required: true, index: true },
    departments: {
      type: [String],
      default: [
        'Haematology',
        'Biochemistry',
        'Clinical Pathology',
        'Microbiology',
        'Immunology',
        'Serology',
      ],
    },
    acceptanceSlaMinutes: { type: Number, default: 15 },
    sampleRetentionHours: { type: Number, default: 72 },
    reportHeaderNote: { type: String, default: '' },
    criticalNotificationPolicy: {
      type: String,
      default: 'Immediate phone call + documented read-back confirmation within 15 minutes',
    },
    notificationPreferences: {
      type: {
        newBookingAlert: { type: Boolean, default: true },
        slaWarningAlert: { type: Boolean, default: true },
        criticalResultAlert: { type: Boolean, default: true },
        settlementAlert: { type: Boolean, default: true },
      },
      default: {
        newBookingAlert: true,
        slaWarningAlert: true,
        criticalResultAlert: true,
        settlementAlert: true,
      },
      _id: false,
    },
  },
  { timestamps: true },
);

export const LabSettingsModel = mongoose.model<ILabSettings>('LabSettings', labSettingsSchema);
