import type {
  BookingState,
  DoorstepPaymentMode,
  LeadSource,
  MilestoneTierKey,
  SpecimenCondition,
} from '@pathline/shared-types';

export type AgentAvailability = 'ONLINE' | 'OFFLINE' | 'BUSY';

export interface AgentGeoPoint {
  lat: number;
  lng: number;
  accuracy: number;
}

export interface AgentOfferDto {
  _id: string;
  bookingNumber: string;
  patientDisplayName?: string;
  servicePincode?: string;
  collectionType: string;
  locality: string;
  appointmentDate: string;
  appointmentSlot: string;
  testsSummary: string[];
  testCount: number;
  laboratoryName: string;
  paymentStatus: 'PAID' | 'PENDING' | 'FAILED' | 'REFUNDED';
  totalPaise: number;
  leadSource: LeadSource;
  distanceKm: number | null;
  expiresAt: string | null;
}

export interface AgentHandoverDto {
  receiverName: string;
  receiverStaffId?: string;
  sealIntact: boolean;
  coldChainConfirmed: boolean;
  specimenCondition: SpecimenCondition;
  signatureDataUrl?: string;
  notes?: string;
  handedOverAt: string;
}

export interface AgentAssignmentSamplePreview {
  _id?: string;
  barcode?: string;
  containerType?: string;
  condition?: SpecimenCondition;
  status?: string;
}

export interface AgentAssignmentDto {
  _id: string;
  bookingNumber: string;
  status: BookingState | string;
  city: string;
  pincode: string;
  appointmentDate: string;
  appointmentSlot: string;
  laboratoryName: string;
  laboratoryId?: string;
  packageName?: string | null;
  testsSummary: string[];
  addressSummary: string;
  patientName: string;
  customerPhoneMasked?: string;
  collectionLocation?: { type: 'Point'; coordinates: [number, number] } | null;
  payoutPaise: number;
  totalPaise: number;
  paymentStatus: 'PAID' | 'PENDING' | 'FAILED' | 'REFUNDED';
  paymentCollectionMode?: DoorstepPaymentMode;
  paymentCollectionRef?: string;
  leadSource: LeadSource;
  isAssignedToMe?: boolean;
  isLeadGeneratedByMe?: boolean;
  pinVerifiedAt?: string | null;
  pickupOtpVerifiedAt?: string | null;
  requiresCollectionOtp?: boolean;
  pickupOtpSent?: boolean;
  testReceiver?: boolean;
  activeOtp?: ActiveWorkflowOtp | null;
  dropoffOtpVerifiedAt?: string | null;
  dropoffOtpVerifiedByName?: string | null;
  handover?: AgentHandoverDto | null;
  sample?: AgentAssignmentSamplePreview | null;
}

export type ActiveWorkflowOtp = Pick<WorkflowOtpChallengeViewDto,
  'authorizedRecipientName' | 'maskedRecipientPhone' | 'expiresAt' | 'resendAvailableAt' |
  'resendCount' | 'maxResends' | 'failedAttempts' | 'maxAttempts'> & { simulated?: boolean; testReceiver?: boolean };

export interface WorkflowOtpChallengeViewDto {
  testReceiver?: boolean;
  challengeId: string;
  purpose: 'SAMPLE_PICKUP' | 'SAMPLE_DROPOFF';
  bookingId: string;
  bookingNumber: string;
  maskedRecipientPhone: string;
  authorizedRecipientName: string;
  expiresAt: string;
  resendAvailableAt: string;
  resendCount: number;
  maxResends: number;
  failedAttempts: number;
  maxAttempts: number;
  status: string;
  smsStatus: string;
  simulated: boolean;
}

export interface WorkflowOtpVerifyResultDto {
  verified: boolean;
  challengeId: string;
  bookingId: string;
  bookingNumber: string;
  purpose: 'SAMPLE_PICKUP' | 'SAMPLE_DROPOFF';
  verifiedAt: string;
  authorizedRecipientName: string;
}

export interface AgentDashboardSeriesPoint {
  date: string;
  label: string;
  collections: number;
  earningsInr: number;
}

export interface AgentDashboardDto {
  profile: {
    id: string;
    employeeCode: string;
    name: string;
    city: string;
    state: string;
    zone: string;
    availability: AgentAvailability;
    dispatchEligible?: boolean;
    kycVerified?: boolean;
    showAwardsSection?: boolean;
    approvalStatus?: string;
    agentType: 'PHLEBOTOMIST' | 'COURIER';
    qualification: string;
    walletBalancePaise: number;
  };
  summary: {
    todayTarget: number;
    todayAssigned: number;
    todayCompleted: number;
    pending: number;
    todayEarningPaise: number;
    todayCreditedPaise?: number;
    expectedTodayPaise: number;
    lifetimeDeliveries: number;
    totalAssignedLifetime: number;
    lastWeekReceivedPaise: number;
    currentWeekExpectedPaise: number;
    baseFeePaise: number;
    sampleOnlyFeePaise?: number;
    leadCommissionPaise?: number;
    dispatchPoolTimerMinutes?: number;
    minWithdrawalPaise?: number;
    awaitingHandover: number;
    delayed: number;
  };
  activeMilestone: {
    tierName: string;
    current: number;
    target: number;
    remaining?: number;
    progressPercent: number;
    unlocked?: boolean;
    rewardSummary?: string;
    unlockCopy: string;
  };
  charts: {
    dailySeries7d: AgentDashboardSeriesPoint[];
    dailySeries30d: AgentDashboardSeriesPoint[];
    dailySeriesLifetime?: AgentDashboardSeriesPoint[];
  };
  support?: {
    phone: string;
    whatsapp: string;
    availability: string;
    primarySopPdfUrl?: string;
  };
  nextAssignment: {
    _id: string;
    bookingNumber: string;
    patientName: string;
    addressSummary: string;
    appointmentDate: string;
    appointmentSlot: string;
    status: string;
    laboratoryName: string;
    testsSummary: string[];
    paymentStatus: string;
    acceptanceDeadline?: string | null;
  } | null;
  synchronizedAt: string;
}

