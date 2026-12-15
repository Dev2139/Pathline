import { describe, expect, it } from 'vitest';
import {
  collectionPartnerOnboardingSchema,
  MAX_KYC_DOCUMENT_BYTES,
} from '@pathline/validation';
import {
  decryptDocumentBuffer,
  encryptDocumentBuffer,
  maskIdentifier,
  validateKycDocumentPayload,
} from '../../utils/documentSecurity.js';

describe('Collection Onboarding Backend Security & Validation', () => {
  it('validates real file magic bytes and rejects spoofed or oversized payloads', () => {
    const validPdf = Buffer.from('%PDF-1.4\n%fake-pdf-body');
    const pdfResult = validateKycDocumentPayload({
      buffer: validPdf,
      originalName: 'resume.pdf',
      mimeType: 'application/pdf',
      documentType: 'RESUME_CV',
      side: 'SINGLE',
    });
    expect(pdfResult.canonicalMime).toBe('application/pdf');
    expect(pdfResult.sha256).toHaveLength(64);

    // Spoofed executable disguised as JPEG
    const spoofedJpg = Buffer.from('MZ\x90\x00ThisIsAnExe');
    expect(() =>
      validateKycDocumentPayload({
        buffer: spoofedJpg,
        originalName: 'photo.jpg',
        mimeType: 'image/jpeg',
        documentType: 'PASSPORT_PHOTO',
        side: 'SINGLE',
      }),
    ).toThrow(/corrupted|match/i);

    // Oversized buffer > 5MB
    const oversized = Buffer.alloc(MAX_KYC_DOCUMENT_BYTES + 16, 0x25);
    expect(() =>
      validateKycDocumentPayload({
        buffer: oversized,
        originalName: 'big.pdf',
        mimeType: 'application/pdf',
        documentType: 'RESUME_CV',
        side: 'SINGLE',
      }),
    ).toThrow(/maximum allowed size/i);
  });

  it('encrypts and decrypts private KYC documents cleanly with AES-256-GCM', () => {
    const original = Buffer.from('%PDF-1.7\nConfidential Aadhaar Verification Sample');
    const encrypted = encryptDocumentBuffer(original);
    expect(encrypted).not.toContain('Confidential');
    const decrypted = decryptDocumentBuffer(encrypted);
    expect(decrypted.equals(original)).toBe(true);
    expect(maskIdentifier('UK0420180012345')).toBe('***********2345');
  });

  it('enforces server-side max 3 PINs, declaration acceptance, and conditional driving license', () => {
    const baseDocs = [
      { uploadToken: 'KYC-11111111', documentType: 'PASSPORT_PHOTO', side: 'SINGLE' },
      { uploadToken: 'KYC-22222222', documentType: 'RESUME_CV', side: 'SINGLE' },
      { uploadToken: 'KYC-33333333', documentType: 'AADHAAR_CARD', side: 'SINGLE' },
      { uploadToken: 'KYC-44444444', documentType: 'EDUCATION_PROOF', side: 'SINGLE' },
    ];

    const validNoLicense = collectionPartnerOnboardingSchema.safeParse({
      fullName: 'Anita Sharma',
      phone: '+91 9876543210',
      email: 'anita.mlt@example.com',
      password: 'PassphraseForTechnicianPortal2026',
      dateOfBirth: '1996-08-22',
      residentialAddress: 'Flat 12, Nainital Road',
      city: 'Haldwani',
      state: 'Uttarakhand',
      residentialPincode: '263139',
      designation: 'Medical Laboratory Technician',
      totalExperienceYears: 0,
      educationalQualification: 'B.Sc MLT',
      engagementType: 'PART_TIME',
      preferredPincodes: ['263139', '263145', '263126'],
      documents: baseDocs,
      languagesKnown: ['Hindi', 'Regional'],
      regionalLanguages: ['Kumaoni'],
      vehicleLicenseStatus: 'NO_VEHICLE_OR_LICENSE',
      declarationAccepted: true,
      termsAccepted: true,
    });
    expect(validNoLicense.success).toBe(true);

    const rejectsFourPins = collectionPartnerOnboardingSchema.safeParse({
      fullName: 'Anita Sharma',
      phone: '9876543210',
      email: 'anita.mlt@example.com',
      password: 'PassphraseForTechnicianPortal2026',
      dateOfBirth: '1996-08-22',
      residentialAddress: 'Flat 12, Nainital Road',
      city: 'Haldwani',
      state: 'Uttarakhand',
      residentialPincode: '263139',
      designation: 'Medical Laboratory Technician',
      totalExperienceYears: 1,
      educationalQualification: 'B.Sc MLT',
      engagementType: 'PART_TIME',
      preferredPincodes: ['263139', '263145', '263126', '263153'],
      documents: baseDocs,
      languagesKnown: ['Hindi'],
      vehicleLicenseStatus: 'NO_VEHICLE_OR_LICENSE',
      declarationAccepted: true,
      termsAccepted: true,
    });
    expect(rejectsFourPins.success).toBe(false);
  });
});
