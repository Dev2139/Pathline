import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  MapPin,
} from 'lucide-react';
import { useLocationStore } from '../../stores/locationStore';
import { marketplaceService } from '../../services/marketplaceService';
import { supportImages } from '../../config/illustrationRegistry';

export function BookingAssistanceSection() {
  const selectedLocation = useLocationStore((s) => s.selectedLocation);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [testOrPackage, setTestOrPackage] = useState('');
  const [cityOverride, setCityOverride] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  const activeCity = selectedLocation?.cityName ?? cityOverride.trim();
  const activeState = selectedLocation?.state ?? 'Gujarat';

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedName = fullName.trim();
    const cleanedPhone = phone.replace(/\D/g, '');

    if (trimmedName.length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanedPhone)) {
      setErrorMsg('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!activeCity) {
      setErrorMsg('Please select or enter your city.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await marketplaceService.createCallback({
        fullName: trimmedName,
        phone: cleanedPhone,
        testOrPackage: testOrPackage.trim() || undefined,
        state: activeState,
        city: activeCity,
      });
      setSubmittedCode(res.requestCode);
      setFullName('');
      setPhone('');
      setTestOrPackage('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to submit callback request right now.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Card: Upload Prescription */}
      <div className="flex flex-col justify-between rounded-[16px] border border-[#E5E7EB] bg-[#FFFBEB] p-6 sm:p-8 lg:col-span-5">
        <div>
          <div className="h-14 w-14 overflow-hidden rounded-2xl bg-white ring-1 ring-[#FEF3C7]">
            <img
              src={supportImages.prescriptionUpload}
              alt="Prescription Upload"
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </div>
          <h2 className="mt-5 font-heading text-2xl font-bold text-[#111827]">
            Have a Doctor Prescription?
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#344054]">
            Upload your prescription (PDF or image) and our support team will help you identify the
            matching tests and eligible partner laboratories in your area.
          </p>
        </div>

        <div className="mt-6">
          <Link
            to="/prescription/upload"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#FACC15] px-5 text-sm font-bold text-[#111827] transition-colors hover:bg-[#EAB308]"
          >
            <span>Upload Prescription</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Right Card: Request a Callback */}
      <div className="rounded-[16px] border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_4px_rgba(17,24,39,0.04)] sm:p-8 lg:col-span-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-heading text-2xl font-bold text-[#111827]">
              Need Help Booking? Request a Callback
            </h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Leave your contact details and our regional support team will assist you with
              booking.
            </p>
          </div>
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-[#FFFBEB] ring-1 ring-[#FEF3C7]">
            <img
              src={supportImages.customerSupport}
              alt="Booking Assistance Support"
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        {submittedCode ? (
          <div className="mt-6 rounded-[12px] border border-[#15803D]/25 bg-[#F0FDF4] p-4">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" />
              <div>
                <p className="text-sm font-bold text-[#111827]">Callback Request Saved</p>
                <p className="mt-1 text-xs text-[#344054]">
                  Reference <span className="font-semibold">{submittedCode}</span> has been routed
                  to your regional operations team in {activeCity}.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmittedCode(null)}
                  className="mt-3 text-xs font-bold text-[#A16207] underline hover:text-[#111827]"
                >
                  Submit another request
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2" noValidate>
            <div>
              <label
                htmlFor="assist-name"
                className="mb-1 block text-xs font-semibold text-[#344054]"
              >
                Full Name
              </label>
              <input
                id="assist-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#FACC15] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="assist-phone"
                className="mb-1 block text-xs font-semibold text-[#344054]"
              >
                Mobile Number
              </label>
              <input
                id="assist-phone"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="10-digit mobile number"
                className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#FACC15] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="assist-test"
                className="mb-1 block text-xs font-semibold text-[#344054]"
              >
                Test or Package <span className="font-normal text-[#64748B]">(optional)</span>
              </label>
              <input
                id="assist-test"
                type="text"
                value={testOrPackage}
                onChange={(e) => setTestOrPackage(e.target.value)}
                placeholder="e.g., Full Body Checkup, Thyroid"
                className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#FACC15] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              {selectedLocation ? (
                <div>
                  <span className="mb-1 block text-xs font-semibold text-[#344054]">City</span>
                  <div className="flex h-10 items-center gap-1.5 rounded-[10px] border border-[#E5E7EB] bg-[#FFFBEB] px-3 text-xs text-[#344054]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#A16207]" />
                    <strong className="text-[#111827]">{selectedLocation.cityName}</strong>
                  </div>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="assist-city"
                    className="mb-1 block text-xs font-semibold text-[#344054]"
                  >
                    City
                  </label>
                  <input
                    id="assist-city"
                    type="text"
                    required
                    value={cityOverride}
                    onChange={(e) => setCityOverride(e.target.value)}
                    placeholder="Enter your city"
                    className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#FACC15] focus:bg-white focus:outline-none"
                  />
                </div>
              )}
            </div>

            {errorMsg ? (
              <p className="text-xs font-medium text-[#DC2626] sm:col-span-2" role="alert">
                {errorMsg}
              </p>
            ) : null}

            <div className="flex flex-col justify-between gap-3 pt-1 sm:col-span-2 sm:flex-row sm:items-center">
              <p className="text-[11px] text-[#64748B]">
                By submitting, you consent to Pathline contacting you for booking assistance.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-[10px] bg-[#FACC15] px-6 text-sm font-bold text-[#111827] transition-colors hover:bg-[#EAB308] disabled:opacity-60"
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
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
