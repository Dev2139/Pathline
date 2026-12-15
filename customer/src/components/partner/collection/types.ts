import {
  collectionPartnerOnboardingSchema,
  evaluateDateOfBirth,
  hasSatisfiedDocumentRequirement,
  isValidApplicantName,
  isValidIndianDrivingLicense,
  MAX_PREFERRED_PINCODES,
  normalizeIndianPhone,
  requiresDrivingLicense,
  type CollectionApplicationStatus,
  type CollectionPartnerOnboardingPayload,
  type EngagementType,
  type KycDocumentSide,
  type KycDocumentType,
  type VehicleLicenseStatus,
} from '@pathline/validation';

export interface UploadedDocumentState {
  uploadToken: string;
  documentType: KycDocumentType;
  side: KycDocumentSide;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  previewUrl?: string;
}

export interface ServicePinOption {
  id: string;
  pincode: string;
  locality: string;
  cityId: string;
  cityName: string;
  state: string;
  isActive: boolean;
  homeCollectionAvailable: boolean;
}

export interface CollectionOnboardingFormValues {
  // Section 1
  fullName: string;
  phone: string;
  email: string;
  password: string;
  dateOfBirth: string;
  gender: '' | 'Male' | 'Female' | 'Other' | 'Prefer not to say';
  residentialAddress: string;
  city: string;
  state: string;
  residentialPincode: string;

  // Section 2
  designation: string;
  customDesignation: string;
  specialization: string;
  totalExperienceYears: string;
  educationalQualification: string;
  certification: string;
  professionalRegNumber: string;

  // Section 3
  engagementType: EngagementType | '';
  preferredPincodes: string[];

  // Section 5
  languagesKnown: Array<'English' | 'Hindi' | 'Regional'>;
  regionalLanguages: string[];
  vehicleLicenseStatus: VehicleLicenseStatus | '';
  drivingLicenseNumber: string;
  declarationAccepted: boolean;
  termsAccepted: boolean;
}

export const INITIAL_ONBOARDING_VALUES: CollectionOnboardingFormValues = {
  fullName: '',
  phone: '',
  email: '',
  password: '',
  dateOfBirth: '',
  gender: '',
  residentialAddress: '',
  city: '',
  state: '',
  residentialPincode: '',

  designation: '',
  customDesignation: '',
  specialization: '',
  totalExperienceYears: '',
  educationalQualification: '',
  certification: '',
  professionalRegNumber: '',

  engagementType: '',
  preferredPincodes: [],

  languagesKnown: [],
  regionalLanguages: [],
  vehicleLicenseStatus: '',
  drivingLicenseNumber: '',
  declarationAccepted: false,
  termsAccepted: false,
};

export type DocumentUploadMap = Record<string, UploadedDocumentState | undefined>;

export function docSlotKey(documentType: KycDocumentType, side: KycDocumentSide = 'SINGLE'): string {
  return `${documentType}:${side}`;
}

export function flattenUploadedDocs(docsMap: DocumentUploadMap): UploadedDocumentState[] {
  return Object.values(docsMap).filter((item): item is UploadedDocumentState => Boolean(item));
}

export function hasAnyFormProgress(
  values: CollectionOnboardingFormValues,
  docsMap: DocumentUploadMap,
): boolean {
  if (flattenUploadedDocs(docsMap).length > 0) return true;
  return (
    values.fullName.trim().length > 0 ||
    values.phone.trim().length > 0 ||
    values.email.trim().length > 0 ||
    values.password.length > 0 ||
    values.dateOfBirth.length > 0 ||
    values.gender !== '' ||
    values.residentialAddress.trim().length > 0 ||
    values.city.trim().length > 0 ||
    values.state !== '' ||
    values.residentialPincode.trim().length > 0 ||
    values.designation !== '' ||
    values.totalExperienceYears !== '' ||
    values.educationalQualification.trim().length > 0 ||
    values.engagementType !== '' ||
    values.preferredPincodes.length > 0 ||
    values.languagesKnown.length > 0 ||
    values.vehicleLicenseStatus !== '' ||
    values.declarationAccepted ||
    values.termsAccepted
  );
}

export interface SectionCompletionState {
  step: 1 | 2 | 3 | 4 | 5;
  title: string;
  isComplete: boolean;
}

export interface OnboardingProgressSummary {
  completedSections: number;
  totalSections: 5;
  percentage: number;
  sections: SectionCompletionState[];
}

