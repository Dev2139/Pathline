import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Edit3,
  Lock,
  MapPin,
  Plus,
  Printer,
  ShieldCheck,
  Sun,
  Sunrise,
  Sunset,
  UserPlus,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { ApiClientError } from '@pathline/api-client';
import { MainLayout } from '../layouts/MainLayout';
import { EmptyState, YellowButton } from '../components/ui/Primitives';
import { CheckoutProgressStepper } from '../components/checkout/CheckoutProgressStepper';
import { CheckoutCatalogCard } from '../components/checkout/CheckoutCatalogCard';
import { CheckoutOrderSummary } from '../components/checkout/CheckoutOrderSummary';
import { PinMismatchModal } from '../components/checkout/PinMismatchModal';
import { useAuthStore } from '../stores/authStore';
import { useCartStore } from '../stores/cartStore';
import { useLocationStore } from '../stores/locationStore';
import {
  marketplaceService,
  type BookingSlotOption,
} from '../services/marketplaceService';
import type { CartEvaluatedResponse } from '../types/marketplace';
import { openCashfreeCheckoutModal } from '../utils/cashfree';
import { formatInr } from '../utils/format';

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

function getNextDatesIst(count = 7) {
  const base = new Date();
  return Array.from({ length: count }, (_, idx) => {
    const d = new Date(base.getTime() + idx * 86400000);
    const iso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
    const dayName =
      idx === 0
        ? 'Today'
        : idx === 1
          ? 'Tomorrow'
          : new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short' }).format(d);
    const dayNum = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit' }).format(d);
    const month = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', month: 'short' }).format(d);
    return { iso, dayName, dayNum, month };
  });
}