export interface OsrmManeuver {
  instruction: string;
  distanceMeters: number;
  durationSeconds: number;
}

export interface OsrmRouteDto {
  distanceMeters: number;
  durationSeconds: number;
  polyline: Array<[number, number]>;
  maneuvers: OsrmManeuver[];
  fallback?: boolean;
}

export interface AgentSampleDto {
  _id: string;
  sampleCode: string;
  bookingId: string;
  bookingNumber: string;
  sampleType: string;
  laboratoryName: string;
  currentCustodyHolder: string;
  status: 'LABEL_GENERATED' | 'COLLECTED' | 'IN_TRANSIT' | 'RECEIVED' | 'ACCEPTED' | 'REJECTED';
  rejectionReason?: string;
  barcode?: string;
  containerType?: string;
  fastingConfirmed?: boolean;
  quantityMl?: number;
  condition?: SpecimenCondition;
  collectedAt?: string;
  receivedAt?: string;
  bookingStatus?: string;
  city?: string;
  pincode?: string;
  appointmentDate?: string;
  custodyEvents: Array<{
    eventType: string;
    actorName: string;
    actorRole: string;
    notes?: string;
    timestamp: string;
  }>;
}

export interface EarningTransactionDto {
  _id: string;
  bookingId: string;
  bookingNumber: string;
  baseFeePaise: number;
  distanceFeePaise: number;
  distanceKm?: number;
  incentivesPaise: number;
  adjustmentsPaise: number;
  totalPaise: number;
  status: 'PENDING' | 'APPROVED' | 'PAID' | 'CANCELLED';
  generatedAt: string;
  payoutId?: string;
  remarks?: string;
}

export interface PayoutDto {
  _id: string;
  periodLabel: string;
  totalPaise: number;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  payoutMethod?: 'BANK_TRANSFER' | 'UPI';
  destinationMasked?: string;
  utr?: string;
  requestedAt?: string;
  completedAt?: string;
  rejectionReason?: string;
  createdAt: string;
}

export interface AgentEarningsDto {
  integrationStatus: string;
  summary: {
    todayPaise: number;
    weekPaise: number;
    monthPaise: number;
    pendingPaise: number;
    pendingQcPaise?: number;
    reservedWithdrawalPaise?: number;
    paidPaise: number;
    walletBalancePaise: number;
    withdrawablePaise: number;
    lastWeekReceivedPaise: number;
    currentWeekExpectedPaise?: number;
    expectedTodayTotalPaise?: number;
    todayPendingCount?: number;
    todayCancelledCount?: number;
    baseFeePaise: number;
    sampleOnlyFeePaise?: number;
    leadCommissionPaise?: number;
    perKmPaise: number;
    minWithdrawalPaise?: number;
  };
  today: { totalPaise: number; completedCount: number };
  week: { totalPaise: number; completedCount: number };
  month: { totalPaise: number; completedCount: number };
  transactions: EarningTransactionDto[];
  payouts: PayoutDto[];
}

export interface MilestoneTierDto {
  key: MilestoneTierKey;
  badge: string;
  title: string;
  subtitle: string;
  windowLabel: string;
  current: number;
  target: number;
  remaining?: number;
  unitLabel: string;
  progressPercent: number;
  unlocked?: boolean;
  eligibilitySummary?: string;
  perks: string[];
  ctaHint: string;
}

export interface AgentAwardsDto {
  walletBalancePaise: number;
  tiers: MilestoneTierDto[];
  activeBannerTier: MilestoneTierDto;
  personalRewards: Array<{
    _id: string;
    entryCode: string;
    type: string;
    amountPaise: number;
    points: number;
    reason: string;
    status?: string;
    createdAt: string;
  }>;
}

export interface SopManualDto {
  id: string;
  title: string;
  category: string;
  description: string;
  version?: string;
  updatedAt: string;
  pdfUrl?: string;
  downloadAllowed?: boolean;
  isPrimary?: boolean;
  highlights: string[];
}

export interface TroubleshootingGuideDto {
  id: string;
  title: string;
  category: string;
  season: 'ALL' | 'SUMMER' | 'WINTER';
  summary: string;
  steps: string[];
  approvalStatus?: 'APPROVED';
  updatedAt?: string;
}

