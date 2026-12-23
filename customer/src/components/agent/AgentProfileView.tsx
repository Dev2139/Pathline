import React, { useState } from 'react';
import { CheckCircle2, MapPin, PlusCircle, ShieldCheck, UserRound, X } from 'lucide-react';
import { toast } from 'sonner';
import { EnterpriseBadge } from '@pathline/shared-ui';
import { agentPortalService } from '../../services/agentPortalService';
import type { AgentAvailability, AgentProfileDto, AgentServiceAreaDto } from '../../types/agent';

interface AgentProfileViewProps {
  profile: AgentProfileDto;
  serviceArea: AgentServiceAreaDto;
  onRefresh: () => void;
  onToggleAvailability: (next: AgentAvailability) => void;
}

export const AgentProfileView: React.FC<AgentProfileViewProps> = ({
  profile,
  serviceArea,
  onRefresh,
  onToggleAvailability,
}) => {
  const agent = profile.agent;
  const user = profile.user;

  const [fullName, setFullName] = useState(agent?.fullName ?? user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [experienceYears, setExperienceYears] = useState(
    String(agent?.experienceYears ?? 2),
  );
  const [languages, setLanguages] = useState(
    (agent?.languagesKnown ?? ['English', 'Hindi']).join(', '),
  );
  const [residentialAddress, setResidentialAddress] = useState(
    agent?.residentialAddress ?? `${agent?.zone ?? ''}, ${agent?.city ?? ''}`,
  );
  const [vehicleType, setVehicleType] = useState(agent?.vehicleType ?? 'Two-Wheeler');
  const [vehicleNumber, setVehicleNumber] = useState(agent?.vehicleNumber ?? '');
  const [payoutMode, setPayoutMode] = useState<'UPI' | 'BANK'>(
    agent?.payoutAccount?.mode ?? 'UPI',
  );
  const [upiId, setUpiId] = useState(agent?.payoutAccount?.upiId ?? '');
  const [bankName, setBankName] = useState(agent?.payoutAccount?.bankName ?? '');
  const [accountHolderName, setAccountHolderName] = useState(
    agent?.payoutAccount?.accountHolderName ?? agent?.fullName ?? '',
  );
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState(agent?.payoutAccount?.ifscCode ?? '');
  const [saving, setSaving] = useState(false);

  const [showAreaModal, setShowAreaModal] = useState(false);
  const [requestedArea, setRequestedArea] = useState('');
  const [requestedCity, setRequestedCity] = useState(serviceArea.city || '');
  const [requestedPincodes, setRequestedPincodes] = useState('');
  const [areaReason, setAreaReason] = useState('');
  const [submittingArea, setSubmittingArea] = useState(false);

  const joinedDate = agent?.createdAt ?? user?.createdAt;
  const territories =
    serviceArea.territories && serviceArea.territories.length > 0
      ? serviceArea.territories
      : serviceArea.pincodes.map((pin) => ({
          pincode: pin,
          locality: serviceArea.zone || serviceArea.city,
          city: serviceArea.city,
          state: serviceArea.state,
          approvalStatus: serviceArea.approvalStatus,
          dispatchEligible:
            serviceArea.approvalStatus === 'APPROVED' &&
            Boolean(agent?.kycVerified) &&
            agent?.availability === 'ONLINE',
        }));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await agentPortalService.updateProfile({
        fullName: fullName.trim(),
        email: email.trim() || undefined,
        experienceYears: Number(experienceYears) || 0,
        languagesKnown: languages
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        residentialAddress: residentialAddress.trim(),
        vehicleType: vehicleType.trim(),
        vehicleNumber: vehicleNumber.trim(),
        payoutAccount: {
          mode: payoutMode,
          upiId: upiId.trim() || undefined,
          bankName: bankName.trim() || undefined,
          accountHolderName: accountHolderName.trim() || undefined,
          accountNumber: accountNumber.trim() || undefined,
          ifscCode: ifscCode.trim().toUpperCase() || undefined,
        },
      });
      setAccountNumber('');
      toast.success('Profile and payout credentials updated!');
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save profile updates.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitAreaRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const pins = requestedPincodes
      .split(/[\s,]+/)
      .map((p) => p.trim())
      .filter((p) => /^[1-9]\d{5}$/.test(p));
    if (pins.length === 0) {
      toast.error('Enter at least one valid 6-digit service PIN code.');
      return;
    }
    setSubmittingArea(true);
    try {
      await agentPortalService.createAreaRequest({
        state: serviceArea.state,
        city: requestedCity.trim() || serviceArea.city,
        currentArea: serviceArea.zone || serviceArea.city,
        requestedArea: requestedArea.trim(),
        requestedPincodes: pins,
        reason: areaReason.trim(),
      });
      toast.success('Territory expansion request submitted to Admin Operations.');
      setShowAreaModal(false);
      setRequestedArea('');
      setRequestedPincodes('');
      setAreaReason('');
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to submit territory request.');
    } finally {
      setSubmittingArea(false);
    }
  };

  const isBackendEligible = Boolean(
    agent?.approvalStatus === 'APPROVED' &&
      agent?.kycVerified &&
      agent?.agentType === 'PHLEBOTOMIST' &&
      agent?.qualification?.trim(),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-heading text-xl font-extrabold text-[#101828]">
            <UserRound className="h-5 w-5 text-[#0F766E]" /> Phlebotomist Profile &amp; Assigned
            Territories
          </h2>
          <p className="text-xs text-[#667085]">
            Manage personal details, qualifications, payout accounts, KYC verification, and service
            PIN access.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAreaModal(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#115E59]"
        >
          <PlusCircle className="h-3.5 w-3.5" /> Request Access For More Areas
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Editable Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="space-y-5 rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] pb-4">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#101828] font-heading text-lg font-extrabold text-[#FFCC00]">
                {(agent?.fullName || 'AG').slice(0, 2).toUpperCase()}
              </span>
              <div>
                <h3 className="font-heading text-lg font-extrabold text-[#101828]">
                  {agent?.fullName}
                </h3>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                  <EnterpriseBadge tone="info">{agent?.agentType || 'PHLEBOTOMIST'}</EnterpriseBadge>
                  <EnterpriseBadge tone={agent?.approvalStatus === 'APPROVED' ? 'success' : 'warning'}>
                    {agent?.approvalStatus ?? 'PENDING'}
                  </EnterpriseBadge>
                  <EnterpriseBadge tone={agent?.kycVerified ? 'success' : 'warning'}>
                    {agent?.kycVerified ? 'KYC Verified' : 'KYC Pending'}
                  </EnterpriseBadge>
                  <span className="text-[#667085]">
                    ID: {agent?.employeeCode || `#${(agent?._id ?? '').slice(-4).toUpperCase()}`}
                  </span>
                  {joinedDate ? (
                    <span className="text-[#667085]">
                      • Joined {new Date(joinedDate).toLocaleDateString('en-IN')}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#344054]">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#344054]">
                Mobile Phone (Verified)
              </label>
              <input
                type="text"
                readOnly
                value={agent?.phone ?? ''}
                className="w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2 text-xs text-[#667085]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#344054]">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#344054]">
                Experience (Years)
              </label>
              <input
                type="number"
                min={0}
                max={60}
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value)}
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-[#344054]">
                Languages Known (comma separated)
              </label>
              <input
                type="text"
                value={languages}
                onChange={(e) => setLanguages(e.target.value)}
                placeholder="English, Hindi, Gujarati"
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-[#344054]">
                Base / Residential Address
              </label>
              <textarea
                rows={2}
                value={residentialAddress}
                onChange={(e) => setResidentialAddress(e.target.value)}
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#344054]">Conveyance</label>
              <input
                type="text"
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
                placeholder="Two-Wheeler"
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#344054]">
                Vehicle License Number
              </label>
              <input
                type="text"
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                placeholder="GJ01AB1234"
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
              />
            </div>
          </div>

          {/* Payout Account */}
          <div className="space-y-3 border-t border-[#E4E7EC] pt-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#667085]">
                Payout Account Credentials
              </h4>
              <div className="flex gap-1.5">
                {(['UPI', 'BANK'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPayoutMode(m)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                      payoutMode === m
                        ? 'bg-[#101828] text-[#FFCC00]'
                        : 'border border-[#E4E7EC] text-[#475467]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {payoutMode === 'UPI' ? (
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="Verified UPI ID (e.g. name@okaxis)"
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
              />
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="Bank Name"
                  className="rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
                />
                <input
                  type="text"
                  value={accountHolderName}
                  onChange={(e) => setAccountHolderName(e.target.value)}
                  placeholder="Account Holder Name"
                  className="rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
                />
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder={
                    agent?.payoutAccount?.accountNumberMasked || 'New Account Number'
                  }
                  className="rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
                />
                <input
                  type="text"
                  value={ifscCode}
                  onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                  placeholder="IFSC Code"
                  className="rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#0F766E] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#115E59] disabled:opacity-50"
          >
            {saving ? 'Saving Changes...' : '✓ Save Information Changes'}
          </button>
        </form>

        {/* Territory PINs & Status */}
        <div className="space-y-4 lg:col-span-5">
          <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 font-heading text-base font-extrabold text-[#101828]">
                <MapPin className="h-4 w-4 text-[#0F766E]" /> Service PIN Territory Status
              </h3>
              <EnterpriseBadge tone="info">
                {territories.length} Territor{territories.length === 1 ? 'y' : 'ies'}
              </EnterpriseBadge>
            </div>

            {territories.length === 0 ? (
              <p className="text-xs text-[#667085]">No PIN territories assigned yet.</p>
            ) : (
              <div className="space-y-2.5">
                {territories.map((t) => (
                  <div
                    key={t.pincode}
                    className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#101828]">PIN {t.pincode}</span>
                      <div className="flex items-center gap-1.5">
                        <EnterpriseBadge
                          tone={
                            t.approvalStatus === 'APPROVED'
                              ? 'success'
                              : t.approvalStatus === 'REJECTED' || t.approvalStatus === 'INACTIVE'
                                ? 'error'
                                : 'warning'
                          }
                        >
                          {t.approvalStatus}
                        </EnterpriseBadge>
                        <EnterpriseBadge tone={t.dispatchEligible ? 'info' : 'neutral'}>
                          {t.dispatchEligible ? 'Dispatch Active' : 'Paused'}
                        </EnterpriseBadge>
                      </div>
                    </div>
                    <p className="mt-1 text-[#475467]">
                      {t.locality} • {t.city}, {t.state}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                  Live Dispatch Status
                </p>
                <p className="mt-1 text-sm font-extrabold text-[#101828]">
                  {agent?.availability === 'ONLINE'
                    ? isBackendEligible
                      ? 'Online & Dispatch Eligible'
                      : 'Online (Pending Eligibility / KYC)'
                    : agent?.availability || 'OFFLINE'}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onToggleAvailability(agent?.availability === 'ONLINE' ? 'OFFLINE' : 'ONLINE')
                }
                className={`rounded-xl px-4 py-2 text-xs font-extrabold ${
                  agent?.availability === 'ONLINE'
                    ? 'bg-[#DCFCE7] text-[#15803D]'
                    : 'bg-[#101828] text-[#FFCC00]'
                }`}
              >
                {agent?.availability === 'ONLINE' ? 'Available ✓' : 'Go Online'}
              </button>
            </div>
          </section>

          <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 text-xs shadow-sm">
            <h4 className="flex items-center gap-1.5 font-heading text-sm font-extrabold text-[#101828]">
              <ShieldCheck className="h-4 w-4 text-[#0F766E]" /> Qualifications &amp; Territory
              Requests
            </h4>
            <p className="mt-2 text-[#475467]">
              Qualification: <strong>{agent?.qualification || 'On file'}</strong>
              {profile.onboardingApp?.applicationReference
                ? ` • Onboarding Ref: ${profile.onboardingApp.applicationReference}`
                : ''}
              {profile.onboardingApp?.kycStatus ? ` • KYC: ${profile.onboardingApp.kycStatus}` : ''}
            </p>
            {serviceArea.requests.length > 0 ? (
              <div className="mt-3 space-y-2 border-t border-[#E4E7EC] pt-3">
                {serviceArea.requests.slice(0, 5).map((r) => (
                  <div
                    key={r._id}
                    className="rounded-lg bg-[#F8FAFC] p-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span>
                        <strong>{r.requestedArea}</strong> ({r.requestedPincodes.join(', ')})
                      </span>
                      <EnterpriseBadge
                        tone={
                          r.status === 'APPROVED'
                            ? 'success'
                            : r.status === 'REJECTED'
                              ? 'error'
                              : 'warning'
                        }
                      >
                        {r.status}
                      </EnterpriseBadge>
                    </div>
                    {r.reviewNote ? (
                      <p className="mt-1 text-[11px] text-[#667085]">Admin Note: {r.reviewNote}</p>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 flex items-center gap-1 text-[#667085]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" /> All active territories up to
                date.
              </p>
            )}
          </section>
        </div>
      </div>

      {showAreaModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Request access for more areas"
        >
          <form
            onSubmit={handleSubmitAreaRequest}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-lg font-extrabold text-[#101828]">
                Request Service Territory Access
              </h3>
              <button
                type="button"
                onClick={() => setShowAreaModal(false)}
                aria-label="Close"
                className="rounded-lg p-1 text-[#667085] hover:bg-[#F8FAFC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#344054]">
                Requested Area / Locality *
              </label>
              <input
                type="text"
                required
                value={requestedArea}
                onChange={(e) => setRequestedArea(e.target.value)}
                placeholder="e.g. Navrangpura / Prahlad Nagar"
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#344054]">City *</label>
              <input
                type="text"
                required
                value={requestedCity}
                onChange={(e) => setRequestedCity(e.target.value)}
                placeholder="e.g. Ahmedabad"
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#344054]">
                6-Digit PIN Codes (comma separated) *
              </label>
              <input
                type="text"
                required
                value={requestedPincodes}
                onChange={(e) => setRequestedPincodes(e.target.value)}
                placeholder="380009, 380054"
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#344054]">Reason *</label>
              <textarea
                required
                rows={2}
                value={areaReason}
                onChange={(e) => setAreaReason(e.target.value)}
                placeholder="Adjacent to my active daily collection zone"
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
              />
            </div>
            <button
              type="submit"
              disabled={submittingArea}
              className="w-full rounded-xl bg-[#0F766E] py-2.5 text-xs font-extrabold text-white disabled:opacity-50"
            >
              {submittingArea ? 'Submitting...' : 'Submit Territory Request'}
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
};
