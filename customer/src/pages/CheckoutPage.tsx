import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  Phone,
  Plus,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { ApiClientError } from '@pathline/api-client';
import { MainLayout } from '../layouts/MainLayout';
import { EmptyState, YellowButton } from '../components/ui/Primitives';
import { useAuthStore } from '../stores/authStore';
import { useCartStore } from '../stores/cartStore';
import { useLocationStore } from '../stores/locationStore';
import {
  marketplaceService,
  type BookingSlotOption,
} from '../services/marketplaceService';
import type { CartEvaluatedResponse } from '../types/marketplace';
import { formatInr } from '../utils/format';

const STEPS = ['Patients & Overlap Review', 'Address & Slot', 'Payment & Confirm'];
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

function todayInIndia(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

function makeIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const CheckoutPage: React.FC = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const { items, couponCode, updateItemPatients, clearCart } = useCartStore();

  const [step, setStep] = useState(0);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [selectedDate, setSelectedDate] = useState(todayInIndia());
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [slots, setSlots] = useState<Array<BookingSlotOption & { laboratoryName?: string }>>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'PAY_AT_COLLECTION' | 'ONLINE'>('PAY_AT_COLLECTION');
  const [showDemoGatewayModal, setShowDemoGatewayModal] = useState(false);
  const [demoPayMode, setDemoPayMode] = useState<'UPI' | 'CARD'>('UPI');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(makeIdempotencyKey);
  const [confirmedResult, setConfirmedResult] = useState<{
    orderNumber: string;
    totalPaise: number;
    bookings: Array<{ _id: string; bookingNumber: string; patientName: string; laboratoryName: string }>;
  } | null>(null);

  // OTP Modal State when unauthenticated
  const [phone, setPhone] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState<string[]>(['', '', '', '', '', '']);
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  // Family Member & Address Inline Forms
  const [showAddPatient, setShowAddPatient] = useState(false);
  const [newPatient, setNewPatient] = useState({
    fullName: '',
    relationship: 'Spouse' as (typeof RELATIONSHIPS)[number],
    dateOfBirth: '1990-01-01',
    gender: 'Other' as 'Male' | 'Female' | 'Other',
    phone: '',
    consentConfirmed: true,
  });

  const [showAddAddress, setShowAddAddress] = useState(false);
  const [newAddress, setNewAddress] = useState({
    label: 'Home' as 'Home' | 'Office' | 'Other',
    houseNumber: '',
    buildingName: '',
    street: '',
    area: selectedLocation?.locality ?? '',
    landmark: '',
    pincode: selectedLocation?.pincode ?? '',
  });

  const [validatedCart, setValidatedCart] = useState<CartEvaluatedResponse | null>(null);



  useEffect(() => {
    if (resendSeconds <= 0) return;
    const t = window.setTimeout(() => setResendSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [resendSeconds]);

  const { data: patients = [], refetch: refetchPatients } = useQuery({
    queryKey: ['customer-booking-patients', isAuthenticated],
    queryFn: () => marketplaceService.getBookingPatients(),
    enabled: isAuthenticated,
  });

  const { data: addresses = [], refetch: refetchAddresses } = useQuery({
    queryKey: ['customer-booking-addresses', isAuthenticated],
    queryFn: () => marketplaceService.getBookingAddresses(),
    enabled: isAuthenticated,
  });

  useEffect(() => {
    if (!selectedAddressId && addresses.length > 0) {
      const def = addresses.find((a) => a.isDefault) ?? addresses[0];
      if (def) setSelectedAddressId(def._id);
    }
  }, [addresses, selectedAddressId]);

  // Auto-assign Self patient to unassigned 1-member items when patients list loads
  useEffect(() => {
    if (!isAuthenticated || patients.length === 0 || items.length === 0) return;
    const selfPat = patients.find((p) => p.relationship === 'Self') ?? patients[0];
    if (!selfPat) return;
    for (const item of items) {
      if (item.assignedPatientIds.length === 0 && item.memberCount === 1) {
        updateItemPatients(item.id, [selfPat._id]);
      }
    }
  }, [isAuthenticated, patients, items, updateItemPatients]);

  const activeAddress = useMemo(
    () => addresses.find((a) => a._id === selectedAddressId) ?? addresses[0],
    [addresses, selectedAddressId],
  );

  // Server validation + per-patient overlap detection
  useEffect(() => {
    if (!isAuthenticated || items.length === 0) return;
    let active = true;
    void marketplaceService
      .validateCartCheckout({
        items: items.map((i) => ({
          itemType: i.kind === 'package' ? 'PACKAGE' : 'TEST',
          itemId: i.id,
          memberCount: i.memberCount,
          assignedPatientIds: i.assignedPatientIds,
          collectionMethod: i.collectionMethod ?? 'HOME',
          city: activeAddress?.city ?? selectedLocation?.cityName,
          pincode: activeAddress?.pincode ?? selectedLocation?.pincode,
        })),
        couponCode,
        city: activeAddress?.city ?? selectedLocation?.cityName,
        pincode: activeAddress?.pincode ?? selectedLocation?.pincode,
      })
      .then((res) => {
        if (active) setValidatedCart(res);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [isAuthenticated, items, couponCode, activeAddress, selectedLocation]);

  const slotLab = validatedCart?.items[0]?.laboratoryId;
  // Load dynamic collection slots from MongoDB for selected address & date
  useEffect(() => {
    if (!isAuthenticated || !activeAddress?.pincode) {
      setSlots([]);
      return;
    }
    let active = true;
    setSlotsLoading(true);
    void marketplaceService
      .getCollectionSlotsByPincode(selectedDate, activeAddress.pincode, slotLab)
      .then((rows) => {
        if (!active) return;
        setSlots(rows);
        setSelectedSlotId(current => rows.some(row => row.id === current) ? current : rows[0]?.id ?? '');
      })
      .catch(() => {
        if (active) setSlots([]);
      })
      .finally(() => {
        if (active) setSlotsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, activeAddress?.pincode, selectedDate, slotLab]);

  const handleRequestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setOtpError('');
    setOtpBusy(true);
    try {
      const res = await marketplaceService.requestCustomerOtp(phone.trim(), 'login', otpSent);
      setOtpSent(true);
      setResendSeconds(res.resendInSeconds);
      setOtp(['', '', '', '', '', '']);
      window.setTimeout(() => otpRefs.current[0]?.focus(), 0);
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otp.join('');
    if (code.length !== 6) {
      setOtpError('Enter the complete 6-digit verification code.');
      return;
    }
    setOtpBusy(true);
    setOtpError('');
    try {
      await marketplaceService.verifyCustomerOtp(phone.trim(), code);
      toast.success('Signed in securely! Resuming checkout.');
      await Promise.all([refetchPatients(), refetchAddresses()]);
      setOtpSent(false);
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    setOtp(Array.from({ length: 6 }, (_, i) => pasted[i] ?? ''));
    otpRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await marketplaceService.createBookingPatient({
        fullName: newPatient.fullName.trim(),
        relationship: newPatient.relationship,
        dateOfBirth: newPatient.dateOfBirth,
        gender: newPatient.gender,
        phone: newPatient.phone.trim() || undefined,
        consentConfirmed: true,
      });
      await refetchPatients();
      setShowAddPatient(false);
      setNewPatient({
        fullName: '',
        relationship: 'Spouse',
        dateOfBirth: '1990-01-01',
        gender: 'Other',
        phone: '',
        consentConfirmed: true,
      });
      toast.success(`Added ${created.fullName} to family members`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to add family member');
    }
  };

  const handleCreateAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await marketplaceService.createBookingAddress({
        label: newAddress.label,
        houseNumber: newAddress.houseNumber.trim(),
        buildingName: newAddress.buildingName.trim() || undefined,
        street: newAddress.street.trim(),
        area: newAddress.area.trim(),
        landmark: newAddress.landmark.trim() || undefined,
        pincode: newAddress.pincode.trim(),
      });
      await refetchAddresses();
      setSelectedAddressId(created._id);
      setShowAddAddress(false);
      toast.success(`Address in ${created.city} saved`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save address');
    }
  };

  const allPatientsAssigned = items.every(
    (item) => item.assignedPatientIds.length === item.memberCount,
  );

  const handlePlaceOrder = async () => {
    if (!activeAddress) {
      toast.error('Select a serviceable collection address.');
      return;
    }
    if (!selectedSlotId) {
      toast.error('Select an available date and time slot.');
      return;
    }
    if (!consentAccepted) {
      toast.error('Accept consent to confirm sample collection.');
      return;
    }
    if (!allPatientsAssigned) {
      toast.error('Assign patients matching the member count for every item.');
      return;
    }

    setSubmittingOrder(true);
    try {
      const res = await marketplaceService.checkoutMultiOrder({
        idempotencyKey,
        addressId: activeAddress._id,
        slotId: selectedSlotId,
        paymentMethod,
        couponCode,
        expectedTotalPaise: validatedCart?.summary.totalPayablePaise,
        consentAccepted: true,
        items: items.map((i) => ({
          itemType: i.kind === 'package' ? 'PACKAGE' : 'TEST',
          itemId: i.id,
          memberCount: i.memberCount,
          assignedPatientIds: i.assignedPatientIds,
          collectionMethod: i.collectionMethod ?? 'HOME',
          city: activeAddress.city,
          pincode: activeAddress.pincode,
        })),
      });

      setConfirmedResult({
        orderNumber: res.order.orderNumber,
        totalPaise: res.order.totalPaise,
        bookings: res.bookings,
      });
      setShowDemoGatewayModal(false);
      clearCart();
      setIdempotencyKey(makeIdempotencyKey());
      void qc.invalidateQueries({ queryKey: ['bookings'] });
      toast.success(
        paymentMethod === 'ONLINE'
          ? `Order ${res.order.orderNumber} confirmed via Demo Online Payment!`
          : `Order ${res.order.orderNumber} confirmed!`,
      );
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'PRICE_CHANGED') {
        toast.warning('Prices updated on the server. Reviewing updated summary...');
        const refreshed = await marketplaceService.validateCartCheckout({
          items: items.map((i) => ({
            itemType: i.kind === 'package' ? 'PACKAGE' : 'TEST',
            itemId: i.id,
            memberCount: i.memberCount,
            assignedPatientIds: i.assignedPatientIds,
            collectionMethod: i.collectionMethod ?? 'HOME',
            city: activeAddress.city,
            pincode: activeAddress.pincode,
          })),
          couponCode,
          city: activeAddress.city,
          pincode: activeAddress.pincode,
        });
        setValidatedCart(refreshed);
      } else {
        toast.error(err instanceof Error ? err.message : 'Unable to confirm order');
      }
    } finally {
      setSubmittingOrder(false);
    }
  };

  if (confirmedResult) {
    return (
      <MainLayout>
        <div className="bg-[#FFFCF2] py-10">
          <div className="mx-auto max-w-2xl px-4">
            <div className="rounded-2xl border border-emerald-200 bg-white p-8 shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h1 className="mt-4 text-2xl font-extrabold text-[#101828]">
                Booking Order Confirmed!
              </h1>
              <p className="mt-1 text-sm text-[#667085]">
                Order Reference: <strong className="text-[#101828]">{confirmedResult.orderNumber}</strong> ·{' '}
                Total Payable: <strong className="text-[#101828]">{formatInr(confirmedResult.totalPaise)}</strong>
              </p>

              <div className="mt-6 space-y-3">
                {confirmedResult.bookings.map((b) => (
                  <div
                    key={b._id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7E5DF] bg-[#FFFCF2] p-4 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#101828]">
                        {b.bookingNumber} — {b.patientName}
                      </p>
                      <p className="text-[#667085]">{b.laboratoryName}</p>
                    </div>
                    <Link
                      to={`/track/${b._id}`}
                      className="font-bold text-[#B8860B] hover:underline"
                    >
                      Track Collection →
                    </Link>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <YellowButton onClick={() => navigate('/my-bookings')}>Go to My Bookings</YellowButton>
                <YellowButton variant="outline" onClick={() => navigate('/packages')}>
                  Explore More Packages
                </YellowButton>
              </div>
            </div>
          </div>
        </div>
      </MainLayout>
    );
  }

  if (items.length === 0) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 lg:px-16">
          <EmptyState
            title="Your cart is empty"
            description="Add health checkup packages or diagnostic tests before proceeding to checkout."
            action={<YellowButton onClick={() => navigate('/packages')}>Explore Packages</YellowButton>}
          />
        </div>
      </MainLayout>
    );
  }

  const summary = validatedCart?.summary;

  return (
    <MainLayout>
      <div className="bg-[#FFFCF2] min-h-screen py-8">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-16">
          <h1 className="text-2xl font-extrabold text-[#101828] sm:text-3xl">
            Unified Multi-Package Checkout
          </h1>

          {/* Inline OTP Authentication Gate for Guest Customers */}
          {!isAuthenticated ? (
            <div className="mt-6 grid gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-[#F0D98A] bg-white p-6 sm:p-8 lg:col-span-7 shadow-xs">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#B8860B]">
                  <Lock className="h-4 w-4" /> Step 1: Verify Mobile Number
                </div>
                <h2 className="mt-2 text-xl font-bold text-[#101828]">
                  Sign in with OTP to Assign Patients &amp; Complete Booking
                </h2>
                <p className="mt-1 text-xs text-[#667085]">
                  Your selected {items.length} cart {items.length === 1 ? 'item' : 'items'} will remain preserved after verification.
                </p>

                {otpError ? (
                  <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                    {otpError}
                  </p>
                ) : null}

                {!otpSent ? (
                  <form onSubmit={handleRequestOtp} className="mt-5 space-y-4">
                    <div>
                      <label className="text-xs font-bold text-[#344054]">
                        10-Digit Mobile Number
                      </label>
                      <div className="mt-1.5 flex items-center rounded-xl border border-[#D0D5DD] bg-white px-3">
                        <Phone className="mr-2 h-4 w-4 text-[#667085]" />
                        <span className="mr-2 text-xs font-bold text-[#667085]">+91</span>
                        <input
                          type="tel"
                          maxLength={10}
                          value={phone}
                          onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="98XXXXXXXX"
                          className="h-11 w-full text-sm outline-none"
                          required
                        />
                      </div>

                    </div>
                    <YellowButton type="submit" disabled={otpBusy} className="w-full sm:w-auto">
                      {otpBusy ? 'Sending OTP...' : 'Send Verification Code'}
                    </YellowButton>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
                    <div className="flex items-center justify-between text-xs text-[#667085]">
                      <span>
                        Enter the 6-digit code sent to{' '}
                        <strong className="text-[#101828]">+91 ••••••{phone.slice(-4)}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setOtpSent(false);
                          setOtp(['', '', '', '', '', '']);
                        }}
                        className="font-bold text-[#B8860B] underline"
                      >
                        Change number
                      </button>
                    </div>

                    <div className="flex gap-2">
                      {otp.map((digit, idx) => (
                        <input
                          key={idx}
                          ref={(el) => {
                            otpRefs.current[idx] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={digit}
                          onPaste={idx === 0 ? handleOtpPaste : undefined}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '').slice(-1);
                            setOtp((curr) => curr.map((c, pos) => (pos === idx ? val : c)));
                            if (val && idx < 5) otpRefs.current[idx + 1]?.focus();
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Backspace' && !digit && idx > 0) {
                              otpRefs.current[idx - 1]?.focus();
                            }
                          }}
                          className="h-12 w-11 rounded-xl border border-[#D0D5DD] text-center text-lg font-extrabold text-[#101828] outline-none focus:border-[#FFC700] focus:ring-2 focus:ring-[#FFC700]/30"
                        />
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <YellowButton type="submit" disabled={otpBusy}>
                        {otpBusy ? 'Verifying...' : 'Verify & Continue Checkout'}
                      </YellowButton>
                      <button
                        type="button"
                        disabled={resendSeconds > 0 || otpBusy}
                        onClick={() => void handleRequestOtp()}
                        className="text-xs font-bold text-[#B8860B] disabled:opacity-40"
                      >
                        {resendSeconds > 0 ? `Resend in ${resendSeconds}s` : 'Resend OTP'}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              <aside className="rounded-2xl border border-[#E7E5DF] bg-white p-6 lg:col-span-5">
                <h3 className="text-base font-bold text-[#101828]">Items Ready for Booking ({items.length})</h3>
                <ul className="mt-3 divide-y divide-[#F2F4F7] text-xs">
                  {items.map((item) => (
                    <li key={item.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <p className="font-bold text-[#101828]">{item.name}</p>
                        <p className="text-[#667085]">
                          {item.memberCount} {item.memberCount === 1 ? 'Member' : 'Members'}
                        </p>
                      </div>
                      <span className="font-bold text-[#101828]">{formatInr(item.pricePaise)}</span>
                    </li>
                  ))}
                </ul>
              </aside>
            </div>
          ) : (
            <>
              <ol className="mt-5 grid grid-cols-3 gap-2">
                {STEPS.map((label, idx) => (
                  <li
                    key={label}
                    className={`rounded-xl border px-3 py-2.5 text-center text-xs font-bold ${
                      idx === step
                        ? 'border-[#FFC700] bg-[#FFF4C2] text-[#101828]'
                        : idx < step
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-[#E7E5DF] bg-white text-[#667085]'
                    }`}
                  >
                    {idx + 1}. {label}
                  </li>
                ))}
              </ol>

              <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
                <div className="space-y-5 lg:col-span-8">
                  {step === 0 ? (
                    <div className="rounded-2xl border border-[#E7E5DF] bg-white p-6 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="flex items-center gap-2 text-lg font-bold text-[#101828]">
                            <User className="h-5 w-5 text-[#B8860B]" /> Assign Patients to Each Package or Test
                          </h2>
                          <p className="text-xs text-[#667085]">
                            One patient can take multiple packages, or assign different family members for each item.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowAddPatient((v) => !v)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#FFC700] bg-[#FFFBEB] px-3 text-xs font-bold text-[#101828]"
                        >
                          <UserPlus className="h-3.5 w-3.5" /> Add Family Member
                        </button>
                      </div>

                      {showAddPatient ? (
                        <form
                          onSubmit={handleCreatePatient}
                          className="grid gap-3 rounded-xl border border-[#F0D98A] bg-[#FFFCF2] p-4 sm:grid-cols-2"
                        >
                          <input
                            value={newPatient.fullName}
                            onChange={(e) => setNewPatient((p) => ({ ...p, fullName: e.target.value }))}
                            placeholder="Family member full name *"
                            className="h-10 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs"
                            required
                          />
                          <select
                            value={newPatient.relationship}
                            onChange={(e) =>
                              setNewPatient((p) => ({
                                ...p,
                                relationship: e.target.value as (typeof RELATIONSHIPS)[number],
                              }))
                            }
                            className="h-10 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs"
                          >
                            {RELATIONSHIPS.map((rel) => (
                              <option key={rel} value={rel}>
                                {rel}
                              </option>
                            ))}
                          </select>
                          <input
                            type="date"
                            value={newPatient.dateOfBirth}
                            onChange={(e) => setNewPatient((p) => ({ ...p, dateOfBirth: e.target.value }))}
                            className="h-10 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs"
                            required
                          />
                          <select
                            value={newPatient.gender}
                            onChange={(e) =>
                              setNewPatient((p) => ({
                                ...p,
                                gender: e.target.value as 'Male' | 'Female' | 'Other',
                              }))
                            }
                            className="h-10 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs"
                          >
                            <option value="Female">Female</option>
                            <option value="Male">Male</option>
                            <option value="Other">Other</option>
                          </select>
                          <div className="sm:col-span-2 flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setShowAddPatient(false)}
                              className="rounded-lg border border-[#D0D5DD] px-3 py-1.5 text-xs font-semibold"
                            >
                              Cancel
                            </button>
                            <YellowButton type="submit" size="sm">
                              Save Family Member
                            </YellowButton>
                          </div>
                        </form>
                      ) : null}

                      {validatedCart?.overlaps && validatedCart.overlaps.length > 0 ? (
                        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
                          <div className="flex items-start gap-2.5">
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                            <div>
                              <p className="font-bold">
                                Some selected packages contain overlapping laboratory tests. Review
                                your selection before continuing.
                              </p>
                              <ul className="mt-1.5 list-disc pl-4 space-y-0.5">
                                {validatedCart.overlaps.map((o) => (
                                  <li key={`${o.patientId}-${o.testId}`}>
                                    <strong>{o.patientName}</strong>: {o.testName} appears in{' '}
                                    {o.packageNames.join(' & ')}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        </div>
                      ) : null}

                      <div className="space-y-4">
                        {items.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-xl border border-[#E7E5DF] bg-[#FFFCF2] p-4"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <p className="text-sm font-bold text-[#101828]">{item.name}</p>
                                <p className="text-xs text-[#667085]">
                                  Select {item.memberCount}{' '}
                                  {item.memberCount === 1 ? 'patient' : 'patients'} (Selected:{' '}
                                  {item.assignedPatientIds.length}/{item.memberCount})
                                </p>
                              </div>
                            </div>

                            <div className="mt-3 grid gap-2 sm:grid-cols-2">
                              {patients.map((pat) => {
                                const selected = item.assignedPatientIds.includes(pat._id);
                                return (
                                  <button
                                    key={pat._id}
                                    type="button"
                                    onClick={() => {
                                      if (selected) {
                                        updateItemPatients(
                                          item.id,
                                          item.assignedPatientIds.filter((id) => id !== pat._id),
                                        );
                                      } else if (item.assignedPatientIds.length < item.memberCount) {
                                        updateItemPatients(item.id, [
                                          ...item.assignedPatientIds,
                                          pat._id,
                                        ]);
                                      } else {
                                        updateItemPatients(item.id, [
                                          ...item.assignedPatientIds.slice(1),
                                          pat._id,
                                        ]);
                                      }
                                    }}
                                    className={`rounded-xl border p-3 text-left text-xs transition ${
                                      selected
                                        ? 'border-[#FFC700] bg-white font-semibold ring-2 ring-[#FFC700]/40'
                                        : 'border-[#E7E5DF] bg-white/80 hover:border-[#FFC700]'
                                    }`}
                                  >
                                    <p className="font-bold text-[#101828]">{pat.fullName}</p>
                                    <p className="text-[#667085]">
                                      {pat.relationship} • {pat.gender}
                                    </p>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex justify-end">
                        <YellowButton
                          disabled={!allPatientsAssigned}
                          onClick={() => setStep(1)}
                        >
                          Continue to Address &amp; Slot
                        </YellowButton>
                      </div>
                    </div>
                  ) : null}

                  {step === 1 ? (
                    <div className="rounded-2xl border border-[#E7E5DF] bg-white p-6 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="flex items-center gap-2 text-lg font-bold text-[#101828]">
                          <MapPin className="h-5 w-5 text-[#B8860B]" /> Collection Address &amp; Time Slot
                        </h2>
                        <button
                          type="button"
                          onClick={() => setShowAddAddress((v) => !v)}
                          className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#FFC700] bg-[#FFFBEB] px-3 text-xs font-bold text-[#101828]"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add New Address
                        </button>
                      </div>

                      {showAddAddress ? (
                        <form
                          onSubmit={handleCreateAddress}
                          className="grid gap-3 rounded-xl border border-[#F0D98A] bg-[#FFFCF2] p-4 sm:grid-cols-2"
                        >
                          <select
                            value={newAddress.label}
                            onChange={(e) =>
                              setNewAddress((a) => ({
                                ...a,
                                label: e.target.value as 'Home' | 'Office' | 'Other',
                              }))
                            }
                            className="h-10 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs"
                          >
                            <option value="Home">Home</option>
                            <option value="Office">Office</option>
                            <option value="Other">Other</option>
                          </select>
                          <input
                            value={newAddress.houseNumber}
                            onChange={(e) =>
                              setNewAddress((a) => ({ ...a, houseNumber: e.target.value }))
                            }
                            placeholder="House / Flat No. *"
                            className="h-10 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs"
                            required
                          />
                          <input
                            value={newAddress.street}
                            onChange={(e) => setNewAddress((a) => ({ ...a, street: e.target.value }))}
                            placeholder="Street / Colony *"
                            className="h-10 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs"
                            required
                          />
                          <input
                            value={newAddress.area}
                            onChange={(e) => setNewAddress((a) => ({ ...a, area: e.target.value }))}
                            placeholder="Locality / Area *"
                            className="h-10 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs"
                            required
                          />
                          <input
                            value={newAddress.landmark}
                            onChange={(e) =>
                              setNewAddress((a) => ({ ...a, landmark: e.target.value }))
                            }
                            placeholder="Landmark (optional)"
                            className="h-10 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs"
                          />
                          <input
                            value={newAddress.pincode}
                            maxLength={6}
                            onChange={(e) =>
                              setNewAddress((a) => ({
                                ...a,
                                pincode: e.target.value.replace(/\D/g, '').slice(0, 6),
                              }))
                            }
                            placeholder="6-digit Pincode *"
                            className="h-10 rounded-lg border border-[#D0D5DD] bg-white px-3 text-xs"
                            required
                          />
                          <div className="sm:col-span-2 flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setShowAddAddress(false)}
                              className="rounded-lg border border-[#D0D5DD] px-3 py-1.5 text-xs font-semibold"
                            >
                              Cancel
                            </button>
                            <YellowButton type="submit" size="sm">
                              Save Address
                            </YellowButton>
                          </div>
                        </form>
                      ) : null}

                      <div className="grid gap-3 sm:grid-cols-2">
                        {addresses.map((addr) => (
                          <button
                            key={addr._id}
                            type="button"
                            onClick={() => setSelectedAddressId(addr._id)}
                            className={`rounded-xl border p-3.5 text-left text-xs transition ${
                              activeAddress?._id === addr._id
                                ? 'border-[#FFC700] bg-[#FFFBEB]'
                                : 'border-[#E7E5DF] bg-white hover:border-[#FFC700]'
                            }`}
                          >
                            <span className="rounded bg-[#FFC700]/25 px-2 py-0.5 text-[10px] font-bold text-[#92400E]">
                              {addr.label}
                            </span>
                            <p className="mt-1.5 font-bold text-[#101828]">
                              {addr.houseNumber}, {addr.street}
                            </p>
                            <p className="text-[#667085]">
                              {addr.area}, {addr.city} — {addr.pincode}
                            </p>
                          </button>
                        ))}
                      </div>

                      <div className="border-t border-[#F2F4F7] pt-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <label className="flex items-center gap-2 text-sm font-bold text-[#101828]">
                            <Calendar className="h-4 w-4 text-[#B8860B]" /> Preferred Collection Date
                          </label>
                          <input
                            type="date"
                            min={todayInIndia()}
                            value={selectedDate}
                            onChange={(e) => setSelectedDate(e.target.value)}
                            className="h-10 rounded-xl border border-[#D0D5DD] px-3 text-xs font-semibold"
                          />
                        </div>

                        {validatedCart?.collectionGrouping.notes ? (
                          <p className="mt-2 rounded-lg bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
                            {validatedCart.collectionGrouping.notes}
                          </p>
                        ) : null}

                        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {slotsLoading ? (
                            <p className="text-xs text-[#667085]">Loading available collection slots...</p>
                          ) : slots.length === 0 ? (
                            <p className="col-span-full rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                              No collection slots available for this pincode/date. Choose another date or serviceable address.
                            </p>
                          ) : (
                            slots.map((slot) => (
                              <button
                                key={slot.id}
                                type="button"
                                onClick={() => setSelectedSlotId(slot.id)}
                                className={`rounded-xl border px-3 py-2.5 text-left text-xs transition ${
                                  selectedSlotId === slot.id
                                    ? 'border-[#FFC700] bg-[#FFFBEB] font-bold text-[#101828]'
                                    : 'border-[#E7E5DF] bg-white text-[#475467] hover:border-[#FFC700]'
                                }`}
                              >
                                <p>{slot.startTime} – {slot.endTime}</p>
                                {slot.laboratoryName ? (
                                  <p className="mt-0.5 text-[10px] text-[#667085] truncate">
                                    {slot.laboratoryName}
                                  </p>
                                ) : null}
                              </button>
                            ))
                          )}
                        </div>
                      </div>

                      <div className="flex justify-between">
                        <button
                          type="button"
                          onClick={() => setStep(0)}
                          className="rounded-xl border border-[#D0D5DD] px-4 py-2 text-xs font-bold text-[#344054]"
                        >
                          Back
                        </button>
                        <YellowButton
                          disabled={!activeAddress || !selectedSlotId}
                          onClick={() => setStep(2)}
                        >
                          Continue to Review &amp; Payment
                        </YellowButton>
                      </div>
                    </div>
                  ) : null}

                  {step === 2 ? (
                    <div className="rounded-2xl border border-[#E7E5DF] bg-white p-6 space-y-5">
                      <h2 className="flex items-center gap-2 text-lg font-bold text-[#101828]">
                        <CreditCard className="h-5 w-5 text-[#B8860B]" /> Review, Consent &amp; Payment
                      </h2>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => setPaymentMethod('PAY_AT_COLLECTION')}
                          className={`rounded-xl border p-4 text-left text-xs transition ${
                            paymentMethod === 'PAY_AT_COLLECTION'
                              ? 'border-[#FFC700] bg-[#FFFBEB]'
                              : 'border-[#E7E5DF]'
                          }`}
                        >
                          <p className="font-bold text-[#101828]">Pay at Sample Collection</p>
                          <p className="mt-1 text-[#667085]">
                            Pay via UPI or cash directly after sample draw at doorstep.
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPaymentMethod('ONLINE')}
                          className={`rounded-xl border p-4 text-left text-xs transition ${
                            paymentMethod === 'ONLINE'
                              ? 'border-[#FFC700] bg-[#FFFBEB]'
                              : 'border-[#E7E5DF]'
                          }`}
                        >
                          <p className="font-bold text-[#101828]">
                            Demo Online Payment (UPI / Cards — Test Mode)
                          </p>
                          <p className="mt-1 text-[#667085]">
                            Testing only: simulates instant payment approval with no real charge.
                          </p>
                        </button>
                      </div>

                      {paymentMethod === 'ONLINE' ? (
                        <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 text-xs text-[#1E40AF]">
                          <strong>Demo Gateway Mode:</strong> Clicking{' '}
                          <em>Confirm &amp; Pay (Demo)</em> opens a simulated payment popup for
                          testing. No real card/UPI transaction is performed.
                        </div>
                      ) : null}

                      <label className="flex items-start gap-2.5 rounded-xl border border-[#E7E5DF] bg-[#FFFCF2] p-3.5 text-xs text-[#344054]">
                        <input
                          type="checkbox"
                          checked={consentAccepted}
                          onChange={(e) => setConsentAccepted(e.target.checked)}
                          className="mt-0.5"
                        />
                        <span>
                          I confirm all assigned patients have given consent for diagnostic sample
                          collection and verified digital report access under Pathline privacy rules.
                        </span>
                      </label>

                      <div className="flex justify-between">
                        <button
                          type="button"
                          onClick={() => setStep(1)}
                          className="rounded-xl border border-[#D0D5DD] px-4 py-2 text-xs font-bold text-[#344054]"
                        >
                          Back
                        </button>
                        <YellowButton
                          disabled={!consentAccepted || submittingOrder}
                          onClick={() => {
                            if (paymentMethod === 'ONLINE') {
                              setShowDemoGatewayModal(true);
                            } else {
                              void handlePlaceOrder();
                            }
                          }}
                        >
                          <ShieldCheck className="h-4 w-4" />
                          {submittingOrder
                            ? 'Confirming Order...'
                            : paymentMethod === 'ONLINE'
                              ? 'Confirm & Pay (Demo)'
                              : 'Confirm & Place Order'}
                        </YellowButton>
                      </div>

                      {showDemoGatewayModal ? (
                        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
                          <div className="w-full max-w-md rounded-2xl border border-[#E7E5DF] bg-white p-6 shadow-xl">
                            <p className="inline-flex rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#1D4ED8]">
                              Demo Payment Simulator (Testing Only)
                            </p>
                            <h3 className="mt-2 text-lg font-extrabold text-[#101828]">
                              Complete Demo Online Payment
                            </h3>
                            <p className="mt-1 text-xs text-[#667085]">
                              Amount:{' '}
                              <strong className="text-[#101828]">
                                {formatInr(validatedCart?.summary.totalPayablePaise ?? 0)}
                              </strong>{' '}
                              • No real gateway or bank debit occurs.
                            </p>

                            <div className="mt-4 grid grid-cols-2 gap-2.5">
                              {(['UPI', 'CARD'] as const).map((m) => (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() => setDemoPayMode(m)}
                                  className={`rounded-xl border px-3 py-2.5 text-xs font-bold ${
                                    demoPayMode === m
                                      ? 'border-[#101828] bg-[#FFFBEB] text-[#101828]'
                                      : 'border-[#E7E5DF] text-[#475467]'
                                  }`}
                                >
                                  {m === 'UPI' ? 'Demo UPI (Instant)' : 'Demo Card (Test)'}
                                </button>
                              ))}
                            </div>

                            <div className="mt-3 rounded-xl border border-[#E7E5DF] bg-[#F8FAFC] p-3 text-xs text-[#344054]">
                              {demoPayMode === 'UPI'
                                ? 'Test VPA: pathline.test@upi (Auto-Approved in Test Mode)'
                                : 'Test Card: 4111 •••• •••• 1111 (Auto-Approved in Test Mode)'}
                            </div>

                            <div className="mt-5 flex justify-end gap-2">
                              <button
                                type="button"
                                disabled={submittingOrder}
                                onClick={() => setShowDemoGatewayModal(false)}
                                className="rounded-xl border border-[#D0D5DD] px-4 py-2 text-xs font-bold text-[#344054]"
                              >
                                Cancel
                              </button>
                              <YellowButton
                                disabled={submittingOrder}
                                onClick={() => void handlePlaceOrder()}
                              >
                                <ShieldCheck className="h-4 w-4" />
                                {submittingOrder ? 'Processing...' : 'Authorize Demo Payment'}
                              </YellowButton>
                            </div>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                {/* Sticky Checkout Price Summary */}
                <aside className="lg:col-span-4">
                  <div className="sticky top-28 rounded-2xl border border-[#E7E5DF] bg-white p-6 shadow-sm">
                    <h3 className="text-base font-bold text-[#101828]">Validated Order Summary</h3>
                    <ul className="mt-3 divide-y divide-[#F2F4F7] text-xs">
                      {items.map((i) => {
                        const evalItem = validatedCart?.items.find((vi) => vi.itemId === i.id);
                        return (
                          <li key={i.id} className="flex items-start justify-between gap-2 py-2.5">
                            <div>
                              <p className="font-bold text-[#101828]">{i.name}</p>
                              <p className="text-[#667085]">
                                {i.memberCount} {i.memberCount === 1 ? 'member' : 'members'} ·{' '}
                                {evalItem?.assignedPatients.map((p) => p.fullName).join(', ') ||
                                  'Assigning patients'}
                              </p>
                            </div>
                            <span className="font-bold text-[#101828]">
                              {formatInr(evalItem?.lineTotalPaise ?? i.pricePaise)}
                            </span>
                          </li>
                        );
                      })}
                    </ul>

                    {summary ? (
                      <dl className="mt-4 space-y-2 border-t border-[#E7E5DF] pt-3 text-xs">
                        <div className="flex justify-between">
                          <dt className="text-[#667085]">Subtotal</dt>
                          <dd className="font-semibold text-[#101828]">
                            {formatInr(summary.subtotalPaise)}
                          </dd>
                        </div>
                        {summary.groupDiscountPaise > 0 ? (
                          <div className="flex justify-between text-[#15803D]">
                            <dt>Group Savings</dt>
                            <dd>-{formatInr(summary.groupDiscountPaise)}</dd>
                          </div>
                        ) : null}
                        {summary.couponDiscountPaise > 0 ? (
                          <div className="flex justify-between text-[#15803D]">
                            <dt>Coupon ({summary.couponCode})</dt>
                            <dd>-{formatInr(summary.couponDiscountPaise)}</dd>
                          </div>
                        ) : null}
                        <div className="flex justify-between">
                          <dt className="text-[#667085]">Collection Fee</dt>
                          <dd className="font-semibold text-[#101828]">
                            {summary.collectionChargesPaise === 0
                              ? 'FREE'
                              : formatInr(summary.collectionChargesPaise)}
                          </dd>
                        </div>
                        <div className="flex justify-between border-t border-[#E7E5DF] pt-2 text-sm font-extrabold text-[#101828]">
                          <dt>Total Payable</dt>
                          <dd>{formatInr(summary.totalPayablePaise)}</dd>
                        </div>
                      </dl>
                    ) : null}
                  </div>
                </aside>
              </div>
            </>
          )}
        </div>
      </div>
    </MainLayout>
  );
};
