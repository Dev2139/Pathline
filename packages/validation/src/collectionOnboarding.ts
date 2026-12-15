import { z } from 'zod';
import { indianPhoneSchema, pincodeSchema } from './primitives.js';

export const COLLECTION_DESIGNATIONS = [
  'Phlebotomist',
  'Sample Collection Technician',
  'Medical Laboratory Technician',
  'Laboratory Technician',
  'Other',
] as const;

export const COLLECTION_GENDERS = [
  'Male',
  'Female',
  'Other',
  'Prefer not to say',
] as const;

export const COLLECTION_ENGAGEMENT_OPTIONS = [
  { value: 'FULL_TIME', label: 'Full Time (Dedicated Daily Shift)' },
  { value: 'PART_TIME', label: 'Part Time (Flexible Shift)' },
  { value: 'FREELANCE', label: 'Freelance / On-Demand Collection' },
] as const;

export type EngagementType = (typeof COLLECTION_ENGAGEMENT_OPTIONS)[number]['value'];

export const VEHICLE_LICENSE_OPTIONS = [
  {
    value: 'HAS_VEHICLE_AND_LICENSE',
    label: 'Yes, I have a vehicle and valid license.',
  },
  {
    value: 'HAS_LICENSE_NO_VEHICLE',
    label: 'I have a valid license but no personal vehicle.',
  },
  {
    value: 'NO_VEHICLE_OR_LICENSE',
    label: 'No, I do not have a vehicle or valid license.',
  },
] as const;

export type VehicleLicenseStatus = (typeof VEHICLE_LICENSE_OPTIONS)[number]['value'];

export const COLLECTION_LANGUAGE_OPTIONS = ['English', 'Hindi', 'Regional'] as const;

export const REGIONAL_LANGUAGE_SUGGESTIONS = [
  'Assamese',
  'Bengali',
  'Bhojpuri',
  'Garhwali',
  'Gujarati',
  'Kannada',
  'Kashmiri',
  'Konkani',
  'Kumaoni',
  'Malayalam',
  'Marathi',
  'Odia',
  'Punjabi',
  'Rajasthani',
  'Tamil',
  'Telugu',
  'Urdu',
] as const;

export const KYC_DOCUMENT_TYPES = [
  'PASSPORT_PHOTO',
  'RESUME_CV',
  'AADHAAR_CARD',
  'EDUCATION_PROOF',
  'DRIVING_LICENSE',
] as const;

export type KycDocumentType = (typeof KYC_DOCUMENT_TYPES)[number];

export const KYC_DOCUMENT_SIDES = ['SINGLE', 'FRONT', 'BACK'] as const;
export type KycDocumentSide = (typeof KYC_DOCUMENT_SIDES)[number];

export const COLLECTION_APPLICATION_STATUSES = [
  'PENDING_VERIFICATION',
  'UNDER_REVIEW',
  'CORRECTION_REQUIRED',
  'APPROVED',
  'REJECTED',
] as const;

export type CollectionApplicationStatus = (typeof COLLECTION_APPLICATION_STATUSES)[number];

export const KYC_DOCUMENT_VERIFICATION_STATUSES = ['PENDING', 'VERIFIED', 'REJECTED'] as const;
export type KycDocumentVerificationStatus =
  (typeof KYC_DOCUMENT_VERIFICATION_STATUSES)[number];

export const MAX_PREFERRED_PINCODES = 3;
export const MAX_KYC_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const MINIMUM_COLLECTION_AGE_YEARS = 18;
export const COLLECTION_TERMS_VERSION = '2026-12-draft-v1';
export const COLLECTION_PRIVACY_VERSION = '2026-12-draft-v1';

