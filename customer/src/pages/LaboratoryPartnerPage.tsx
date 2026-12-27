import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  FlaskConical,
  Loader2,
  MapPinned,
  ShieldCheck,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';
import { BRAND } from '../config/brand';
import { customerApiClient } from '../services/marketplaceService';
import { INDIA_STATE_CITY_MAP } from '../config/indiaLocations';
import { FormSection } from '../components/partner/collection/FormSection';
import { ServicePinSelector } from '../components/partner/collection/ServicePinSelector';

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

const STEP_TABS: Array<{ step: 1 | 2 | 3 | 4 | 5; label: string }> = [
  { step: 1, label: 'Contact Info' },
  { step: 2, label: 'Laboratory' },
  { step: 3, label: 'Location & PINs' },
  { step: 4, label: 'Capabilities' },
  { step: 5, label: 'Declaration' },
];

const INPUT_CLASS =
  'h-11 w-full rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 text-sm text-[#101828] placeholder:text-[#98A2B3] transition-colors focus:border-[#FDEC00] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FDEC00]/25';

interface SubmissionConfirmation {
  applicationCode: string;
  organizationName: string;
  submittedAt: string;
  status: string;
}

export function LaboratoryPartnerPage() {
  // Step 1: Contact Information
  const [applicantName, setApplicantName] = useState('');
  const [designation, setDesignation] = useState('');
  const [phone, setPhone] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [email, setEmail] = useState('');

  // Step 2: Laboratory Details
  const [organizationName, setOrganizationName] = useState('');
  const [laboratoryType, setLaboratoryType] = useState('');
  const [branchCount, setBranchCount] = useState('1');
  const [website, setWebsite] = useState('');
  const [yearsOfOperation, setYearsOfOperation] = useState('');

  // Step 3: Location & Service PINs
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [customCity, setCustomCity] = useState('');
  const [primaryPincode, setPrimaryPincode] = useState('');
  const [laboratoryAddress, setLaboratoryAddress] = useState('');
  const [selectedServicePincodes, setSelectedServicePincodes] = useState<string[]>([]);

  // Step 4: Capabilities & Accreditation
  const [accreditationStatus, setAccreditationStatus] = useState('');
  const [dailyTestingCapacity, setDailyTestingCapacity] = useState('');
  const [testingCategories, setTestingCategories] = useState<string[]>([]);
  const [additionalInformation, setAdditionalInformation] = useState('');

  // Step 5: Authorization & Declaration
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [privacyPolicyAccepted, setPrivacyPolicyAccepted] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);

  // UI state
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [confirmation, setConfirmation] = useState<SubmissionConfirmation | null>(null);
  const trackerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = `Become a Laboratory Partner — ${BRAND.name}`;
  }, []);

  const stateNames = useMemo(() => Object.keys(INDIA_STATE_CITY_MAP), []);
  const cityOptions = useMemo(
    () => (state ? INDIA_STATE_CITY_MAP[state] ?? [] : []),
    [state],
  );
  const resolvedCity = city === '__OTHER__' ? customCity.trim() : city.trim();

  // Completion status for each section
  const stepDone = useMemo(() => {
    const cleanedPhone = phone.replace(/\D/g, '');
    const cleanedAlt = alternatePhone.replace(/\D/g, '');
    const cleanedPin = primaryPincode.replace(/\D/g, '');

    const s1 =
      applicantName.trim().length >= 2 &&
      Boolean(designation) &&
      /^[6-9]\d{9}$/.test(cleanedPhone) &&
      (!cleanedAlt || /^[6-9]\d{9}$/.test(cleanedAlt)) &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

    const s2 = organizationName.trim().length >= 2 && Boolean(laboratoryType);

    const s3 =
      Boolean(state) &&
      resolvedCity.length >= 2 &&
      /^[1-9]\d{5}$/.test(cleanedPin) &&
      laboratoryAddress.trim().length >= 5;

    const s4 = Boolean(accreditationStatus);

    const s5 = consentAccepted && privacyPolicyAccepted;

    return { 1: s1, 2: s2, 3: s3, 4: s4, 5: s5 };
  }, [
    applicantName,
    designation,
    phone,
    alternatePhone,
    email,
    organizationName,
    laboratoryType,
    state,
    resolvedCity,
    primaryPincode,
    laboratoryAddress,
    accreditationStatus,
    consentAccepted,
    privacyPolicyAccepted,
  ]);

  const completedCount = useMemo(
    () => Object.values(stepDone).filter(Boolean).length,
    [stepDone],
  );
  const progressPercent = Math.round((completedCount / 5) * 100);

  // Sync active step with scroll position (exact same UX as CollectionPartnerPage)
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

  const toggleCategory = (cat: string) => {
    setTestingCategories((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat],
    );
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);

    const nextErrors: Record<string, string> = {};
    const cleanedPhone = phone.replace(/\D/g, '');
    const cleanedAlt = alternatePhone.replace(/\D/g, '');
    const cleanedPin = primaryPincode.replace(/\D/g, '');

    if (applicantName.trim().length < 2) nextErrors.applicantName = 'Enter contact person full name.';
    if (!designation) nextErrors.designation = 'Select designation.';
    if (!/^[6-9]\d{9}$/.test(cleanedPhone)) nextErrors.phone = 'Enter a valid 10-digit mobile number.';
    if (cleanedAlt && !/^[6-9]\d{9}$/.test(cleanedAlt)) nextErrors.alternatePhone = 'Enter a valid 10-digit number.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nextErrors.email = 'Enter a valid business email.';

    if (organizationName.trim().length < 2) nextErrors.organizationName = 'Enter registered laboratory name.';
    if (!laboratoryType) nextErrors.laboratoryType = 'Select laboratory type.';

    if (!state) nextErrors.state = 'State is required to route your request to the regional admin.';
    if (resolvedCity.length < 2) nextErrors.city = 'City is required to route your request.';
    if (!/^[1-9]\d{5}$/.test(cleanedPin)) nextErrors.primaryPincode = 'Enter a valid 6-digit PIN code.';
    if (laboratoryAddress.trim().length < 5) nextErrors.laboratoryAddress = 'Enter complete laboratory address.';

    if (!accreditationStatus) nextErrors.accreditationStatus = 'Select NABL accreditation status.';
    if (!consentAccepted || !privacyPolicyAccepted) {
      nextErrors.declaration = 'Please accept the required authorization and Privacy Policy declarations.';
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const firstStepWithErr: 1 | 2 | 3 | 4 | 5 =
        nextErrors.applicantName || nextErrors.designation || nextErrors.phone || nextErrors.email || nextErrors.alternatePhone
          ? 1
          : nextErrors.organizationName || nextErrors.laboratoryType
            ? 2
            : nextErrors.state || nextErrors.city || nextErrors.primaryPincode || nextErrors.laboratoryAddress
              ? 3
              : nextErrors.accreditationStatus
                ? 4
                : 5;
      setErrorMsg('Please complete all required highlighted fields before submitting.');
      scrollToStep(firstStepWithErr);
      return;
    }

    const allPincodes = Array.from(new Set([cleanedPin, ...selectedServicePincodes]));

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
        primaryPincode: cleanedPin,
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
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to submit application';
      setErrorMsg(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MainLayout>
      <div className="min-h-screen bg-[#FFFFFF] pb-16">
        <div className="mx-auto max-w-[1160px] px-4 pt-6 sm:px-6 lg:px-8">
          {/* Page Header (exact same style as CollectionPartnerPage) */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5">
            <div>
              <h1 className="font-heading text-[26px] font-extrabold tracking-tight text-[#101828] sm:text-[32px]">
                Become a Laboratory Partner
              </h1>
              <p className="mt-1 text-xs text-[#667085] sm:text-sm">
                Collaborate with Pathline Diagnostic Lab. Location selection is required so your
                request is routed to your assigned regional admin.
              </p>
            </div>
            <Link
              to="/partner-with-us"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-[#F3DC9A] bg-[#FFFCF2] px-4 text-xs font-bold text-[#101828] transition hover:border-[#FDEC00] hover:bg-[#FFF9E5]"
            >
              Partnership Overview
            </Link>
          </div>

          {confirmation ? (
            <div className="mx-auto mt-6 max-w-2xl rounded-[18px] border border-[#BBF7D0] bg-[#F0FDF4] p-7 text-center shadow-sm sm:p-10">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#15803D]">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h2 className="mt-4 font-heading text-2xl font-extrabold text-[#101828]">
                Collaboration Request Submitted!
              </h2>
              <p className="mt-2 text-sm text-[#344054]">
                Thank you, <span className="font-bold">{confirmation.organizationName}</span>. Your
                request has been routed to the regional admin for verification.
              </p>
              <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-[#BBF7D0] bg-white p-4 text-left text-xs sm:grid-cols-3">
                <div>
                  <p className="text-[#667085]">Application Reference</p>
                  <p className="mt-0.5 font-extrabold text-[#101828]">{confirmation.applicationCode}</p>
                </div>
                <div>
                  <p className="text-[#667085]">Submitted On</p>
                  <p className="mt-0.5 font-bold text-[#101828]">{confirmation.submittedAt}</p>
                </div>
                <div>
                  <p className="text-[#667085]">Status</p>
                  <p className="mt-0.5 font-bold text-[#15803D]">{confirmation.status}</p>
                </div>
              </div>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link
                  to="/"
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-[#047857] px-6 text-xs font-bold text-white transition hover:bg-[#065F46]"
                >
                  Return to Home
                </Link>
                <button
                  type="button"
                  onClick={() => setConfirmation(null)}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-[#E4E7EC] bg-white px-5 text-xs font-bold text-[#344054] hover:bg-[#F8FAFC]"
                >
                  Submit Another Request
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Sticky Progress Tracker Bar (exact match to CollectionPartnerPage) */}
              <div
                ref={trackerRef}
                className="sticky top-[104px] z-20 mb-6 rounded-[16px] border border-[#F3DC9A] bg-[#FFFCF2]/95 px-4 py-3.5 shadow-[0_4px_16px_rgba(16,24,40,0.06)] backdrop-blur sm:px-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-extrabold text-[#101828] sm:text-sm">
                      Application Completion
                    </span>
                    <span className="rounded-full bg-[#FFF4C2] px-2.5 py-0.5 text-[11px] font-bold text-[#9A6B12]">
                      {completedCount} of 5 Sections Complete
                    </span>
                    <span className="rounded-full border border-[#E4E7EC] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#667085]">
                      Step {activeStep} of 5
                    </span>
                  </div>
                  <span className="text-xs font-extrabold text-[#101828]">{progressPercent}%</span>
                </div>

                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F3E8C8]">
                  <div
                    className="h-full rounded-full bg-[#16A34A] transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {STEP_TABS.map(({ step, label }) => {
                    const isActive = activeStep === step;
                    const isDone = stepDone[step];
                    return (
                      <button
                        key={step}
                        type="button"
                        onClick={() => scrollToStep(step)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-[11px] font-bold transition ${
                          isActive
                            ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#101828] shadow-xs'
                            : isDone
                              ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                              : 'border-[#E4E7EC] bg-white text-[#475467] hover:border-[#F3DC9A]'
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold ${
                            isActive
                              ? 'bg-[#F59E0B] text-white'
                              : isDone
                                ? 'bg-[#16A34A] text-white'
                                : 'bg-[#F2F4F7] text-[#667085]'
                          }`}
                        >
                          {step}
                        </span>
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {errorMsg ? (
                <div
                  role="alert"
                  className="mb-5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-semibold text-[#DC2626]"
                >
                  {errorMsg}
                </div>
              ) : null}

              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Section 1: Contact Information */}
                <FormSection
                  step={1}
                  title="Contact Information"
                  description="Enter the primary contact person details for your diagnostic laboratory."
                  Icon={User}
                  isComplete={stepDone[1]}
                >
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <label htmlFor="lp-name" className="mb-1.5 block text-xs font-semibold text-[#344054]">
                        Contact Person Full Name <span className="text-[#DC2626]">*</span>
                      </label>
                      <input
                        id="lp-name"
                        type="text"
                        placeholder="Dr. / Mr. / Ms. Full Name"
                        value={applicantName}
                        onChange={(e) => {
                          setApplicantName(e.target.value);
                          setFieldErrors((p) => ({ ...p, applicantName: '' }));
                        }}
                        className={INPUT_CLASS}
                      />
                      {fieldErrors.applicantName ? (
                        <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.applicantName}</p>
                      ) : null}
                    </div>

                    <div>
                      <label htmlFor="lp-designation" className="mb-1.5 block text-xs font-semibold text-[#344054]">
                        Designation <span className="text-[#DC2626]">*</span>
                      </label>
                      <select
                        id="lp-designation"
                        value={designation}
                        onChange={(e) => {
                          setDesignation(e.target.value);
                          setFieldErrors((p) => ({ ...p, designation: '' }));
                        }}
                        className={INPUT_CLASS}
                      >
                        <option value="">Select designation</option>
                        {DESIGNATIONS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.designation ? (
                        <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.designation}</p>
                      ) : null}
                    </div>

                    <div>
                      <label htmlFor="lp-email" className="mb-1.5 block text-xs font-semibold text-[#344054]">
                        Business Email Address <span className="text-[#DC2626]">*</span>
                      </label>
                      <input
                        id="lp-email"
                        type="email"
                        placeholder="partnerships@yourlab.in"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setFieldErrors((p) => ({ ...p, email: '' }));
                        }}
                        className={INPUT_CLASS}
                      />
                      {fieldErrors.email ? (
                        <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.email}</p>
                      ) : null}
                    </div>

                    <div>
                      <label htmlFor="lp-phone" className="mb-1.5 block text-xs font-semibold text-[#344054]">
                        Mobile Number <span className="text-[#DC2626]">*</span>
                      </label>
                      <div className="flex">
                        <span className="inline-flex h-11 items-center rounded-l-[10px] border border-r-0 border-[#E5E7EB] bg-[#F2F4F7] px-3 text-xs font-bold text-[#344054]">
                          +91
                        </span>
                        <input
                          id="lp-phone"
                          type="tel"
                          maxLength={10}
                          placeholder="10-digit mobile number"
                          value={phone}
                          onChange={(e) => {
                            setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                            setFieldErrors((p) => ({ ...p, phone: '' }));
                          }}
                          className="h-11 w-full rounded-r-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 text-sm text-[#101828] placeholder:text-[#98A2B3] focus:border-[#FDEC00] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FDEC00]/25"
                        />
                      </div>
                      {fieldErrors.phone ? (
                        <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.phone}</p>
                      ) : null}
                    </div>

                    <div>
                      <label htmlFor="lp-alt-phone" className="mb-1.5 block text-xs font-semibold text-[#344054]">
                        Alternate Contact Number <span className="text-[#98A2B3]">(Optional)</span>
                      </label>
                      <input
                        id="lp-alt-phone"
                        type="tel"
                        maxLength={10}
                        placeholder="Optional 10-digit number"
                        value={alternatePhone}
                        onChange={(e) => {
                          setAlternatePhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                          setFieldErrors((p) => ({ ...p, alternatePhone: '' }));
                        }}
                        className={INPUT_CLASS}
                      />
                      {fieldErrors.alternatePhone ? (
                        <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.alternatePhone}</p>
                      ) : null}
                    </div>
                  </div>
                </FormSection>

                {/* Section 2: Laboratory Details */}
                <FormSection
                  step={2}
                  title="Laboratory Details"
                  description="Share your registered laboratory identity, facility type, and branch network."
                  Icon={Building2}
                  isComplete={stepDone[2]}
                >
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    <div className="lg:col-span-2">
                      <label htmlFor="lp-org" className="mb-1.5 block text-xs font-semibold text-[#344054]">
                        Registered Laboratory Name <span className="text-[#DC2626]">*</span>
                      </label>
                      <input
                        id="lp-org"
                        type="text"
                        placeholder="e.g. City Diagnostics & Pathology Lab"
                        value={organizationName}
                        onChange={(e) => {
                          setOrganizationName(e.target.value);
                          setFieldErrors((p) => ({ ...p, organizationName: '' }));
                        }}
                        className={INPUT_CLASS}
                      />
                      {fieldErrors.organizationName ? (
                        <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.organizationName}</p>
                      ) : null}
                    </div>

                    <div>
                      <label htmlFor="lp-type" className="mb-1.5 block text-xs font-semibold text-[#344054]">
                        Laboratory Type <span className="text-[#DC2626]">*</span>
                      </label>
                      <select
                        id="lp-type"
                        value={laboratoryType}
                        onChange={(e) => {
                          setLaboratoryType(e.target.value);
                          setFieldErrors((p) => ({ ...p, laboratoryType: '' }));
                        }}
                        className={INPUT_CLASS}
                      >
                        <option value="">Select laboratory type</option>
                        {LAB_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.laboratoryType ? (
                        <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.laboratoryType}</p>
                      ) : null}
                    </div>

                    <div>
                      <label htmlFor="lp-branches" className="mb-1.5 block text-xs font-semibold text-[#344054]">
                        Number of Branches
                      </label>
                      <input
                        id="lp-branches"
                        type="number"
                        min={1}
                        value={branchCount}
                        onChange={(e) => setBranchCount(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div>
                      <label htmlFor="lp-years" className="mb-1.5 block text-xs font-semibold text-[#344054]">
                        Years of Operation <span className="text-[#98A2B3]">(Optional)</span>
                      </label>
                      <input
                        id="lp-years"
                        type="number"
                        min={0}
                        placeholder="e.g. 5"
                        value={yearsOfOperation}
                        onChange={(e) => setYearsOfOperation(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div>
                      <label htmlFor="lp-website" className="mb-1.5 block text-xs font-semibold text-[#344054]">
                        Website <span className="text-[#98A2B3]">(Optional)</span>
                      </label>
                      <input
                        id="lp-website"
                        type="text"
                        placeholder="https://yourlab.in"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                </FormSection>

                {/* Section 3: Location & Serviceable PIN Codes */}
                <FormSection
                  step={3}
                  title="Location & Serviceable PIN Codes"
                  description="Required — your selected state, city, and PIN code route this request to the right regional admin."
                  Icon={MapPinned}
                  isComplete={stepDone[3]}
                >
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <label htmlFor="lp-state" className="mb-1.5 block text-xs font-semibold text-[#344054]">
                          State <span className="text-[#DC2626]">*</span>
                        </label>
                        <select
                          id="lp-state"
                          value={state}
                          onChange={(e) => {
                            setState(e.target.value);
                            setCity('');
                            setCustomCity('');
                            setFieldErrors((p) => ({ ...p, state: '' }));
                          }}
                          className={INPUT_CLASS}
                        >
                          <option value="">Select state</option>
                          {stateNames.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                        {fieldErrors.state ? (
                          <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.state}</p>
                        ) : null}
                      </div>

                      <div>
                        <label htmlFor="lp-city" className="mb-1.5 block text-xs font-semibold text-[#344054]">
                          City <span className="text-[#DC2626]">*</span>
                        </label>
                        <select
                          id="lp-city"
                          value={city}
                          disabled={!state}
                          onChange={(e) => {
                            setCity(e.target.value);
                            setFieldErrors((p) => ({ ...p, city: '' }));
                          }}
                          className={INPUT_CLASS}
                        >
                          <option value="">{state ? 'Select city' : 'Select state first'}</option>
                          {cityOptions.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                          <option value="__OTHER__">Other city…</option>
                        </select>
                        {fieldErrors.city ? (
                          <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.city}</p>
                        ) : null}
                      </div>

                      {city === '__OTHER__' ? (
                        <div>
                          <label htmlFor="lp-custom-city" className="mb-1.5 block text-xs font-semibold text-[#344054]">
                            Enter City Name <span className="text-[#DC2626]">*</span>
                          </label>
                          <input
                            id="lp-custom-city"
                            type="text"
                            placeholder="Enter city"
                            value={customCity}
                            onChange={(e) => {
                              setCustomCity(e.target.value);
                              setFieldErrors((p) => ({ ...p, city: '' }));
                            }}
                            className={INPUT_CLASS}
                          />
                        </div>
                      ) : null}

                      <div>
                        <label htmlFor="lp-pin" className="mb-1.5 block text-xs font-semibold text-[#344054]">
                          Primary PIN Code <span className="text-[#DC2626]">*</span>
                        </label>
                        <input
                          id="lp-pin"
                          type="text"
                          maxLength={6}
                          placeholder="6-digit PIN"
                          value={primaryPincode}
                          onChange={(e) => {
                            setPrimaryPincode(e.target.value.replace(/\D/g, '').slice(0, 6));
                            setFieldErrors((p) => ({ ...p, primaryPincode: '' }));
                          }}
                          className={INPUT_CLASS}
                        />
                        {fieldErrors.primaryPincode ? (
                          <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.primaryPincode}</p>
                        ) : null}
                      </div>

                      <div className={city === '__OTHER__' ? 'lg:col-span-4' : 'lg:col-span-1 md:col-span-2'}>
                        <label htmlFor="lp-address" className="mb-1.5 block text-xs font-semibold text-[#344054]">
                          Laboratory Address <span className="text-[#DC2626]">*</span>
                        </label>
                        <input
                          id="lp-address"
                          type="text"
                          placeholder="Street, Landmark, Area"
                          value={laboratoryAddress}
                          onChange={(e) => {
                            setLaboratoryAddress(e.target.value);
                            setFieldErrors((p) => ({ ...p, laboratoryAddress: '' }));
                          }}
                          className={INPUT_CLASS}
                        />
                        {fieldErrors.laboratoryAddress ? (
                          <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.laboratoryAddress}</p>
                        ) : null}
                      </div>
                    </div>

                    <ServicePinSelector
                      variant="laboratory"
                      selectedPincodes={selectedServicePincodes}
                      onChange={setSelectedServicePincodes}
                    />
                  </div>
                </FormSection>

                {/* Section 4: Testing Capabilities & Accreditation */}
                <FormSection
                  step={4}
                  title="Testing Capabilities & Accreditation"
                  description="Tell us about your NABL accreditation, daily sample capacity, and test departments."
                  Icon={FlaskConical}
                  isComplete={stepDone[4]}
                >
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div>
                        <label htmlFor="lp-accred" className="mb-1.5 block text-xs font-semibold text-[#344054]">
                          NABL Accreditation Status <span className="text-[#DC2626]">*</span>
                        </label>
                        <select
                          id="lp-accred"
                          value={accreditationStatus}
                          onChange={(e) => {
                            setAccreditationStatus(e.target.value);
                            setFieldErrors((p) => ({ ...p, accreditationStatus: '' }));
                          }}
                          className={INPUT_CLASS}
                        >
                          <option value="">Select accreditation status</option>
                          {ACCREDITATION_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                        {fieldErrors.accreditationStatus ? (
                          <p className="mt-1 text-xs font-medium text-[#DC2626]">
                            {fieldErrors.accreditationStatus}
                          </p>
                        ) : null}
                      </div>

                      <div>
                        <label htmlFor="lp-capacity" className="mb-1.5 block text-xs font-semibold text-[#344054]">
                          Daily Testing Capacity <span className="text-[#98A2B3]">(Optional)</span>
                        </label>
                        <input
                          id="lp-capacity"
                          type="number"
                          min={0}
                          placeholder="Approx. samples per day"
                          value={dailyTestingCapacity}
                          onChange={(e) => setDailyTestingCapacity(e.target.value)}
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <div>
                      <p className="mb-2 text-xs font-semibold text-[#344054]">
                        Testing Categories <span className="text-[#98A2B3]">(Select all that apply)</span>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {TESTING_CATEGORIES.map((cat) => {
                          const selected = testingCategories.includes(cat);
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => toggleCategory(cat)}
                              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                                selected
                                  ? 'border-[#16A34A] bg-[#F0FDF4] text-[#15803D]'
                                  : 'border-[#E4E7EC] bg-white text-[#344054] hover:border-[#F3DC9A]'
                              }`}
                            >
                              {cat}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="lp-notes" className="mb-1.5 block text-xs font-semibold text-[#344054]">
                        Additional Information <span className="text-[#98A2B3]">(Optional)</span>
                      </label>
                      <textarea
                        id="lp-notes"
                        rows={3}
                        maxLength={1500}
                        placeholder="Equipment highlights, turnaround commitments, or partnership notes..."
                        value={additionalInformation}
                        onChange={(e) => setAdditionalInformation(e.target.value)}
                        className="w-full rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-sm text-[#101828] placeholder:text-[#98A2B3] focus:border-[#FDEC00] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FDEC00]/25"
                      />
                    </div>
                  </div>
                </FormSection>

                {/* Section 5: Authorization & Declaration */}
                <FormSection
                  step={5}
                  title="Authorization & Declaration"
                  description="Confirm your authority to represent this laboratory and review our partnership terms."
                  Icon={ShieldCheck}
                  isComplete={stepDone[5]}
                >
                  <div className="space-y-3">
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#F3DC9A] bg-[#FFFBEB]/70 p-4 text-xs text-[#344054]">
                      <input
                        type="checkbox"
                        checked={consentAccepted}
                        onChange={(e) => {
                          setConsentAccepted(e.target.checked);
                          setFieldErrors((p) => ({ ...p, declaration: '' }));
                        }}
                        className="mt-0.5 h-4 w-4 rounded border-[#D0D5DD] accent-[#047857]"
                      />
                      <span>
                        <strong className="text-[#101828]">
                          Laboratory Authorization &amp; Verification Declaration{' '}
                          <span className="text-[#DC2626]">*</span>
                        </strong>
                        <span className="mt-1 block leading-relaxed">
                          I confirm that I am authorized to submit this collaboration request on
                          behalf of the laboratory and that all details provided are accurate. I
                          understand that activation requires regional admin verification.
                        </span>
                      </span>
                    </label>

                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E4E7EC] bg-white p-4 text-xs text-[#344054]">
                      <input
                        type="checkbox"
                        checked={privacyPolicyAccepted}
                        onChange={(e) => {
                          setPrivacyPolicyAccepted(e.target.checked);
                          setFieldErrors((p) => ({ ...p, declaration: '' }));
                        }}
                        className="mt-0.5 h-4 w-4 rounded border-[#D0D5DD] accent-[#047857]"
                      />
                      <span>
                        I agree to the{' '}
                        <Link to="/terms" className="font-bold text-[#A16207] underline">
                          Terms &amp; Conditions
                        </Link>{' '}
                        and{' '}
                        <Link to="/privacy-policy" className="font-bold text-[#A16207] underline">
                          Privacy Policy
                        </Link>
                        . <span className="text-[#DC2626]">*</span>
                      </span>
                    </label>

                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E4E7EC] bg-white p-3.5 text-xs text-[#475467]">
                      <input
                        type="checkbox"
                        checked={marketingConsent}
                        onChange={(e) => setMarketingConsent(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-[#D0D5DD] accent-[#047857]"
                      />
                      <span>
                        Send me updates about Pathline diagnostic partnership programs and
                        opportunities (optional).
                      </span>
                    </label>

                    {fieldErrors.declaration ? (
                      <p className="text-xs font-medium text-[#DC2626]">{fieldErrors.declaration}</p>
                    ) : null}
                  </div>
                </FormSection>

                {/* Submit Bar */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-[#F3DC9A] bg-[#FFFCF2] px-6 py-4 shadow-sm">
                  <p className="text-xs text-[#475467]">
                    {completedCount === 5
                      ? 'All 5 sections are complete. Ready to submit your laboratory request!'
                      : `${5 - completedCount} section${5 - completedCount > 1 ? 's' : ''} remaining before submission.`}
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#047857] px-8 text-sm font-bold text-white shadow-sm transition hover:bg-[#065F46] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Submitting Request...
                      </>
                    ) : (
                      'Submit Collaboration Request'
                    )}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </MainLayout>
  );
}
