import type { BookingState } from '@pathline/shared-types';

export type CategoryType = 'HEALTH_CONCERN' | 'ORGAN' | 'LIFE_STAGE';

export interface HealthCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  iconName: string;
  testCount: number;
  categoryType?: CategoryType;
  illustrationKey?: string;
  featuredTestName?: string;
  ageRangeLabel?: string;
}

export interface CallbackRequestPayload {
  fullName: string;
  phone: string;
  testOrPackage?: string;
  state: string;
  city: string;
  pincode?: string;
  packageId?: string;
  consentToContact?: boolean;
}

export interface CallbackRequestResponse {
  id: string;
  requestCode: string;
  status: string;
  city: string;
  state: string;
}

export interface PublicCustomerReview {
  _id: string;
  displayName: string;
  city: string;
  state: string;
  rating: number;
  comment: string;
  reviewTarget: 'PLATFORM' | 'COLLECTION' | 'LABORATORY';
  verifiedBooking: boolean;
  createdAt: string;
  isDevSeed?: boolean;
}

export interface CustomerReviewsResponse {
  reviews: PublicCustomerReview[];
  aggregate: {
    averageRating: number;
    totalCount: number;
  };
}

export interface DiagnosticTest {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  categorySlug: string;
  sampleType: string;
  parameterCount: number;
  parameters: string[];
  fastingRequired: boolean;
  fastingHours?: number;
  preparation: string;
  reportTurnaroundHours: number;
  homeCollection: boolean;
  mrpPaise: number;
  pricePaise: number;
  labId: string;
  labName: string;
  description: string;
  faqs: Array<{ q: string; a: string }>;
}

export interface IncludedDiagnosticTest {
  id: string;
  name: string;
  code: string;
  description?: string;
  sampleType?: string;
  fastingRequired?: boolean;
  preparation?: string;
  reportTurnaroundHours?: number;
  parameterCount: number;
  parameters: string[];
}

export interface HealthPackage {
  id: string;
  slug: string;
  name: string;
  categorySlug: string;
  shortDescription: string;
  parameterCount: number;
  testCount?: number;
  includedTests: string[];
  fastingRequired: boolean;
  fastingHours?: number;
  preparation: string;
  recommendedPatientGroup?: string;
  reportTurnaroundHours: number;
  twoMemberPricePaise?: number;
  homeCollection: boolean;
  shortDescriptionDetail?: string;
  description?: string;
  includedTestDetails?: IncludedDiagnosticTest[];
  minimumAge?: number;
  maximumAge?: number;
  genderEligibility?: string;
  featured?: boolean;
  incompleteCatalogue?: boolean;
  mrpPaise: number;
  pricePaise: number;
  labId: string;
  labName: string;
  imageUrl?: string;
}

export interface PartnerLab {
  id: string;
  slug: string;
  name: string;
  branchArea: string;
  city: string;
  pincodes: string[];
  accreditations: string[];
  rating: number | null;
  reviewCount: number;
  startingPricePaise: number;
  reportTurnaroundHours: number;
  homeCollection: boolean;
  nextSlotLabel: string;
  operatingHours: string;
  description: string;
  coverImageUrl?: string;
}

export interface LabComparisonRow {
  labId: string;
  labName: string;
  branchArea: string;
  accreditations: string[];
  pricePaise: number;
  parameterCount: number;
  methodologyNote: string;
  clinicallyEquivalent: boolean;
  reportTurnaroundHours: number;
  nextSlotLabel: string;
  rating: number | null;
}

export interface PatientProfile {
  id: string;
  fullName: string;
  dob: string;
  gender: 'Male' | 'Female' | 'Other';
  relationship: 'Self' | 'Spouse' | 'Parent' | 'Child' | 'Other';
  isMinor: boolean;
  authorizationStatus: 'OWNER' | 'AUTHORIZED' | 'PENDING_CONSENT';
}

export interface SavedAddress {
  id: string;
  label: 'Home' | 'Work' | 'Other';
  line1: string;
  area: string;
  city: string;
  pincode: string;
  isDefault: boolean;
  serviceable: boolean;
}

export interface CustomerBooking {
  id: string;
  bookingNumber: string;
  status: BookingState;
  paymentStatus?: 'PAID' | 'PENDING' | 'FAILED' | 'REFUNDED';
  createdAt: string;
  appointmentDate: string;
  appointmentSlot: string;
  patientName: string;
  labName: string;
  addressLabel: string;
  items: Array<{ name: string; pricePaise: number }>;
  totalPaise: number;
  agentName?: string;
  agentEta?: string;
}

export interface MedicalReportSummary {
  id: string;
  bookingNumber: string;
  testName: string;
  patientName: string;
  labName: string;
  publishedAt: string;
  status: 'AVAILABLE' | 'AMENDED' | 'PROCESSING';
  version: number;
  signatoryName: string;
}

export interface CouponOffer {
  id: string;
  code: string;
  title: string;
  description: string;
  discountLabel: string;
  minOrderPaise: number;
  validUntil: string;
  terms: string;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  category: string;
  subject: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  createdAt: string;
}

export interface CustomerNotification {
  id: string;
  category: 'Bookings' | 'Collection Updates' | 'Report Availability' | 'Payments' | 'Offers';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  actionPath?: string;
}
