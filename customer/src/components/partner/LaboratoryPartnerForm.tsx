import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Loader2,
  Mail,
  Phone,
  PhoneCall,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { BRAND } from '../../config/brand';
import { customerApiClient } from '../../services/marketplaceService';
import { partnerImages, supportImages } from '../../config/illustrationRegistry';

const DESIGNATIONS = [
  'Laboratory Owner',
  'Director',
  'Pathologist',
  'Laboratory Manager',
  'Operations Manager',
  'Authorized Representative',
  'Other',
];

const LAB_TYPES = [
  'Independent Pathology Laboratory',
  'Diagnostic Centre',
  'Multi-Branch Laboratory Network',
  'Hospital-Based Laboratory',
  'Other',
];

const ACCREDITATION_OPTIONS = [
  'NABL Accredited',
  'Accreditation in Progress',
  'Not Currently Accredited',
  'Other / Not Sure',
];

const TESTING_CATEGORIES = [
  'Hematology (CBC)',
  'Biochemistry',
  'Endocrinology & Thyroid',
  'Diabetes & HbA1c',
  'Lipid & Cardiac Markers',
  'Liver & Kidney Function',
  'Vitamins & Nutrition',
  'Microbiology & Serology',
  'Allergy & Immunology',
];

const STATE_CITY_MAP: Record<string, string[]> = {
  'Andhra Pradesh': ['Visakhapatnam', 'Vijayawada', 'Guntur', 'Tirupati'],
  Assam: ['Guwahati', 'Silchar', 'Dibrugarh'],
  Bihar: ['Patna', 'Gaya', 'Muzaffarpur'],
  Chandigarh: ['Chandigarh'],
  Chhattisgarh: ['Raipur', 'Bhilai', 'Bilaspur'],
  Delhi: ['New Delhi', 'Delhi NCR', 'Dwarka', 'Rohini'],
  Goa: ['Panaji', 'Margao'],
  Gujarat: ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Gandhinagar', 'Bhavnagar'],
  Haryana: ['Gurugram', 'Faridabad', 'Panipat', 'Ambala'],
  'Himachal Pradesh': ['Shimla', 'Solan', 'Dharamshala'],
  Jharkhand: ['Ranchi', 'Jamshedpur', 'Dhanbad'],
  Karnataka: ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi'],
  Kerala: ['Kochi', 'Thiruvananthapuram', 'Kozhikode', 'Thrissur'],
  'Madhya Pradesh': ['Indore', 'Bhopal', 'Jabalpur', 'Gwalior'],
  Maharashtra: ['Mumbai', 'Pune', 'Nagpur', 'Nashik', 'Thane', 'Navi Mumbai'],
  Odisha: ['Bhubaneswar', 'Cuttack', 'Rourkela'],
  Punjab: ['Ludhiana', 'Amritsar', 'Jalandhar', 'Mohali'],
  Rajasthan: ['Jaipur', 'Udaipur', 'Jodhpur', 'Kota'],
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli'],
  Telangana: ['Hyderabad', 'Warangal', 'Secunderabad'],
  'Uttar Pradesh': ['Lucknow', 'Noida', 'Ghaziabad', 'Kanpur', 'Varanasi', 'Agra'],
  Uttarakhand: ['Dehradun', 'Haridwar', 'Haldwani'],
  'West Bengal': ['Kolkata', 'Howrah', 'Siliguri', 'Durgapur'],
};

interface SubmissionConfirmation {
  applicationCode: string;
  organizationName: string;
  submittedAt: string;
  status: string;
}

