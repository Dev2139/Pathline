import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { BookOpen, Calculator, Gift, MapPin, PlusCircle, ShieldAlert } from 'lucide-react';
import { Button, EnterpriseBadge } from '@pathline/shared-ui';
import { useAdminPortal } from '../context/AdminPortalContext.js';

function formatInr(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(paise / 100));
}

export const ManualBookingView: React.FC = () => {
  const qc = useQueryClient();
  const { user, adminApi } = useAdminPortal();
  const defaultState = user?.assignedStates[0] ?? 'Gujarat';
  const defaultCity = user?.assignedCities[0] ?? (defaultState === 'Maharashtra' ? 'Mumbai' : 'Ahmedabad');

  const [form, setForm] = useState({
    customerName: '',
    customerPhoneMasked: '+91-98****0000',
    patientName: '',
    state: defaultState,
    city: defaultCity,
    pincode: defaultCity === 'Mumbai' ? '400050' : '380015',
    addressSummary: '',
    laboratoryName:
      defaultCity === 'Mumbai'
        ? 'Arogya Central Diagnostics (Demo)'
        : 'Kaveri Pathology Lab (Demo)',
    testName: 'Complete Blood Count (CBC)',
    appointmentDate: '2026-12-11',
    appointmentSlot: '7:30 AM – 8:30 AM',
    totalPaise: 49900,
  });

  const createMut = useMutation({
    mutationFn: () =>
      adminApi.createManualBooking({
        customerName: form.customerName,
        customerPhoneMasked: form.customerPhoneMasked,
        patientName: form.patientName || form.customerName,
        state: form.state,
        city: form.city,
        pincode: form.pincode,
        addressSummary: form.addressSummary,
        laboratoryName: form.laboratoryName,
        testsSummary: [form.testName],
        appointmentDate: form.appointmentDate,
        appointmentSlot: form.appointmentSlot,
        totalPaise: form.totalPaise,
      }),
    onSuccess: (created) => {
      toast.success(`Created manual booking ${created.bookingNumber}`);
      void qc.invalidateQueries({ queryKey: ['admin', 'bookings'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Booking creation failed'),
  });

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
          <PlusCircle className="h-6 w-6 text-[#A16207]" />
          Book Patient Order
        </h1>
        <p className="text-sm text-[#667085]">
          Create an assisted telephone or walk-in diagnostic booking within your authorized region.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate();
        }}
        className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-6 text-xs shadow-sm"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block font-semibold text-[#344054]">Customer Name</label>
            <input
              required
              value={form.customerName}
              onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Patient Name</label>
            <input
              required
              value={form.patientName}
              onChange={(e) => setForm((f) => ({ ...f, patientName: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">State</label>
            <input
              required
              value={form.state}
              onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">City</label>
            <input
              required
              value={form.city}
              onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">6-Digit PIN Code</label>
            <input
              required
              maxLength={6}
              value={form.pincode}
              onChange={(e) => setForm((f) => ({ ...f, pincode: e.target.value.replace(/\D/g, '') }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Collection Address</label>
            <input
              required
              value={form.addressSummary}
              onChange={(e) => setForm((f) => ({ ...f, addressSummary: e.target.value }))}
              placeholder="House/Flat, Locality"
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Partner Laboratory</label>
            <input
              required
              value={form.laboratoryName}
              onChange={(e) => setForm((f) => ({ ...f, laboratoryName: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Diagnostic Test</label>
            <input
              required
              value={form.testName}
              onChange={(e) => setForm((f) => ({ ...f, testName: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
        </div>

        <Button
          type="submit"
          disabled={createMut.isPending}
          className="bg-[#FFCC00] hover:bg-[#F5B800] text-[#101828]"
        >
          {createMut.isPending ? 'Creating Booking...' : 'Create Assisted Booking'}
        </Button>
      </form>
    </div>
  );
};

export const PricingSlabsView: React.FC = () => {
  const { adminApi } = useAdminPortal();
  const { data: slabs = [] } = useQuery({
    queryKey: ['admin', 'pricing-slabs'],
    queryFn: () => adminApi.getPricingSlabs(),
  });
  const [labBaseRupees, setLabBaseRupees] = useState(500);
  const [markupRupees, setMarkupRupees] = useState(150);
  const [collectionRupees, setCollectionRupees] = useState(99);
  const [phleboPayoutRupees, setPhleboPayoutRupees] = useState(80);
  const gatewayCostRupees = Math.round((labBaseRupees + markupRupees + collectionRupees) * 0.02);
  const customerPayable = labBaseRupees + markupRupees + collectionRupees;
  const estContribution = customerPayable - labBaseRupees - phleboPayoutRupees - gatewayCostRupees;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
          <Calculator className="h-6 w-6 text-[#A16207]" />
          Pricing Slabs & Profits
        </h1>
        <p className="text-sm text-[#667085]">
          Configure platform markups, collection fees, and preview estimated unit contribution.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 lg:col-span-7">
          <h2 className="font-heading text-base font-bold text-[#101828]">Active Pricing Rules</h2>
          <div className="mt-4 space-y-3">
            {slabs.map((s) => (
              <div key={s._id} className="rounded-xl border border-[#E4E7EC] p-4 text-xs">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-[#101828]">{s.name}</p>
                  <EnterpriseBadge tone="yellow">{s.scope}</EnterpriseBadge>
                </div>
                <p className="mt-1.5 text-[#667085]">
                  Markup: {formatInr(s.markupPaise)} • Collection Fee: {formatInr(s.collectionChargePaise)} •
                  Phlebo Payout: {formatInr(s.phleboPayoutPaise)} • Commission: {(s.commissionBps / 100).toFixed(2)}%
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#FDE68A] bg-[#FFF9E5] p-5 text-xs lg:col-span-5">
          <h2 className="font-heading text-base font-bold text-[#101828]">
            Interactive Contribution Preview (Illustrative)
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-semibold">Lab Base (₹)</span>
              <input
                type="number"
                value={labBaseRupees}
                onChange={(e) => setLabBaseRupees(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-[#E4E7EC] bg-white px-2.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Platform Markup (₹)</span>
              <input
                type="number"
                value={markupRupees}
                onChange={(e) => setMarkupRupees(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-[#E4E7EC] bg-white px-2.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Collection Fee (₹)</span>
              <input
                type="number"
                value={collectionRupees}
                onChange={(e) => setCollectionRupees(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-[#E4E7EC] bg-white px-2.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Phlebo Payout (₹)</span>
              <input
                type="number"
                value={phleboPayoutRupees}
                onChange={(e) => setPhleboPayoutRupees(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-[#E4E7EC] bg-white px-2.5"
              />
            </label>
          </div>
          <dl className="mt-4 space-y-1.5 border-t border-[#FDE68A] pt-3">
            <div className="flex justify-between">
              <dt>Customer Payable</dt>
              <dd className="font-bold">₹{customerPayable}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Est. Gateway Cost (2%)</dt>
              <dd>₹{gatewayCostRupees}</dd>
            </div>
            <div className="flex justify-between text-sm font-extrabold text-[#15803D]">
              <dt>Estimated Contribution (Pre-tax)</dt>
              <dd>₹{estContribution}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
};

export const PhleboAreaRequestsView: React.FC = () => {
  const { adminApi } = useAdminPortal();
  const qc = useQueryClient();
  const { data: requests = [] } = useQuery({
    queryKey: ['admin', 'area-requests'],
    queryFn: () => adminApi.getAreaRequests(),
  });

  const reviewMut = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'APPROVED' | 'REJECTED' | 'ESCALATED' }) =>
      adminApi.reviewAreaRequest(id, decision),
    onSuccess: () => {
      toast.success('Phlebo area request updated');
      void qc.invalidateQueries({ queryKey: ['admin', 'area-requests'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Action failed'),
  });

  return (
    <div className="space-y-4">
      <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
        <MapPin className="h-6 w-6 text-[#A16207]" />
        Phlebo Area Requests
      </h1>
      <div className="space-y-3">
        {requests.map((r) => (
          <div
            key={r._id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E4E7EC] bg-white p-4 text-xs"
          >
            <div>
              <span className="font-bold text-[#A16207]">{r.requestCode}</span>
              <p className="mt-0.5 text-sm font-bold text-[#101828]">
                {r.phlebotomistName} — {r.city} ({r.state})
              </p>
              <p className="text-[#344054]">
                From <strong>{r.currentArea}</strong> → <strong>{r.requestedArea}</strong> (PINs:{' '}
                {r.requestedPincodes.join(', ')})
              </p>
              <p className="mt-1 text-[#667085]">{r.reason}</p>
            </div>
            <div className="flex items-center gap-2">
              <EnterpriseBadge tone={r.status === 'APPROVED' ? 'success' : 'warning'}>
                {r.status}
              </EnterpriseBadge>
              {r.status === 'PENDING' ? (
                <>
                  <Button
                    size="sm"
                    className="bg-[#FFCC00] hover:bg-[#F5B800] text-[#101828]"
                    onClick={() => reviewMut.mutate({ id: r._id, decision: 'APPROVED' })}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => reviewMut.mutate({ id: r._id, decision: 'ESCALATED' })}
                  >
                    Escalate
                  </Button>
                </>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const EscalationsAndExtrasView: React.FC<{
  mode: 'escalations' | 'troubleshooting' | 'rewards';
}> = ({ mode }) => {
  const { adminApi } = useAdminPortal();
  const { data: escalations = [] } = useQuery({
    queryKey: ['admin', 'escalations'],
    queryFn: () => adminApi.getEscalations(),
    enabled: mode === 'escalations',
  });
  const { data: articles = [] } = useQuery({
    queryKey: ['admin', 'troubleshooting'],
    queryFn: () => adminApi.getTroubleshooting(),
    enabled: mode === 'troubleshooting',
  });
  const { data: rewards = [] } = useQuery({
    queryKey: ['admin', 'rewards'],
    queryFn: () => adminApi.getRewards(),
    enabled: mode === 'rewards',
  });

  if (mode === 'troubleshooting') {
    return (
      <div className="space-y-4">
        <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
          <BookOpen className="h-6 w-6 text-[#A16207]" />
          Field Troubleshooting Guide
        </h1>
        <div className="space-y-3">
          {articles.map((a) => (
            <div key={a._id} className="rounded-xl border border-[#E4E7EC] bg-white p-5 text-xs">
              <EnterpriseBadge tone="yellow">{a.category}</EnterpriseBadge>
              <h2 className="mt-2 text-base font-bold text-[#101828]">{a.title}</h2>
              <p className="mt-1 text-[#667085]">{a.summary}</p>
              <ol className="mt-3 list-decimal space-y-1 pl-4 text-[#344054]">
                {a.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'rewards') {
    return (
      <div className="space-y-4">
        <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
          <Gift className="h-6 w-6 text-[#A16207]" />
          Rewards, Wallets & Gifts Ledger
        </h1>
        <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Entry</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Type</th>
                <th className="p-3.5">Points</th>
                <th className="p-3.5">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {rewards.map((r) => (
                <tr key={r._id}>
                  <td className="p-3.5 font-bold">{r.entryCode}</td>
                  <td className="p-3.5">{r.customerName}</td>
                  <td className="p-3.5"><EnterpriseBadge tone="yellow">{r.type}</EnterpriseBadge></td>
                  <td className="p-3.5 font-bold">{r.points} pts</td>
                  <td className="p-3.5 text-[#667085]">{r.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="flex items-center gap-2 font-heading text-2xl font-extrabold text-[#101828]">
        <ShieldAlert className="h-6 w-6 text-[#DC2626]" />
        Operational Escalations
      </h1>
      <div className="space-y-3">
        {escalations.map((e) => (
          <div key={e._id} className="rounded-xl border border-[#E4E7EC] bg-white p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#101828]">
                {e.escalationCode} • {e.category}
              </span>
              <EnterpriseBadge tone={e.status === 'OPEN' ? 'error' : 'success'}>
                {e.status}
              </EnterpriseBadge>
            </div>
            <p className="mt-1 text-[#344054]">{e.description}</p>
            <p className="mt-1 text-[#667085]">
              Region: {e.city}, {e.state} • Raised by: {e.raisedBy}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};