export function normalizeIndianPhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function isValidApplicantName(name: string): boolean {
  const trimmed = name.trim();
  if (trimmed.length < 2 || trimmed.length > 100) return false;
  return /^[A-Za-z][A-Za-z\s.'-]*[A-Za-z.]$/.test(trimmed);
}

export function evaluateDateOfBirth(
  dobStr: string,
  referenceDate: Date = new Date(),
): { valid: boolean; reason?: string; ageYears?: number } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dobStr.trim())) {
    return { valid: false, reason: 'Please enter a valid date of birth (DD-MM-YYYY).' };
  }

  const [yStr, mStr, dStr] = dobStr.trim().split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return { valid: false, reason: 'Please enter a valid calendar date.' };
  }

  const todayUtc = new Date(
    Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate(),
    ),
  );

  if (parsed.getTime() > todayUtc.getTime()) {
    return { valid: false, reason: 'Date of birth cannot be in the future.' };
  }

  let age = todayUtc.getUTCFullYear() - year;
  const mDiff = todayUtc.getUTCMonth() - (month - 1);
  if (mDiff < 0 || (mDiff === 0 && todayUtc.getUTCDate() < day)) {
    age -= 1;
  }

  if (age < MINIMUM_COLLECTION_AGE_YEARS) {
    return {
      valid: false,
      reason: `Applicant must be at least ${MINIMUM_COLLECTION_AGE_YEARS} years old.`,
      ageYears: age,
    };
  }

  if (age > 85) {
    return { valid: false, reason: 'Please verify your date of birth.', ageYears: age };
  }

  return { valid: true, ageYears: age };
}

export function isValidIndianDrivingLicense(value: string): boolean {
  const compact = value.trim().toUpperCase().replace(/[\s-]+/g, '');
  if (compact.length < 8 || compact.length > 20) return false;
  return /^[A-Z0-9]+$/.test(compact) && /[A-Z]/.test(compact) && /\d/.test(compact);
}

export function requiresDrivingLicense(status: VehicleLicenseStatus | ''): boolean {
  return status === 'HAS_VEHICLE_AND_LICENSE' || status === 'HAS_LICENSE_NO_VEHICLE';
}

export const uploadedDocRefSchema = z.object({
  uploadToken: z.string().min(8),
  documentType: z.enum(KYC_DOCUMENT_TYPES),
  side: z.enum(KYC_DOCUMENT_SIDES).default('SINGLE'),
});

export type UploadedDocRefInput = z.infer<typeof uploadedDocRefSchema>;

export function hasSatisfiedDocumentRequirement(
  docs: ReadonlyArray<Pick<UploadedDocRefInput, 'documentType' | 'side'>>,
  documentType: KycDocumentType,
): boolean {
  const matching = docs.filter((d) => d.documentType === documentType);
  if (matching.length === 0) return false;
  if (documentType === 'AADHAAR_CARD' || documentType === 'DRIVING_LICENSE') {
    const hasCombined = matching.some((d) => d.side === 'SINGLE');
    const hasFront = matching.some((d) => d.side === 'FRONT');
    const hasBack = matching.some((d) => d.side === 'BACK');
    return hasCombined || (hasFront && hasBack);
  }
  return true;
}

