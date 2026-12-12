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
  employmentType: string;
  experienceRange: string;
  description: string;
  isActive: boolean;
}

const jobOpeningSchema = new Schema<IJobOpening>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    department: { type: String, required: true },
    location: { type: String, required: true },
    employmentType: { type: String, default: 'Full-Time' },
    experienceRange: { type: String, default: '1–3 Years' },
    description: { type: String, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const JobOpeningModel = mongoose.model<IJobOpening>('JobOpening', jobOpeningSchema);

export interface IJobApplication extends Document {
  referenceNumber: string;
  jobSlug?: string;
  jobTitle: string;
  fullName: string;
  email: string;
  mobile: string;
  currentCity: string;
  qualification: string;
  experience: string;
  coverLetter?: string;
  status: 'RECEIVED' | 'UNDER_REVIEW' | 'SHORTLISTED' | 'CLOSED';
}

const jobApplicationSchema = new Schema<IJobApplication>(
  {
    referenceNumber: { type: String, required: true, unique: true },
    jobSlug: { type: String },
    jobTitle: { type: String, required: true },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    currentCity: { type: String, required: true },
    qualification: { type: String, required: true },
    experience: { type: String, required: true },
    coverLetter: { type: String },
    status: {
      type: String,
      enum: ['RECEIVED', 'UNDER_REVIEW', 'SHORTLISTED', 'CLOSED'],
      default: 'RECEIVED',
    },
  },
  { timestamps: true },
);

export const JobApplicationModel = mongoose.model<IJobApplication>('JobApplication', jobApplicationSchema);