export function computeOnboardingProgress(
  values: CollectionOnboardingFormValues,
  docsMap: DocumentUploadMap,
): OnboardingProgressSummary {
  const normalizedPhone = normalizeIndianPhone(values.phone);
  const dobCheck = evaluateDateOfBirth(values.dateOfBirth);

  const sec1Done =
    isValidApplicantName(values.fullName) &&
    /^[6-9]\d{9}$/.test(normalizedPhone) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()) &&
    values.password.length >= 8 &&
    dobCheck.valid &&
    values.residentialAddress.trim().length >= 6 &&
    values.city.trim().length >= 2 &&
    values.state.trim().length >= 2 &&
    /^[1-9]\d{5}$/.test(values.residentialPincode.trim());

  const expNum = Number(values.totalExperienceYears);
  const sec2Done =
    values.designation !== '' &&
    (values.designation !== 'Other' || values.customDesignation.trim().length >= 2) &&
    values.totalExperienceYears.trim() !== '' &&
    !Number.isNaN(expNum) &&
    expNum >= 0 &&
    values.educationalQualification.trim().length >= 2;

  const sec3Done =
    values.engagementType !== '' &&
    values.preferredPincodes.length >= 1 &&
    values.preferredPincodes.length <= MAX_PREFERRED_PINCODES;

  const docs = flattenUploadedDocs(docsMap);
  const needsDl = requiresDrivingLicense(values.vehicleLicenseStatus);
  const sec4Done =
    hasSatisfiedDocumentRequirement(docs, 'PASSPORT_PHOTO') &&
    hasSatisfiedDocumentRequirement(docs, 'RESUME_CV') &&
    hasSatisfiedDocumentRequirement(docs, 'AADHAAR_CARD') &&
    hasSatisfiedDocumentRequirement(docs, 'EDUCATION_PROOF') &&
    (!needsDl || hasSatisfiedDocumentRequirement(docs, 'DRIVING_LICENSE'));

  const sec5Done =
    values.languagesKnown.length >= 1 &&
    (!values.languagesKnown.includes('Regional') || values.regionalLanguages.length >= 1) &&
    values.vehicleLicenseStatus !== '' &&
    (!needsDl || isValidIndianDrivingLicense(values.drivingLicenseNumber)) &&
    values.declarationAccepted &&
    values.termsAccepted;

  const sections: SectionCompletionState[] = [
    { step: 1, title: 'Personal Details', isComplete: sec1Done },
    { step: 2, title: 'Professional Details', isComplete: sec2Done },
    { step: 3, title: 'Coverage PINs', isComplete: sec3Done },
    { step: 4, title: 'KYC Documents', isComplete: sec4Done },
    { step: 5, title: 'Declaration', isComplete: sec5Done },
  ];

  const completedSections = sections.filter((s) => s.isComplete).length;
  return {
    completedSections,
    totalSections: 5,
    percentage: Math.round((completedSections / 5) * 100),
    sections,
  };
}

export interface ValidationFieldError {
  field: string;
  elementId: string;
  message: string;
}

const FIELD_ELEMENT_IDS: Record<string, string> = {
  fullName: 'cp-fullName',
  phone: 'cp-phone',
  email: 'cp-email',
  password: 'cp-password',
  dateOfBirth: 'cp-dateOfBirth',
  gender: 'cp-gender',
  residentialAddress: 'cp-residentialAddress',
  city: 'cp-city',
  state: 'cp-state',
  residentialPincode: 'cp-residentialPincode',
  designation: 'cp-designation',
  customDesignation: 'cp-customDesignation',
  totalExperienceYears: 'cp-totalExperienceYears',
  educationalQualification: 'cp-educationalQualification',
  engagementType: 'cp-engagementType',
  preferredPincodes: 'cp-preferredPincodes',
  documents: 'cp-kyc-documents',
  languagesKnown: 'cp-languagesKnown',
  regionalLanguages: 'cp-regionalLanguages',
  vehicleLicenseStatus: 'cp-vehicleLicenseStatus',
  drivingLicenseNumber: 'cp-drivingLicenseNumber',
  declarationAccepted: 'cp-declarationAccepted',
  termsAccepted: 'cp-termsAccepted',
};

export function validateAndBuildSubmissionPayload(
  values: CollectionOnboardingFormValues,
  docsMap: DocumentUploadMap,
): {
  payload?: CollectionPartnerOnboardingPayload;
  errors: Record<string, string>;
  orderedErrors: ValidationFieldError[];
} {
  const docs = flattenUploadedDocs(docsMap).map((d) => ({
    uploadToken: d.uploadToken,
    documentType: d.documentType,
    side: d.side,
  }));

  const candidate = {
    fullName: values.fullName,
    phone: values.phone,
    email: values.email,
    password: values.password,
    dateOfBirth: values.dateOfBirth,
    gender: values.gender || undefined,
    residentialAddress: values.residentialAddress,
    city: values.city,
    state: values.state,
    residentialPincode: values.residentialPincode,
    designation: values.designation,
    customDesignation: values.customDesignation,
    specialization: values.specialization,
    totalExperienceYears:
      values.totalExperienceYears.trim() === '' ? -1 : Number(values.totalExperienceYears),
    educationalQualification: values.educationalQualification,
    certification: values.certification,
    professionalRegNumber: values.professionalRegNumber,
    engagementType: values.engagementType,
    preferredPincodes: values.preferredPincodes,
    documents: docs,
    languagesKnown: values.languagesKnown,
    regionalLanguages: values.regionalLanguages,
    vehicleLicenseStatus: values.vehicleLicenseStatus,
    drivingLicenseNumber: requiresDrivingLicense(values.vehicleLicenseStatus)
      ? values.drivingLicenseNumber
      : '',
    declarationAccepted: values.declarationAccepted,
    termsAccepted: values.termsAccepted,
  };

  const parsed = collectionPartnerOnboardingSchema.safeParse(candidate);
  if (parsed.success) {
    return { payload: parsed.data, errors: {}, orderedErrors: [] };
  }

  const errors: Record<string, string> = {};
  const orderedErrors: ValidationFieldError[] = [];

  for (const issue of parsed.error.issues) {
    const field = String(issue.path[0] ?? 'form');
    if (!errors[field]) {
      errors[field] = issue.message;
      orderedErrors.push({
        field,
        elementId: FIELD_ELEMENT_IDS[field] ?? 'collection-partner-application',
        message: issue.message,
      });
    }
  }

  return { errors, orderedErrors };
}

export interface SubmissionConfirmationData {
  applicationReference: string;
  applicantName: string;
  status: CollectionApplicationStatus;
  preferredPincodes: string[];
  submittedAt: string;
  notificationDispatched: boolean;
}
