import type { BookingState } from '@pathline/shared-types';

export type CategoryType = 'HEALTH_CONCERN' | 'ORGAN' | 'LIFE_STAGE' | 'DISEASE';

export interface HealthCategory {
  id: string;
  slug: string;
  name: string;
  shortDescription?: string;
  description: string;
  iconName: string;
  testCount: number;
  displayOrder?: number;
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

export interface TestParameterItem {
  parameterCode?: string;
  name: string;
  abbreviation?: string;
  description?: string;
  unit?: string;
  specimenType?: string;
  methodology?: string;
  referenceRangeNote?: string;
  interpretationNotes?: string;
  displayOrder: number;
  isActive: boolean;
}

export interface TestParameterGroup {
  groupId: string;
  title: string;
  sampleType?: string;
  displayOrder: number;
  parameterCount: number;
  parameters: TestParameterItem[];
}

export interface TestReferenceSource {
  sourceName: string;
  sourceUrl: string;
  sourceType: string;
  retrievedAt?: string;
  lastVerifiedAt?: string;
  verificationStatus: 'VERIFIED' | 'MISMATCHED' | 'INACCESSIBLE' | 'PENDING';
  reviewNotes?: string;
}

export interface TestOffering {
  offeringId: string;
  laboratoryId: string;
  laboratoryName: string;
  laboratorySlug: string;
  city: string;
  state: string;
  branchArea: string;
  sellingPricePaise: number;
  originalPricePaise: number;
  sampleType: string;
  fastingRequired: boolean;
  fastingHours?: number;
  preparation: string;
  reportTurnaroundHours: number;
  homeCollectionAvailable: boolean;
  labVisitAvailable: boolean;
  collectionChargesPaise: number;
  available: boolean;
}

export interface MedicalReviewer {
  name: string;
  qualification: string;
  specialization: string;
  verifiedCredentials?: string;
  profileImage?: string;
}

export interface DiagnosticTest {
  excludeFromMenu?: boolean;
  catalogueDescription?: string;
  collectionOffered?: boolean;
  id: string;
  code?: string;
  slug: string;
  name: string;
  shortName: string;
  aliases?: string[];
  categorySlug: string;
  categorySlugs?: string[];
  categories?: Array<{ name: string; slug: string; description?: string }>;
  testType?: 'INDIVIDUAL' | 'PANEL' | 'COMBINED_PANEL';
  shortDescription?: string;
  aboutTest?: string;
  clinicalPurpose?: string;
  indications?: string[];
  whatItMeasures?: string;
  generalResultInformation?: string;
  limitations?: string;
  sampleType: string;
  parameterCount: number;
  calculatedParameterCount?: number;
  parameters: string[];
  activeParameters?: TestParameterItem[];
  parameterGroups?: TestParameterGroup[];
  fastingRequired: boolean;
  fastingHours?: number;
  preparation: string;
  reportTurnaroundHours: number;
  homeCollection: boolean;
  labVisitAvailable?: boolean;
  collectionChargesPaise?: number;
  mrpPaise: number;
  pricePaise: number;
  labId: string;
  diagnosticBrand?:string;
  labName: string;
  description: string;
  contentReviewStatus?: 'DRAFT' | 'PENDING_REVIEW' | 'REVIEWED';
  referenceSources?: TestReferenceSource[];
  offerings?: TestOffering[];
  availableInLocation?: boolean;
  medicalReviewer?: MedicalReviewer;
  relatedTests?: DiagnosticTest[];
  faqs: Array<{ q: string; a: string }>;
}

export interface IncludedDiagnosticTest {
  id: string;
  slug?: string;
  name: string;
  code: string;
  description?: string;
  clinicalRelevance?: string;
  sampleType?: string;
  fastingRequired?: boolean;
  fastingHours?: number;
  preparation?: string;
  reportTurnaroundHours?: number;
  parameterCount: number;
  parameters: string[];
  parameterDetails?: Array<{
    name: string;
    abbreviation?: string;
    description?: string;
    unit?: string;
    specimenType?: string;
  }>;
}

export interface PackageContentBlock {
  blockId: string;
  sectionKey: string;
  heading: string;
  contentType: 'PARAGRAPH' | 'RICH_TEXT' | 'NUMBERED_LIST' | 'BULLET_LIST' | 'TABLE' | 'INFO_NOTE' | 'WARNING_NOTE';
  content: string;
  listItems?: string[];
  tableRows?: Array<{ label: string; value: string }>;
  displayOrder: number;
}

export interface PackageReferenceRange {
  parameterName: string;
  unit?: string;
  lowerLimit?: string;
  upperLimit?: string;
  comparator?: string;
  qualitativeReference?: string;
  ageRange?: string;
  applicableSex?: string;
  physiologicalContext?: string;
  methodology?: string;
}

export interface PackageCityPriceRow {
  city: string;
  state: string;
  pricePaise: number;
  mrpPaise?: number;
  laboratoryName?: string;
  available: boolean;
}

export interface PackageSupportConfig {
  supportPhone: string;
  supportWhatsapp: string;
  supportEmail?: string;
  showDoctorReviewerSection?: boolean;
}

export interface HealthPackage {
  catalogueHours?: number;
  collectionOffered?: boolean;
  catalogueFasting?: boolean;
  id: string;
  packageCode?: string;
  slug: string;
  name: string;
  shortName?: string;
  aliases?: string[];
  categorySlug: string;
  shortDescription: string;
  parameterCount: number;
  totalRawParameterCount?: number;
  testCount?: number;
  includedTests: string[];
  fastingRequired: boolean;
  fastingHours?: number;
  preparation: string;
  recommendedPatientGroup?: string;
  reportTurnaroundHours: number;
  twoMemberPricePaise?: number;
  homeCollection: boolean;
  labVisitAvailable?: boolean;
  collectionChargesPaise?: number;
  sampleTypes?: string[];
  shortDescriptionDetail?: string;
  description?: string;
  includedTestDetails?: IncludedDiagnosticTest[];
  minimumAge?: number;
  maximumAge?: number;
  genderEligibility?: string;
  featured?: boolean;
  configurationVersion?: number;
  medicalReviewStatus?: 'NOT_REQUIRED' | 'PENDING' | 'CHANGES_REQUESTED' | 'APPROVED';
  availableInLocation?: boolean;
  medicalContentBlocks?: PackageContentBlock[];
  resolvedFaqs?: Array<{ faqId: string; question: string; answer: string }>;
  referenceRanges?: PackageReferenceRange[];
  cityPrices?: PackageCityPriceRow[];
  supportConfig?: PackageSupportConfig;
  medicalReviewer?: MedicalReviewer & {
    registrationNumber?: string;
    designation?: string;
    lastReviewedAt?: string;
  };
  relatedPackages?: HealthPackage[];
  popularTests?: Array<{
    id: string;
    name: string;
    slug: string;
    shortName?: string;
    pricePaise: number;
    parameterCount: number;
  }>;
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
    canonicalUrl?: string;
    socialImage?: string;
    indexable?: boolean;
  };
  incompleteCatalogue?: boolean;
  recommendedAudiences?: string[];
  displayCategories?: string[];
  sexApplicability?: 'ALL' | 'MALE' | 'FEMALE';
  clinicalEligibilityNotes?: string;
  contraindications?: string;
  maxMembers?: number;
  memberPricingTiers?: MemberPricingTier[];
  individualTestTotalPaise?: number | null;
  actualSavingsPaise?: number | null;
  verifiedSavingsPercent?: number;
  verifiedValueData?: boolean;
  isMostBooked?: boolean;
  isBestValue?: boolean;
  recommendationScore?: number;
  bookingStats?: {
    bookingOrders: number;
    packageUnitsPurchased: number;
    patientsBooked: number;
    completedBookings: number;
    cancellationRate: number;
  };
  mrpPaise: number;
  pricePaise: number;
  labId: string;
  diagnosticBrand?:string;
  labName: string;
  imageUrl?: string;
}

