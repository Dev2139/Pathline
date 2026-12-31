import mongoose, { Schema, type Document } from 'mongoose';

export interface IOfficeLocation extends Document {
  name: string;
  slug: string;
  locationType: 'REGISTERED_OFFICE' | 'CORPORATE_OFFICE' | 'FRANCHISE_LAB' | 'PARTNER_LAB';
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  directionsUrl: string;
  isPublic: boolean;
  showInFooter: boolean;
  displayOrder: number;
}

const officeLocationSchema = new Schema<IOfficeLocation>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    locationType: {
      type: String,
      enum: ['REGISTERED_OFFICE', 'CORPORATE_OFFICE', 'FRANCHISE_LAB', 'PARTNER_LAB'],
      default: 'CORPORATE_OFFICE',
    },
    addressLine1: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, default: 'India' },
    directionsUrl: { type: String, required: true },
    isPublic: { type: Boolean, default: true },
    showInFooter: { type: Boolean, default: true },
    displayOrder: { type: Number, default: 1 },
  },
  { timestamps: true },
);

export const OfficeLocationModel = mongoose.model<IOfficeLocation>('OfficeLocation', officeLocationSchema);

export interface IContactEnquiry extends Document {
  referenceNumber: string;
  fullName: string;
  email: string;
  mobile: string;
  city: string;
  state?: string;
  assignedAdminId?: mongoose.Types.ObjectId | null;
  enquiryType: string;
  subject: string;
  message: string;
  status: 'NEW' | 'UNDER_REVIEW' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
}

const contactEnquirySchema = new Schema<IContactEnquiry>(
  {
    referenceNumber: { type: String, required: true, unique: true },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    assignedAdminId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    enquiryType: { type: String, required: true },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['NEW', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'],
      default: 'NEW',
    },
  },
  { timestamps: true },
);

export const ContactEnquiryModel = mongoose.model<IContactEnquiry>('ContactEnquiry', contactEnquirySchema);

export interface IJobOpening extends Document {
  title: string;
  slug: string;
  department: string;
  location: string;
  city?: string;
  state?: string;
  employmentType: string;
  workMode?: 'On-Site' | 'Hybrid' | 'Remote';
  experienceRange: string;
  description: string;
  overview?: string;
  responsibilities?: string[];
  requiredQualifications?: string[];
  preferredQualifications?: string[];
  skills?: string[];
  salaryRange?: string;
  showSalary?: boolean;
  applicationDeadline?: Date;
  status?: 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'ARCHIVED';
  isActive: boolean;
}

const jobOpeningSchema = new Schema<IJobOpening>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    department: { type: String, required: true, index: true },
    location: { type: String, required: true },
    city: { type: String, trim: true, index: true },
    state: { type: String, trim: true, index: true },
    employmentType: { type: String, default: 'Full-Time', index: true },
    workMode: { type: String, enum: ['On-Site', 'Hybrid', 'Remote'], default: 'On-Site' },
    experienceRange: { type: String, default: '1–3 Years' },
    description: { type: String, required: true },
    overview: { type: String },
    responsibilities: { type: [String], default: [] },
    requiredQualifications: { type: [String], default: [] },
    preferredQualifications: { type: [String], default: [] },
    skills: { type: [String], default: [] },
    salaryRange: { type: String },
    showSalary: { type: Boolean, default: false },
    applicationDeadline: { type: Date },
    status: {
      type: String,
      enum: ['DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED'],
      default: 'PUBLISHED',
      index: true,
    },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);
jobOpeningSchema.index({ isActive: 1, status: 1, createdAt: -1 });
jobOpeningSchema.index({ department: 1, state: 1, isActive: 1 });

export const JobOpeningModel = mongoose.model<IJobOpening>('JobOpening', jobOpeningSchema);

export interface IJobApplication extends Document {
  referenceNumber: string;
  jobSlug?: string;
  jobTitle: string;
  isGeneralProfile?: boolean;
  preferredDepartment?: string;
  preferredLocation?: string;
  fullName: string;
  email: string;
  mobile: string;
  currentCity: string;
  state?: string;
  qualification: string;
  experience: string;
  currentOrganization?: string;
  expectedSalary?: string;
  noticePeriod?: string;
  linkedinUrl?: string;
  resumeUrl?: string;
  resumePublicId?: string;
  resumeResourceType?: string;
  resumeFileName?: string;
  coverLetter?: string;
  consentToPrivacy?: boolean;
  internalNotes?: string;
  status:
    | 'RECEIVED'
    | 'UNDER_REVIEW'
    | 'SHORTLISTED'
    | 'INTERVIEW_SCHEDULED'
    | 'SELECTED'
    | 'REJECTED'
    | 'WITHDRAWN'
    | 'CLOSED';
}

const jobApplicationSchema = new Schema<IJobApplication>(
  {
    referenceNumber: { type: String, required: true, unique: true },
    jobSlug: { type: String, index: true },
    jobTitle: { type: String, required: true },
    isGeneralProfile: { type: Boolean, default: false, index: true },
    preferredDepartment: { type: String },
    preferredLocation: { type: String },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true, index: true },
    mobile: { type: String, required: true, trim: true },
    currentCity: { type: String, required: true },
    state: { type: String },
    qualification: { type: String, required: true },
    experience: { type: String, required: true },
    currentOrganization: { type: String },
    expectedSalary: { type: String },
    noticePeriod: { type: String },
    linkedinUrl: { type: String },
    resumeUrl: { type: String },
    resumePublicId: { type: String },
    resumeResourceType: { type: String },
    resumeFileName: { type: String },
    coverLetter: { type: String },
    consentToPrivacy: { type: Boolean, default: true },
    internalNotes: { type: String },
    status: {
      type: String,
      enum: [
        'RECEIVED',
        'UNDER_REVIEW',
        'SHORTLISTED',
        'INTERVIEW_SCHEDULED',
        'SELECTED',
        'REJECTED',
        'WITHDRAWN',
        'CLOSED',
      ],
      default: 'RECEIVED',
      index: true,
    },
  },
  { timestamps: true },
);
jobApplicationSchema.index({ status: 1, createdAt: -1 });

export const JobApplicationModel = mongoose.model<IJobApplication>('JobApplication', jobApplicationSchema);
