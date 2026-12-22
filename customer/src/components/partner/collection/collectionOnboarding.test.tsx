import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import {
  evaluateDateOfBirth,
  isValidIndianDrivingLicense,
  normalizeIndianPhone,
} from '@pathline/validation';
import {
  computeOnboardingProgress,
  docSlotKey,
  INITIAL_ONBOARDING_VALUES,
  validateAndBuildSubmissionPayload,
  type CollectionOnboardingFormValues,
  type DocumentUploadMap,
} from './types';
import { RegistrationPageHeader } from './RegistrationPageHeader';
import { RegistrationProgress } from './RegistrationProgress';
import { PersonalDetailsSection } from './PersonalDetailsSection';
import { ProfessionalDetailsSection } from './ProfessionalDetailsSection';
import { EmploymentCoverageSection } from './EmploymentCoverageSection';
import { CredentialDocumentsSection } from './CredentialDocumentsSection';
import { AdditionalInformationSection } from './AdditionalInformationSection';

function createValidDocsMap(includeDl = true): DocumentUploadMap {
  const docs: DocumentUploadMap = {
    [docSlotKey('PASSPORT_PHOTO', 'SINGLE')]: {
      uploadToken: 'KYC-photo-123456',
      documentType: 'PASSPORT_PHOTO',
      side: 'SINGLE',
      originalName: 'photo.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 120_000,
    },
    [docSlotKey('RESUME_CV', 'SINGLE')]: {
      uploadToken: 'KYC-resume-123456',
      documentType: 'RESUME_CV',
      side: 'SINGLE',
      originalName: 'resume.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 240_000,
    },
    [docSlotKey('AADHAAR_CARD', 'FRONT')]: {
      uploadToken: 'KYC-aadhaar-f-123456',
      documentType: 'AADHAAR_CARD',
      side: 'FRONT',
      originalName: 'aadhaar_front.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 180_000,
    },
    [docSlotKey('AADHAAR_CARD', 'BACK')]: {
      uploadToken: 'KYC-aadhaar-b-123456',
      documentType: 'AADHAAR_CARD',
      side: 'BACK',
      originalName: 'aadhaar_back.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 175_000,
    },
    [docSlotKey('EDUCATION_PROOF', 'SINGLE')]: {
      uploadToken: 'KYC-edu-123456',
      documentType: 'EDUCATION_PROOF',
      side: 'SINGLE',
      originalName: 'dmlt.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 310_000,
    },
  };

  if (includeDl) {
    docs[docSlotKey('DRIVING_LICENSE', 'SINGLE')] = {
      uploadToken: 'KYC-dl-123456',
      documentType: 'DRIVING_LICENSE',
      side: 'SINGLE',
      originalName: 'dl.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 195_000,
    };
  }

  return docs;
}

function createValidValues(): CollectionOnboardingFormValues {
  return {
    ...INITIAL_ONBOARDING_VALUES,
    fullName: 'Ramesh Kumar',
    phone: '+91 81748 45402',
    email: 'ramesh.phlebo@example.com',
    password: 'StrongPassword#2026',
    dateOfBirth: '1995-05-14',
    gender: 'Male',
    residentialAddress: 'House 42, Sector 4, Main Road',
    city: 'Haldwani',
    state: 'Uttarakhand',
    residentialPincode: '263139',
    designation: 'Phlebotomist',
    specialization: 'Routine',
    totalExperienceYears: '0',
    educationalQualification: 'DMLT',
    engagementType: 'FULL_TIME',
    preferredPincodes: ['263139', '263145'],
    languagesKnown: ['English', 'Hindi'],
    vehicleLicenseStatus: 'HAS_VEHICLE_AND_LICENSE',
    drivingLicenseNumber: 'UK04 20180012345',
    declarationAccepted: true,
    termsAccepted: true,
  };
}