export type PackageSortOption =
  | 'recommended'
  | 'most_booked'
  | 'best_value'
  | 'price_asc'
  | 'price_desc'
  | 'most_parameters'
  | 'highest_savings'
  | 'newly_added';

export interface MemberPricingTier {
  memberCount: 1 | 2 | 3 | 4;
  totalPricePaise: number;
  perPersonPaise: number;
  originalPricePaise: number;
  savingsPaise: number;
  discountPercent: number;
}

export interface PackageDiscoveryResponse {
  packages: HealthPackage[];
  totalCount: number;
  allLocationTotal: number;
  filterTabs: Array<{ slug: string; label: string; count: number }>;
  appliedSort: PackageSortOption;
  location: { city: string | null; pincode: string | null };
  rankingConfig: { mostBookedVisible: boolean; bestValueVisible: boolean };
}

export interface EvaluatedCartItem {
  itemKey: string;
  itemType: 'PACKAGE' | 'TEST';
  itemId: string;
  slug: string;
  name: string;
  code?: string;
  category?: string;
  shortDescription?: string;
  sampleTypes?: string[];
  reportTurnaroundHours?: number;
  fastingHours?: number;
  parameterCount?: number;
  testCount?: number;
  includedTestDetails?: Array<{
    id: string;
    name: string;
    sampleType?: string;
    parameterCount: number;
    parameters: string[];
  }>;
  memberCount: 1 | 2 | 3 | 4;
  maxMembers: number;
  assignedPatientIds: string[];
  assignedPatients: Array<{ id: string; fullName: string; relationship: string }>;
  collectionMethod: 'HOME' | 'LAB_VISIT';
  laboratoryId?: string;
  laboratoryName: string;
  unitPricePaise: number;
  originalUnitPricePaise: number;
  groupDiscountPaise: number;
  lineTotalPaise: number;
  collectionChargePaise: number;
  fastingRequired: boolean;
  preparation: string;
  includedTestNames: string[];
  includedTestIds: string[];
  available: boolean;
  memberPricingTiers: MemberPricingTier[];
}

