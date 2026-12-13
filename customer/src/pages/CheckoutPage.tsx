import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calendar, CheckCircle2, CreditCard, MapPin, ShieldCheck, User } from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';
import { EmptyState, YellowButton } from '../components/ui/Primitives';
import { useCartStore } from '../stores/cartStore';
import { marketplaceService } from '../services/marketplaceService';
import { formatInr } from '../utils/format';

const STEPS = ['Patient', 'Address', 'Slot', 'Preparation', 'Payment'];
const SLOTS = {
  Morning: ['6:30 AM – 7:30 AM', '7:30 AM – 8:30 AM', '8:30 AM – 9:30 AM'],
  Afternoon: ['12:00 PM – 1:00 PM', '2:00 PM – 3:00 PM'],
  Evening: ['5:00 PM – 6:00 PM', '6:00 PM – 7:00 PM'],
};

export const CheckoutPage: React.FC = () => {
  const navigate = useNavigate();
  const { items, clearCart } = useCartStore();
  const [step, setStep] = useState(0);
  const [selectedPatient, setSelectedPatient] = useState('pat-1');
  const [selectedPatientIds, setSelectedPatientIds] = useState<string[]>(['pat-1']);
  const [selectedAddress, setSelectedAddress] = useState('addr-1');
  const [selectedDate, setSelectedDate] = useState('2026-12-11');
  const [selectedSlot, setSelectedSlot] = useState('7:30 AM – 8:30 AM');
  const [consentAccepted, setConsentAccepted] = useState(false);

  const { data: patients = [] } = useQuery({
    queryKey: ['patients'],
    queryFn: () => marketplaceService.getPatients(),
  });
  const { data: addresses = [] } = useQuery({
    queryKey: ['addresses'],
    queryFn: () => marketplaceService.getAddresses(),
  });

  if (items.length === 0) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-[1440px] px-4 py-7 sm:px-8 lg:px-16">
          <EmptyState
            title="Your cart is empty"
            description="Add diagnostic tests or health packages before proceeding to checkout."
            action={<YellowButton onClick={() => navigate('/tests')}>Explore Lab Tests</YellowButton>}
          />
        </div>
      </MainLayout>
    );
  }

  const totalPaise = items.reduce((s, i) => s + i.pricePaise, 0);

  const handleConfirmBooking = async () => {
    try {
      const addr = addresses.find((a) => a.id === selectedAddress) ?? addresses[0];
      const selectedPatients = selectedPatientIds
        .map((id) => patients.find((patient) => patient.id === id))
        .filter((patient): patient is NonNullable<typeof patient> => Boolean(patient));
      const pat = selectedPatients[0] ?? patients.find((p) => p.id === selectedPatient) ?? patients[0];
      const memberCount = items[0]?.memberCount ?? 1;
      const patientName = memberCount === 2
        ? selectedPatients.map((patient) => patient.fullName).filter(Boolean).join(' & ')
        : pat?.fullName ?? 'Customer';
      const created = await marketplaceService.createBooking({
        customerName: pat?.fullName ?? 'Customer',
        patientName: patientName,
        state: 'Gujarat',
        city: addr?.city ?? 'Ahmedabad',
        pincode: addr?.pincode ?? '380015',
        addressSummary: addr ? `${addr.area}, ${addr.city}` : 'Satellite, Ahmedabad',
        laboratoryName: items[0]?.labName ?? 'Kaveri Pathology Lab (Demo)',
        testsSummary: items.map((i) => i.name),
        appointmentDate: selectedDate,
        appointmentSlot: selectedSlot,
        totalPaise,
        packageId: items[0]?.kind === 'package' ? items[0].id : undefined,
        memberCount,
      });
      clearCart();
      toast.success(`Booking ${created.bookingNumber} confirmed in MongoDB!`);
      navigate(`/booking-success/${created.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to confirm booking');
    }
  };

  return (
    <MainLayout>
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-16">
        <h1 className="text-2xl font-extrabold text-[#101828] sm:text-3xl">Checkout</h1>

        {/* Progress indicator */}
        <ol className="mt-6 grid grid-cols-5 gap-2">
          {STEPS.map((label, idx) => (
            <li
              key={label}
              className={`rounded-xl border px-3 py-2 text-center text-xs font-semibold ${
                idx === step
                  ? 'border-[#FFCC00] bg-[#FFF4C2] text-[#101828]'
                  : idx < step
                    ? 'border-[#BBF7D0] bg-[#DCFCE7] text-[#15803D]'
                    : 'border-[#E4E7EC] bg-white text-[#667085]'
              }`}
            >
              {idx + 1}. {label}
            </li>
          ))}
        </ol>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 lg:col-span-8">
            {step === 0 ? (
              <div className="space-y-4">
                <h2 className="flex items-center gap-2 text-lg font-bold text-[#101828]">
                  <User className="h-5 w-5 text-[#A16207]" />
                  {items[0]?.memberCount === 2 ? 'Step 1: Select 2 Authorized Patients' : 'Step 1: Select Authorized Patient'}
                </h2>
                {items[0]?.memberCount === 2 ? (
                  <p className="text-xs text-[#667085]">Select two different patient profiles. Reports remain private to each authorized patient.</p>
                ) : null}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {patients.map((p) => {
                    const memberCount = items[0]?.memberCount ?? 1;
                    const selected = memberCount === 2
                      ? selectedPatientIds.includes(p.id)
                      : selectedPatient === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          if (memberCount === 1) {
                            setSelectedPatient(p.id);
                            setSelectedPatientIds([p.id]);
                            return;
                          }
                          setSelectedPatientIds((current) => {
                            if (current.includes(p.id)) return current.filter((id) => id !== p.id);
                            if (current.length >= 2) return [current[1]!, p.id];
                            return [...current, p.id];
                          });
                        }}
                        className={`rounded-xl border p-4 text-left transition-colors ${selected ? 'border-[#FFCC00] bg-[#FFF9E5]' : 'border-[#E4E7EC] hover:bg-[#F8FAFC]'}`}
                      >
                        <p className="font-bold text-[#101828]">{p.fullName}</p>
                        <p className="text-xs text-[#667085]">{p.relationship} • {p.gender}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {step === 1 ? (
              <div className="space-y-4">
                <h2 className="flex items-center gap-2 text-lg font-bold text-[#101828]">
                  <MapPin className="h-5 w-5 text-[#A16207]" />
                  Step 2: Select Collection Address
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {addresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => setSelectedAddress(addr.id)}
                      className={`rounded-xl border p-4 text-left ${
                        selectedAddress === addr.id
                          ? 'border-[#FFCC00] bg-[#FFF9E5]'
                          : 'border-[#E4E7EC] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <p className="font-bold text-[#101828]">{addr.label}</p>
                      <p className="mt-1 text-xs text-[#344054]">{addr.line1}</p>
                      <p className="text-xs text-[#667085]">
                        {addr.area}, {addr.city} • {addr.pincode}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="space-y-5">
                <h2 className="flex items-center gap-2 text-lg font-bold text-[#101828]">
                  <Calendar className="h-5 w-5 text-[#A16207]" />
                  Step 3: Select Date & Appointment Slot
                </h2>
                <div>
                  <label htmlFor="slot-date" className="block text-xs font-semibold text-[#344054]">
                    Collection Date
                  </label>
                  <input
                    id="slot-date"
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="mt-1.5 h-11 rounded-xl border border-[#E4E7EC] px-3 text-sm"
                  />
                </div>
                {Object.entries(SLOTS).map(([period, times]) => (
                  <div key={period}>
                    <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#667085]">
                      {period}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {times.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setSelectedSlot(slot)}
                          className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                            selectedSlot === slot
                              ? 'border-[#FFCC00] bg-[#FFCC00] text-[#101828]'
                              : 'border-[#E4E7EC] bg-white text-[#344054]'
                          }`}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            {step === 3 ? (
              <div className="space-y-4">
                <h2 className="flex items-center gap-2 text-lg font-bold text-[#101828]">
                  <ShieldCheck className="h-5 w-5 text-[#A16207]" />
                  Step 4: Preparation & Consent
                </h2>
                <ul className="space-y-2 rounded-xl bg-[#FFF9E5] p-4 text-xs text-[#344054]">
                  {items.map((item) => (
                    <li key={item.id}>
                      <strong>{item.name}:</strong> {item.preparation}
                    </li>
                  ))}
                </ul>
                <label className="flex items-start gap-2.5 text-sm text-[#344054]">
                  <input
                    type="checkbox"
                    checked={consentAccepted}
                    onChange={(e) => setConsentAccepted(e.target.checked)}
                    className="mt-1"
                  />
                  <span>
                    I confirm patient authorization, preparation instructions, and consent for
                    doorstep sample collection and digital report delivery.
                  </span>
                </label>
              </div>
            ) : null}

            {step === 4 ? (
              <div className="space-y-4">
                <h2 className="flex items-center gap-2 text-lg font-bold text-[#101828]">
                  <CreditCard className="h-5 w-5 text-[#A16207]" />
                  Step 5: Review & Payment
                </h2>
                <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4 text-sm space-y-1.5">
                  <p><strong>Date & Slot:</strong> {selectedDate} • {selectedSlot}</p>
                  <p><strong>Tests:</strong> {items.map((i) => i.name).join(', ')}</p>
                  <p><strong>Payment Mode:</strong> Razorpay (UPI / Cards / NetBanking — Sandbox)</p>
                </div>
                <YellowButton size="lg" className="w-full" onClick={handleConfirmBooking}>
                  <CheckCircle2 className="h-4 w-4" />
                  Confirm & Pay {formatInr(totalPaise)}
                </YellowButton>
              </div>
            ) : null}

            <div className="mt-8 flex justify-between border-t border-[#E4E7EC] pt-4">
              <YellowButton
                variant="outline"
                disabled={step === 0}
                onClick={() => setStep((s) => Math.max(0, s - 1))}
              >
                Back
              </YellowButton>
              {step < 4 ? (
                <YellowButton
                  onClick={() => {
                    if (step === 0 && (items[0]?.memberCount ?? 1) === 2 && selectedPatientIds.length !== 2) {
                      toast.error('Select exactly two different authorized patients for this booking.');
                      return;
                    }
                    if (step === 3 && !consentAccepted) {
                      toast.error('Please accept preparation & consent terms to continue.');
                      return;
                    }
                    setStep((s) => Math.min(4, s + 1));
                  }}
                >
                  Continue
                </YellowButton>
              ) : null}
            </div>
          </div>

          <aside className="rounded-2xl border border-[#E4E7EC] bg-white p-6 h-fit lg:col-span-4">
            <h3 className="text-base font-bold text-[#101828]">Order Summary ({items.length})</h3>
            <ul className="mt-3 space-y-2 text-xs text-[#344054]">
              {items.map((i) => (
                <li key={i.id} className="flex justify-between">
                  <span>{i.name}</span>
                  <span className="font-semibold">{formatInr(i.pricePaise)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex justify-between border-t border-[#E4E7EC] pt-3 text-base font-extrabold text-[#101828]">
              <span>Total</span>
              <span>{formatInr(totalPaise)}</span>
            </div>
          </aside>
        </div>
      </div>
    </MainLayout>
  );
};