function classifySlotPeriod(startTime: string): 'morning' | 'afternoon' | 'evening' {
  const hour = Number((startTime || '08:00').split(':')[0]);
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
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
  const setSelectedLocation = useLocationStore((s) => s.setSelectedLocation);
  const { items, couponCode, updateItemPatients, clearCart } = useCartStore();

  const [step, setStep] = useState(0);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [selectedDate, setSelectedDate] = useState(todayInIndia());
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [slots, setSlots] = useState<Array<BookingSlotOption & { laboratoryName?: string }>>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'PAY_AT_COLLECTION' | 'ONLINE'>('PAY_AT_COLLECTION');
  const [cashfreeProcessing, setCashfreeProcessing] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(makeIdempotencyKey);
  const [validatingCart, setValidatingCart] = useState(false);
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
  const [confirmedResult, setConfirmedResult] = useState<{
    orderNumber: string;
    totalPaise: number;
    paymentMethod: 'PAY_AT_COLLECTION' | 'ONLINE';
    paymentRef?: string;
    isSandbox?: boolean;
    bookings: Array<{ _id: string; bookingNumber: string; patientName: string; laboratoryName: string }>;
  } | null>(null);

  const dateOptions = useMemo(() => getNextDatesIst(7), []);

  const { data: cashfreeConfig } = useQuery({
    queryKey: ['cashfree-config'],
    queryFn: () => marketplaceService.getCashfreeConfig(),
    staleTime: 5 * 60 * 1000,
  });
  const cashfreeAvailable = Boolean(cashfreeConfig?.available ?? cashfreeConfig?.configured);

  const { data: customerProfile } = useQuery({
    queryKey: ['customer-profile-checkout', isAuthenticated],
    queryFn: () => marketplaceService.getCustomerProfile(),
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
  });

  // Editable collection contact details (separate from registered account & clinical patients)
  const [contactEdited, setContactEdited] = useState(false);
  const [collectionContact, setCollectionContact] = useState({
    fullName: '',
    gender: 'Prefer not to disclose' as 'Male' | 'Female' | 'Other' | 'Prefer not to disclose',
    mobileNumber: '',
    alternateMobileNumber: '',
    email: '',
    relationshipToPatient: 'Self' as 'Self' | 'Spouse' | 'Parent' | 'Child' | 'Guardian' | 'Other',
  });

  useEffect(() => {
    if (!customerProfile || contactEdited) return;
    setCollectionContact((prev) => ({
      ...prev,
      fullName: prev.fullName || customerProfile.fullName || '',
      gender:
        prev.gender !== 'Prefer not to disclose'
          ? prev.gender
          : customerProfile.gender === 'Male' ||
              customerProfile.gender === 'Female' ||
              customerProfile.gender === 'Other'
            ? customerProfile.gender
            : 'Prefer not to disclose',
      mobileNumber: prev.mobileNumber || customerProfile.phone || '',
      email: prev.email || customerProfile.email || '',
    }));
  }, [customerProfile, contactEdited]);

  const applyProfileToContact = () => {
    if (!customerProfile) return;
    setCollectionContact({
      fullName: customerProfile.fullName || '',
      gender:
        customerProfile.gender === 'Male' ||
        customerProfile.gender === 'Female' ||
        customerProfile.gender === 'Other'
          ? customerProfile.gender
          : 'Prefer not to disclose',
      mobileNumber: customerProfile.phone || '',
      alternateMobileNumber: '',
      email: customerProfile.email || '',
      relationshipToPatient: 'Self',
    });
    setContactEdited(false);
    toast.success('Contact details populated from your profile.');
  };

  // Explicit PIN code mismatch confirmation state
  const [pendingMismatchAddress, setPendingMismatchAddress] = useState<{
    _id: string;
    city: string;
    state?: string;
    area?: string;
    pincode: string;
  } | null>(null);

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

  // Check if selected collection address differs from the explicitly chosen global header location
  const headerPinMismatch = Boolean(
    selectedLocation?.pincode &&
      activeAddress?.pincode &&
      selectedLocation.pincode !== activeAddress.pincode,
  );

  const handleSelectAddressWithCheck = (addr: {
    _id: string;
    city: string;
    state?: string;
    area?: string;
    pincode: string;
  }) => {
    if (selectedLocation?.pincode && selectedLocation.pincode !== addr.pincode) {
      setPendingMismatchAddress(addr);
      return;
    }
    setSelectedAddressId(addr._id);
  };

  const confirmUseNewLocation = () => {
    if (!pendingMismatchAddress) return;
    const addr = pendingMismatchAddress;
    setSelectedAddressId(addr._id);
    setSelectedSlotId('');
    setSelectedLocation({
      cityId: addr.city.toLowerCase().replace(/\s+/g, '-'),
      cityName: addr.city,
      state: addr.state || selectedLocation?.state || '',
      pincode: addr.pincode,
      locality: addr.area || addr.city,
      serviceabilityStatus: 'available',
    });
    setPendingMismatchAddress(null);
    toast.success(`Location updated to ${addr.city} — ${addr.pincode}. Please select a collection slot.`);
  };

  const confirmKeepCurrentLocation = () => {
    setPendingMismatchAddress(null);
    if (selectedLocation?.pincode) {
      setNewAddress((prev) => ({
        ...prev,
        pincode: selectedLocation.pincode ?? '',
        area: selectedLocation.locality ?? '',
      }));
      setShowAddAddress(true);
    }
  };

  // Server validation + per-patient overlap detection
  useEffect(() => {
    if (!isAuthenticated || items.length === 0) return;
    let active = true;
    setValidatingCart(true);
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
      .catch(() => undefined)
      .finally(() => {
        if (active) setValidatingCart(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, items, couponCode, activeAddress, selectedLocation?.cityName, selectedLocation?.pincode]);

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
        setSelectedSlotId((current) =>
          rows.some((row) => row.id === current) ? current : rows[0]?.id ?? '',
        );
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

  const groupedSlots = useMemo(() => {
    const groups: Record<'morning' | 'afternoon' | 'evening', typeof slots> = {
      morning: [],
      afternoon: [],
      evening: [],
    };
    for (const slot of slots) {
      groups[classifySlotPeriod(slot.startTime)].push(slot);
    }
    return groups;
  }, [slots]);

  const selectedSlot = useMemo(
    () => slots.find((s) => s.id === selectedSlotId),
    [slots, selectedSlotId],
  );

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
      setShowAddAddress(false);
      if (selectedLocation?.pincode && selectedLocation.pincode !== created.pincode) {
        setPendingMismatchAddress({
          _id: created._id,
          city: created.city,
          state: created.state,
          area: created.area,
          pincode: created.pincode,
        });
      } else {
        setSelectedAddressId(created._id);
        toast.success(`Address in ${created.city} saved`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save address');
    }
  };

  const allPatientsAssigned = items.every(
    (item) => item.assignedPatientIds.length === item.memberCount,
  );

  const handlePlaceOrder = async (cashfreeOrderId?: string) => {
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
        ...(cashfreeOrderId ? { cashfreeOrderId } : {}),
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
        paymentMethod,
        paymentRef: cashfreeOrderId,
        isSandbox: paymentMethod === 'ONLINE' && cashfreeConfig?.env === 'sandbox',
        bookings: res.bookings,
      });
      clearCart();
      setIdempotencyKey(makeIdempotencyKey());
      void qc.invalidateQueries({ queryKey: ['bookings'] });
      toast.success(
        paymentMethod === 'ONLINE'
          ? `Order ${res.order.orderNumber} confirmed via Cashfree!`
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

  const handleCashfreePayment = async () => {
    if (!activeAddress) {
      toast.error('Select a collection address first.');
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
    const payablePaise = validatedCart?.summary.totalPayablePaise ?? 0;
    if (payablePaise < 100) {
      toast.error('Order total must be at least ₹1 for online payment.');
      return;
    }

    setCashfreeProcessing(true);
    try {
      const cfOrder = await marketplaceService.createCashfreeOrder({
        amountPaise: payablePaise,
      });

      const checkoutResult = await openCashfreeCheckoutModal({
        mode: cfOrder.env,
        paymentSessionId: cfOrder.paymentSessionId,
      });

      if (checkoutResult.error) {
        toast.error(checkoutResult.error.message || 'Payment was not completed.');
        return;
      }

      const status = await marketplaceService.getCashfreeOrderStatus(cfOrder.orderId);
      if (!status.paid) {
        toast.warning(`Payment status: ${status.orderStatus}. Order was not confirmed yet.`);
        return;
      }

      toast.success('Payment verified with Cashfree! Confirming your booking...');
      await handlePlaceOrder(cfOrder.orderId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to initiate Cashfree payment');
    } finally {
      setCashfreeProcessing(false);
    }
  };

  const summary = validatedCart?.summary;
  const totalPayablePaise = summary?.totalPayablePaise ?? items.reduce((s, i) => s + i.pricePaise, 0);

  if (confirmedResult) {
    return (
      <MainLayout>
        <div className="bg-[#F8FAFC] py-8 sm:py-12">
          <div className="mx-auto max-w-2xl px-4 space-y-5">
            <CheckoutProgressStepper currentStep={3} confirmed />

            <div className="overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-sm">
              <div className="bg-gradient-to-br from-[#047857] to-[#065F46] px-6 py-8 text-center text-white">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/15 ring-4 ring-white/20">
                  <CheckCircle2 className="h-9 w-9 text-[#FDE047]" />
                </span>
                {confirmedResult.isSandbox ? (
                  <p className="mt-3 inline-flex rounded-full bg-[#FEF3C7] px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#92400E]">
                    Sandbox Test Booking
                  </p>
                ) : null}
                <h1 className="mt-3 text-2xl font-extrabold">Booking Confirmed!</h1>
                <p className="mt-1 text-sm text-emerald-100">
                  Order Reference:{' '}
                  <strong className="text-white">{confirmedResult.orderNumber}</strong>
                </p>
              </div>

              <div className="p-6 space-y-5">
                <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
                  <div>
                    <p className="text-[#64748B]">Payment Status</p>
                    <p className="mt-0.5 font-extrabold text-[#047857]">
                      {confirmedResult.paymentMethod === 'ONLINE'
                        ? 'PAID (Cashfree Verified)'
                        : 'Pay at Sample Collection'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[#64748B]">Total Amount</p>
                    <p className="mt-0.5 text-base font-extrabold text-[#0F172A]">
                      {formatInr(confirmedResult.totalPaise)}
                    </p>
                  </div>
                  {confirmedResult.paymentRef ? (
                    <div className="col-span-2 border-t border-[#E2E8F0] pt-2">
                      <p className="text-[#64748B]">Transaction Reference</p>
                      <p className="font-mono text-[11px] font-semibold text-[#0F172A]">
                        {confirmedResult.paymentRef}
                      </p>
                    </div>
                  ) : null}
                </div>

                <div>
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#64748B]">
                    Confirmed Diagnostic Bookings
                  </h2>
                  <ul className="mt-2.5 space-y-2">
                    {confirmedResult.bookings.map((b) => (
                      <li
                        key={b._id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs"
                      >
                        <div>
                          <p className="font-extrabold text-[#0F172A]">{b.bookingNumber}</p>
                          <p className="text-[#475469]">
                            {b.patientName} • {b.laboratoryName}
                          </p>
                        </div>
                        <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[10px] font-bold text-[#047857]">
                          Confirmed
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <YellowButton onClick={() => navigate('/account/bookings')}>
                    View My Bookings
                  </YellowButton>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-xs font-bold text-[#0F172A] hover:bg-[#F8FAFC]"
                  >
                    <Printer className="h-4 w-4" /> Print Summary
                  </button>
                  <Link
                    to="/packages"
                    className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-xs font-bold text-[#0F172A] hover:bg-[#F8FAFC]"
                  >
                    Continue Exploring
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="min-h-[70vh] bg-[#F8FAFC] pb-28 pt-6 lg:pb-14">
        <div className="mx-auto max-w-7xl px-4">
          {/* Compact Premium Checkout Header */}
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#047857]">
                  <Lock className="h-3 w-3" /> Secure Checkout
                </span>
                <Link
                  to="/cart"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#047857] hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to Cart ({items.length})
                </Link>
              </div>
              <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
                Complete Your Health Booking
              </h1>
              <p className="mt-0.5 text-xs text-[#64748B] sm:text-sm">
                Review included tests, assign patients, pick a collection slot and confirm securely.
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs text-[#475469]">
              <ShieldCheck className="h-4 w-4 text-[#047857]" />
              <span>100% Authoritative Server Pricing</span>
            </div>
          </div>

          {items.length === 0 ? (
            <EmptyState
              title="No packages in checkout"
              description="Add a health package or diagnostic test to your cart first."
              action={
                <Link
                  to="/packages"
                  className="inline-flex items-center rounded-xl bg-[#047857] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#065F46]"
                >
                  Browse Health Packages
                </Link>
              }
            />
          ) : !isAuthenticated ? (
            <div className="mx-auto max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-sm">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#ECFDF5] text-[#047857]">
                <Lock className="h-6 w-6" />
              </span>
              <h2 className="mt-3 text-lg font-extrabold text-[#0F172A]">
                Sign in to Complete Booking
              </h2>
              <p className="mt-1.5 text-xs text-[#64748B]">
                Verify your account to select family members, saved addresses and collection slots.
              </p>
              <button
                type="button"
                onClick={() => navigate('/login', { state: { from: '/checkout' } })}
                className="mt-5 rounded-xl bg-[#047857] px-6 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-[#065F46]"
              >
                Sign in with OTP or Password
              </button>
            </div>
          ) : (
            <>
              <div className="mb-5">
                <CheckoutProgressStepper
                  currentStep={step}
                  onStepClick={(target) => setStep(target)}
                />
              </div>

              <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
                {/* Main Column (65-70%) */}
                <div className="space-y-4 lg:col-span-8">
                  {/* Duplicate Overlap Banner */}
                  {validatedCart && validatedCart.overlaps.length > 0 ? (
                    <div className="flex items-start gap-2.5 rounded-2xl border border-[#FCD34D] bg-[#FFFBEB] p-4 text-xs text-[#92400E]">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
                      <div>
                        <p className="font-bold">Overlapping tests detected for the same patient</p>
                        <ul className="mt-1 list-disc pl-4 space-y-0.5">
                          {validatedCart.overlaps.map((o, idx) => (
                            <li key={`${o.patientId}-${o.testId}-${idx}`}>
                              <strong>{o.patientName}</strong>: {o.testName} appears in{' '}
                              {o.packageNames.join(' & ')}.
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ) : null}

                  {/* STEP 1 — PATIENTS & TESTS */}
                  {step === 0 ? (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-sm">
                        <div>
                          <h2 className="text-sm font-extrabold text-[#0F172A]">
                            Selected Tests &amp; Patient Assignments
                          </h2>
                          <p className="text-[11px] text-[#64748B]">
                            Expand any item to inspect included tests and clinical parameters.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowAddPatient((v) => !v)}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#047857] bg-[#ECFDF5] px-3 py-2 text-xs font-bold text-[#047857] hover:bg-[#D1FAE5]"
                        >
                          <UserPlus className="h-3.5 w-3.5" /> Add Family Member
                        </button>
                      </div>

                      {showAddPatient ? (
                        <form
                          onSubmit={handleCreatePatient}
                          className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5]/60 p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-extrabold text-[#065F46]">
                              New Family Member
                            </p>
                            <button
                              type="button"
                              onClick={() => setShowAddPatient(false)}
                              className="text-[#475569] hover:text-[#0F172A]"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                          <div className="grid gap-2.5 sm:grid-cols-2">
                            <input
                              required
                              placeholder="Full Name"
                              value={newPatient.fullName}
                              onChange={(e) =>
                                setNewPatient((p) => ({ ...p, fullName: e.target.value }))
                              }
                              className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
                            />
                            <select
                              value={newPatient.relationship}
                              onChange={(e) =>
                                setNewPatient((p) => ({
                                  ...p,
                                  relationship: e.target.value as (typeof RELATIONSHIPS)[number],
                                }))
                              }
                              className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
                            >
                              {RELATIONSHIPS.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </select>
                            <input
                              type="date"
                              required
                              value={newPatient.dateOfBirth}
                              onChange={(e) =>
                                setNewPatient((p) => ({ ...p, dateOfBirth: e.target.value }))
                              }
                              className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
                            />
                            <select
                              value={newPatient.gender}
                              onChange={(e) =>
                                setNewPatient((p) => ({
                                  ...p,
                                  gender: e.target.value as 'Male' | 'Female' | 'Other',
                                }))
                              }
                              className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
                            >
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setShowAddPatient(false)}
                              className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#475569]"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              className="rounded-xl bg-[#047857] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#065F46]"
                            >
                              Save Member
                            </button>
                          </div>
                        </form>
                      ) : null}

                      {items.map((item) => {
                        const evalItem = validatedCart?.items.find((vi) => vi.itemId === item.id);
                        return (
                          <CheckoutCatalogCard
                            key={item.id}
                            item={item}
                            evalItem={evalItem}
                            patients={patients}
                            onTogglePatient={(patientId) => {
                              const selected = item.assignedPatientIds.includes(patientId);
                              let nextIds = selected
                                ? item.assignedPatientIds.filter((id) => id !== patientId)
                                : [...item.assignedPatientIds, patientId];
                              if (nextIds.length > item.memberCount) {
                                nextIds = nextIds.slice(nextIds.length - item.memberCount);
                              }
                              updateItemPatients(item.id, nextIds);
                            }}
                          />
                        );
                      })}

                      <div className="hidden lg:flex justify-end pt-1">
                        <YellowButton
                          disabled={!allPatientsAssigned}
                          onClick={() => setStep(1)}
                        >
                          Continue to Address &amp; Slot <ChevronRight className="h-4 w-4" />
                        </YellowButton>
                      </div>
                    </div>
                  ) : null}

                  {/* STEP 2 — ADDRESS & COLLECTION SLOT */}
                  {step === 1 ? (
                    <div className="space-y-4">
                      {headerPinMismatch && selectedLocation && activeAddress ? (
                        <div className="flex flex-col gap-2.5 rounded-2xl border border-[#FCD34D] bg-[#FFFBEB] p-4 text-xs text-[#92400E] sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-start gap-2">
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
                            <div>
                              <p className="font-bold">Collection location differs from header</p>
                              <p className="mt-0.5">
                                Header is set to{' '}
                                <strong>
                                  {selectedLocation.cityName} — {selectedLocation.pincode}
                                </strong>
                                , while the selected address is in{' '}
                                <strong>
                                  {activeAddress.city} — {activeAddress.pincode}
                                </strong>
                                .
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPendingMismatchAddress(activeAddress)}
                            className="shrink-0 rounded-xl bg-[#047857] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#065F46]"
                          >
                            Resolve Location
                          </button>
                        </div>
                      ) : null}

                      {/* Group A: Editable Collection Contact Details */}
                      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h2 className="text-base font-extrabold text-[#0F172A]">
                              Collection Contact Details
                            </h2>
                            <p className="text-[11px] text-[#64748B]">
                              Person coordinating sample collection at the address. Editing here
                              will not change your account profile or patient records.
                            </p>
                          </div>
                          {customerProfile ? (
                            <button
                              type="button"
                              onClick={applyProfileToContact}
                              className="rounded-xl border border-[#047857] bg-[#ECFDF5] px-3 py-1.5 text-[11px] font-bold text-[#047857] hover:bg-[#D1FAE5]"
                            >
                              Use my profile details
                            </button>
                          ) : null}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                              Full Name *
                            </label>
                            <input
                              required
                              value={collectionContact.fullName}
                              onChange={(e) => {
                                setContactEdited(true);
                                setCollectionContact((c) => ({ ...c, fullName: e.target.value }));
                              }}
                              placeholder="Contact person name"
                              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                              Primary Mobile Number *
                            </label>
                            <input
                              required
                              inputMode="tel"
                              value={collectionContact.mobileNumber}
                              onChange={(e) => {
                                setContactEdited(true);
                                setCollectionContact((c) => ({
                                  ...c,
                                  mobileNumber: e.target.value,
                                }));
                              }}
                              placeholder="10-digit mobile number"
                              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                              Alternate Mobile (Optional)
                            </label>
                            <input
                              inputMode="tel"
                              value={collectionContact.alternateMobileNumber}
                              onChange={(e) => {
                                setContactEdited(true);
                                setCollectionContact((c) => ({
                                  ...c,
                                  alternateMobileNumber: e.target.value,
                                }));
                              }}
                              placeholder="Backup contact number"
                              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                              Email Address (Optional)
                            </label>
                            <input
                              type="email"
                              value={collectionContact.email}
                              onChange={(e) => {
                                setContactEdited(true);
                                setCollectionContact((c) => ({ ...c, email: e.target.value }));
                              }}
                              placeholder="name@example.com"
                              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                              Gender
                            </label>
                            <select
                              value={collectionContact.gender}
                              onChange={(e) => {
                                setContactEdited(true);
                                setCollectionContact((c) => ({
                                  ...c,
                                  gender: e.target.value as typeof collectionContact.gender,
                                }));
                              }}
                              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
                            >
                              <option value="Prefer not to disclose">Prefer not to disclose</option>
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                              Relationship to Patient
                            </label>
                            <select
                              value={collectionContact.relationshipToPatient}
                              onChange={(e) => {
                                setContactEdited(true);
                                setCollectionContact((c) => ({
                                  ...c,
                                  relationshipToPatient: e.target
                                    .value as typeof collectionContact.relationshipToPatient,
                                }));
                              }}
                              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
                            >
                              <option value="Self">Self</option>
                              <option value="Spouse">Spouse</option>
                              <option value="Parent">Parent</option>
                              <option value="Child">Child</option>
                              <option value="Guardian">Guardian</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                        </div>
                      </section>

                      {/* Group B: Saved Addresses */}
                      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <h2 className="flex items-center gap-2 text-base font-extrabold text-[#0F172A]">
                            <MapPin className="h-4 w-4 text-[#047857]" /> Collection Address
                          </h2>
                          <span className="text-[11px] font-semibold text-[#64748B]">
                            Verified against header PIN
                          </span>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          {addresses.map((addr) => {
                            const selected = activeAddress?._id === addr._id;
                            return (
                              <button
                                key={addr._id}
                                type="button"
                                onClick={() => handleSelectAddressWithCheck(addr)}
                                className={`relative rounded-xl border p-4 text-left text-xs transition ${
                                  selected
                                    ? 'border-[#047857] bg-[#ECFDF5]/60 ring-1 ring-[#047857]/25'
                                    : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-bold uppercase text-[#334155]">
                                    {addr.label}
                                  </span>
                                  {selected ? (
                                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#047857] text-white">
                                      <Check className="h-3 w-3" strokeWidth={3} />
                                    </span>
                                  ) : null}
                                </div>
                                <p className="mt-2 font-bold text-[#0F172A]">
                                  {addr.houseNumber}
                                  {addr.buildingName ? `, ${addr.buildingName}` : ''}
                                </p>
                                <p className="mt-0.5 text-[#475569]">
                                  {addr.street}, {addr.area}
                                </p>
                                <p className="mt-0.5 font-semibold text-[#0F172A]">
                                  {addr.city}, {addr.state} — {addr.pincode}
                                </p>
                              </button>
                            );
                          })}

                          <button
                            type="button"
                            onClick={() => setShowAddAddress(true)}
                            className="flex min-h-[112px] flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 text-xs font-bold text-[#047857] transition hover:border-[#047857] hover:bg-[#ECFDF5]/50"
                          >
                            <Plus className="h-5 w-5" />
                            Add New Address
                          </button>
                        </div>
                      </section>

                      {/* Date & Time Slots */}
                      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h2 className="flex items-center gap-2 text-base font-extrabold text-[#0F172A]">
                            <Calendar className="h-4 w-4 text-[#047857]" /> Date &amp; Collection Slot
                          </h2>
                          <input
                            type="date"
                            min={todayInIndia()}
                            value={selectedDate}
                            onChange={(e) => setSelectedDate(e.target.value)}
                            className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A] focus:border-[#047857] focus:outline-none"
                          />
                        </div>

                        {/* Horizontal Date Strip */}
                        <div className="flex gap-2 overflow-x-auto pb-1">
                          {dateOptions.map((d) => {
                            const active = selectedDate === d.iso;
                            return (
                              <button
                                key={d.iso}
                                type="button"
                                onClick={() => setSelectedDate(d.iso)}
                                className={`flex min-w-[78px] shrink-0 flex-col items-center rounded-xl border px-3 py-2.5 text-center transition ${
                                  active
                                    ? 'border-[#047857] bg-[#047857] text-white shadow-sm'
                                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:border-[#CBD5E1]'
                                }`}
                              >
                                <span
                                  className={`text-[10px] font-bold uppercase ${
                                    active ? 'text-[#FDE047]' : 'text-[#64748B]'
                                  }`}
                                >
                                  {d.dayName}
                                </span>
                                <span className="mt-0.5 text-base font-extrabold">{d.dayNum}</span>
                                <span className="text-[10px] opacity-80">{d.month}</span>
                              </button>
                            );
                          })}
                        </div>

                        {slotsLoading ? (
                          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 animate-pulse">
                            <div className="h-12 rounded-xl bg-slate-100" />
                            <div className="h-12 rounded-xl bg-slate-100" />
                            <div className="h-12 rounded-xl bg-slate-100" />
                          </div>
                        ) : slots.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-6 text-center text-xs text-[#64748B]">
                            <Clock className="mx-auto h-5 w-5 text-[#94A3B8]" />
                            <p className="mt-1.5 font-semibold text-[#334155]">
                              No collection slots available for {selectedDate}
                            </p>
                            <p className="mt-0.5">
                              Try selecting another date or PIN code to see live availability.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {(
                              [
                                { key: 'morning', label: 'Morning', icon: Sunrise },
                                { key: 'afternoon', label: 'Afternoon', icon: Sun },
                                { key: 'evening', label: 'Evening', icon: Sunset },
                              ] as const
                            ).map(({ key, label, icon: PeriodIcon }) => {
                              const periodSlots = groupedSlots[key];
                              if (periodSlots.length === 0) return null;
                              return (
                                <div key={key}>
                                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                                    <PeriodIcon className="h-3.5 w-3.5 text-[#D97706]" />
                                    {label}
                                  </p>
                                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                    {periodSlots.map((slot) => {
                                      const active = selectedSlotId === slot.id;
                                      return (
                                        <button
                                          key={slot.id}
                                          type="button"
                                          onClick={() => setSelectedSlotId(slot.id)}
                                          className={`rounded-xl border px-3 py-2.5 text-left transition ${
                                            active
                                              ? 'border-[#047857] bg-[#ECFDF5] text-[#047857] ring-1 ring-[#047857]/25'
                                              : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#CBD5E1]'
                                          }`}
                                        >
                                          <p className="text-xs font-extrabold">
                                            {slot.startTime} – {slot.endTime}
                                          </p>
                                          <p className="text-[10px] text-[#64748B]">
                                            {slot.remaining} left
                                          </p>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </section>

                      <div className="hidden lg:flex justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => setStep(0)}
                          className="rounded-xl border border-[#CBD5E1] bg-white px-5 py-2.5 text-xs font-bold text-[#334155]"
                        >
                          Back
                        </button>
                        <YellowButton
                          disabled={!activeAddress || !selectedSlotId}
                          onClick={() => setStep(2)}
                        >
                          Continue to Review &amp; Payment <ChevronRight className="h-4 w-4" />
                        </YellowButton>
                      </div>
                    </div>
                  ) : null}

                  {/* STEP 3 — REVIEW & PAYMENT */}
                  {step === 2 ? (
                    <div className="space-y-4">
                      {/* Compact Review Cards */}
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-extrabold text-[#0F172A]">
                              Collection Contact
                            </p>
                            <button
                              type="button"
                              onClick={() => setStep(1)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#047857] hover:underline"
                            >
                              <Edit3 className="h-3 w-3" /> Edit
                            </button>
                          </div>
                          <p className="mt-1.5 text-xs font-bold text-[#0F172A]">
                            {collectionContact.fullName || 'Not provided'}
                          </p>
                          <p className="text-xs text-[#475569]">
                            {collectionContact.mobileNumber || 'No phone'}
                          </p>
                          <p className="text-[10px] text-[#64748B]">
                            {collectionContact.relationshipToPatient}
                          </p>
                        </div>

                        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-extrabold text-[#0F172A]">
                              Collection Address
                            </p>
                            <button
                              type="button"
                              onClick={() => setStep(1)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#047857] hover:underline"
                            >
                              <Edit3 className="h-3 w-3" /> Edit
                            </button>
                          </div>
                          {activeAddress ? (
                            <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
                              <strong className="text-[#0F172A]">{activeAddress.label}:</strong>{' '}
                              {activeAddress.houseNumber}, {activeAddress.street},{' '}
                              {activeAddress.area}, {activeAddress.city} — {activeAddress.pincode}
                            </p>
                          ) : null}
                        </div>

                        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-extrabold text-[#0F172A]">
                              Scheduled Slot
                            </p>
                            <button
                              type="button"
                              onClick={() => setStep(1)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#047857] hover:underline"
                            >
                              <Edit3 className="h-3 w-3" /> Edit
                            </button>
                          </div>
                          <p className="mt-1.5 text-xs font-bold text-[#0F172A]">{selectedDate}</p>
                          <p className="text-xs text-[#475469]">
                            {selectedSlot
                              ? `${selectedSlot.startTime} – ${selectedSlot.endTime}`
                              : 'Not selected'}
                          </p>
                        </div>
                      </div>

                      {/* Payment Method Selector */}
                      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm space-y-4">
                        <h2 className="flex items-center gap-2 text-base font-extrabold text-[#0F172A]">
                          <CreditCard className="h-4 w-4 text-[#047857]" /> Choose Payment Method
                        </h2>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <button
                            type="button"
                            onClick={() => setPaymentMethod('PAY_AT_COLLECTION')}
                            className={`rounded-xl border p-4 text-left text-xs transition ${
                              paymentMethod === 'PAY_AT_COLLECTION'
                                ? 'border-[#047857] bg-[#ECFDF5] ring-1 ring-[#047857]/25'
                                : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <p className="font-extrabold text-[#0F172A]">
                                Pay at Sample Collection
                              </p>
                              {paymentMethod === 'PAY_AT_COLLECTION' ? (
                                <CheckCircle2 className="h-4 w-4 text-[#047857]" />
                              ) : null}
                            </div>
                            <p className="mt-1 text-[#64748B]">
                              Pay via UPI or cash directly to the phlebotomist after sample draw.
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() => setPaymentMethod('ONLINE')}
                            disabled={!cashfreeAvailable}
                            className={`rounded-xl border p-4 text-left text-xs transition ${
                              paymentMethod === 'ONLINE'
                                ? 'border-[#047857] bg-[#ECFDF5] ring-1 ring-[#047857]/25'
                                : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
                            } ${!cashfreeAvailable ? 'opacity-60 cursor-not-allowed' : ''}`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-extrabold text-[#0F172A]">
                                Pay Online (UPI / Cards)
                              </p>
                              {cashfreeConfig?.env === 'sandbox' && cashfreeAvailable ? (
                                <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#92400E]">
                                  Sandbox
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-1 text-[#64748B]">
                              {!cashfreeAvailable
                                ? 'Online payment gateway is currently unavailable.'
                                : 'Secured by Cashfree Payments with authoritative backend verification.'}
                            </p>
                          </button>
                        </div>

                        {paymentMethod === 'ONLINE' && cashfreeAvailable ? (
                          <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2.5 text-xs text-[#065F46]">
                            <strong>
                              {cashfreeConfig?.env === 'sandbox'
                                ? 'Cashfree Sandbox Mode:'
                                : 'Cashfree Secure Checkout:'}
                            </strong>{' '}
                            Your booking is confirmed only after server-side payment verification.
                          </div>
                        ) : null}

                        <label className="flex items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs text-[#334155]">
                          <input
                            type="checkbox"
                            checked={consentAccepted}
                            onChange={(e) => setConsentAccepted(e.target.checked)}
                            className="mt-0.5 h-4 w-4 accent-[#047857]"
                          />
                          <span>
                            I confirm all assigned patients have given consent for diagnostic
                            sample collection and verified digital report access under Pathline{' '}
                            <Link
                              to="/privacy-policy"
                              target="_blank"
                              className="font-bold text-[#047857] underline"
                            >
                              Privacy Policy
                            </Link>{' '}
                            and{' '}
                            <Link
                              to="/terms-and-conditions"
                              target="_blank"
                              className="font-bold text-[#047857] underline"
                            >
                              Terms &amp; Conditions
                            </Link>
                            .
                          </span>
                        </label>

                        <div className="hidden lg:flex justify-between pt-1">
                          <button
                            type="button"
                            onClick={() => setStep(1)}
                            className="rounded-xl border border-[#CBD5E1] bg-white px-5 py-2.5 text-xs font-bold text-[#334155]"
                          >
                            Back
                          </button>
                          <YellowButton
                            disabled={
                              !consentAccepted ||
                              submittingOrder ||
                              cashfreeProcessing ||
                              (paymentMethod === 'ONLINE' && !cashfreeAvailable)
                            }
                            onClick={() => {
                              if (paymentMethod === 'ONLINE') {
                                void handleCashfreePayment();
                              } else {
                                void handlePlaceOrder();
                              }
                            }}
                          >
                            <ShieldCheck className="h-4 w-4" />
                            {cashfreeProcessing
                              ? 'Opening Cashfree...'
                              : submittingOrder
                                ? 'Confirming Booking...'
                                : paymentMethod === 'ONLINE'
                                  ? `Pay ${formatInr(totalPayablePaise)} Securely`
                                  : 'Confirm Booking'}
                          </YellowButton>
                        </div>
                      </section>
                    </div>
                  ) : null}
                </div>

                {/* Sticky Order Summary (30-35%) */}
                <aside className="hidden lg:block lg:col-span-4">
                  <div className="sticky top-28">
                    <CheckoutOrderSummary
                      items={items}
                      evaluatedItems={validatedCart?.items ?? []}
                      summary={summary}
                      loading={validatingCart && !validatedCart}
                    />
                  </div>
                </aside>
              </div>

              {/* PIN Code Mismatch Confirmation Modal */}
              {pendingMismatchAddress && selectedLocation ? (
                <PinMismatchModal
                  open={Boolean(pendingMismatchAddress)}
                  currentLocation={{
                    city: selectedLocation.cityName,
                    locality: selectedLocation.locality,
                    state: selectedLocation.state,
                    pincode: selectedLocation.pincode ?? '',
                  }}
                  newLocation={{
                    city: pendingMismatchAddress.city,
                    locality: pendingMismatchAddress.area,
                    state: pendingMismatchAddress.state,
                    pincode: pendingMismatchAddress.pincode,
                  }}
                  onUseNewLocation={confirmUseNewLocation}
                  onKeepCurrentLocation={confirmKeepCurrentLocation}
                  onClose={() => setPendingMismatchAddress(null)}
                />
              ) : null}

              {/* Add Address Modal */}
              {showAddAddress ? (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
                  <form
                    onSubmit={handleCreateAddress}
                    className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-extrabold text-[#0F172A]">
                        Add Collection Address
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowAddAddress(false)}
                        className="rounded-lg p-1 text-[#64748B] hover:bg-[#F1F5F9]"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <select
                        value={newAddress.label}
                        onChange={(e) =>
                          setNewAddress((a) => ({
                            ...a,
                            label: e.target.value as 'Home' | 'Office' | 'Other',
                          }))
                        }
                        className="rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
                      >
                        <option value="Home">Home</option>
                        <option value="Office">Office</option>
                        <option value="Other">Other</option>
                      </select>
                      <input
                        required
                        placeholder="6-digit PIN Code"
                        maxLength={6}
                        value={newAddress.pincode}
                        onChange={(e) =>
                          setNewAddress((a) => ({
                            ...a,
                            pincode: e.target.value.replace(/\D/g, '').slice(0, 6),
                          }))
                        }
                        className="rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
                      />
                      <input
                        required
                        placeholder="House / Flat No."
                        value={newAddress.houseNumber}
                        onChange={(e) =>
                          setNewAddress((a) => ({ ...a, houseNumber: e.target.value }))
                        }
                        className="rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
                      />
                      <input
                        placeholder="Building / Society (optional)"
                        value={newAddress.buildingName}
                        onChange={(e) =>
                          setNewAddress((a) => ({ ...a, buildingName: e.target.value }))
                        }
                        className="rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
                      />
                      <input
                        required
                        placeholder="Street / Road"
                        value={newAddress.street}
                        onChange={(e) => setNewAddress((a) => ({ ...a, street: e.target.value }))}
                        className="rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
                      />
                      <input
                        required
                        placeholder="Locality / Area"
                        value={newAddress.area}
                        onChange={(e) => setNewAddress((a) => ({ ...a, area: e.target.value }))}
                        className="rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
                      />
                      <input
                        placeholder="Landmark (optional)"
                        value={newAddress.landmark}
                        onChange={(e) =>
                          setNewAddress((a) => ({ ...a, landmark: e.target.value }))
                        }
                        className="sm:col-span-2 rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs focus:border-[#047857] focus:outline-none"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowAddAddress(false)}
                        className="rounded-xl border border-[#CBD5E1] px-4 py-2 text-xs font-bold text-[#334155]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="rounded-xl bg-[#047857] px-5 py-2 text-xs font-bold text-white hover:bg-[#065F46]"
                      >
                        Save &amp; Select Address
                      </button>
                    </div>
                  </form>
                </div>
              ) : null}

              {/* Mobile Collapsible Summary Modal */}
              {mobileSummaryOpen ? (
                <div className="fixed inset-0 z-50 flex items-end bg-slate-900/50 backdrop-blur-sm lg:hidden">
                  <div className="max-h-[82vh] w-full overflow-y-auto rounded-t-3xl bg-white p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-sm font-extrabold text-[#0F172A]">Order Summary</p>
                      <button
                        type="button"
                        onClick={() => setMobileSummaryOpen(false)}
                        className="rounded-lg p-1 text-[#64748B]"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>
                    <CheckoutOrderSummary
                      items={items}
                      evaluatedItems={validatedCart?.items ?? []}
                      summary={summary}
                    />
                  </div>
                </div>
              ) : null}

              {/* Mobile Sticky Bottom Action Bar */}
              <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E8F0] bg-white/95 px-4 py-3 shadow-lg backdrop-blur lg:hidden">
                <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setMobileSummaryOpen(true)}
                    className="text-left"
                  >
                    <p className="text-[10px] font-bold uppercase text-[#64748B]">
                      Total • View Summary
                    </p>
                    <p className="text-base font-extrabold text-[#0F172A]">
                      {formatInr(totalPayablePaise)}
                    </p>
                  </button>
                  <YellowButton
                    disabled={
                      step === 0
                        ? !allPatientsAssigned
                        : step === 1
                          ? !activeAddress || !selectedSlotId
                          : !consentAccepted ||
                            submittingOrder ||
                            cashfreeProcessing ||
                            (paymentMethod === 'ONLINE' && !cashfreeAvailable)
                    }
                    onClick={() => {
                      if (step === 0) setStep(1);
                      else if (step === 1) setStep(2);
                      else if (paymentMethod === 'ONLINE') void handleCashfreePayment();
                      else void handlePlaceOrder();
                    }}
                  >
                    {step === 0
                      ? 'Address & Slot'
                      : step === 1
                        ? 'Review & Pay'
                        : cashfreeProcessing
                          ? 'Opening...'
                          : submittingOrder
                            ? 'Confirming...'
                            : paymentMethod === 'ONLINE'
                              ? `Pay ${formatInr(totalPayablePaise)}`
                              : 'Confirm Booking'}
                  </YellowButton>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </MainLayout>
  );
};