export interface CartOverlapNotice {
  patientId: string;
  patientName: string;
  testId: string;
  testName: string;
  packageNames: string[];
}

export interface CartEvaluatedResponse {
  items: EvaluatedCartItem[];
  summary: {
    totalPackages: number;
    totalTests: number;
    totalPatients: number;
    subtotalPaise: number;
    originalSubtotalPaise: number;
    groupDiscountPaise: number;
    couponDiscountPaise: number;
    collectionChargesPaise: number;
    taxPaise: number;
    totalPayablePaise: number;
    couponCode?: string;
  };
  overlaps: CartOverlapNotice[];
  collectionGrouping: {
    canShareSingleAppointment: boolean;
    requiresFastingSlot: boolean;
    notes: string;
  };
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
  notifications?:Array<{templateKey:string;status:string;sentAt?:string;deliveredAt?:string;createdAt:string}>;
  reportIds?:string[];
  testingCompletedAt?:string;
  agentLocation?: { lat: number; lng: number; updatedAt: string };
  samples?: Array<{
    sampleCode: string;
    sampleType: string;
    status: 'LABEL_GENERATED' | 'COLLECTED' | 'IN_TRANSIT' | 'RECEIVED' | 'ACCEPTED' | 'REJECTED';
    collectedAt?: string;
    receivedAt?: string;
    updatedAt?: string;
  }>;
  locality?: string;
  packageName?: string;
  updatedAt?: string;
  statusHistory?: Array<{ to: string; timestamp: string }>;
  requiresCollectionOtp?: boolean;
  collectionMethod?: 'HOME' | 'LAB_VISIT';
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
  pickupOtpVerifiedAt?: string;
  dropoffOtpVerifiedAt?: string;
  smsLifecycle?: {
    confirmationSentAt?: string;
    assignmentSentAt?: string;
    rescheduledSentAt?: string;
    cancellationSentAt?: string;
    reportDeliveredSentAt?: string;
    reminderSentCount?: number;
    lastReminderAt?: string;
    lastSmsStatus?: string;
  };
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
