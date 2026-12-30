import { useMemo, useState } from 'react';
import { Eye, EyeOff, Loader2, MapPin, ShieldAlert, User } from 'lucide-react';
import { evaluateDateOfBirth, normalizeIndianPhone, COLLECTION_GENDERS } from '@pathline/validation';
import { INDIA_STATE_CITY_MAP } from '../../../config/indiaLocations';
import { collectionOnboardingService } from '../../../services/collectionOnboardingService';
import { FormSection } from './FormSection';
import type { CollectionOnboardingFormValues } from './types';

interface PersonalDetailsSectionProps {
  values: CollectionOnboardingFormValues;
  errors: Record<string, string>;
  isComplete: boolean;
  onChange: <K extends keyof CollectionOnboardingFormValues>(
    field: K,
    value: CollectionOnboardingFormValues[K],
  ) => void;
  onPatch: (patch: Partial<CollectionOnboardingFormValues>) => void;
  onFieldConflict: (field: 'email' | 'phone', message: string | null) => void;
}

const INPUT_CLASS =
  'h-11 w-full rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 text-sm text-[#101828] placeholder:text-[#98A2B3] transition-colors focus:border-[#FDEC00] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FDEC00]/25';

function computeAdultMaxDate(): string {
  const now = new Date();
  now.setFullYear(now.getFullYear() - 18);
  return now.toISOString().slice(0, 10);
}

