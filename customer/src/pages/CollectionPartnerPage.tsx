import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { requiresDrivingLicense, type VehicleLicenseStatus } from '@pathline/validation';
import { MainLayout } from '../layouts/MainLayout';
import { BRAND } from '../config/brand';
import { collectionOnboardingService } from '../services/collectionOnboardingService';
import { RegistrationPageHeader } from '../components/partner/collection/RegistrationPageHeader';
import { RegistrationProgress } from '../components/partner/collection/RegistrationProgress';
import { PersonalDetailsSection } from '../components/partner/collection/PersonalDetailsSection';
import { ProfessionalDetailsSection } from '../components/partner/collection/ProfessionalDetailsSection';
import { EmploymentCoverageSection } from '../components/partner/collection/EmploymentCoverageSection';
import { CredentialDocumentsSection } from '../components/partner/collection/CredentialDocumentsSection';
import { AdditionalInformationSection } from '../components/partner/collection/AdditionalInformationSection';
import { RegistrationFormActions } from '../components/partner/collection/RegistrationFormActions';
import { ApplicationSuccessState } from '../components/partner/collection/ApplicationSuccessState';
import { TrackApplicationModal } from '../components/partner/collection/TrackApplicationModal';
import {
  computeOnboardingProgress,
  docSlotKey,
  hasAnyFormProgress,
  INITIAL_ONBOARDING_VALUES,
  validateAndBuildSubmissionPayload,
  type CollectionOnboardingFormValues,
  type DocumentUploadMap,
  type SubmissionConfirmationData,
  type UploadedDocumentState,
  type ValidationFieldError,
} from '../components/partner/collection/types';

function createClientIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `cp-apply-${crypto.randomUUID()}`;
  }
  return `cp-apply-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function CollectionPartnerPage() {
  const navigate = useNavigate();
  const [values, setValues] = useState<CollectionOnboardingFormValues>(INITIAL_ONBOARDING_VALUES);
  const [docsMap, setDocsMap] = useState<DocumentUploadMap>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [orderedErrors, setOrderedErrors] = useState<ValidationFieldError[]>([]);
  const [conflictErrors, setConflictErrors] = useState<{ email?: string; phone?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<SubmissionConfirmationData | null>(null);
  const [trackOpen, setTrackOpen] = useState(false);
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const trackerRef = useRef<HTMLDivElement>(null);
  const idempotencyKeyRef = useRef<string>(createClientIdempotencyKey());

  useEffect(() => {
    document.title = `Become a Collection Partner — ${BRAND.name}`;
  }, []);

  useEffect(() => {
    if (confirmation) return undefined;
    const steps: Array<1 | 2 | 3 | 4 | 5> = [1, 2, 3, 4, 5];

    const syncActiveStep = () => {
      const trackerRect = trackerRef.current?.getBoundingClientRect();
      const thresholdY = (trackerRect ? trackerRect.bottom : 220) + 28;
      let current: 1 | 2 | 3 | 4 | 5 = 1;

      for (const step of steps) {
        const el = document.getElementById(`onboarding-step-${step}`);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= thresholdY) {
          current = step;
        }
      }
      setActiveStep((prev) => (prev === current ? prev : current));
    };

    syncActiveStep();
    window.addEventListener('scroll', syncActiveStep, { passive: true });
    window.addEventListener('resize', syncActiveStep);
    return () => {
      window.removeEventListener('scroll', syncActiveStep);
      window.removeEventListener('resize', syncActiveStep);
    };
  }, [confirmation]);

  const scrollToStep = (step: 1 | 2 | 3 | 4 | 5) => {
    setActiveStep(step);
    const el = document.getElementById(`onboarding-step-${step}`);
    if (!el) return;
    const trackerRect = trackerRef.current?.getBoundingClientRect();
    const offset = (trackerRect ? trackerRect.bottom : 220) + 16;
    const targetTop = el.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
  };

  const progress = useMemo(
    () => computeOnboardingProgress(values, docsMap),
    [values, docsMap],
  );

  const mergedErrors = useMemo<Record<string, string>>(() => {
    const combined: Record<string, string> = { ...errors };
    if (conflictErrors.email) combined.email = conflictErrors.email;
    if (conflictErrors.phone) combined.phone = conflictErrors.phone;
    return combined;
  }, [errors, conflictErrors]);

  const hasUnsavedData = useMemo(
    () => !confirmation && hasAnyFormProgress(values, docsMap),
    [confirmation, values, docsMap],
  );

  const handleFieldChange = <K extends keyof CollectionOnboardingFormValues>(
    field: K,
    nextValue: CollectionOnboardingFormValues[K],
  ) => {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
    if (field === 'email' || field === 'phone') {
      setConflictErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    setSubmitError(null);
  };

  const handlePatch = (patch: Partial<CollectionOnboardingFormValues>) => {
    setValues((prev) => ({ ...prev, ...patch }));
  };

  const handleFieldConflict = (field: 'email' | 'phone', message: string | null) => {
    setConflictErrors((prev) => ({ ...prev, [field]: message ?? undefined }));
  };

  const handleVehicleLicenseChange = (nextStatus: VehicleLicenseStatus | '') => {
    const needsDl = requiresDrivingLicense(nextStatus);
    setValues((prev) => ({
      ...prev,
      vehicleLicenseStatus: nextStatus,
      drivingLicenseNumber: needsDl ? prev.drivingLicenseNumber : '',
    }));

    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.vehicleLicenseStatus;
      if (!needsDl) {
        delete copy.drivingLicenseNumber;
      }
      return copy;
    });

    if (!needsDl) {
      // Remove any previously attached DL files when applicant switches to no license
      setDocsMap((prev) => {
        const copy = { ...prev };
        for (const side of ['SINGLE', 'FRONT', 'BACK'] as const) {
          const k = docSlotKey('DRIVING_LICENSE', side);
          const item = copy[k];
          if (item) {
            if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
            void collectionOnboardingService.deleteDraftDocument(item.uploadToken).catch(() => null);
            delete copy[k];
          }
        }
        return copy;
      });
    }
  };

  const handleDocumentUploaded = (doc: UploadedDocumentState) => {
    const key = docSlotKey(doc.documentType, doc.side);
    setDocsMap((prev) => ({ ...prev, [key]: doc }));
    setErrors((prev) => {
      if (!prev.documents) return prev;
      const copy = { ...prev };
      delete copy.documents;
      return copy;
    });
  };

  const handleDocumentRemoved = (slotKey: string, doc?: UploadedDocumentState) => {
    if (doc) {
      void collectionOnboardingService.deleteDraftDocument(doc.uploadToken).catch(() => null);
    }
    setDocsMap((prev) => {
      const copy = { ...prev };
      delete copy[slotKey];
      return copy;
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);

    const validation = validateAndBuildSubmissionPayload(values, docsMap);
    if (!validation.payload) {
      setErrors(validation.errors);
      setOrderedErrors(validation.orderedErrors);
      const first = validation.orderedErrors[0];
      if (first) {
        const target = document.getElementById(first.elementId);
        target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target?.focus();
      }
      toast.error('Please review highlighted fields before submitting.');
      return;
    }

    if (conflictErrors.email || conflictErrors.phone) {
      setOrderedErrors([]);
      const firstField = conflictErrors.email ? 'cp-email' : 'cp-phone';
      document.getElementById(firstField)?.focus();
      toast.error('An existing application or account was detected for this email or phone.');
      return;
    }

    setErrors({});
    setOrderedErrors([]);
    setSubmitting(true);

    try {
      const response = await collectionOnboardingService.submitApplication(
        validation.payload,
        idempotencyKeyRef.current,
      );
      setConfirmation(response);
      toast.success(`Application ${response.applicationReference} submitted!`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to submit your application right now. Please try again.';
      setSubmitError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MainLayout>
      <div className="min-h-screen bg-white pb-12">
        {confirmation ? (
          <ApplicationSuccessState
            confirmation={confirmation}
            onTrackApplication={() => setTrackOpen(true)}
          />
        ) : (
          <>
            <RegistrationPageHeader onOpenTrackModal={() => setTrackOpen(true)} />

            <div
              ref={trackerRef}
              className="sticky top-[134px] z-30 border-b border-[#EFE6CC]/80 bg-white/95 py-2.5 shadow-[0_6px_18px_rgba(16,24,40,0.05)] backdrop-blur sm:top-[140px] lg:top-[102px]"
            >
              <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8">
                <RegistrationProgress
                  progress={progress}
                  activeStep={activeStep}
                  onSelectStep={scrollToStep}
                />
              </div>
            </div>

            <div className="mx-auto max-w-[1160px] px-4 pt-5 sm:px-6 lg:px-8">
              <form
                id="collection-partner-application"
                onSubmit={(e) => void handleSubmit(e)}
                noValidate
                className="mt-6 space-y-6"
              >
                <PersonalDetailsSection
                  values={values}
                  errors={mergedErrors}
                  isComplete={progress.sections[0]?.isComplete ?? false}
                  onChange={handleFieldChange}
                  onPatch={handlePatch}
                  onFieldConflict={handleFieldConflict}
                />

                <ProfessionalDetailsSection
                  values={values}
                  errors={mergedErrors}
                  isComplete={progress.sections[1]?.isComplete ?? false}
                  onChange={handleFieldChange}
                />

                <EmploymentCoverageSection
                  values={values}
                  errors={mergedErrors}
                  isComplete={progress.sections[2]?.isComplete ?? false}
                  onChange={handleFieldChange}
                />

                <CredentialDocumentsSection
                  docsMap={docsMap}
                  vehicleLicenseStatus={values.vehicleLicenseStatus}
                  error={mergedErrors.documents}
                  isComplete={progress.sections[3]?.isComplete ?? false}
                  onUploaded={handleDocumentUploaded}
                  onRemoved={handleDocumentRemoved}
                />

                <AdditionalInformationSection
                  values={values}
                  errors={mergedErrors}
                  isComplete={progress.sections[4]?.isComplete ?? false}
                  onChange={handleFieldChange}
                  onVehicleLicenseChange={handleVehicleLicenseChange}
                />

                <RegistrationFormActions
                  hasUnsavedData={hasUnsavedData}
                  submitting={submitting}
                  submitError={submitError}
                  validationErrors={orderedErrors}
                  onConfirmCancel={() => navigate('/partner-with-us')}
                />
              </form>
            </div>
          </>
        )}

        <TrackApplicationModal
          open={trackOpen}
          initialReference={confirmation?.applicationReference ?? ''}
          onClose={() => setTrackOpen(false)}
        />
      </div>
    </MainLayout>
  );
}