describe('Collection Partner Onboarding Validation & Sections', () => {
  it('starts with unprefilled empty state and unchecked consent boxes', () => {
    expect(INITIAL_ONBOARDING_VALUES.fullName).toBe('');
    expect(INITIAL_ONBOARDING_VALUES.gender).toBe('');
    expect(INITIAL_ONBOARDING_VALUES.totalExperienceYears).toBe('');
    expect(INITIAL_ONBOARDING_VALUES.preferredPincodes).toEqual([]);
    expect(INITIAL_ONBOARDING_VALUES.languagesKnown).toEqual([]);
    expect(INITIAL_ONBOARDING_VALUES.declarationAccepted).toBe(false);
    expect(INITIAL_ONBOARDING_VALUES.termsAccepted).toBe(false);
  });

  it('normalizes Indian mobile numbers and enforces >=18 date of birth', () => {
    expect(normalizeIndianPhone('+91 81748-45402')).toBe('8174845402');
    expect(evaluateDateOfBirth('2099-01-01', new Date('2026-12-15T00:00:00Z')).valid).toBe(false);
    expect(evaluateDateOfBirth('2012-01-01', new Date('2026-12-15T00:00:00Z')).valid).toBe(false);
    expect(evaluateDateOfBirth('1995-05-14', new Date('2026-12-15T00:00:00Z')).valid).toBe(true);
    expect(isValidIndianDrivingLicense('UK04 20180012345')).toBe(true);
  });

  it('allows unlimited multi-PIN selection while requiring at least 1 PIN and conditional DL', () => {
    const manyPins = {
      ...createValidValues(),
      preferredPincodes: ['263139', '263145', '380015', '380054', '400050'],
    };
    const manyPinResult = validateAndBuildSubmissionPayload(manyPins, createValidDocsMap());
    expect(manyPinResult.payload).toBeDefined();
    expect(manyPinResult.payload?.preferredPincodes).toHaveLength(5);

    const zeroPins = {
      ...createValidValues(),
      preferredPincodes: [],
    };
    const zeroPinResult = validateAndBuildSubmissionPayload(zeroPins, createValidDocsMap());
    expect(zeroPinResult.payload).toBeUndefined();
    expect(zeroPinResult.errors.preferredPincodes).toBeTruthy();

    const noDlAllowedWithoutLicense = {
      ...createValidValues(),
      vehicleLicenseStatus: 'NO_VEHICLE_OR_LICENSE' as const,
      drivingLicenseNumber: '',
    };
    const noDlResult = validateAndBuildSubmissionPayload(
      noDlAllowedWithoutLicense,
      createValidDocsMap(false),
    );
    expect(noDlResult.payload).toBeDefined();

    const missingDlWhenDeclared = {
      ...createValidValues(),
      vehicleLicenseStatus: 'HAS_LICENSE_NO_VEHICLE' as const,
      drivingLicenseNumber: '',
    };
    const missingDlResult = validateAndBuildSubmissionPayload(
      missingDlWhenDeclared,
      createValidDocsMap(false),
    );
    expect(missingDlResult.payload).toBeUndefined();
    expect(missingDlResult.errors.drivingLicenseNumber).toBeTruthy();
  });

  it('computes section progress dynamically from valid completed fields only', () => {
    const emptyProgress = computeOnboardingProgress(INITIAL_ONBOARDING_VALUES, {});
    expect(emptyProgress.completedSections).toBe(0);
    expect(emptyProgress.percentage).toBe(0);

    const completeProgress = computeOnboardingProgress(createValidValues(), createValidDocsMap());
    expect(completeProgress.completedSections).toBe(5);
    expect(completeProgress.percentage).toBe(100);
  });

  it('renders all five onboarding sections with expected headings and fields', () => {
    const progress = computeOnboardingProgress(createValidValues(), createValidDocsMap());
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RegistrationPageHeader onOpenTrackModal={() => undefined} />
        <RegistrationProgress progress={progress} activeStep={3} />
        <PersonalDetailsSection
          values={INITIAL_ONBOARDING_VALUES}
          errors={{}}
          isComplete={false}
          onChange={() => undefined}
          onPatch={() => undefined}
          onFieldConflict={() => undefined}
        />
        <ProfessionalDetailsSection
          values={INITIAL_ONBOARDING_VALUES}
          errors={{}}
          isComplete={false}
          onChange={() => undefined}
        />
        <EmploymentCoverageSection
          values={INITIAL_ONBOARDING_VALUES}
          errors={{}}
          isComplete={false}
          onChange={() => undefined}
        />
        <CredentialDocumentsSection
          docsMap={{}}
          vehicleLicenseStatus=""
          isComplete={false}
          onUploaded={() => undefined}
          onRemoved={() => undefined}
        />
        <AdditionalInformationSection
          values={INITIAL_ONBOARDING_VALUES}
          errors={{}}
          isComplete={false}
          onChange={() => undefined}
          onVehicleLicenseChange={() => undefined}
        />
      </MemoryRouter>,
    );

    expect(html).toContain('Become a Collection Partner');
    expect(html).toContain('Track Submitted Application');
    expect(html).toContain('Step 3 of 5');
    expect(html).toContain('1. Personal Details');
    expect(html).toContain('2. Professional &amp; Clinical Details');
    expect(html).toContain('3. Employment &amp; Preferred Coverage PINs');
    expect(html).toContain('4. KYC &amp; Credential Documents');
    expect(html).toContain('5. Additional Information &amp; Declaration');
    expect(html).toContain('STEP 1 OF 5');
    expect(html).toContain('STEP 5 OF 5');
    expect(html).toContain('Passport Photo');
    expect(html).toContain('Resume / CV');
    expect(html).toContain('Aadhaar Card Copy');
    expect(html).toContain('Education Proof');
    expect(html).toContain('Driving License');
    expect(html).not.toContain('Quroxa');
  });
});