export const collectionPartnerOnboardingSchema = z
  .object({
    // Section 1: Personal Details
    fullName: z
      .string()
      .trim()
      .refine(isValidApplicantName, 'Enter a valid full name using letters, spaces, hyphens, or apostrophes.'),
    phone: z
      .string()
      .transform(normalizeIndianPhone)
      .pipe(indianPhoneSchema),
    email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters long.')
      .max(128, 'Password must be 128 characters or fewer.'),
    dateOfBirth: z
      .string()
      .trim()
      .superRefine((val, ctx) => {
        const result = evaluateDateOfBirth(val);
        if (!result.valid) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: result.reason ?? 'Invalid date of birth.',
          });
        }
      }),
    gender: z.enum(COLLECTION_GENDERS).optional(),
    residentialAddress: z
      .string()
      .trim()
      .min(6, 'Enter your residential house/flat no., street, and landmark.')
      .max(250, 'Address must be 250 characters or fewer.'),
    city: z.string().trim().min(2, 'Enter your city.').max(80),
    state: z.string().trim().min(2, 'Select your state.').max(80),
    residentialPincode: pincodeSchema,

    // Section 2: Professional & Clinical Details
    designation: z.enum(COLLECTION_DESIGNATIONS, {
      errorMap: () => ({ message: 'Select your clinical designation.' }),
    }),
    customDesignation: z.string().trim().max(80).optional().default(''),
    specialization: z.string().trim().max(120).optional().default(''),
    totalExperienceYears: z.coerce
      .number({ invalid_type_error: 'Enter total years of experience.' })
      .min(0, 'Experience cannot be negative.')
      .max(60, 'Enter a valid number of years.'),
    educationalQualification: z
      .string()
      .trim()
      .min(2, 'Enter your educational qualification (e.g., DMLT / B.Sc MLT).')
      .max(120),
    certification: z.string().trim().max(160).optional().default(''),
    professionalRegNumber: z.string().trim().max(80).optional().default(''),

    // Section 3: Employment & Preferred Coverage PINs
    engagementType: z.enum(['FULL_TIME', 'PART_TIME', 'FREELANCE'], {
      errorMap: () => ({ message: 'Select your employment engagement type.' }),
    }),
    preferredPincodes: z
      .array(pincodeSchema)
      .transform((pins) => Array.from(new Set(pins)))
      .refine((pins) => pins.length >= 1, 'Select at least 1 preferred service PIN code.')
      .refine(
        (pins) => pins.length <= MAX_PREFERRED_PINCODES,
        `Select at most ${MAX_PREFERRED_PINCODES} preferred service PIN codes.`,
      ),

    // Section 4: KYC & Credential Documents
    documents: z.array(uploadedDocRefSchema),

    // Section 5: Additional Information & Declaration
    languagesKnown: z
      .array(z.enum(COLLECTION_LANGUAGE_OPTIONS))
      .transform((langs) => Array.from(new Set(langs)))
      .refine((langs) => langs.length >= 1, 'Select at least one language known.'),
    regionalLanguages: z
      .array(z.string().trim().min(2).max(50))
      .optional()
      .default([]),
    vehicleLicenseStatus: z.enum(
      ['HAS_VEHICLE_AND_LICENSE', 'HAS_LICENSE_NO_VEHICLE', 'NO_VEHICLE_OR_LICENSE'],
      { errorMap: () => ({ message: 'Select your vehicle and driving license status.' }) },
    ),
    drivingLicenseNumber: z.string().trim().max(32).optional().default(''),
    declarationAccepted: z.literal(true, {
      errorMap: () => ({ message: 'You must accept the credential & SOP declaration.' }),
    }),
    termsAccepted: z.literal(true, {
      errorMap: () => ({
        message: 'You must accept the Collection Partner Terms & Conditions and Privacy Policy.',
      }),
    }),
    termsVersion: z.string().default(COLLECTION_TERMS_VERSION),
    privacyPolicyVersion: z.string().default(COLLECTION_PRIVACY_VERSION),
  })
  .superRefine((data, ctx) => {
    if (data.designation === 'Other' && data.customDesignation.trim().length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['customDesignation'],
        message: 'Please specify your designation.',
      });
    }

    if (data.languagesKnown.includes('Regional') && data.regionalLanguages.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['regionalLanguages'],
        message: 'Specify at least one regional language.',
      });
    }

    const licenseRequired = requiresDrivingLicense(data.vehicleLicenseStatus);
    if (licenseRequired) {
      if (!data.drivingLicenseNumber || !isValidIndianDrivingLicense(data.drivingLicenseNumber)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['drivingLicenseNumber'],
          message: 'Enter a valid Indian driving license number.',
        });
      }
      if (!hasSatisfiedDocumentRequirement(data.documents, 'DRIVING_LICENSE')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['documents'],
          message: 'Upload your valid Driving License (combined PDF or front & back).',
        });
      }
    }

    const requiredDocs: KycDocumentType[] = [
      'PASSPORT_PHOTO',
      'RESUME_CV',
      'AADHAAR_CARD',
      'EDUCATION_PROOF',
    ];
    for (const docType of requiredDocs) {
      if (!hasSatisfiedDocumentRequirement(data.documents, docType)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['documents'],
          message:
            docType === 'AADHAAR_CARD'
              ? 'Upload your Aadhaar Card / approved identity proof (combined PDF or front & back).'
              : `Missing required document: ${docType.replace(/_/g, ' ').toLowerCase()}.`,
        });
      }
    }
  });

export type CollectionPartnerOnboardingPayload = z.infer<
  typeof collectionPartnerOnboardingSchema
>;
