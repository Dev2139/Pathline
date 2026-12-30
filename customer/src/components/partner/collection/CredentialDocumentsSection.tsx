import {
  Car,
  CreditCard,
  FileCheck2,
  FileText,
  GraduationCap,
  ShieldCheck,
  UserSquare2,
} from 'lucide-react';
import { type VehicleLicenseStatus } from '@pathline/validation';
import { FormSection } from './FormSection';
import { DocumentUploadCard, type DocumentSlotDescriptor } from './DocumentUploadCard';
import type { DocumentUploadMap, UploadedDocumentState } from './types';

interface CredentialDocumentsSectionProps {
  docsMap: DocumentUploadMap;
  vehicleLicenseStatus: VehicleLicenseStatus | '';
  error?: string;
  isComplete: boolean;
  onUploaded: (doc: UploadedDocumentState) => void;
  onRemoved: (slotKey: string, doc?: UploadedDocumentState) => void;
}

export function CredentialDocumentsSection({
  docsMap,
  vehicleLicenseStatus,
  error,
  isComplete,
  onUploaded,
  onRemoved,
}: CredentialDocumentsSectionProps) {
  const declaredNoDl = vehicleLicenseStatus === 'NO_VEHICLE_OR_LICENSE';

  const descriptors: DocumentSlotDescriptor[] = [
    {
      documentType: 'PASSPORT_PHOTO',
      title: 'Passport Photo',
      description: 'Clear frontal face photo.',
      acceptedExtensions: ['.jpg', '.jpeg', '.png'],
      acceptAttr: '.jpg,.jpeg,.png',
      formatsLabel: 'JPG, JPEG, PNG',
      Icon: UserSquare2,
      supportsFrontBack: false,
      required: false,
    },
    {
      documentType: 'RESUME_CV',
      title: 'Resume / CV',
      description: 'Upload your latest professional resume.',
      acceptedExtensions: ['.pdf', '.doc', '.docx'],
      acceptAttr: '.pdf,.doc,.docx',
      formatsLabel: 'PDF, DOC, DOCX',
      Icon: FileText,
      supportsFrontBack: false,
      required: false,
    },
    {
      documentType: 'AADHAAR_CARD',
      title: 'Aadhaar Card Copy',
      description: 'Front and back identification proof.',
      helperNote: 'Masked Aadhaar preferred. Combined PDF or separate front & back accepted.',
      acceptedExtensions: ['.pdf', '.jpg', '.jpeg', '.png'],
      acceptAttr: '.pdf,.jpg,.jpeg,.png',
      formatsLabel: 'PDF, JPG, PNG',
      Icon: CreditCard,
      supportsFrontBack: true,
      required: false,
    },
    {
      documentType: 'EDUCATION_PROOF',
      title: 'Education Proof',
      description: 'DMLT / MLT Degree or relevant qualification certificate.',
      acceptedExtensions: ['.pdf', '.jpg', '.jpeg', '.png'],
      acceptAttr: '.pdf,.jpg,.jpeg,.png',
      formatsLabel: 'PDF, JPG, PNG',
      Icon: GraduationCap,
      supportsFrontBack: false,
      required: false,
    },
    {
      documentType: 'DRIVING_LICENSE',
      title: 'Driving License',
      description: 'Upload your valid driving license for conveyance verification.',
      acceptedExtensions: ['.pdf', '.jpg', '.jpeg', '.png'],
      acceptAttr: '.pdf,.jpg,.jpeg,.png',
      formatsLabel: 'PDF, JPG, PNG',
      Icon: Car,
      supportsFrontBack: true,
      required: false,
      disabled: declaredNoDl,
      disabledReason:
        'Disabled because Section 5 states you do not possess a driving license.',
    },
  ];

  return (
    <FormSection
      step={4}
      title="KYC & Credential Documents"
      description="Securely upload clinical certifications and identification proofs for verification."
      Icon={FileCheck2}
      isComplete={isComplete}
    >
      <div
        id="cp-kyc-documents"
        tabIndex={-1}
        className="space-y-4 focus:outline-none"
      >
        <div className="flex items-start gap-2 rounded-[12px] border border-[#E7DCC1] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#475467]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
          <span>
            Documents are <strong>optional to submit</strong>. Any skipped document will show as{' '}
            <strong>Pending to upload</strong> and can be uploaded by you or an admin before or
            after approval. Uploaded files are encrypted in private storage.
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
          {descriptors.map((descriptor) => (
            <DocumentUploadCard
              key={descriptor.documentType}
              descriptor={descriptor}
              docsMap={docsMap}
              onUploaded={onUploaded}
              onRemoved={onRemoved}
            />
          ))}
        </div>

        {error ? (
          <p className="text-xs font-semibold text-[#DC2626]" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </FormSection>
  );
}