export interface AgentDocumentsDto {
  primarySopPdfUrl?: string;
  manuals: SopManualDto[];
  guides: TroubleshootingGuideDto[];
}

export interface AgentFaqItemDto {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export interface AgentFaqDto {
  helplinePhone: string;
  whatsappNumber?: string;
  helplineLabel: string;
  faqs: AgentFaqItemDto[];
}

export interface AgentProfileDto {
  user: {
    _id: string;
    fullName: string;
    email?: string;
    phone?: string;
    status: string;
    createdAt?: string;
  } | null;
  agent: {
    _id: string;
    fullName: string;
    phone: string;
    employeeCode?: string;
    agentType: 'PHLEBOTOMIST' | 'COURIER';
    qualification: string;
    state: string;
    city: string;
    zone: string;
    pincodes: string[];
    approvalStatus: string;
    availability: AgentAvailability;
    kycVerified: boolean;
    experienceYears?: number;
    languagesKnown?: string[];
    residentialAddress?: string;
    vehicleType?: string;
    vehicleNumber?: string;
    payoutAccount?: {
      mode: 'UPI' | 'BANK';
      upiId?: string;
      bankName?: string;
      accountHolderName?: string;
      accountNumberMasked?: string;
      ifscCode?: string;
    };
    createdAt?: string;
  } | null;
  onboardingApp?: {
    applicationReference?: string;
    status?: string;
    kycStatus?: string;
    reviewNotes?: string;
  } | null;
}

export interface AgentServiceAreaDto {
  country: string;
  state: string;
  city: string;
  zone: string;
  pincodes: string[];
  territories?: Array<{
    pincode: string;
    locality: string;
    city: string;
    state: string;
    approvalStatus: string;
    dispatchEligible: boolean;
  }>;
  approvalStatus: string;
  dispatchEligible?: boolean;
  requests: Array<{
    _id: string;
    requestCode: string;
    requestedArea: string;
    requestedPincodes: string[];
    reason: string;
    status: string;
    reviewNote?: string;
    createdAt: string;
  }>;
}

export interface AgentCatalogItemDto {
  itemType: 'PACKAGE' | 'TEST';
  id: string;
  slug: string;
  code: string;
  name: string;
  category?: string;
  laboratoryId?: string;
  laboratoryName: string;
  includedTestNames: string[];
  parameterCount: number;
  fastingRequired: boolean;
  fastingHours?: number;
  preparation: string;
  sampleType: string;
  mrpPaise: number;
  pricePaise: number;
  collectionChargesPaise: number;
}

export interface AgentCatalogResponseDto {
  items: AgentCatalogItemDto[];
  agentPincodes: string[];
  serviceableAreas: Array<{
    pincode: string;
    locality?: string;
    areaName?: string;
    cityName?: string;
    state?: string;
  }>;
  payAtCollectionEnabled: boolean;
}

export interface AgentSlotDto {
  id: string;
  startTime: string;
  endTime: string;
  remaining: number;
  laboratoryId: string;
  laboratoryName: string;
}

export interface LeadCheckDto {
  hasRecentBookings: boolean;
  count: number;
  existingCustomerName?: string | null;
  latestBooking?: {
    bookingNumber: string;
    status: string;
    appointmentDate: string;
    leadSource?: string;
    createdByAgentName?: string;
  } | null;
}

export interface RegisterOrderPayload {
  routingMode: 'SELF_COLLECT' | 'SAMPLE_ONLY' | 'LEAD_ONLY_POOL';
  items: Array<{ itemType: 'PACKAGE' | 'TEST'; itemId: string; memberCount: number }>;
  patientName: string;
  phone: string;
  email?: string;
  gender: 'Male' | 'Female' | 'Other';
  ageYears: number;
  addressSummary: string;
  pincode: string;
  date: string;
  slotId: string;
  paymentMethod: 'PAY_AT_COLLECTION' | 'ONLINE';
  collectionInstructions?: string;
  patientConsentConfirmed?: boolean;
  idempotencyKey?: string;
}

export interface RegisterOrderResultDto {
  orderNumber: string;
  routingMode: 'SELF_COLLECT' | 'SAMPLE_ONLY' | 'LEAD_ONLY_POOL';
  totalPaise: number;
  bookings: Array<{
    id: string;
    bookingNumber: string;
    status: string;
    laboratoryName: string;
    appointmentDate: string;
    appointmentSlot: string;
    leadSource: string;
  }>;
}

export interface AgentSupportTicketDto {
  _id: string;
  ticketNumber: string;
  category: string;
  subject: string;
  description: string;
  bookingReference?: string;
  priority: string;
  status: string;
  createdAt: string;
}

export interface AgentNotificationDto {
  id: string;
  category: string;
  title: string;
  message: string;
  timestamp: string;
  isRead: boolean;
  tab: 'assignments' | 'updates';
}

export interface AgentHistoryDto {
  items: AgentAssignmentDto[];
  page: number;
  limit: number;
  total: number;
  pages: number;
}
