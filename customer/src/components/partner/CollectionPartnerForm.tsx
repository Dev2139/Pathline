import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Loader2,
  Mail,
  Phone,
  PhoneCall,
  ShieldCheck,
  TestTube2,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import { BRAND } from '../../config/brand';
import { INDIA_STATE_CITY_MAP } from '../../config/indiaLocations';
import { customerApiClient } from '../../services/marketplaceService';
import { partnerImages, supportImages } from '../../config/illustrationRegistry';

export type CollectionRole = 'PHLEBOTOMIST' | 'SPECIMEN_TRANSPORTATION';

const QUALIFICATIONS = [
  'DMLT',
  'BMLT',
  'Recognized Phlebotomy Certification',
  'Relevant Nursing Qualification',
  'Other Recognized Healthcare Qualification',
];

const EXPERIENCE_OPTIONS = [
  'Fresher',
  'Less than 1 year',
  '1–3 years',
  '3–5 years',
  'More than 5 years',
];

const TRANSPORT_MODES = ['Two-Wheeler', 'Four-Wheeler', 'Other Approved Transportation Mode'];

const AVAILABILITY_OPTIONS = [
  'Full-Day Availability',
  'Morning Availability',
  'Evening Availability',
  'Part-Time Availability',
  'Flexible Availability',
];

const ENQUIRY_TOPICS = [
  'Eligibility Requirements',
  'Earnings and Payments',
  'Document Verification',
  'Application Status',
  'Training and Onboarding',
  'Service Area Availability',
  'Other',
];

interface SubmissionConfirmation {
  applicationCode: string;
  applicantName: string;
  roleLabel: string;
  submittedAt: string;
}

