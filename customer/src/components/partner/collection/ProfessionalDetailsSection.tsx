import { Briefcase } from 'lucide-react';
import { COLLECTION_DESIGNATIONS } from '@pathline/validation';
import { FormSection } from './FormSection';
import type { CollectionOnboardingFormValues } from './types';

interface ProfessionalDetailsSectionProps {
  values: CollectionOnboardingFormValues;
  errors: Record<string, string>;
  isComplete: boolean;
  onChange: <K extends keyof CollectionOnboardingFormValues>(
    field: K,
    value: CollectionOnboardingFormValues[K],
  ) => void;
}

const INPUT_CLASS =
  'h-11 w-full rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 text-sm text-[#101828] placeholder:text-[#98A2B3] transition-colors focus:border-[#FACC15] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FACC15]/25';

export function ProfessionalDetailsSection({
  values,
  errors,
  isComplete,
  onChange,
}: ProfessionalDetailsSectionProps) {
  return (
    <FormSection
      step={2}
      title="Professional & Clinical Details"
      description="Your phlebotomy experience, medical qualifications, and clinical credentials."
      Icon={Briefcase}
      isComplete={isComplete}
    >
      <div className="space-y-4">
        {/* Row 1: Designation, Specialization, Total Experience (Years) */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div>
            <label
              htmlFor="cp-designation"
              className="mb-1.5 block text-xs font-semibold text-[#344054]"
            >
              Designation <span className="text-[#DC2626]">*</span>
            </label>
            <select
              id="cp-designation"
              name="designation"
              value={values.designation}
              onChange={(e) => {
                onChange('designation', e.target.value);
                if (e.target.value !== 'Other') {
                  onChange('customDesignation', '');
                }
              }}
              aria-invalid={Boolean(errors.designation)}
              className={INPUT_CLASS}
            >
              <option value="">Select designation</option>
              {COLLECTION_DESIGNATIONS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            {errors.designation ? (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.designation}</p>
            ) : null}

            {values.designation === 'Other' ? (
              <div className="mt-2.5">
                <label
                  htmlFor="cp-customDesignation"
                  className="mb-1 block text-xs font-semibold text-[#344054]"
                >
                  Specify Designation <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="cp-customDesignation"
                  name="customDesignation"
                  type="text"
                  placeholder="Enter your clinical role"
                  value={values.customDesignation}
                  onChange={(e) => onChange('customDesignation', e.target.value)}
                  aria-invalid={Boolean(errors.customDesignation)}
                  className={INPUT_CLASS}
                />
                {errors.customDesignation ? (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">
                    {errors.customDesignation}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="cp-specialization"
              className="mb-1.5 block text-xs font-semibold text-[#344054]"
            >
              Specialization <span className="font-normal text-[#667085]">(Optional)</span>
            </label>
            <input
              id="cp-specialization"
              name="specialization"
              type="text"
              placeholder="e.g. Pediatric, Geriatric, Routine"
              value={values.specialization}
              onChange={(e) => onChange('specialization', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="md:col-span-2 lg:col-span-1">
            <label
              htmlFor="cp-totalExperienceYears"
              className="mb-1.5 block text-xs font-semibold text-[#344054]"
            >
              Total Experience (Years) <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="cp-totalExperienceYears"
              name="totalExperienceYears"
              type="number"
              min={0}
              max={60}
              step="0.5"
              placeholder="Enter years of experience"
              value={values.totalExperienceYears}
              onChange={(e) => onChange('totalExperienceYears', e.target.value)}
              aria-invalid={Boolean(errors.totalExperienceYears)}
              className={INPUT_CLASS}
            />
            {errors.totalExperienceYears ? (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">
                {errors.totalExperienceYears}
              </p>
            ) : (
              <p className="mt-1 text-[11px] text-[#667085]">Enter 0 if you are a fresher.</p>
            )}
          </div>
        </div>

        {/* Row 2: Educational Qualification, Certification (if any), Professional License / Reg Number */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div>
            <label
              htmlFor="cp-educationalQualification"
              className="mb-1.5 block text-xs font-semibold text-[#344054]"
            >
              Educational Qualification <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="cp-educationalQualification"
              name="educationalQualification"
              type="text"
              placeholder="e.g. DMLT / B.Sc MLT / Certificate"
              value={values.educationalQualification}
              onChange={(e) => onChange('educationalQualification', e.target.value)}
              aria-invalid={Boolean(errors.educationalQualification)}
              className={INPUT_CLASS}
            />
            {errors.educationalQualification ? (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">
                {errors.educationalQualification}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="cp-certification"
              className="mb-1.5 block text-xs font-semibold text-[#344054]"
            >
              Certification (if any) <span className="font-normal text-[#667085]">(Optional)</span>
            </label>
            <input
              id="cp-certification"
              name="certification"
              type="text"
              placeholder="Enter certification details"
              value={values.certification}
              onChange={(e) => onChange('certification', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="md:col-span-2 lg:col-span-1">
            <label
              htmlFor="cp-professionalRegNumber"
              className="mb-1.5 block text-xs font-semibold text-[#344054]"
            >
              Professional License / Reg Number{' '}
              <span className="font-normal text-[#667085]">(Optional)</span>
            </label>
            <input
              id="cp-professionalRegNumber"
              name="professionalRegNumber"
              type="text"
              placeholder="Registration or State Para-Medical No."
              value={values.professionalRegNumber}
              onChange={(e) => onChange('professionalRegNumber', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>
      </div>
    </FormSection>
  );
}