export function LaboratoryApplicationSection() {
  const [applicantName, setApplicantName] = useState('');
  const [designation, setDesignation] = useState('');
  const [phone, setPhone] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [email, setEmail] = useState('');

  const [organizationName, setOrganizationName] = useState('');
  const [laboratoryType, setLaboratoryType] = useState('');
  const [branchCount, setBranchCount] = useState('1');
  const [website, setWebsite] = useState('');
  const [yearsOfOperation, setYearsOfOperation] = useState('');

  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [customCity, setCustomCity] = useState('');
  const [primaryPincode, setPrimaryPincode] = useState('');
  const [laboratoryAddress, setLaboratoryAddress] = useState('');
  const [servicePincodes, setServicePincodes] = useState('');

  const [testingCategories, setTestingCategories] = useState<string[]>([]);
  const [accreditationStatus, setAccreditationStatus] = useState('');
  const [dailyTestingCapacity, setDailyTestingCapacity] = useState('');
  const [additionalInformation, setAdditionalInformation] = useState('');

  const [consentAccepted, setConsentAccepted] = useState(false);
  const [privacyPolicyAccepted, setPrivacyPolicyAccepted] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<SubmissionConfirmation | null>(null);

  const stateNames = useMemo(() => Object.keys(STATE_CITY_MAP), []);
  const cityOptions = useMemo(() => (state ? STATE_CITY_MAP[state] ?? [] : []), [state]);

  const toggleCategory = (cat: string) => {
    setTestingCategories((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat],
    );
  };

  const validateStep = (targetStep: 1 | 2 | 3 | 4 | 5): string | null => {
    const resolvedCity = city === '__OTHER__' ? customCity.trim() : city.trim();
    const cleanedPhone = phone.replace(/\D/g, '');
    const cleanedAlt = alternatePhone.replace(/\D/g, '');
    const cleanedPincode = primaryPincode.replace(/\D/g, '');

    if (targetStep === 1) {
      if (applicantName.trim().length < 2 || !designation) {
        return 'Please provide your full name and designation.';
      }
      if (!/^[6-9]\d{9}$/.test(cleanedPhone)) {
        return 'Enter a valid 10-digit Indian mobile number.';
      }
      if (cleanedAlt && !/^[6-9]\d{9}$/.test(cleanedAlt)) {
        return 'Alternate contact number must be a valid 10-digit mobile number.';
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return 'Please enter a valid business email address.';
      }
    } else if (targetStep === 2) {
      if (organizationName.trim().length < 2 || !laboratoryType) {
        return 'Please provide your registered laboratory name and type.';
      }
    } else if (targetStep === 3) {
      if (!state || !resolvedCity || !/^[1-9][0-9]{5}$/.test(cleanedPincode) || laboratoryAddress.trim().length < 5) {
        return 'Please complete state, city, valid 6-digit PIN code, and laboratory address.';
      }
    } else if (targetStep === 4) {
      if (!accreditationStatus) {
        return 'Please select your NABL accreditation status.';
      }
    } else if (targetStep === 5) {
      if (!consentAccepted || !privacyPolicyAccepted) {
        return 'Please accept the required authorization and Privacy Policy confirmations.';
      }
    }
    return null;
  };

  const handleNextStep = () => {
    const err = validateStep(step);
    if (err) {
      setErrorMsg(err);
      return;
    }
    setErrorMsg(null);
    setStep((prev) => (prev < 5 ? ((prev + 1) as 1 | 2 | 3 | 4 | 5) : prev));
  };

  const handlePrevStep = () => {
    setErrorMsg(null);
    setStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4 | 5) : prev));
  };

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);

    const resolvedCity = city === '__OTHER__' ? customCity.trim() : city.trim();
    const cleanedPhone = phone.replace(/\D/g, '');
    const cleanedAlt = alternatePhone.replace(/\D/g, '');
    const cleanedPincode = primaryPincode.replace(/\D/g, '');

    for (const s of [1, 2, 3, 4, 5] as const) {
      const err = validateStep(s);
      if (err) {
        setStep(s);
        setErrorMsg(err);
        return;
      }
    }

    const extraPins = servicePincodes
      .split(',')
      .map((p) => p.trim())
      .filter((p) => /^[1-9][0-9]{5}$/.test(p));
    const allPincodes = Array.from(new Set([cleanedPincode, ...extraPins]));

    setSubmitting(true);
    try {
      const res = await customerApiClient.post<{
        applicationCode: string;
        organizationName?: string;
        status: string;
        createdAt?: string;
      }>('/customer/partner-applications', {
        partnerType: 'LABORATORY_PARTNER',
        applicantName: applicantName.trim(),
        designation,
        phone: cleanedPhone,
        alternatePhone: cleanedAlt || undefined,
        email: email.trim(),
        organizationName: organizationName.trim(),
        laboratoryType,
        branchCount: Number(branchCount) || 1,
        website: website.trim() || undefined,
        yearsOfOperation: yearsOfOperation ? Number(yearsOfOperation) : undefined,
        state,
        city: resolvedCity,
        primaryPincode: cleanedPincode,
        laboratoryAddress: laboratoryAddress.trim(),
        pincodes: allPincodes,
        roleOrBranches: `${branchCount || 1} Branch(es) • ${laboratoryType}`,
        testingCategories,
        accreditationStatus,
        dailyTestingCapacity: dailyTestingCapacity ? Number(dailyTestingCapacity) : undefined,
        additionalInformation: additionalInformation.trim() || undefined,
        consentAccepted,
        privacyPolicyAccepted,
        marketingConsent,
      });

      setConfirmation({
        applicationCode: res.applicationCode,
        organizationName: res.organizationName ?? organizationName.trim(),
        submittedAt: res.createdAt
          ? new Date(res.createdAt).toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })
          : new Date().toLocaleDateString('en-IN'),
        status: 'Submitted',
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
      id="laboratory-application"
      className="scroll-mt-24 border-t border-[#E5E7EB] bg-[#FFF9E7] py-7 sm:py-8"
    >
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
        <div className="max-w-2xl">
          <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
            Let&apos;s Build a Healthier Future, Together.
          </h2>
          <p className="mt-2 text-[15px] text-[#667085]">
            Tell us about your laboratory. Our partnership team will review your details and guide
            you through the next steps.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column — Partnership Information */}
          <div className="flex flex-col justify-between rounded-[20px] border border-[#E5E7EB] bg-white p-6 sm:p-8 lg:col-span-4">
            <div>
              <h3 className="font-heading text-xl font-bold text-[#101828]">
                Your Next Growth Opportunity Starts Here
              </h3>
              <ul className="mt-5 space-y-3 text-sm text-[#344054]">
                {[
                  'Structured onboarding',
                  'Regional partnership coordination',
                  'Transparent commercial discussions',
                  'Credential-based activation',
                  'Dedicated enquiry support',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16803C]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6 overflow-hidden rounded-[16px] border border-[#FEF3C7] bg-[#FFF9E7]">
                <img
                  src={partnerImages.laboratoryPartner}
                  alt="Laboratory professional discussing partnership"
                  loading="lazy"
                  className="h-48 w-full object-cover"
                />
              </div>
            </div>

            <div className="mt-6 border-t border-[#E5E7EB] pt-4 text-sm">
              <p className="text-[#667085]">Have questions before applying?</p>
              <a
                href="#partnership-contact"
                className="mt-1 inline-block font-bold text-[#101828] underline decoration-[#FACC15] decoration-2 underline-offset-4 hover:text-[#A16207]"
              >
                Contact our partnership team →
              </a>
            </div>
          </div>

          {/* Right Column — Application Form or Confirmation */}
          <div className="rounded-[20px] border border-[#E5E7EB] bg-white p-6 shadow-sm sm:p-8 lg:col-span-8">
            {confirmation ? (
              <div className="py-6">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#16803C]">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <h3 className="mt-4 font-heading text-2xl font-bold text-[#101828]">
                  Thank You for Your Interest in Pathline!
                </h3>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#667085]">
                  Your laboratory partnership application has been received. Our partnership team
                  will review your information and contact you regarding the next steps.
                </p>

                <dl className="mt-6 grid grid-cols-1 gap-4 rounded-[16px] border border-[#E5E7EB] bg-[#F8FAFC] p-5 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-medium text-[#667085]">Application Reference</dt>
                    <dd className="mt-0.5 font-heading font-bold text-[#101828]">
                      {confirmation.applicationCode}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-[#667085]">Laboratory Name</dt>
                    <dd className="mt-0.5 font-semibold text-[#101828]">
                      {confirmation.organizationName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-[#667085]">Submission Date</dt>
                    <dd className="mt-0.5 font-semibold text-[#101828]">
                      {confirmation.submittedAt}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-[#667085]">Application Status</dt>
                    <dd className="mt-0.5 inline-flex rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-bold text-[#A16207]">
                      {confirmation.status}
                    </dd>
                  </div>
                </dl>

                <div className="mt-6 rounded-[14px] border border-[#E5E7EB] bg-[#FFF9E7] p-4 text-xs leading-relaxed text-[#344054]">
                  <strong className="text-[#101828]">Next Steps:</strong> Our regional operations
                  team will review your operating location and reach out to discuss document
                  verification, test catalogues, and commercial onboarding.
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    to="/"
                    className="inline-flex h-11 items-center justify-center rounded-[10px] bg-[#FACC15] px-5 text-sm font-bold text-[#101828] hover:bg-[#EAB308]"
                  >
                    Return to Homepage
                  </Link>
                  <a
                    href="#partnership-contact"
                    className="inline-flex h-11 items-center justify-center rounded-[10px] border border-[#E5E7EB] bg-white px-5 text-sm font-semibold text-[#101828] hover:border-[#FACC15]"
                  >
                    Contact Partnership Team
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
                        ? 'Contact Information'
                        : step === 2
                          ? 'Laboratory Information'
                          : step === 3
                            ? 'Operating Location'
                            : step === 4
                              ? 'Diagnostic Capabilities'
                              : 'Consent & Review'}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-5 gap-2">
                    {[
                      { num: 1 as const, label: 'Contact' },
                      { num: 2 as const, label: 'Laboratory' },
                      { num: 3 as const, label: 'Location' },
                      { num: 4 as const, label: 'Capabilities' },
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
                          className={`flex flex-col items-start gap-1 text-left transition-opacity ${
                            s.num > step ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-full rounded-full ${
                              isActive
                                ? 'bg-[#FACC15]'
                                : isDone
                                  ? 'bg-[#16803C]'
                                  : 'bg-[#E5E7EB]'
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

                {/* Group 1: Contact Information */}
                {step === 1 ? (
                  <fieldset className="space-y-4">
                    <legend className="font-heading text-base font-bold text-[#101828]">
                      1. Contact Information
                    </legend>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="lp-name" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Contact Person Full Name <span className="text-[#DC2626]">*</span>
                        </label>
                        <input
                          id="lp-name"
                          required
                          value={applicantName}
                          onChange={(e) => setApplicantName(e.target.value)}
                          placeholder="Dr. / Mr. / Ms. Full Name"
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FACC15] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="lp-desig" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Designation <span className="text-[#DC2626]">*</span>
                        </label>
                        <select
                          id="lp-desig"
                          required
                          value={designation}
                          onChange={(e) => setDesignation(e.target.value)}
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm focus:border-[#FACC15] focus:outline-none"
                        >
                          <option value="">Select designation</option>
                          {DESIGNATIONS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="lp-phone" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Mobile Number <span className="text-[#DC2626]">*</span>
                        </label>
                        <input
                          id="lp-phone"
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="10-digit mobile number"
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FACC15] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="lp-email" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Business Email Address <span className="text-[#DC2626]">*</span>
                        </label>
                        <input
                          id="lp-email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="partnerships@yourlab.in"
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FACC15] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="lp-alt-phone" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Alternate Contact Number <span className="font-normal text-[#667085]">(optional)</span>
                        </label>
                        <input
                          id="lp-alt-phone"
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          value={alternatePhone}
                          onChange={(e) => setAlternatePhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="Optional 10-digit number"
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FACC15] focus:outline-none"
                        />
                      </div>
                    </div>
                  </fieldset>
                ) : null}

                {/* Group 2: Laboratory Information */}
                {step === 2 ? (
                  <fieldset className="space-y-4">
                    <legend className="font-heading text-base font-bold text-[#101828]">
                      2. Laboratory Information
                    </legend>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="lp-org" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Registered Laboratory Name <span className="text-[#DC2626]">*</span>
                        </label>
                        <input
                          id="lp-org"
                          required
                          value={organizationName}
                          onChange={(e) => setOrganizationName(e.target.value)}
                          placeholder="Registered entity / lab name"
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FACC15] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="lp-type" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Laboratory Type <span className="text-[#DC2626]">*</span>
                        </label>
                        <select
                          id="lp-type"
                          required
                          value={laboratoryType}
                          onChange={(e) => setLaboratoryType(e.target.value)}
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm focus:border-[#FACC15] focus:outline-none"
                        >
                          <option value="">Select laboratory type</option>
                          {LAB_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="lp-branches" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Number of Branches <span className="text-[#DC2626]">*</span>
                        </label>
                        <input
                          id="lp-branches"
                          type="number"
                          min={1}
                          required
                          value={branchCount}
                          onChange={(e) => setBranchCount(e.target.value)}
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FACC15] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="lp-years" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Years of Operation <span className="font-normal text-[#667085]">(optional)</span>
                        </label>
                        <input
                          id="lp-years"
                          type="number"
                          min={0}
                          value={yearsOfOperation}
                          onChange={(e) => setYearsOfOperation(e.target.value)}
                          placeholder="e.g., 5"
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FACC15] focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="lp-website" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Laboratory Website <span className="font-normal text-[#667085]">(optional)</span>
                        </label>
                        <input
                          id="lp-website"
                          type="url"
                          value={website}
                          onChange={(e) => setWebsite(e.target.value)}
                          placeholder="https://www.yourlaboratory.in"
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FACC15] focus:outline-none"
                        />
                      </div>
                    </div>
                  </fieldset>
                ) : null}

                {/* Group 3: Operating Location */}
                {step === 3 ? (
                  <fieldset className="space-y-4">
                    <legend className="font-heading text-base font-bold text-[#101828]">
                      3. Operating Location
                    </legend>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="lp-state" className="mb-1 block text-xs font-semibold text-[#344054]">
                          State <span className="text-[#DC2626]">*</span>
                        </label>
                        <select
                          id="lp-state"
                          required
                          value={state}
                          onChange={(e) => {
                            setState(e.target.value);
                            setCity('');
                          }}
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm focus:border-[#FACC15] focus:outline-none"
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
                        <label htmlFor="lp-city" className="mb-1 block text-xs font-semibold text-[#344054]">
                          City <span className="text-[#DC2626]">*</span>
                        </label>
                        <select
                          id="lp-city"
                          required
                          disabled={!state}
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm disabled:bg-[#F8FAFC] focus:border-[#FACC15] focus:outline-none"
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
                          <label htmlFor="lp-custom-city" className="mb-1 block text-xs font-semibold text-[#344054]">
                            Enter City Name <span className="text-[#DC2626]">*</span>
                          </label>
                          <input
                            id="lp-custom-city"
                            required
                            value={customCity}
                            onChange={(e) => setCustomCity(e.target.value)}
                            placeholder="Enter your city name"
                            className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FACC15] focus:outline-none"
                          />
                        </div>
                      ) : null}
                      <div>
                        <label htmlFor="lp-pin" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Primary Laboratory PIN Code <span className="text-[#DC2626]">*</span>
                        </label>
                        <input
                          id="lp-pin"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          value={primaryPincode}
                          onChange={(e) => setPrimaryPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="6-digit PIN code"
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FACC15] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="lp-pins" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Additional Service PIN Codes <span className="font-normal text-[#667085]">(optional)</span>
                        </label>
                        <input
                          id="lp-pins"
                          value={servicePincodes}
                          onChange={(e) => setServicePincodes(e.target.value)}
                          placeholder="Comma-separated 6-digit PINs"
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FACC15] focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="lp-address" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Laboratory Address <span className="text-[#DC2626]">*</span>
                        </label>
                        <input
                          id="lp-address"
                          required
                          value={laboratoryAddress}
                          onChange={(e) => setLaboratoryAddress(e.target.value)}
                          placeholder="Building, street, area / locality"
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FACC15] focus:outline-none"
                        />
                      </div>
                    </div>
                  </fieldset>
                ) : null}

                {/* Group 4: Diagnostic Capabilities */}
                {step === 4 ? (
                  <fieldset className="space-y-4">
                    <legend className="font-heading text-base font-bold text-[#101828]">
                      4. Diagnostic Capabilities
                    </legend>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="lp-accred" className="mb-1 block text-xs font-semibold text-[#344054]">
                          NABL Accreditation Status <span className="text-[#DC2626]">*</span>
                        </label>
                        <select
                          id="lp-accred"
                          required
                          value={accreditationStatus}
                          onChange={(e) => setAccreditationStatus(e.target.value)}
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm focus:border-[#FACC15] focus:outline-none"
                        >
                          <option value="">Select accreditation status</option>
                          {ACCREDITATION_OPTIONS.map((a) => (
                            <option key={a} value={a}>
                              {a}
                            </option>
                          ))}
                        </select>
                        <p className="mt-1 text-[11px] text-[#667085]">
                          Self-declared during enquiry; verified separately during onboarding.
                        </p>
                      </div>
                      <div>
                        <label htmlFor="lp-cap" className="mb-1 block text-xs font-semibold text-[#344054]">
                          Approx. Daily Testing Capacity <span className="font-normal text-[#667085]">(optional)</span>
                        </label>
                        <input
                          id="lp-cap"
                          type="number"
                          min={0}
                          value={dailyTestingCapacity}
                          onChange={(e) => setDailyTestingCapacity(e.target.value)}
                          placeholder="Samples / day"
                          className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FACC15] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <span className="mb-2 block text-xs font-semibold text-[#344054]">
                        Available Testing Categories <span className="font-normal text-[#667085]">(optional)</span>
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {TESTING_CATEGORIES.map((cat) => {
                          const selected = testingCategories.includes(cat);
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => toggleCategory(cat)}
                              aria-pressed={selected}
                              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                                selected
                                  ? 'bg-[#101828] text-[#FACC15]'
                                  : 'border border-[#E5E7EB] bg-[#F8FAFC] text-[#344054] hover:border-[#FACC15]'
                              }`}
                            >
                              {cat}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="lp-notes" className="mb-1 block text-xs font-semibold text-[#344054]">
                        Additional Information <span className="font-normal text-[#667085]">(optional)</span>
                      </label>
                      <textarea
                        id="lp-notes"
                        rows={3}
                        value={additionalInformation}
                        onChange={(e) => setAdditionalInformation(e.target.value)}
                        placeholder="Share branch details, operating hours, or special capabilities"
                        className="w-full rounded-[10px] border border-[#E5E7EB] p-3 text-sm focus:border-[#FACC15] focus:outline-none"
                      />
                    </div>
                  </fieldset>
                ) : null}

                {/* Group 5: Summary & Consent */}
                {step === 5 ? (
                  <div className="space-y-5">
                    <div>
                      <h4 className="font-heading text-base font-bold text-[#101828]">
                        5. Review Summary &amp; Consent
                      </h4>
                      <dl className="mt-3 grid grid-cols-1 gap-3 rounded-[14px] border border-[#E5E7EB] bg-[#F8FAFC] p-4 text-xs sm:grid-cols-2">
                        <div>
                          <dt className="text-[#667085]">Contact Person</dt>
                          <dd className="font-semibold text-[#101828]">
                            {applicantName} ({designation})
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#667085]">Mobile &amp; Email</dt>
                          <dd className="font-semibold text-[#101828]">
                            {phone} · {email}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#667085]">Laboratory</dt>
                          <dd className="font-semibold text-[#101828]">
                            {organizationName} ({laboratoryType})
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#667085]">Location</dt>
                          <dd className="font-semibold text-[#101828]">
                            {city === '__OTHER__' ? customCity : city}, {state} — {primaryPincode}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="space-y-3 text-xs text-[#344054]">
                      <label className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={consentAccepted}
                          onChange={(e) => setConsentAccepted(e.target.checked)}
                          className="mt-0.5 h-4 w-4 accent-[#101828]"
                        />
                        <span>
                          I confirm that I am authorized to submit this enquiry on behalf of the
                          laboratory and that the information provided is accurate to the best of my
                          knowledge. <span className="text-[#DC2626]">*</span>
                        </span>
                      </label>
                      <label className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={privacyPolicyAccepted}
                          onChange={(e) => setPrivacyPolicyAccepted(e.target.checked)}
                          className="mt-0.5 h-4 w-4 accent-[#101828]"
                        />
                        <span>
                          I have read the{' '}
                          <Link to="/privacy-policy" className="font-semibold text-[#101828] underline">
                            Privacy Policy
                          </Link>{' '}
                          and agree to be contacted by Pathline regarding this partnership enquiry.{' '}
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
                        <span>I would like to receive relevant Pathline partnership updates.</span>
                      </label>
                    </div>
                  </div>
                ) : null}

                {errorMsg ? (
                  <p className="text-xs font-semibold text-[#DC2626]" role="alert">
                    {errorMsg}
                  </p>
                ) : null}

                {/* Step Navigation Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-5">
                  {step > 1 ? (
                    <button
                      type="button"
                      onClick={handlePrevStep}
                      className="inline-flex h-11 items-center justify-center rounded-[10px] border border-[#E5E7EB] bg-white px-5 text-sm font-semibold text-[#101828] hover:border-[#FACC15]"
                    >
                      ← Previous Step
                    </button>
                  ) : (
                    <span />
                  )}

                  {step < 5 ? (
                    <button
                      type="button"
                      onClick={handleNextStep}
                      className="inline-flex h-11 items-center justify-center rounded-[10px] bg-[#FACC15] px-6 text-sm font-bold text-[#101828] transition-colors hover:bg-[#EAB308]"
                    >
                      Next Step →
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#FACC15] px-6 text-sm font-bold text-[#101828] transition-colors hover:bg-[#EAB308] disabled:opacity-60"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Submitting Application...</span>
                        </>
                      ) : (
                        <span>Submit Partnership Application</span>
                      )}
                    </button>
                  )}
                </div>

                {step === 5 ? (
                  <p className="text-[11px] leading-relaxed text-[#667085]">
                    Submitting an application does not automatically activate a laboratory account.
                    All partnerships are subject to verification, eligibility and mutually agreed
                    terms.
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

export function PartnershipContactSection() {
  const [fullName, setFullName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredTime, setPreferredTime] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [callbackCode, setCallbackCode] = useState<string | null>(null);

  async function handleCallbackSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    const cleanedPhone = phone.replace(/\D/g, '');
    if (fullName.trim().length < 2 || organizationName.trim().length < 2) {
      setErrorMsg('Please enter your name and laboratory name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanedPhone)) {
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
        organizationName: organizationName.trim(),
        phone: cleanedPhone,
        testOrPackage: `Laboratory Partnership Enquiry (${organizationName.trim()})`,
        preferredTime: preferredTime.trim() || undefined,
        state: 'Gujarat',
        city: 'Ahmedabad',
      });
      setCallbackCode(res.requestCode);
      setFullName('');
      setOrganizationName('');
      setPhone('');
      setPreferredTime('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit callback request');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="partnership-contact"
      className="scroll-mt-24 border-t border-[#E5E7EB] bg-white py-7 sm:py-8"
    >
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
        <div className="max-w-2xl">
          <h2 className="font-heading text-[26px] font-bold tracking-tight text-[#101828] sm:text-[32px]">
            Let&apos;s Discuss Your Laboratory&apos;s Next Opportunity
          </h2>
          <p className="mt-2 text-[15px] text-[#667085]">
            Have questions about onboarding, service areas, commercial arrangements or laboratory
            operations? Connect with our partnership team.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Side Visual + Direct Configured Channels */}
          <div className="flex flex-col justify-between rounded-[20px] border border-[#E5E7EB] bg-[#FFF9E7] p-6 sm:p-8 lg:col-span-5">
            <div className="overflow-hidden rounded-[16px] border border-[#FEF3C7] bg-white">
              <img
                src={supportImages.customerSupport}
                alt="Pathline partnership support executive"
                loading="lazy"
                className="h-52 w-full object-contain"
              />
            </div>

            <div className="mt-6 space-y-4">
              {BRAND.supportPhone ? (
                <div className="rounded-[14px] border border-[#E5E7EB] bg-white p-4">
                  <p className="text-xs font-semibold text-[#667085]">Partnership Helpline</p>
                  <p className="mt-0.5 font-heading text-base font-bold text-[#101828]">
                    {BRAND.supportPhone}
                  </p>
                  <a
                    href={`tel:${BRAND.supportPhone.replace(/\s+/g, '')}`}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#A16207] hover:text-[#101828]"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Call Partnership Team</span>
                  </a>
                </div>
              ) : null}

              {BRAND.supportEmail ? (
                <div className="rounded-[14px] border border-[#E5E7EB] bg-white p-4">
                  <p className="text-xs font-semibold text-[#667085]">Business Email</p>
                  <p className="mt-0.5 font-heading text-base font-bold text-[#101828]">
                    {BRAND.supportEmail}
                  </p>
                  <a
                    href={`mailto:${BRAND.supportEmail}?subject=Laboratory%20Partnership%20Enquiry`}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#A16207] hover:text-[#101828]"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Send an Email</span>
                  </a>
                </div>
              ) : null}
            </div>
          </div>

          {/* Right Side Callback Request Form */}
          <div className="rounded-[20px] border border-[#E5E7EB] bg-white p-6 shadow-sm sm:p-8 lg:col-span-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-heading text-xl font-bold text-[#101828]">
                  Request a Partnership Callback
                </h3>
                <p className="mt-1 text-sm text-[#667085]">
                  Share your details and our regional partnership team will reach out to you.
                </p>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#A16207]">
                <PhoneCall className="h-5 w-5" />
              </div>
            </div>

            {callbackCode ? (
              <div className="mt-6 rounded-[14px] border border-[#BBF7D0] bg-[#F0FDF4] p-5 text-sm">
                <p className="flex items-center gap-2 font-bold text-[#16803C]">
                  <ShieldCheck className="h-5 w-5" />
                  Callback Request Saved ({callbackCode})
                </p>
                <p className="mt-1.5 text-xs text-[#344054]">
                  Our partnership desk has received your enquiry and will contact you shortly.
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
              <form onSubmit={handleCallbackSubmit} className="mt-6 space-y-4" noValidate>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="pc-name" className="mb-1 block text-xs font-semibold text-[#344054]">
                      Full Name <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="pc-name"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FACC15] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="pc-lab" className="mb-1 block text-xs font-semibold text-[#344054]">
                      Laboratory Name <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="pc-lab"
                      required
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                      placeholder="Laboratory / Diagnostic Centre"
                      className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FACC15] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="pc-phone" className="mb-1 block text-xs font-semibold text-[#344054]">
                      Mobile Number <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="pc-phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="10-digit mobile number"
                      className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FACC15] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="pc-time" className="mb-1 block text-xs font-semibold text-[#344054]">
                      Preferred Callback Time <span className="font-normal text-[#667085]">(optional)</span>
                    </label>
                    <input
                      id="pc-time"
                      value={preferredTime}
                      onChange={(e) => setPreferredTime(e.target.value)}
                      placeholder="e.g., 11:00 AM – 2:00 PM"
                      className="h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm focus:border-[#FACC15] focus:outline-none"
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
                  <span>I consent to Pathline contacting me regarding laboratory partnership enquiries.</span>
                </label>

                {errorMsg ? (
                  <p className="text-xs font-semibold text-[#DC2626]" role="alert">
                    {errorMsg}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#FACC15] px-6 text-sm font-bold text-[#101828] transition-colors hover:bg-[#EAB308] disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <span>Request Callback</span>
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