export function CollectionPartnerForm({
  selectedRole,
  onRoleChange,
}: {
  selectedRole: CollectionRole;
  onRoleChange: (role: CollectionRole) => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');

  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [customCity, setCustomCity] = useState('');
  const [primaryPincode, setPrimaryPincode] = useState('');
  const [servicePincodes, setServicePincodes] = useState('');

  // Phlebotomist-specific
  const [qualification, setQualification] = useState('');
  const [otherQualification, setOtherQualification] = useState('');
  const [collectionExperience, setCollectionExperience] = useState('');
  const [currentOrganization, setCurrentOrganization] = useState('');

  // Transportation-specific
  const [transportationMode, setTransportationMode] = useState('');
  const [drivingLicenceAvailable, setDrivingLicenceAvailable] = useState('yes');
  const [vehicleAvailable, setVehicleAvailable] = useState('yes');
  const [logisticsExperience, setLogisticsExperience] = useState('');

  const [availabilityPreference, setAvailabilityPreference] = useState('');
  const [additionalInformation, setAdditionalInformation] = useState('');

  const [consentAccepted, setConsentAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<SubmissionConfirmation | null>(null);

  const stateNames = useMemo(() => Object.keys(INDIA_STATE_CITY_MAP), []);
  const cityOptions = useMemo(() => (state ? INDIA_STATE_CITY_MAP[state] ?? [] : []), [state]);

  const validateStep = (targetStep: 1 | 2 | 3 | 4 | 5): string | null => {
    const resolvedCity = city === '__OTHER__' ? customCity.trim() : city.trim();
    const cleanedPhone = phone.replace(/\D/g, '');
    const cleanedAlt = alternatePhone.replace(/\D/g, '');
    const cleanedPin = primaryPincode.replace(/\D/g, '');

    if (targetStep === 1) {
      if (!selectedRole) return 'Please select your partner role.';
    } else if (targetStep === 2) {
      if (fullName.trim().length < 2) return 'Please enter your full name.';
      if (!/^[6-9]\d{9}$/.test(cleanedPhone)) return 'Enter a valid 10-digit Indian mobile number.';
      if (cleanedAlt && !/^[6-9]\d{9}$/.test(cleanedAlt)) {
        return 'Alternate mobile number must be 10 digits.';
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return 'Please enter a valid email address.';
      }
    } else if (targetStep === 3) {
      if (!state || !resolvedCity || !/^[1-9][0-9]{5}$/.test(cleanedPin)) {
        return 'Please select state, city, and enter a valid 6-digit primary PIN code.';
      }
    } else if (targetStep === 4) {
      if (selectedRole === 'PHLEBOTOMIST') {
        if (!qualification) return 'Please select your highest relevant qualification.';
        if (qualification.startsWith('Other') && otherQualification.trim().length < 2) {
          return 'Please specify your healthcare qualification.';
        }
        if (!collectionExperience) return 'Please select your sample collection experience.';
      } else if (!transportationMode) {
        return 'Please select your transportation mode.';
      }
    } else if (targetStep === 5) {
      if (!consentAccepted || !privacyAccepted) {
        return 'Please accept the required eligibility declaration and Privacy Policy.';
      }
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep(step);
    if (err) {
      setErrorMsg(err);
      return;
    }
    setErrorMsg(null);
    setStep((prev) => (prev < 5 ? ((prev + 1) as 1 | 2 | 3 | 4 | 5) : prev));
  };

  const handlePrev = () => {
    setErrorMsg(null);
    setStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4 | 5) : prev));
  };

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);

    for (const s of [1, 2, 3, 4, 5] as const) {
      const err = validateStep(s);
      if (err) {
        setStep(s);
        setErrorMsg(err);
        return;
      }
    }

    const resolvedCity = city === '__OTHER__' ? customCity.trim() : city.trim();
    const cleanedPhone = phone.replace(/\D/g, '');
    const cleanedAlt = alternatePhone.replace(/\D/g, '');
    const cleanedPin = primaryPincode.replace(/\D/g, '');
    const extraPins = servicePincodes
      .split(',')
      .map((p) => p.trim())
      .filter((p) => /^[1-9][0-9]{5}$/.test(p));
    const allPincodes = Array.from(new Set([cleanedPin, ...extraPins]));

    const roleLabel =
      selectedRole === 'PHLEBOTOMIST'
        ? 'Qualified Phlebotomist / Sample Collection Professional'
        : 'Specimen Transportation Partner';

    setSubmitting(true);
    try {
      const res = await customerApiClient.post<{
        applicationCode: string;
        applicantName: string;
        createdAt?: string;
      }>('/customer/partner-applications', {
        partnerType: 'COLLECTION_PARTNER',
        applyingRole: selectedRole,
        applicantName: fullName.trim(),
        phone: cleanedPhone,
        alternatePhone: cleanedAlt || undefined,
        email: email.trim(),
        state,
        city: resolvedCity,
        primaryPincode: cleanedPin,
        pincodes: allPincodes,
        roleOrBranches:
          selectedRole === 'PHLEBOTOMIST'
            ? `${qualification} (${collectionExperience})`
            : `Specimen Transport (${transportationMode})`,
        qualification: selectedRole === 'PHLEBOTOMIST' ? qualification : undefined,
        otherQualification:
          selectedRole === 'PHLEBOTOMIST' && qualification.startsWith('Other')
            ? otherQualification.trim()
            : undefined,
        collectionExperience: selectedRole === 'PHLEBOTOMIST' ? collectionExperience : undefined,
        currentOrganization:
          selectedRole === 'PHLEBOTOMIST' && currentOrganization.trim()
            ? currentOrganization.trim()
            : undefined,
        transportationMode:
          selectedRole === 'SPECIMEN_TRANSPORTATION' ? transportationMode : undefined,
        drivingLicenceAvailable:
          selectedRole === 'SPECIMEN_TRANSPORTATION' ? drivingLicenceAvailable === 'yes' : undefined,
        vehicleAvailable:
          selectedRole === 'SPECIMEN_TRANSPORTATION' ? vehicleAvailable === 'yes' : undefined,
        logisticsExperience:
          selectedRole === 'SPECIMEN_TRANSPORTATION' && logisticsExperience
            ? logisticsExperience
            : undefined,
        availabilityPreference: availabilityPreference || undefined,
        additionalInformation: additionalInformation.trim() || undefined,
        consentAccepted,
        privacyPolicyAccepted: privacyAccepted,
        marketingConsent,
      });

      setConfirmation({
        applicationCode: res.applicationCode,
        applicantName: res.applicantName ?? fullName.trim(),
        roleLabel,
        submittedAt: res.createdAt
          ? new Date(res.createdAt).toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })
          : new Date().toLocaleDateString('en-IN'),
      });
      toast.success(`Application ${res.applicationCode} submitted`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to submit application';
      setErrorMsg(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="collection-partner-application"
      className="scroll-mt-24 border-t border-[#E5E7EB] bg-[#FFF9E7] py-7 sm:py-8"
    >
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
        <div className="max-w-2xl">
          <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
            Ready to Start Your Journey with Pathline?
          </h2>
          <p className="mt-2 text-[15px] text-[#667085]">
            Tell us about yourself and your preferred partner role. Our team will review your
            application and guide you through the next steps.
          </p>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-7 lg:grid-cols-12">
          {/* Left Column */}
          <div className="flex flex-col justify-between rounded-[20px] border border-[#E5E7EB] bg-white p-6 sm:p-7 lg:col-span-4">
            <div>
              <h3 className="font-heading text-xl font-bold text-[#101828]">
                Turn Your Skills Into Meaningful Opportunities
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#344054]">
                {[
                  'Role-Based Opportunities',
                  'Structured Onboarding',
                  'Transparent Commercial Terms',
                  'Location-Based Assignments',
                  'Operational Support',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16803C]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 overflow-hidden rounded-[16px] border border-[#FEF3C7] bg-[#FFF9E7]">
                <img
                  src={partnerImages.collectionPartner}
                  alt="Healthcare professional online application"
                  loading="lazy"
                  className="h-44 w-full object-cover"
                />
              </div>
            </div>

            <div className="mt-5 border-t border-[#E5E7EB] pt-4 text-sm">
              <p className="text-[#667085]">Have questions before applying?</p>
              <a
                href="#collection-partner-contact"
                className="mt-1 inline-block font-bold text-[#101828] underline decoration-[#FACC15] decoration-2 underline-offset-4 hover:text-[#A16207]"
              >
                Talk to our partner support team →
              </a>
            </div>
          </div>

          {/* Right Column: 5-Step Wizard or Confirmation */}
          <div className="rounded-[20px] border border-[#E5E7EB] bg-white p-6 shadow-sm sm:p-7 lg:col-span-8">
            {confirmation ? (
              <div className="py-4">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#16803C]">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <h3 className="mt-4 font-heading text-2xl font-bold text-[#101828]">
                  Your Pathline Journey Starts Here!
                </h3>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#667085]">
                  Your collection partner application has been received. Our team will review your
                  information and contact you regarding the next steps.
                </p>

                <dl className="mt-5 grid grid-cols-1 gap-4 rounded-[16px] border border-[#E5E7EB] bg-[#F8FAFC] p-5 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-[#667085]">Application Reference</dt>
                    <dd className="font-heading font-bold text-[#101828]">
                      {confirmation.applicationCode}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#667085]">Applicant Name</dt>
                    <dd className="font-semibold text-[#101828]">{confirmation.applicantName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#667085]">Selected Role</dt>
                    <dd className="font-semibold text-[#101828]">{confirmation.roleLabel}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#667085]">Submitted Date &amp; Status</dt>
                    <dd className="font-semibold text-[#16803C]">
                      {confirmation.submittedAt} · Submitted
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 rounded-[14px] border border-[#E5E7EB] bg-[#FFF9E7] p-4 text-xs leading-relaxed text-[#344054]">
                  <strong className="text-[#101828]">Next Steps:</strong> Our regional team will
                  screen your operating PIN codes and contact you for document verification and role
                  orientation.
                </div>

                <div className="mt-5 flex flex-wrap gap-3">
                  <Link
                    to="/"
                    className="inline-flex h-11 items-center justify-center rounded-[10px] bg-[#FFC700] px-5 text-sm font-bold text-[#101828] hover:bg-[#EAB308]"
                  >
                    Return to Homepage
                  </Link>
                  <a
                    href="#collection-partner-contact"
                    className="inline-flex h-11 items-center justify-center rounded-[10px] border border-[#E5E7EB] bg-white px-5 text-sm font-semibold text-[#101828] hover:border-[#FFC700]"
                  >
                    Contact Partner Support
                  </a>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6" noValidate>
                {/* Stepper Header */}
                <div className="border-b border-[#E5E7EB] pb-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#667085]">
                    <span>Step {step} of 5</span>
                    <span className="text-[#A16207]">
                      {step === 1
                        ? 'Select Partner Role'
                        : step === 2
                          ? 'Personal Information'
                          : step === 3
                            ? 'Operating Location'
                            : step === 4
                              ? selectedRole === 'PHLEBOTOMIST'
                                ? 'Clinical Qualification & Availability'
                                : 'Transportation & Availability'
                              : 'Consent & Declaration'}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-5 gap-2">
                    {[
                      { num: 1 as const, label: 'Role' },
                      { num: 2 as const, label: 'Personal' },
                      { num: 3 as const, label: 'Location' },
                      { num: 4 as const, label: 'Details' },
                      { num: 5 as const, label: 'Submit' },
                    ].map((s) => {
                      const isDone = step > s.num;
                      const isActive = step === s.num;
                      return (
                        <button
                          key={s.num}
                          type="button"
                          disabled={s.num > step}
                          onClick={() => {
                            if (s.num < step) {
                              setErrorMsg(null);
                              setStep(s.num);
                            }
                          }}
                          className={`flex flex-col items-start gap-1 text-left ${
                            s.num > step ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-full rounded-full ${
                              isActive ? 'bg-[#FFC700]' : isDone ? 'bg-[#16803C]' : 'bg-[#E5E7EB]'
                            }`}
                          />
                          <span
                            className={`text-[11px] font-bold ${
                              isActive
                                ? 'text-[#101828]'
                                : isDone
                                  ? 'text-[#16803C]'
                                  : 'text-[#667085]'
                            }`}
                          >
                            {s.num}. {s.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 1: Select Partner Role */}
                {step === 1 ? (
                  <fieldset className="space-y-3">
                    <legend className="font-heading text-base font-bold text-[#101828]">
                      1. Select Your Partner Role
                    </legend>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => onRoleChange('PHLEBOTOMIST')}
                        className={`flex flex-col items-start rounded-[16px] border p-5 text-left transition-all ${
                          selectedRole === 'PHLEBOTOMIST'
                            ? 'border-[#FFC700] bg-[#FFF9E7] ring-2 ring-[#FFC700]/40'
                            : 'border-[#E5E7EB] bg-white hover:border-[#FFC700]'
                        }`}
                      >
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF2BD] text-[#A16207]">
                          <TestTube2 className="h-5 w-5" />
                        </div>
                        <span className="mt-3 font-heading text-sm font-bold text-[#101828]">
                          Qualified Phlebotomist / Sample Collection Professional
                        </span>
                        <span className="mt-1 text-xs text-[#667085]">
                          Perform authorized doorstep specimen collection (requires DMLT / BMLT /
                          recognized clinical credential).
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onRoleChange('SPECIMEN_TRANSPORTATION')}
                        className={`flex flex-col items-start rounded-[16px] border p-5 text-left transition-all ${
                          selectedRole === 'SPECIMEN_TRANSPORTATION'
                            ? 'border-[#FFC700] bg-[#FFF9E7] ring-2 ring-[#FFC700]/40'
                            : 'border-[#E5E7EB] bg-white hover:border-[#FFC700]'
                        }`}
                      >
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF2BD] text-[#A16207]">
                          <Truck className="h-5 w-5" />
                        </div>
                        <span className="mt-3 font-heading text-sm font-bold text-[#101828]">
                          Specimen Transportation Partner
                        </span>
                        <span className="mt-1 text-xs text-[#667085]">
                          Transport sealed specimen packages safely between collection points and
                          partner laboratories (non-clinical logistics role).
                        </span>
                      </button>
                    </div>
                  </fieldset>
                ) : null}

                {/* Step 2: Personal Information */}
                {step === 2 ? (
                  <fieldset className="space-y-4">
                    <legend className="font-heading text-base font-bold text-[#101828]">
                      2. Personal Information
                    </legend>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="cp-name" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Full Name <span className="text-[#DC2626]">*</span>
                        </label>
                        <input
                          id="cp-name"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Your full name"
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="cp-phone" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Mobile Number <span className="text-[#DC2626]">*</span>
                        </label>
                        <input
                          id="cp-phone"
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="10-digit mobile number"
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="cp-email" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Email Address <span className="text-[#DC2626]">*</span>
                        </label>
                        <input
                          id="cp-email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="name@example.com"
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="cp-alt" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Alternate Mobile Number <span className="font-normal text-[#667085]">(optional)</span>
                        </label>
                        <input
                          id="cp-alt"
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          value={alternatePhone}
                          onChange={(e) =>
                            setAlternatePhone(e.target.value.replace(/\D/g, '').slice(0, 10))
                          }
                          placeholder="Optional 10-digit number"
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                        />
                      </div>
                    </div>
                  </fieldset>
                ) : null}

                {/* Step 3: Operating Location */}
                {step === 3 ? (
                  <fieldset className="space-y-4">
                    <legend className="font-heading text-base font-bold text-[#101828]">
                      3. Intended Operating Location
                    </legend>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="cp-state" className="mb-1 block text-xs font-semibold text-[#344054]">
                          State <span className="text-[#DC2626]">*</span>
                        </label>
                        <select
                          id="cp-state"
                          required
                          value={state}
                          onChange={(e) => {
                            setState(e.target.value);
                            setCity('');
                          }}
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                        >
                          <option value="">Select state</option>
                          {stateNames.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="cp-city" className="mb-1 block text-xs font-semibold text-[#344054]">
                          City <span className="text-[#DC2626]">*</span>
                        </label>
                        <select
                          id="cp-city"
                          required
                          disabled={!state}
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm disabled:bg-[#F8FAFC] focus:border-[#FFC700] focus:outline-none"
                        >
                          <option value="">{state ? 'Select city' : 'Select state first'}</option>
                          {cityOptions.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                          {state ? <option value="__OTHER__">Other City</option> : null}
                        </select>
                      </div>
                      {city === '__OTHER__' ? (
                        <div className="sm:col-span-2">
                          <label htmlFor="cp-custom-city" className="mb-1 block text-xs font-semibold text-[#344054]">
                            Enter City Name <span className="text-[#DC2626]">*</span>
                          </label>
                          <input
                            id="cp-custom-city"
                            required
                            value={customCity}
                            onChange={(e) => setCustomCity(e.target.value)}
                            placeholder="Enter your city name"
                            className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                          />
                        </div>
                      ) : null}
                      <div>
                        <label htmlFor="cp-pin" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Primary Operating PIN Code <span className="text-[#DC2626]">*</span>
                        </label>
                        <input
                          id="cp-pin"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          value={primaryPincode}
                          onChange={(e) =>
                            setPrimaryPincode(e.target.value.replace(/\D/g, '').slice(0, 6))
                          }
                          placeholder="6-digit PIN code"
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="cp-pins" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Additional Service PIN Codes <span className="font-normal text-[#667085]">(optional)</span>
                        </label>
                        <input
                          id="cp-pins"
                          value={servicePincodes}
                          onChange={(e) => setServicePincodes(e.target.value)}
                          placeholder="Comma-separated 6-digit PINs"
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                        />
                      </div>
                    </div>
                  </fieldset>
                ) : null}

                {/* Step 4: Role-specific & Availability */}
                {step === 4 ? (
                  <fieldset className="space-y-4">
                    <legend className="font-heading text-base font-bold text-[#101828]">
                      4.{' '}
                      {selectedRole === 'PHLEBOTOMIST'
                        ? 'Phlebotomist Qualifications & Availability'
                        : 'Transportation Capabilities & Availability'}
                    </legend>

                    {selectedRole === 'PHLEBOTOMIST' ? (
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="cp-qual" className="mb-1 block text-xs font-semibold text-[#344054]">
                            Highest Relevant Qualification <span className="text-[#DC2626]">*</span>
                          </label>
                          <select
                            id="cp-qual"
                            required
                            value={qualification}
                            onChange={(e) => setQualification(e.target.value)}
                            className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                          >
                            <option value="">Select qualification</option>
                            {QUALIFICATIONS.map((q) => (
                              <option key={q} value={q}>
                                {q}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="cp-exp" className="mb-1 block text-xs font-semibold text-[#344054]">
                            Relevant Collection Experience <span className="text-[#DC2626]">*</span>
                          </label>
                          <select
                            id="cp-exp"
                            required
                            value={collectionExperience}
                            onChange={(e) => setCollectionExperience(e.target.value)}
                            className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                          >
                            <option value="">Select experience</option>
                            {EXPERIENCE_OPTIONS.map((exp) => (
                              <option key={exp} value={exp}>
                                {exp}
                              </option>
                            ))}
                          </select>
                        </div>
                        {qualification.startsWith('Other') ? (
                          <div className="sm:col-span-2">
                            <label htmlFor="cp-other-qual" className="mb-1 block text-xs font-semibold text-[#344054]">
                              Specify Qualification <span className="text-[#DC2626]">*</span>
                            </label>
                            <input
                              id="cp-other-qual"
                              required
                              value={otherQualification}
                              onChange={(e) => setOtherQualification(e.target.value)}
                              placeholder="Enter healthcare qualification name"
                              className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                            />
                          </div>
                        ) : null}
                        <div>
                          <label htmlFor="cp-cur-org" className="mb-1 block text-xs font-semibold text-[#344054]">
                            Current Healthcare Organization <span className="font-normal text-[#667085]">(optional)</span>
                          </label>
                          <input
                            id="cp-cur-org"
                            value={currentOrganization}
                            onChange={(e) => setCurrentOrganization(e.target.value)}
                            placeholder="Optional"
                            className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="cp-tmode" className="mb-1 block text-xs font-semibold text-[#344054]">
                            Transportation Mode <span className="text-[#DC2626]">*</span>
                          </label>
                          <select
                            id="cp-tmode"
                            required
                            value={transportationMode}
                            onChange={(e) => setTransportationMode(e.target.value)}
                            className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                          >
                            <option value="">Select transportation mode</option>
                            {TRANSPORT_MODES.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="cp-lexp" className="mb-1 block text-xs font-semibold text-[#344054]">
                            Logistics Experience <span className="font-normal text-[#667085]">(optional)</span>
                          </label>
                          <select
                            id="cp-lexp"
                            value={logisticsExperience}
                            onChange={(e) => setLogisticsExperience(e.target.value)}
                            className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                          >
                            <option value="">Select experience</option>
                            {EXPERIENCE_OPTIONS.map((exp) => (
                              <option key={exp} value={exp}>
                                {exp}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="cp-lic" className="mb-1 block text-xs font-semibold text-[#344054]">
                            Valid Driving Licence Available?
                          </label>
                          <select
                            id="cp-lic"
                            value={drivingLicenceAvailable}
                            onChange={(e) => setDrivingLicenceAvailable(e.target.value)}
                            className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                          >
                            <option value="yes">Yes</option>
                            <option value="no">No</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="cp-veh" className="mb-1 block text-xs font-semibold text-[#344054]">
                            Access to Suitable Vehicle?
                          </label>
                          <select
                            id="cp-veh"
                            value={vehicleAvailable}
                            onChange={(e) => setVehicleAvailable(e.target.value)}
                            className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                          >
                            <option value="yes">Yes</option>
                            <option value="no">No</option>
                          </select>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="cp-avail" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Preferred Working Availability <span className="font-normal text-[#667085]">(optional)</span>
                        </label>
                        <select
                          id="cp-avail"
                          value={availabilityPreference}
                          onChange={(e) => setAvailabilityPreference(e.target.value)}
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                        >
                          <option value="">Select preference</option>
                          {AVAILABILITY_OPTIONS.map((a) => (
                            <option key={a} value={a}>
                              {a}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="cp-notes" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Additional Information <span className="font-normal text-[#667085]">(optional)</span>
                        </label>
                        <input
                          id="cp-notes"
                          value={additionalInformation}
                          onChange={(e) => setAdditionalInformation(e.target.value)}
                          placeholder="Any additional notes"
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                        />
                      </div>
                    </div>
                  </fieldset>
                ) : null}

                {/* Step 5: Summary & Consent */}
                {step === 5 ? (
                  <div className="space-y-4">
                    <h4 className="font-heading text-base font-bold text-[#101828]">
                      5. Review &amp; Declaration
                    </h4>
                    <dl className="grid grid-cols-1 gap-3 rounded-[14px] border border-[#E5E7EB] bg-[#F8FAFC] p-4 text-xs sm:grid-cols-2">
                      <div>
                        <dt className="text-[#667085]">Applying Role</dt>
                        <dd className="font-semibold text-[#101828]">
                          {selectedRole === 'PHLEBOTOMIST'
                            ? 'Qualified Phlebotomist'
                            : 'Specimen Transportation Partner'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#667085]">Applicant</dt>
                        <dd className="font-semibold text-[#101828]">
                          {fullName} ({phone})
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#667085]">Operating Location</dt>
                        <dd className="font-semibold text-[#101828]">
                          {city === '__OTHER__' ? customCity : city}, {state} — {primaryPincode}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#667085]">
                          {selectedRole === 'PHLEBOTOMIST' ? 'Qualification' : 'Transport Mode'}
                        </dt>
                        <dd className="font-semibold text-[#101828]">
                          {selectedRole === 'PHLEBOTOMIST'
                            ? `${qualification} (${collectionExperience})`
                            : transportationMode}
                        </dd>
                      </div>
                    </dl>

                    <div className="space-y-3 text-xs text-[#344054]">
                      <label className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={consentAccepted}
                          onChange={(e) => setConsentAccepted(e.target.checked)}
                          className="mt-0.5 h-4 w-4 accent-[#101828]"
                        />
                        <span>
                          I confirm that the information provided is accurate to the best of my
                          knowledge and understand that my eligibility is subject to verification.{' '}
                          <span className="text-[#DC2626]">*</span>
                        </span>
                      </label>
                      <label className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={privacyAccepted}
                          onChange={(e) => setPrivacyAccepted(e.target.checked)}
                          className="mt-0.5 h-4 w-4 accent-[#101828]"
                        />
                        <span>
                          I have read the{' '}
                          <Link to="/privacy-policy" className="font-semibold text-[#101828] underline">
                            Privacy Policy
                          </Link>{' '}
                          and agree to be contacted by Pathline regarding my partner application.{' '}
                          <span className="text-[#DC2626]">*</span>
                        </span>
                      </label>
                      <label className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={marketingConsent}
                          onChange={(e) => setMarketingConsent(e.target.checked)}
                          className="mt-0.5 h-4 w-4 accent-[#101828]"
                        />
                        <span>I would like to receive relevant Pathline partner opportunity updates.</span>
                      </label>
                    </div>
                  </div>
                ) : null}

                {errorMsg ? (
                  <p className="text-xs font-semibold text-[#DC2626]" role="alert">
                    {errorMsg}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-4">
                  {step > 1 ? (
                    <button
                      type="button"
                      onClick={handlePrev}
                      className="inline-flex h-11 items-center justify-center rounded-[10px] border border-[#E5E7EB] bg-white px-5 text-sm font-semibold text-[#101828] hover:border-[#FFC700]"
                    >
                      ← Previous Step
                    </button>
                  ) : (
                    <span />
                  )}

                  {step < 5 ? (
                    <button
                      type="button"
                      onClick={handleNext}
                      className="inline-flex h-11 items-center justify-center rounded-[10px] bg-[#FFC700] px-6 text-sm font-bold text-[#101828] hover:bg-[#EAB308]"
                    >
                      Next Step →
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#FFC700] px-6 text-sm font-bold text-[#101828] hover:bg-[#EAB308] disabled:opacity-60"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Submitting Application...</span>
                        </>
                      ) : (
                        <span>Submit Partner Application</span>
                      )}
                    </button>
                  )}
                </div>

                {step === 5 ? (
                  <p className="text-[11px] leading-relaxed text-[#667085]">
                    Submitting an application does not guarantee approval, employment, assignments
                    or earnings. Activation is subject to eligibility, verification, applicable
                    agreements and operational requirements.
                  </p>
                ) : null}
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function CollectionPartnerContactSection() {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [interestedRole, setInterestedRole] = useState('Qualified Phlebotomist');
  const [topic, setTopic] = useState('Eligibility Requirements');
  const [city, setCity] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [callbackCode, setCallbackCode] = useState<string | null>(null);

  async function handleCallback(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    const cleaned = phone.replace(/\D/g, '');
    if (fullName.trim().length < 2 || city.trim().length < 2) {
      setErrorMsg('Please enter your full name and city.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleaned)) {
      setErrorMsg('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!consent) {
      setErrorMsg('Please confirm consent to be contacted.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await customerApiClient.post<{ requestCode: string }>('/customer/callbacks', {
        fullName: fullName.trim(),
        phone: cleaned,
        testOrPackage: `Collection Partner (${interestedRole}) — ${topic}`,
        state: 'India',
        city: city.trim(),
      });
      setCallbackCode(res.requestCode);
      setFullName('');
      setPhone('');
      setCity('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit callback request');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="collection-partner-contact"
      className="scroll-mt-24 border-t border-[#E5E7EB] bg-white py-7 sm:py-8"
    >
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
        <div className="max-w-2xl">
          <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
            We&apos;re Here to Help You Get Started
          </h2>
          <p className="mt-2 text-[15px] text-[#667085]">
            Have questions about qualifications, assignments, earnings, documents or onboarding?
            Connect with the Pathline partner support team.
          </p>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-7 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-[20px] border border-[#E5E7EB] bg-[#FFF9E7] p-6 sm:p-7 lg:col-span-5">
            <div className="overflow-hidden rounded-[16px] border border-[#FEF3C7] bg-white">
              <img
                src={supportImages.customerSupport}
                alt="Pathline partner support executive"
                loading="lazy"
                className="h-48 w-full object-contain"
              />
            </div>
            <div className="mt-5 space-y-3">
              {BRAND.supportPhone ? (
                <div className="rounded-[14px] border border-[#E5E7EB] bg-white p-4">
                  <p className="text-xs font-semibold text-[#667085]">Partner Support Helpline</p>
                  <p className="mt-0.5 font-heading text-base font-bold text-[#101828]">
                    {BRAND.supportPhone}
                  </p>
                  <a
                    href={`tel:${BRAND.supportPhone.replace(/\s+/g, '')}`}
                    className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-[#A16207] hover:text-[#101828]"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Call Partner Support</span>
                  </a>
                </div>
              ) : null}
              {BRAND.supportEmail ? (
                <div className="rounded-[14px] border border-[#E5E7EB] bg-white p-4">
                  <p className="text-xs font-semibold text-[#667085]">Partner Support Email</p>
                  <p className="mt-0.5 font-heading text-base font-bold text-[#101828]">
                    {BRAND.supportEmail}
                  </p>
                  <a
                    href={`mailto:${BRAND.supportEmail}?subject=Collection%20Partner%20Enquiry`}
                    className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-[#A16207] hover:text-[#101828]"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Send an Email</span>
                  </a>
                </div>
              ) : null}
            </div>
          </div>

          <div className="rounded-[20px] border border-[#E5E7EB] bg-white p-6 shadow-sm sm:p-7 lg:col-span-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-heading text-xl font-bold text-[#101828]">Request a Callback</h3>
                <p className="mt-1 text-sm text-[#667085]">
                  Our partner support team will review your query and contact you.
                </p>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#A16207]">
                <PhoneCall className="h-5 w-5" />
              </div>
            </div>

            {callbackCode ? (
              <div className="mt-5 rounded-[14px] border border-[#BBF7D0] bg-[#F0FDF4] p-5 text-sm">
                <p className="flex items-center gap-2 font-bold text-[#16803C]">
                  <ShieldCheck className="h-5 w-5" />
                  Callback Request Saved ({callbackCode})
                </p>
                <p className="mt-1 text-xs text-[#344054]">
                  Thank you. Our regional support team will reach out to you.
                </p>
                <button
                  type="button"
                  onClick={() => setCallbackCode(null)}
                  className="mt-3 text-xs font-bold text-[#101828] underline"
                >
                  Submit another enquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleCallback} className="mt-5 space-y-4" noValidate>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="cpc-name" className="mb-1 block text-xs font-semibold text-[#344054]">
                      Full Name <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="cpc-name"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="cpc-phone" className="mb-1 block text-xs font-semibold text-[#344054]">
                      Mobile Number <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="cpc-phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="10-digit mobile number"
                      className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="cpc-role" className="mb-1 block text-xs font-semibold text-[#344054]">
                      Interested Partner Role
                    </label>
                    <select
                      id="cpc-role"
                      value={interestedRole}
                      onChange={(e) => setInterestedRole(e.target.value)}
                      className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                    >
                      <option value="Qualified Phlebotomist">Qualified Phlebotomist</option>
                      <option value="Specimen Transportation Partner">
                        Specimen Transportation Partner
                      </option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="cpc-topic" className="mb-1 block text-xs font-semibold text-[#344054]">
                      Enquiry Topic
                    </label>
                    <select
                      id="cpc-topic"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                    >
                      {ENQUIRY_TOPICS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="cpc-city" className="mb-1 block text-xs font-semibold text-[#344054]">
                      City <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="cpc-city"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Enter your city"
                      className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FFC700] focus:outline-none"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[#344054]">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#101828]"
                  />
                  <span>I consent to Pathline contacting me regarding collection partner enquiries.</span>
                </label>

                {errorMsg ? (
                  <p className="text-xs font-semibold text-[#DC2626]" role="alert">
                    {errorMsg}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#FFC700] px-6 text-sm font-bold text-[#101828] hover:bg-[#EAB308] disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <span>Request a Callback</span>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
