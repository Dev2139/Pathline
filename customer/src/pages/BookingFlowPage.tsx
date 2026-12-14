import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  MapPin,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';
import { LoadingSkeleton, YellowButton } from '../components/ui/Primitives';
import { useAuthStore } from '../stores/authStore';
import { ApiClientError } from '@pathline/api-client';
import {
  marketplaceService,
  type BookingAddressRecord,
  type BookingDraftData,
  type BookingPatientRecord,
  type BookingSlotOption,
  type CustomerProfile,
} from '../services/marketplaceService';
import { formatInr } from '../utils/format';

const STEPS = ['Patient', 'Address', 'Collection slot', 'Payment & consent'];
const RELATIONSHIPS = [
  'Spouse',
  'Father',
  'Mother',
  'Son',
  'Daughter',
  'Brother',
  'Sister',
  'Grandfather',
  'Grandmother',
  'Other',
] as const;

const inputClass =
  'mt-1 h-11 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 text-sm text-[#101828] outline-none focus:border-[#D9A900] focus:ring-2 focus:ring-[#FFCC00]/30';
const primaryButtonClass =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#FFCC00] px-5 text-sm font-bold text-[#101828] hover:bg-[#F5B800] disabled:cursor-not-allowed disabled:opacity-50';

function todayInIndia(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

export const BookingFlowPage: React.FC = () => {
  const { draftId: routeDraftId } = useParams<{ draftId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);
  const packageId = searchParams.get('packageId') ?? '';
  const testId = searchParams.get('testId') ?? '';
  const requestedMembers = searchParams.get('memberCount') === '2' ? 2 : 1;

  const [authChecked, setAuthChecked] = useState(false);
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [draft, setDraft] = useState<BookingDraftData | null>(null);
  const [loading, setLoading] = useState(true);
  const [draftLoadAttempt, setDraftLoadAttempt] = useState(0);
  const [working, setWorking] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [phone, setPhone] = useState('');
  const [demoPhone, setDemoPhone] = useState<string | null>(null);
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtp, setDemoOtp] = useState(false);
  const [demoCompleted, setDemoCompleted] = useState(false);
  const [otp, setOtp] = useState(Array<string>(6).fill(''));
  const [resendSeconds, setResendSeconds] = useState(0);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const initializedFor = useRef('');
  const [step, setStep] = useState(0);
  const [selectedPatientIds, setSelectedPatientIds] = useState<string[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [selectedDate, setSelectedDate] = useState(todayInIndia());
  const [slots, setSlots] = useState<BookingSlotOption[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [profileForm, setProfileForm] = useState({
    fullName: '',
    email: '',
    dateOfBirth: '',
    gender: 'Other' as 'Male' | 'Female' | 'Other',
  });
  const [newPatient, setNewPatient] = useState({
    fullName: '',
    relationship: 'Spouse' as (typeof RELATIONSHIPS)[number],
    dateOfBirth: '',
    gender: 'Other' as 'Male' | 'Female' | 'Other',
    phone: '',
    consentConfirmed: false,
  });
  const [newAddress, setNewAddress] = useState({
    label: 'Home' as 'Home' | 'Office' | 'Other',
    houseNumber: '',
    buildingName: '',
    street: '',
    area: '',
    landmark: '',
    pincode: '',
  });

  const profileComplete = Boolean(customer?.fullName && customer.dateOfBirth && customer.gender);
  const patients = draft?.patients ?? [];
  const addresses = draft?.addresses ?? [];

  const setCustomerSession = (profile: CustomerProfile) => {
    setCustomer(profile);
    setSession({
      id: profile.id,
      name: profile.fullName || 'Customer',
      phone: profile.phone,
      email: profile.email || undefined,
    });
    setProfileForm({
      fullName: profile.fullName,
      email: profile.email,
      dateOfBirth: profile.dateOfBirth,
      gender: profile.gender || 'Other',
    });
  };

  const loadDraft = async (id: string) => {
    const data = await marketplaceService.getBookingDraft(id);
    setDraft(data);
    setSelectedPatientIds(data.selectedPatientIds ?? []);
    setSelectedAddressId(data.selectedAddressId ?? '');
    setSelectedSlotId(data.selectedSlot?.id ?? '');
    setStep(Math.max(0, Math.min(STEPS.length - 1, data.currentStep - 1)));
  };

  useEffect(() => {
    let active = true;
    void marketplaceService
      .getCustomerOtpMode()
      .then((config) => {
        if (active && config.demoMode && config.demoPhone) {
          setDemoPhone(config.demoPhone);
          setPhone(config.demoPhone);
        }
      })
      .catch((configError: unknown) => {
        if (active) {
          setErrorMessage(
            configError instanceof Error
              ? `Unable to load sign-in configuration: ${configError.message}`
              : 'Unable to load sign-in configuration.',
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        let profile: CustomerProfile;
        try {
          profile = await marketplaceService.getCustomerProfile();
        } catch (error) {
          if (!(error instanceof ApiClientError) || error.status !== 401) throw error;
          const config = await marketplaceService.getCustomerOtpMode();
          if (!config.demoMode) {
            if (active) setCustomer(null);
            return;
          }
          profile = await marketplaceService.startCustomerDemoSession();
        }
        if (active) setCustomerSession(profile);
      } catch (error: unknown) {
        if (!active) return;
        setErrorMessage(
          error instanceof Error ? error.message : 'Unable to verify your customer session.',
        );
      } finally {
        if (active) {
          setAuthChecked(true);
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!customer || !authChecked) return;
    const key = `${customer.id}:${routeDraftId ?? 'new'}:${packageId}:${testId}:${requestedMembers}`;
    if (initializedFor.current === key) return;
    initializedFor.current = key;
    setLoading(true);
    const operation = routeDraftId
      ? loadDraft(routeDraftId)
      : packageId
        ? marketplaceService.createBookingDraft(packageId, requestedMembers).then((data) => {
            setDraft(data);
            setSelectedPatientIds([]);
            setSelectedAddressId('');
            setStep(0);
            navigate(`/booking/${data.draftId}`, { replace: true });
          })
        : testId
          ? marketplaceService.createTestBookingDraft(testId, requestedMembers).then((data) => {
              setDraft(data);
              setSelectedPatientIds([]);
              setSelectedAddressId('');
              setStep(0);
              navigate(`/booking/${data.draftId}`, { replace: true });
            })
          : Promise.reject(new Error('Choose a test or package before starting a booking.'));
    void operation
      .catch((error: unknown) => {
        initializedFor.current = '';
        setErrorMessage(error instanceof Error ? error.message : 'Unable to load booking details.');
      })
      .finally(() => setLoading(false));
  }, [authChecked, customer, draftLoadAttempt, navigate, packageId, testId, requestedMembers, routeDraftId]);

  useEffect(() => {
    if (!otpSent || resendSeconds <= 0) return undefined;
    const timer = window.setTimeout(
      () => setResendSeconds((seconds) => Math.max(0, seconds - 1)),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [otpSent, resendSeconds]);

  useEffect(() => {
    if (!draft || step !== 2) return;
    let active = true;
    void marketplaceService
      .getBookingSlots(draft.draftId, selectedDate)
      .then((available) => {
        if (active) {
          setSlots(available);
          if (!available.some((slot) => slot.id === selectedSlotId)) setSelectedSlotId('');
        }
      })
      .catch((error: unknown) => {
        if (active)
          setErrorMessage(
            error instanceof Error ? error.message : 'Unable to load collection slots.',
          );
      });
    return () => {
      active = false;
    };
  }, [draft, selectedDate, selectedSlotId, step]);

  const handleRequestOtp = async (event?: React.FormEvent) => {
    event?.preventDefault();
    setWorking(true);
    setErrorMessage('');
    try {
      const result = await marketplaceService.requestCustomerOtp(phone);
      setPhone(phone.replace(/\D/g, '').slice(-10));
      setOtpSent(true);
      setDemoOtp(result.demoMode);
      setResendSeconds(result.resendInSeconds);
      setOtp(Array<string>(6).fill(''));
      window.setTimeout(() => otpRefs.current[0]?.focus(), 0);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to send a verification code.',
      );
    } finally {
      setWorking(false);
    }
  };

  const handleVerifyOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    const code = otp.join('');
    if (code.length !== 6) {
      setErrorMessage('Enter the complete 6-digit verification code.');
      return;
    }
    setWorking(true);
    setErrorMessage('');
    try {
      await marketplaceService.verifyCustomerOtp(phone, code);
      const profile = await marketplaceService.getCustomerProfile();
      setCustomerSession(profile);
      setOtpSent(false);
      setOtp(Array<string>(6).fill(''));
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'The verification code could not be confirmed.',
      );
    } finally {
      setWorking(false);
    }
  };

  const handleOtpInput = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    setOtp((current) => current.map((item, position) => (position === index ? digit : item)));
    if (digit && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpPaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    event.preventDefault();
    const digits = Array.from({ length: 6 }, (_, index) => pasted[index] ?? '');
    setOtp(digits);
    otpRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const refreshDraft = async () => {
    if (!draft) return;
    await loadDraft(draft.draftId);
  };

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!customer) return;
    setWorking(true);
    setErrorMessage('');
    try {
      const profile = await marketplaceService.updateCustomerProfile(profileForm);
      setCustomerSession(profile);
      await refreshDraft();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to save profile details.');
    } finally {
      setWorking(false);
    }
  };

  const addFamilyPatient = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    setWorking(true);
    setErrorMessage('');
    try {
      await marketplaceService.createBookingPatient({
        ...newPatient,
        phone: newPatient.phone || undefined,
        consentConfirmed: true,
      });
      setNewPatient({
        fullName: '',
        relationship: 'Spouse',
        dateOfBirth: '',
        gender: 'Other',
        phone: '',
        consentConfirmed: false,
      });
      await refreshDraft();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to add patient.');
    } finally {
      setWorking(false);
    }
  };

  const continueFromPatients = async () => {
    if (!draft) return;
    setWorking(true);
    setErrorMessage('');
    try {
      await marketplaceService.selectBookingPatients(draft.draftId, selectedPatientIds);
      await refreshDraft();
      setStep(1);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Choose the required patient profiles.',
      );
    } finally {
      setWorking(false);
    }
  };

  const saveAddress = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    setWorking(true);
    setErrorMessage('');
    try {
      const address = await marketplaceService.createBookingAddress(newAddress);
      await marketplaceService.selectBookingAddress(draft.draftId, address._id);
      setSelectedAddressId(address._id);
      await refreshDraft();
      setStep(2);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to save or verify this address.',
      );
    } finally {
      setWorking(false);
    }
  };

  const continueFromAddress = async () => {
    if (!draft || !selectedAddressId) {
      setErrorMessage('Select or add a collection address.');
      return;
    }
    setWorking(true);
    setErrorMessage('');
    try {
      await marketplaceService.selectBookingAddress(draft.draftId, selectedAddressId);
      await refreshDraft();
      setStep(2);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'This address is not serviceable for the package.',
      );
    } finally {
      setWorking(false);
    }
  };

  const reserveSlot = async () => {
    if (!draft || !selectedSlotId) {
      setErrorMessage('Choose an available collection time.');
      return;
    }
    setWorking(true);
    setErrorMessage('');
    try {
      await marketplaceService.reserveBookingSlot(draft.draftId, selectedSlotId);
      await refreshDraft();
      setStep(3);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'That collection time is no longer available.',
      );
    } finally {
      setWorking(false);
    }
  };

  const confirmBooking = async () => {
    if (!draft) return;
    setWorking(true);
    setErrorMessage('');
    try {
      await marketplaceService.setBookingPaymentMethod(draft.draftId, 'PAY_AT_COLLECTION');
      await marketplaceService.acceptBookingConsent(draft.draftId);
      const booking = await marketplaceService.confirmBookingDraft(draft.draftId);
      toast.success(`Booking ${booking.bookingNumber} confirmed.`);
      navigate(`/booking-success/${encodeURIComponent(booking.id)}`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to confirm this booking.');
    } finally {
      setWorking(false);
    }
  };

  const finishDemo = async () => {
    if (!draft || !draft.consentAccepted) return;
    setWorking(true);
    setErrorMessage('');
    try {
      await marketplaceService.setBookingPaymentMethod(draft.draftId, 'PAY_AT_COLLECTION');
      setDemoCompleted(true);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to finish the demo flow.');
    } finally {
      setWorking(false);
    }
  };

  if (loading || !authChecked) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
          <LoadingSkeleton count={4} />
        </div>
      </MainLayout>
    );
  }

  if (!customer) {
    return (
      <MainLayout>
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[#101828]/50 px-4 py-8">
          <div className="mx-auto flex min-h-full max-w-lg items-center">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="booking-auth-title"
              className="w-full rounded-2xl border border-[#EAECF0] bg-white p-6 shadow-xl sm:p-8"
            >
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF4C2]">
              <ShieldCheck className="h-6 w-6 text-[#A16207]" />
            </div>
            <h1 id="booking-auth-title" className="text-2xl font-extrabold text-[#101828]">
              Secure your booking
            </h1>
            <p className="mt-2 text-sm text-[#667085]">
              Verify your mobile number to manage patient details and confirm your package booking.
            </p>
            {packageId ? (
              <p className="mt-3 rounded-lg bg-[#FFF9E5] px-3 py-2 text-sm text-[#475467]">
                Your selected package
                {requestedMembers === 2 ? ' and two-member selection' : ''} will be kept while you
                verify.
              </p>
            ) : null}
            {!otpSent ? (
              <form className="mt-6 space-y-4" onSubmit={handleRequestOtp}>
                <label
                  className="block text-sm font-semibold text-[#344054]"
                  htmlFor="booking-phone"
                >
                  Mobile number
                </label>
                <div className="flex">
                  <span className="flex h-11 items-center rounded-l-lg border border-r-0 border-[#D0D5DD] bg-[#F9FAFB] px-3 text-sm text-[#475467]">
                    +91
                  </span>
                  <input
                    id="booking-phone"
                    className={`${inputClass} mt-0 rounded-l-none`}
                    inputMode="tel"
                    autoComplete="tel-national"
                    maxLength={10}
                    value={phone}
                    readOnly={Boolean(demoPhone)}
                    onChange={(event) =>
                      setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))
                    }
                    required
                    aria-label="10 digit Indian mobile number"
                  />
                </div>
                {demoPhone ? (
                  <p className="text-sm font-semibold text-[#A16207]">
                    Demo account: +91 {demoPhone}. Use fictional details only.
                  </p>
                ) : null}
                {errorMessage ? (
                  <p role="alert" className="text-sm text-red-600">
                    {errorMessage}
                  </p>
                ) : null}
                <button
                  className={`${primaryButtonClass} w-full`}
                  disabled={working || phone.length !== 10}
                >
                  {working ? 'Sending code…' : 'Send verification code'}
                </button>
              </form>
            ) : (
              <form className="mt-6 space-y-5" onSubmit={handleVerifyOtp}>
                <p className="text-sm text-[#475467]">
                  Enter the 6-digit code sent to +91 {phone}.
                </p>
                {demoOtp ? (
                  <p className="text-sm font-semibold text-[#A16207]">
                    Demo mode: enter 123456.
                  </p>
                ) : null}
                <div
                  className="flex justify-between gap-2"
                  aria-label="Six-digit verification code"
                >
                  {otp.map((digit, index) => (
                    <input
                      key={index}
                      ref={(element) => {
                        otpRefs.current[index] = element;
                      }}
                      value={digit}
                      onChange={(event) => handleOtpInput(index, event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Backspace' && !otp[index] && index > 0)
                          otpRefs.current[index - 1]?.focus();
                      }}
                      onPaste={handleOtpPaste}
                      aria-label={`Verification digit ${index + 1}`}
                      inputMode="numeric"
                      autoComplete={index === 0 ? 'one-time-code' : 'off'}
                      maxLength={1}
                      className="h-12 w-11 rounded-lg border border-[#D0D5DD] text-center text-lg font-bold focus:border-[#D9A900] focus:outline-none focus:ring-2 focus:ring-[#FFCC00]/30 sm:w-14"
                    />
                  ))}
                </div>
                {errorMessage ? (
                  <p role="alert" className="text-sm text-red-600">
                    {errorMessage}
                  </p>
                ) : null}
                <button
                  className={`${primaryButtonClass} w-full`}
                  disabled={working || otp.join('').length !== 6}
                >
                  {working ? 'Verifying…' : 'Verify and continue'}
                </button>
                <div className="flex justify-between text-sm">
                  <button
                    type="button"
                    className="font-semibold text-[#475467]"
                    onClick={() => {
                      setOtpSent(false);
                      setOtp(Array<string>(6).fill(''));
                    }}
                  >
                    Change number
                  </button>
                  <button
                    type="button"
                    disabled={working || resendSeconds > 0}
                    className="font-semibold text-[#9A6B00] disabled:text-[#98A2B3]"
                    onClick={() => void handleRequestOtp()}
                  >
                    {resendSeconds > 0 ? `Resend in ${resendSeconds}s` : 'Resend code'}
                  </button>
                </div>
              </form>
            )}
            </section>
          </div>
        </div>
      </MainLayout>
    );
  }

  if (!draft) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-8">
          <section className="rounded-2xl border border-[#EAECF0] bg-white p-7">
            <h1 className="text-xl font-bold text-[#101828]">Booking could not be started</h1>
            <p className="mt-2 text-sm text-[#667085]">
              {errorMessage || 'The selected package is unavailable.'}
            </p>
            {(packageId || routeDraftId) && (
              <button
                type="button"
                className="mt-5 mr-3 rounded-lg border border-[#D0D5DD] px-4 py-2 text-sm font-semibold text-[#344054]"
                onClick={() => {
                  setErrorMessage('');
                  setDraftLoadAttempt((attempt) => attempt + 1);
                }}
              >
                Try again
              </button>
            )}
            <YellowButton className="mt-5" onClick={() => navigate('/packages')}>
              Browse packages
            </YellowButton>
          </section>
        </div>
      </MainLayout>
    );
  }

  const togglePatient = (patient: BookingPatientRecord) => {
    setSelectedPatientIds((current) => {
      if (current.includes(patient._id)) return current.filter((id) => id !== patient._id);
      if (current.length >= draft.memberCount) return [...current.slice(1), patient._id];
      return [...current, patient._id];
    });
  };

  const addressSummary = (address: BookingAddressRecord) =>
    [
      address.houseNumber,
      address.buildingName,
      address.street,
      address.area,
      address.landmark,
      address.city,
      address.pincode,
    ]
      .filter(Boolean)
      .join(', ');

  return (
    <MainLayout>
      <div className="mx-auto max-w-5xl px-4 py-7 sm:px-8 lg:py-10">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-wider text-[#9A6B00]">
            Secure package booking
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-[#101828] sm:text-3xl">
            {draft.package.name}
          </h1>
          <p className="mt-2 text-sm text-[#667085]">
            {draft.memberCount} {draft.memberCount === 1 ? 'member' : 'members'} ·{' '}
            {formatInr(draft.totalPaise)} total
          </p>
        </div>

        <ol className="mb-7 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {STEPS.map((label, index) => (
            <li
              key={label}
              className={`rounded-lg border px-3 py-2 text-center text-xs font-semibold ${
                index === step
                  ? 'border-[#FFCC00] bg-[#FFF4C2] text-[#101828]'
                  : index < step
                    ? 'border-[#BBF7D0] bg-[#DCFCE7] text-[#15803D]'
                    : 'border-[#EAECF0] bg-white text-[#667085]'
              }`}
            >
              {index + 1}. {label}
            </li>
          ))}
        </ol>

        <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
          <section className="min-w-0 rounded-2xl border border-[#EAECF0] bg-white p-5 shadow-sm sm:p-7">
            {!profileComplete ? (
              <form className="space-y-4" onSubmit={saveProfile}>
                <h2 className="flex items-center gap-2 text-lg font-bold text-[#101828]">
                  <UserRound className="h-5 w-5 text-[#A16207]" /> Complete your profile
                </h2>
                <p className="text-sm text-[#667085]">
                  Your profile is used to create your own patient record and booking receipt.
                </p>
                <label className="block text-sm font-medium text-[#344054]">
                  Full name
                  <input
                    className={inputClass}
                    value={profileForm.fullName}
                    onChange={(event) =>
                      setProfileForm({ ...profileForm, fullName: event.target.value })
                    }
                    required
                    minLength={2}
                  />
                </label>
                <label className="block text-sm font-medium text-[#344054]">
                  Email (optional)
                  <input
                    className={inputClass}
                    type="email"
                    value={profileForm.email}
                    onChange={(event) =>
                      setProfileForm({ ...profileForm, email: event.target.value })
                    }
                  />
                </label>
                <label className="block text-sm font-medium text-[#344054]">
                  Date of birth
                  <input
                    className={inputClass}
                    type="date"
                    max={todayInIndia()}
                    value={profileForm.dateOfBirth}
                    onChange={(event) =>
                      setProfileForm({ ...profileForm, dateOfBirth: event.target.value })
                    }
                    required
                  />
                </label>
                <label className="block text-sm font-medium text-[#344054]">
                  Gender
                  <select
                    className={inputClass}
                    value={profileForm.gender}
                    onChange={(event) =>
                      setProfileForm({
                        ...profileForm,
                        gender: event.target.value as 'Male' | 'Female' | 'Other',
                      })
                    }
                  >
                    <option>Female</option>
                    <option>Male</option>
                    <option>Other</option>
                  </select>
                </label>
                {errorMessage ? (
                  <p role="alert" className="text-sm text-red-600">
                    {errorMessage}
                  </p>
                ) : null}
                <button className={primaryButtonClass} disabled={working}>
                  {working ? 'Saving…' : 'Save profile'}
                </button>
              </form>
            ) : null}

            {profileComplete && step === 0 ? (
              <div className="space-y-5">
                <h2 className="flex items-center gap-2 text-lg font-bold text-[#101828]">
                  <UserRound className="h-5 w-5 text-[#A16207]" />
                  Select {draft.memberCount === 1 ? 'a patient' : 'two patients'}
                </h2>
                <p className="text-sm text-[#667085]">
                  Choose who will have samples collected. Family profiles require consent from the
                  patient or guardian.
                </p>
                {patients.length ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {patients.map((patient) => {
                      const chosen = selectedPatientIds.includes(patient._id);
                      return (
                        <button
                          key={patient._id}
                          type="button"
                          aria-pressed={chosen}
                          onClick={() => togglePatient(patient)}
                          className={`rounded-xl border p-4 text-left ${chosen ? 'border-[#D9A900] bg-[#FFF9E5]' : 'border-[#EAECF0] hover:bg-[#F9FAFB]'}`}
                        >
                          <span className="flex items-center justify-between gap-2 font-semibold text-[#101828]">
                            {patient.fullName}
                            {chosen ? <CheckCircle2 className="h-5 w-5 text-[#16835D]" /> : null}
                          </span>
                          <span className="mt-1 block text-xs text-[#667085]">
                            {patient.relationship} · {patient.gender} ·{' '}
                            {patient.dateOfBirth.slice(0, 10)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="rounded-lg bg-[#F9FAFB] p-4 text-sm text-[#667085]">
                    Your profile is being added as the primary patient. Reload this step if it does
                    not appear.
                  </p>
                )}

                <details className="rounded-xl border border-[#EAECF0] p-4">
                  <summary className="cursor-pointer text-sm font-semibold text-[#344054]">
                    Add a family member
                  </summary>
                  <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={addFamilyPatient}>
                    <label className="text-xs font-semibold text-[#344054]">
                      Full name
                      <input
                        className={inputClass}
                        value={newPatient.fullName}
                        onChange={(event) =>
                          setNewPatient({ ...newPatient, fullName: event.target.value })
                        }
                        required
                        minLength={2}
                      />
                    </label>
                    <label className="text-xs font-semibold text-[#344054]">
                      Relationship
                      <select
                        className={inputClass}
                        value={newPatient.relationship}
                        onChange={(event) =>
                          setNewPatient({
                            ...newPatient,
                            relationship: event.target.value as (typeof RELATIONSHIPS)[number],
                          })
                        }
                      >
                        {RELATIONSHIPS.map((relationship) => (
                          <option key={relationship}>{relationship}</option>
                        ))}
                      </select>
                    </label>
                    <label className="text-xs font-semibold text-[#344054]">
                      Date of birth
                      <input
                        className={inputClass}
                        type="date"
                        max={todayInIndia()}
                        value={newPatient.dateOfBirth}
                        onChange={(event) =>
                          setNewPatient({ ...newPatient, dateOfBirth: event.target.value })
                        }
                        required
                      />
                    </label>
                    <label className="text-xs font-semibold text-[#344054]">
                      Gender
                      <select
                        className={inputClass}
                        value={newPatient.gender}
                        onChange={(event) =>
                          setNewPatient({
                            ...newPatient,
                            gender: event.target.value as 'Male' | 'Female' | 'Other',
                          })
                        }
                      >
                        <option>Female</option>
                        <option>Male</option>
                        <option>Other</option>
                      </select>
                    </label>
                    <label className="text-xs font-semibold text-[#344054] sm:col-span-2">
                      Patient mobile (optional)
                      <input
                        className={inputClass}
                        inputMode="tel"
                        maxLength={10}
                        value={newPatient.phone}
                        onChange={(event) =>
                          setNewPatient({
                            ...newPatient,
                            phone: event.target.value.replace(/\D/g, '').slice(0, 10),
                          })
                        }
                      />
                    </label>
                    <label className="flex items-start gap-2 text-xs text-[#475467] sm:col-span-2">
                      <input
                        type="checkbox"
                        checked={newPatient.consentConfirmed}
                        onChange={(event) =>
                          setNewPatient({ ...newPatient, consentConfirmed: event.target.checked })
                        }
                        required
                        className="mt-0.5 accent-[#D9A900]"
                      />
                      I confirm that I am authorized to add this patient and consent to booking on
                      their behalf.
                    </label>
                    <button
                      className={`${primaryButtonClass} sm:col-span-2`}
                      disabled={working || !newPatient.consentConfirmed}
                    >
                      {working ? 'Saving…' : 'Add patient'}
                    </button>
                  </form>
                </details>
                {errorMessage ? (
                  <p role="alert" className="text-sm text-red-600">
                    {errorMessage}
                  </p>
                ) : null}
                <div className="flex justify-end">
                  <button
                    className={primaryButtonClass}
                    onClick={() => void continueFromPatients()}
                    disabled={working || selectedPatientIds.length !== draft.memberCount}
                  >
                    Continue to address <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : null}

            {profileComplete && step === 1 ? (
              <div className="space-y-5">
                <h2 className="flex items-center gap-2 text-lg font-bold text-[#101828]">
                  <MapPin className="h-5 w-5 text-[#A16207]" />
                  Collection address
                </h2>
                {addresses.length ? (
                  <div className="grid gap-3">
                    {addresses.map((address) => (
                      <button
                        key={address._id}
                        type="button"
                        aria-pressed={selectedAddressId === address._id}
                        onClick={() => setSelectedAddressId(address._id)}
                        className={`rounded-xl border p-4 text-left ${selectedAddressId === address._id ? 'border-[#D9A900] bg-[#FFF9E5]' : 'border-[#EAECF0]'}`}
                      >
                        <span className="font-semibold text-[#101828]">{address.label}</span>
                        <span className="mt-1 block text-sm text-[#475467]">
                          {addressSummary(address)}
                        </span>
                        <span className="mt-1 block text-xs text-[#667085]">
                          {address.city}, {address.state}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[#667085]">
                    Add an address to check package and home-collection availability in your PIN
                    code.
                  </p>
                )}
                <details
                  className="rounded-xl border border-[#EAECF0] p-4"
                  open={addresses.length === 0}
                >
                  <summary className="cursor-pointer text-sm font-semibold text-[#344054]">
                    Add collection address
                  </summary>
                  <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={saveAddress}>
                    <label className="text-xs font-semibold text-[#344054]">
                      Address type
                      <select
                        className={inputClass}
                        value={newAddress.label}
                        onChange={(event) =>
                          setNewAddress({
                            ...newAddress,
                            label: event.target.value as 'Home' | 'Office' | 'Other',
                          })
                        }
                      >
                        <option>Home</option>
                        <option>Office</option>
                        <option>Other</option>
                      </select>
                    </label>
                    <label className="text-xs font-semibold text-[#344054]">
                      House / flat number
                      <input
                        className={inputClass}
                        value={newAddress.houseNumber}
                        onChange={(event) =>
                          setNewAddress({ ...newAddress, houseNumber: event.target.value })
                        }
                        required
                      />
                    </label>
                    <label className="text-xs font-semibold text-[#344054]">
                      Building (optional)
                      <input
                        className={inputClass}
                        value={newAddress.buildingName}
                        onChange={(event) =>
                          setNewAddress({ ...newAddress, buildingName: event.target.value })
                        }
                      />
                    </label>
                    <label className="text-xs font-semibold text-[#344054]">
                      Street
                      <input
                        className={inputClass}
                        value={newAddress.street}
                        onChange={(event) =>
                          setNewAddress({ ...newAddress, street: event.target.value })
                        }
                        required
                      />
                    </label>
                    <label className="text-xs font-semibold text-[#344054]">
                      Area / locality
                      <input
                        className={inputClass}
                        value={newAddress.area}
                        onChange={(event) =>
                          setNewAddress({ ...newAddress, area: event.target.value })
                        }
                        required
                      />
                    </label>
                    <label className="text-xs font-semibold text-[#344054]">
                      Landmark (optional)
                      <input
                        className={inputClass}
                        value={newAddress.landmark}
                        onChange={(event) =>
                          setNewAddress({ ...newAddress, landmark: event.target.value })
                        }
                      />
                    </label>
                    <label className="text-xs font-semibold text-[#344054]">
                      PIN code
                      <input
                        className={inputClass}
                        inputMode="numeric"
                        maxLength={6}
                        value={newAddress.pincode}
                        onChange={(event) =>
                          setNewAddress({
                            ...newAddress,
                            pincode: event.target.value.replace(/\D/g, '').slice(0, 6),
                          })
                        }
                        required
                      />
                    </label>
                    <button className={`${primaryButtonClass} self-end`} disabled={working}>
                      {working ? 'Checking…' : 'Save and check serviceability'}
                    </button>
                  </form>
                </details>
                {errorMessage ? (
                  <p role="alert" className="text-sm text-red-600">
                    {errorMessage}
                  </p>
                ) : null}
                <div className="flex justify-between">
                  <button
                    className="inline-flex items-center gap-1 text-sm font-semibold text-[#475467]"
                    onClick={() => setStep(0)}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Back
                  </button>
                  <button
                    className={primaryButtonClass}
                    onClick={() => void continueFromAddress()}
                    disabled={working || !selectedAddressId}
                  >
                    Check and continue <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : null}

            {profileComplete && step === 2 ? (
              <div className="space-y-5">
                <h2 className="flex items-center gap-2 text-lg font-bold text-[#101828]">
                  <CalendarDays className="h-5 w-5 text-[#A16207]" />
                  Choose a collection slot
                </h2>
                <label className="block max-w-xs text-sm font-semibold text-[#344054]">
                  Collection date
                  <input
                    className={inputClass}
                    type="date"
                    min={todayInIndia()}
                    value={selectedDate}
                    onChange={(event) => {
                      setSelectedDate(event.target.value);
                      setSelectedSlotId('');
                    }}
                  />
                </label>
                {slots.length ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {slots.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        aria-pressed={selectedSlotId === slot.id}
                        onClick={() => setSelectedSlotId(slot.id)}
                        className={`rounded-xl border p-4 text-left ${selectedSlotId === slot.id ? 'border-[#D9A900] bg-[#FFF9E5]' : 'border-[#EAECF0]'}`}
                      >
                        <span className="font-semibold text-[#101828]">
                          {slot.startTime} – {slot.endTime}
                        </span>
                        <span className="mt-1 block text-xs text-[#667085]">
                          {slot.remaining} available
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl bg-[#F9FAFB] p-4 text-sm text-[#667085]">
                    No collection slots are currently configured for this date and address. Choose
                    another date or try again later.
                  </p>
                )}
                {errorMessage ? (
                  <p role="alert" className="text-sm text-red-600">
                    {errorMessage}
                  </p>
                ) : null}
                <div className="flex justify-between">
                  <button
                    className="inline-flex items-center gap-1 text-sm font-semibold text-[#475467]"
                    onClick={() => setStep(1)}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Back
                  </button>
                  <button
                    className={primaryButtonClass}
                    onClick={() => void reserveSlot()}
                    disabled={working || !selectedSlotId}
                  >
                    {working ? 'Reserving…' : 'Reserve and continue'}{' '}
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : null}

            {profileComplete && step === 3 ? (
              <div className="space-y-5">
                <h2 className="flex items-center gap-2 text-lg font-bold text-[#101828]">
                  <CreditCard className="h-5 w-5 text-[#A16207]" />
                  Payment and confirmation
                </h2>
                <div className="rounded-xl border border-[#EAECF0] p-4">
                  <p className="font-semibold text-[#101828]">Payment options</p>
                  {customer.demoAccount ? (
                    <p className="mt-2 text-sm text-[#667085]">
                      Demo checkout only. No payment will be collected and no real booking will be
                      created.
                    </p>
                  ) : draft.paymentOptions.payAtCollection ? (
                    <label className="mt-3 flex items-start gap-3 text-sm text-[#344054]">
                      <input type="radio" checked readOnly className="mt-1 accent-[#D9A900]" />
                      <span>
                        <strong>Pay at collection</strong>
                        <span className="mt-1 block text-xs text-[#667085]">
                          Payment remains pending until it is collected and verified.
                        </span>
                      </span>
                    </label>
                  ) : (
                    <p className="mt-2 text-sm text-[#667085]">
                      No payment option is currently enabled for this service. Online payment
                      requires a configured gateway; pay-at-collection must be explicitly enabled.
                    </p>
                  )}
                  {customer.demoAccount || draft.paymentOptions.online ? null : (
                    <p className="mt-3 text-xs text-[#667085]">
                      Online payment is unavailable until a payment gateway is configured.
                    </p>
                  )}
                </div>
                <div className="rounded-xl bg-[#FFF9E5] p-4 text-sm text-[#344054]">
                  <p className="font-bold text-[#101828]">Preparation guidance</p>
                  <p className="mt-2 whitespace-pre-line">
                    {draft.package.preparation ||
                      'Follow the preparation instructions provided by the laboratory.'}
                  </p>
                  {draft.package.fastingRequired ? (
                    <p className="mt-2 font-semibold">Fasting is required for this package.</p>
                  ) : null}
                </div>
                <label className="flex items-start gap-3 rounded-xl border border-[#EAECF0] p-4 text-sm text-[#344054]">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.consentAccepted)}
                    onChange={async (event) => {
                      try {
                        await marketplaceService.acceptBookingConsent(
                          draft.draftId,
                          event.target.checked,
                        );
                        await refreshDraft();
                      } catch (error) {
                        setErrorMessage(
                          error instanceof Error ? error.message : 'Unable to record consent.',
                        );
                      }
                    }}
                    className="mt-1 accent-[#D9A900]"
                  />
                  {customer.demoAccount
                    ? 'I confirm these are fictional demo details and understand no real booking or payment will be made.'
                    : 'I confirm the patient information is accurate and consent to Pathline sharing the minimum booking information with the selected laboratory and collection partner.'}
                </label>
                {errorMessage ? (
                  <p role="alert" className="text-sm text-red-600">
                    {errorMessage}
                  </p>
                ) : null}
                <div className="flex justify-between">
                  <button
                    className="inline-flex items-center gap-1 text-sm font-semibold text-[#475467]"
                    onClick={() => setStep(2)}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Back
                  </button>
                  {customer.demoAccount ? (
                    <div className="text-right">
                      {demoCompleted ? (
                        <p className="text-sm font-semibold text-green-700">
                          Demo complete. No booking or payment was created.
                        </p>
                      ) : (
                        <button
                          className={primaryButtonClass}
                          onClick={() => void finishDemo()}
                          disabled={working || !draft.consentAccepted}
                        >
                          {working ? 'Finishing…' : 'Finish demo'}
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      className={primaryButtonClass}
                      onClick={() => void confirmBooking()}
                      disabled={
                        working || !draft.paymentOptions.payAtCollection || !draft.consentAccepted
                      }
                    >
                      {working ? 'Confirming…' : 'Confirm booking'}
                    </button>
                  )}
                </div>
              </div>
            ) : null}
          </section>

          <aside className="h-fit rounded-2xl border border-[#EAECF0] bg-white p-5 shadow-sm">
            <h2 className="font-bold text-[#101828]">Booking summary</h2>
            <p className="mt-3 text-sm font-semibold text-[#344054]">{draft.package.name}</p>
            <p className="mt-1 text-xs text-[#667085]">{draft.package.includedTests.join(', ')}</p>
            {draft.selectedSlot ? (
              <p className="mt-3 rounded-lg bg-[#F9FAFB] p-3 text-xs text-[#475467]">
                Reserved: {draft.selectedSlot.date}, {draft.selectedSlot.startTime}–
                {draft.selectedSlot.endTime}
                {draft.selectedSlot.reservationExpiresAt
                  ? ` · hold expires ${new Date(draft.selectedSlot.reservationExpiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                  : ''}
              </p>
            ) : null}
            <div className="my-4 border-t border-[#EAECF0]" />
            <div className="flex justify-between text-sm">
              <span className="text-[#667085]">Members</span>
              <span className="font-semibold text-[#101828]">{draft.memberCount}</span>
            </div>
            <div className="mt-2 flex justify-between text-base">
              <span className="font-semibold text-[#344054]">Total</span>
              <span className="font-extrabold text-[#101828]">{formatInr(draft.totalPaise)}</span>
            </div>
            <p className="mt-4 flex gap-2 text-xs leading-5 text-[#667085]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#16835D]" />
              Your booking and patient records are protected by your verified customer session.
            </p>
          </aside>
        </div>
      </div>
    </MainLayout>
  );
};
