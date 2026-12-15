import { MapPinned } from 'lucide-react';
import { COLLECTION_ENGAGEMENT_OPTIONS, type EngagementType } from '@pathline/validation';
import { FormSection } from './FormSection';
import { ServicePinSelector } from './ServicePinSelector';
import type { CollectionOnboardingFormValues } from './types';

interface EmploymentCoverageSectionProps {
  values: CollectionOnboardingFormValues;
  errors: Record<string, string>;
  isComplete: boolean;
  onChange: <K extends keyof CollectionOnboardingFormValues>(
    field: K,
    value: CollectionOnboardingFormValues[K],
  ) => void;
}

export function EmploymentCoverageSection({
  values,
  errors,
  isComplete,
  onChange,
}: EmploymentCoverageSectionProps) {
  return (
    <FormSection
      step={3}
      title="Employment & Preferred Coverage PINs (Max 3)"
      description="Choose your working preference and select up to 3 target doorstep collection zones."
      Icon={MapPinned}
      isComplete={isComplete}
    >
      <div className="space-y-5">
        <div>
          <label
            htmlFor="cp-engagementType"
            className="mb-1.5 block text-xs font-semibold text-[#344054]"
          >
            Employment Engagement Type <span className="text-[#DC2626]">*</span>
          </label>
          <select
            id="cp-engagementType"
            name="engagementType"
            value={values.engagementType}
            onChange={(e) => onChange('engagementType', e.target.value as EngagementType | '')}
            aria-invalid={Boolean(errors.engagementType)}
            className="h-11 w-full rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 text-sm text-[#101828] transition-colors focus:border-[#FACC15] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FACC15]/25"
          >
            <option value="">Select working engagement preference</option>
            {COLLECTION_ENGAGEMENT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {errors.engagementType ? (
            <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.engagementType}</p>
          ) : null}
        </div>

        <ServicePinSelector
          selectedPincodes={values.preferredPincodes}
          error={errors.preferredPincodes}
          onChange={(pins) => onChange('preferredPincodes', pins)}
        />
      </div>
    </FormSection>
  );
}
