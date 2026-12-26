import { useState } from 'react';
import { Check, Languages, Plus, X } from 'lucide-react';
import {
  COLLECTION_LANGUAGE_OPTIONS,
  REGIONAL_LANGUAGE_SUGGESTIONS,
  VEHICLE_LICENSE_OPTIONS,
  requiresDrivingLicense,
  type VehicleLicenseStatus,
} from '@pathline/validation';
import { FormSection } from './FormSection';
import { DeclarationSection } from './DeclarationSection';
import type { CollectionOnboardingFormValues } from './types';

interface AdditionalInformationSectionProps {
  values: CollectionOnboardingFormValues;
  errors: Record<string, string>;
  isComplete: boolean;
  onChange: <K extends keyof CollectionOnboardingFormValues>(
    field: K,
    value: CollectionOnboardingFormValues[K],
  ) => void;
  onVehicleLicenseChange: (nextStatus: VehicleLicenseStatus | '') => void;
}

export function AdditionalInformationSection({
  values,
  errors,
  isComplete,
  onChange,
  onVehicleLicenseChange,
}: AdditionalInformationSectionProps) {
  const [customRegionalInput, setCustomRegionalInput] = useState('');

  const licenseRequired = requiresDrivingLicense(values.vehicleLicenseStatus);
  const licenseDisabled = values.vehicleLicenseStatus === 'NO_VEHICLE_OR_LICENSE';

  const toggleLanguage = (lang: 'English' | 'Hindi' | 'Regional') => {
    const exists = values.languagesKnown.includes(lang);
    const next = exists
      ? values.languagesKnown.filter((l) => l !== lang)
      : [...values.languagesKnown, lang];
    onChange('languagesKnown', next);
    if (lang === 'Regional' && exists) {
      onChange('regionalLanguages', []);
    }
  };

  const toggleRegionalLanguage = (lang: string) => {
    const exists = values.regionalLanguages.includes(lang);
    const next = exists
      ? values.regionalLanguages.filter((l) => l !== lang)
      : [...values.regionalLanguages, lang];
    onChange('regionalLanguages', next);
  };

  const addCustomRegional = () => {
    const trimmed = customRegionalInput.trim();
    if (trimmed.length < 2) return;
    if (!values.regionalLanguages.some((l) => l.toLowerCase() === trimmed.toLowerCase())) {
      onChange('regionalLanguages', [...values.regionalLanguages, trimmed]);
    }
    setCustomRegionalInput('');
  };

  return (
    <FormSection
      step={5}
      title="Additional Information & Declaration"
      description="Conveyance license, communication languages and formal clinical code of conduct."
      Icon={Languages}
      isComplete={isComplete}
    >
      <div className="space-y-6">
        {/* Languages Known + Conveyance / License Row */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div id="cp-languagesKnown" tabIndex={-1} className="lg:col-span-4 focus:outline-none">
            <span className="mb-2 block text-xs font-semibold text-[#344054]">
              Languages Known <span className="text-[#DC2626]">*</span>
            </span>
            <div className="flex flex-wrap gap-2.5">
              {COLLECTION_LANGUAGE_OPTIONS.map((lang) => {
                const checked = values.languagesKnown.includes(lang);
                return (
                  <button
                    key={lang}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => toggleLanguage(lang)}
                    className={`inline-flex h-10 items-center gap-2 rounded-[10px] border px-3.5 text-xs font-bold transition-colors ${
                      checked
                        ? 'border-[#FDEC00] bg-[#FFF4CC] text-[#101828]'
                        : 'border-[#E5E7EB] bg-[#F8FAFC] text-[#475467] hover:border-[#FDEC00]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-4 w-4 items-center justify-center rounded-[4px] border ${
                        checked
                          ? 'border-[#FDEC00] bg-[#FDEC00] text-[#101828]'
                          : 'border-[#D0D5DD] bg-white'
                      }`}
                    >
                      {checked ? <Check className="h-3 w-3 stroke-[3]" /> : null}
                    </span>
                    <span>{lang}</span>
                  </button>
                );
              })}
            </div>
            {errors.languagesKnown ? (
              <p className="mt-1.5 text-xs font-medium text-[#DC2626]">{errors.languagesKnown}</p>
            ) : null}
          </div>

          <div className="lg:col-span-4">
            <label
              htmlFor="cp-vehicleLicenseStatus"
              className="mb-1.5 block text-xs font-semibold text-[#344054]"
            >
              Two/Four Wheeler &amp; Valid Driving License?{' '}
              <span className="text-[#DC2626]">*</span>
            </label>
            <select
              id="cp-vehicleLicenseStatus"
              name="vehicleLicenseStatus"
              value={values.vehicleLicenseStatus}
              onChange={(e) =>
                onVehicleLicenseChange(e.target.value as VehicleLicenseStatus | '')
              }
              aria-invalid={Boolean(errors.vehicleLicenseStatus)}
              className="h-11 w-full rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 text-sm text-[#101828] transition-colors focus:border-[#FDEC00] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FDEC00]/25"
            >
              <option value="">Select vehicle &amp; license status</option>
              {VEHICLE_LICENSE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {errors.vehicleLicenseStatus ? (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">
                {errors.vehicleLicenseStatus}
              </p>
            ) : null}
          </div>

          <div className="lg:col-span-4">
            <label
              htmlFor="cp-drivingLicenseNumber"
              className="mb-1.5 block text-xs font-semibold text-[#344054]"
            >
              Driving License Number{' '}
              {licenseRequired ? (
                <span className="text-[#DC2626]">*</span>
              ) : (
                <span className="font-normal text-[#667085]">(Not required)</span>
              )}
            </label>
            <input
              id="cp-drivingLicenseNumber"
              name="drivingLicenseNumber"
              type="text"
              disabled={licenseDisabled}
              placeholder={
                licenseDisabled
                  ? 'Not applicable without valid license'
                  : 'Enter Driving License Number'
              }
              value={values.drivingLicenseNumber}
              onChange={(e) => onChange('drivingLicenseNumber', e.target.value.toUpperCase())}
              aria-invalid={Boolean(errors.drivingLicenseNumber)}
              className={`h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3.5 text-sm text-[#101828] placeholder:text-[#98A2B3] transition-colors focus:border-[#FDEC00] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FDEC00]/25 ${
                licenseDisabled ? 'cursor-not-allowed bg-[#F2F4F7] text-[#667085]' : 'bg-[#F8FAFC]'
              }`}
            />
            {errors.drivingLicenseNumber ? (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">
                {errors.drivingLicenseNumber}
              </p>
            ) : licenseRequired ? (
              <p className="mt-1 text-[11px] text-[#667085]">
                Also requires Driving License document upload in Section 4.
              </p>
            ) : null}
          </div>
        </div>

        {/* Conditional Regional Languages Picker */}
        {values.languagesKnown.includes('Regional') ? (
          <div
            id="cp-regionalLanguages"
            tabIndex={-1}
            className="rounded-[14px] border border-[#E7DCC1] bg-[#FFFCF2] p-4 focus:outline-none"
          >
            <p className="text-xs font-bold text-[#101828]">
              Select or Specify Regional Languages <span className="text-[#DC2626]">*</span>
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {REGIONAL_LANGUAGE_SUGGESTIONS.map((rl) => {
                const selected = values.regionalLanguages.includes(rl);
                return (
                  <button
                    key={rl}
                    type="button"
                    onClick={() => toggleRegionalLanguage(rl)}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                      selected
                        ? 'border-[#FDEC00] bg-[#FFF4CC] text-[#101828]'
                        : 'border-[#E5E7EB] bg-white text-[#475467] hover:border-[#FDEC00]'
                    }`}
                  >
                    {rl}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex max-w-sm gap-2">
              <input
                type="text"
                placeholder="Add another regional language"
                value={customRegionalInput}
                onChange={(e) => setCustomRegionalInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomRegional();
                  }
                }}
                className="h-9 flex-1 rounded-[8px] border border-[#E5E7EB] bg-white px-3 text-xs text-[#101828] focus:border-[#FDEC00] focus:outline-none"
              />
              <button
                type="button"
                onClick={addCustomRegional}
                className="inline-flex h-9 items-center gap-1 rounded-[8px] bg-[#FFF4CC] px-3 text-xs font-bold text-[#101828] hover:bg-[#FDEC00]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>

            {values.regionalLanguages.length > 0 ? (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {values.regionalLanguages.map((lang) => (
                  <span
                    key={lang}
                    className="inline-flex items-center gap-1 rounded-full bg-[#FDEC00]/25 px-2.5 py-0.5 text-[11px] font-bold text-[#9A6B12]"
                  >
                    <span>{lang}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${lang}`}
                      onClick={() => toggleRegionalLanguage(lang)}
                      className="rounded-full p-0.5 hover:bg-[#FDEC00]/40"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            ) : null}

            {errors.regionalLanguages ? (
              <p className="mt-2 text-xs font-medium text-[#DC2626]">{errors.regionalLanguages}</p>
            ) : null}
          </div>
        ) : null}

        <DeclarationSection
          declarationAccepted={values.declarationAccepted}
          termsAccepted={values.termsAccepted}
          declarationError={errors.declarationAccepted}
          termsError={errors.termsAccepted}
          onDeclarationChange={(checked) => onChange('declarationAccepted', checked)}
          onTermsChange={(checked) => onChange('termsAccepted', checked)}
        />
      </div>
    </FormSection>
  );
}