export function PersonalDetailsSection({
  values,
  errors,
  isComplete,
  onChange,
  onPatch,
  onFieldConflict,
}: PersonalDetailsSectionProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [lookingUpPin, setLookingUpPin] = useState(false);
  const [pinSuggestionNote, setPinSuggestionNote] = useState<string | null>(null);
  const [checkingContact, setCheckingContact] = useState<'email' | 'phone' | null>(null);

  const statesList = useMemo(() => Object.keys(INDIA_STATE_CITY_MAP), []);
  const maxAdultDob = useMemo(() => computeAdultMaxDate(), []);
  const dobCheck = useMemo(
    () => (values.dateOfBirth ? evaluateDateOfBirth(values.dateOfBirth) : null),
    [values.dateOfBirth],
  );

  const handleCheckEmail = async () => {
    const email = values.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
    setCheckingContact('email');
    try {
      const res = await collectionOnboardingService.checkAvailability({ email });
      if (res.emailAvailable === false) {
        onFieldConflict(
          'email',
          'An application or account already exists for this email. Use Track Application or Technician Portal Sign In.',
        );
      } else {
        onFieldConflict('email', null);
      }
    } catch {
      // Non-blocking fallback: final submit performs authoritative backend validation
    } finally {
      setCheckingContact((cur) => (cur === 'email' ? null : cur));
    }
  };

  const handleCheckPhone = async () => {
    const normalized = normalizeIndianPhone(values.phone);
    if (!/^[6-9]\d{9}$/.test(normalized)) return;
    if (normalized !== values.phone) {
      onChange('phone', normalized);
    }
    setCheckingContact('phone');
    try {
      const res = await collectionOnboardingService.checkAvailability({ phone: normalized });
      if (res.phoneAvailable === false) {
        onFieldConflict(
          'phone',
          'An application or account already exists for this mobile number.',
        );
      } else {
        onFieldConflict('phone', null);
      }
    } catch {
      // Non-blocking fallback
    } finally {
      setCheckingContact((cur) => (cur === 'phone' ? null : cur));
    }
  };

  const handlePincodeChange = async (rawPin: string) => {
    const cleaned = rawPin.replace(/\D/g, '').slice(0, 6);
    onChange('residentialPincode', cleaned);
    setPinSuggestionNote(null);

    if (/^[1-9]\d{5}$/.test(cleaned)) {
      setLookingUpPin(true);
      try {
        const res = await collectionOnboardingService.lookupPincode(cleaned);
        const suggestedCity = res.city?.name?.trim();
        const suggestedState = res.city?.state?.trim();
        if (res.serviceable && suggestedCity && suggestedState) {
          onPatch({
            city: values.city.trim() ? values.city : suggestedCity,
            state: values.state || suggestedState,
          });
          setPinSuggestionNote(`Matched ${suggestedCity}, ${suggestedState} (editable)`);
        }
      } catch {
        // Manual entry remains uninterrupted
      } finally {
        setLookingUpPin(false);
      }
    }
  };

  return (
    <FormSection
      step={1}
      title="Personal Details"
      description="Enter your official name, contact details, and residential address."
      Icon={User}
      isComplete={isComplete}
    >
      <div className="space-y-4">
        {/* Row 1: Full Name, Mobile Number, Email Address */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="cp-fullName" className="mb-1.5 block text-xs font-semibold text-[#344054]">
              Full Name <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="cp-fullName"
              name="applicantFullName"
              type="text"
              autoComplete="name"
              placeholder="e.g. Ramesh Kumar"
              value={values.fullName}
              onChange={(e) => onChange('fullName', e.target.value)}
              aria-invalid={Boolean(errors.fullName)}
              className={INPUT_CLASS}
            />
            {errors.fullName ? (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.fullName}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="cp-phone" className="mb-1.5 block text-xs font-semibold text-[#344054]">
              Mobile Number <span className="text-[#DC2626]">*</span>
            </label>
            <div className="relative flex items-center">
              <span className="inline-flex h-11 items-center rounded-l-[10px] border border-r-0 border-[#E5E7EB] bg-[#F2F4F7] px-3 text-xs font-bold text-[#344054]">
                +91
              </span>
              <input
                id="cp-phone"
                name="applicantPhone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={13}
                placeholder="e.g. 8174845402"
                value={values.phone}
                onChange={(e) => onChange('phone', e.target.value.replace(/[^\d+\s-]/g, ''))}
                onBlur={() => void handleCheckPhone()}
                aria-invalid={Boolean(errors.phone)}
                className="h-11 w-full rounded-r-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 pr-9 text-sm text-[#101828] placeholder:text-[#98A2B3] transition-colors focus:border-[#FDEC00] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FDEC00]/25"
              />
              {checkingContact === 'phone' ? (
                <Loader2 className="absolute right-3 h-4 w-4 animate-spin text-[#9A6B12]" />
              ) : null}
            </div>
            {errors.phone ? (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.phone}</p>
            ) : null}
          </div>

          <div className="md:col-span-2 lg:col-span-1">
            <label htmlFor="cp-email" className="mb-1.5 block text-xs font-semibold text-[#344054]">
              Email Address <span className="text-[#DC2626]">*</span>
            </label>
            <div className="relative">
              <input
                id="cp-email"
                name="applicantEmail"
                type="email"
                autoComplete="off"
                placeholder="Enter your email address"
                value={values.email}
                onChange={(e) => onChange('email', e.target.value)}
                onBlur={() => void handleCheckEmail()}
                aria-invalid={Boolean(errors.email)}
                className={`${INPUT_CLASS} pr-9`}
              />
              {checkingContact === 'email' ? (
                <Loader2 className="absolute right-3 top-3.5 h-4 w-4 animate-spin text-[#9A6B12]" />
              ) : null}
            </div>
            {errors.email ? (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.email}</p>
            ) : null}
          </div>
        </div>

        {/* Row 2: Portal Login Password, Date of Birth, Age, Gender */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <label htmlFor="cp-password" className="mb-1.5 block text-xs font-semibold text-[#344054]">
              Portal Login Password <span className="text-[#DC2626]">*</span>
            </label>
            <div className="relative">
              <input
                id="cp-password"
                name="portalNewPassword"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Create your password"
                value={values.password}
                onChange={(e) => onChange('password', e.target.value)}
                aria-invalid={Boolean(errors.password)}
                aria-describedby="cp-password-help"
                className={`${INPUT_CLASS} pr-10`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-md text-[#667085] hover:bg-[#F2F4F7] hover:text-[#101828]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p id="cp-password-help" className="mt-1 text-[11px] leading-snug text-[#667085]">
              Password used to log in to your Technician Portal once approved. Minimum 8 characters.
            </p>
            {errors.password ? (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.password}</p>
            ) : null}
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="cp-dateOfBirth" className="mb-1.5 block text-xs font-semibold text-[#344054]">
              Date of Birth <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="cp-dateOfBirth"
              name="dateOfBirth"
              type="date"
              max={maxAdultDob}
              min="1940-01-01"
              value={values.dateOfBirth}
              onChange={(e) => onChange('dateOfBirth', e.target.value)}
              aria-invalid={Boolean(errors.dateOfBirth)}
              className={INPUT_CLASS}
            />
            {errors.dateOfBirth ? (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.dateOfBirth}</p>
            ) : dobCheck && !dobCheck.valid ? (
              <p className="mt-1 flex items-center gap-1 text-xs font-medium text-[#DC2626]">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                <span>{dobCheck.reason}</span>
              </p>
            ) : (
              <p className="mt-1 text-[11px] text-[#667085]">
                Minimum age 18 years required.
              </p>
            )}
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="cp-age" className="mb-1.5 block text-xs font-semibold text-[#344054]">
              Age
            </label>
            <input
              id="cp-age"
              name="age"
              type="text"
              readOnly
              value={
                dobCheck?.ageYears !== undefined && dobCheck.ageYears >= 0
                  ? `${dobCheck.ageYears} yrs`
                  : ''
              }
              placeholder="Auto"
              className={`${INPUT_CLASS} cursor-not-allowed bg-[#F2F4F7] font-semibold text-[#101828]`}
            />
            <p className="mt-1 text-[11px] text-[#667085]">Calculated from DOB</p>
          </div>

          <div className="md:col-span-2 lg:col-span-3">
            <label htmlFor="cp-gender" className="mb-1.5 block text-xs font-semibold text-[#344054]">
              Gender <span className="text-[#667085] font-normal">(Optional)</span>
            </label>
            <select
              id="cp-gender"
              name="gender"
              value={values.gender}
              onChange={(e) =>
                onChange('gender', e.target.value as CollectionOnboardingFormValues['gender'])
              }
              className={INPUT_CLASS}
            >
              <option value="">Select gender</option>
              {COLLECTION_GENDERS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Row 3: Residential Address (~50%), City, State, PIN Code */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12">
          <div className="md:col-span-2 lg:col-span-6">
            <label
              htmlFor="cp-residentialAddress"
              className="mb-1.5 block text-xs font-semibold text-[#344054]"
            >
              Current Residential Address <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="cp-residentialAddress"
              name="residentialAddress"
              type="text"
              autoComplete="street-address"
              placeholder="House / Flat No, Street, Landmark"
              value={values.residentialAddress}
              onChange={(e) => onChange('residentialAddress', e.target.value)}
              aria-invalid={Boolean(errors.residentialAddress)}
              className={INPUT_CLASS}
            />
            {errors.residentialAddress ? (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">
                {errors.residentialAddress}
              </p>
            ) : null}
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="cp-city" className="mb-1.5 block text-xs font-semibold text-[#344054]">
              City <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="cp-city"
              name="residentialCity"
              type="text"
              autoComplete="address-level2"
              placeholder="Enter city"
              value={values.city}
              onChange={(e) => onChange('city', e.target.value)}
              aria-invalid={Boolean(errors.city)}
              className={INPUT_CLASS}
            />
            {errors.city ? (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.city}</p>
            ) : null}
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="cp-state" className="mb-1.5 block text-xs font-semibold text-[#344054]">
              State <span className="text-[#DC2626]">*</span>
            </label>
            <select
              id="cp-state"
              name="residentialState"
              value={values.state}
              onChange={(e) => onChange('state', e.target.value)}
              aria-invalid={Boolean(errors.state)}
              className={INPUT_CLASS}
            >
              <option value="">Select state</option>
              {statesList.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            {errors.state ? (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.state}</p>
            ) : null}
          </div>

          <div className="md:col-span-2 lg:col-span-2">
            <label
              htmlFor="cp-residentialPincode"
              className="mb-1.5 block text-xs font-semibold text-[#344054]"
            >
              PIN Code <span className="text-[#DC2626]">*</span>
            </label>
            <div className="relative">
              <input
                id="cp-residentialPincode"
                name="residentialPincode"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="6-digit PIN"
                value={values.residentialPincode}
                onChange={(e) => void handlePincodeChange(e.target.value)}
                aria-invalid={Boolean(errors.residentialPincode)}
                className={`${INPUT_CLASS} pr-8`}
              />
              {lookingUpPin ? (
                <Loader2 className="absolute right-2.5 top-3.5 h-4 w-4 animate-spin text-[#9A6B12]" />
              ) : null}
            </div>
            {errors.residentialPincode ? (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">
                {errors.residentialPincode}
              </p>
            ) : pinSuggestionNote ? (
              <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-[#15803D]">
                <MapPin className="h-3 w-3 shrink-0" />
                <span>{pinSuggestionNote}</span>
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </FormSection>
  );
}
