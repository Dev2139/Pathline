import React, { useState } from 'react';
import { PhoneCall, X, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const API_BASE =
  import.meta.env.DEV
    ? (configuredApiBaseUrl || 'http://localhost:5000/api/v1')
    : !configuredApiBaseUrl || /pathlinebackend\.vercel\.app/i.test(configuredApiBaseUrl)
      ? '/api/v1'
      : configuredApiBaseUrl;

interface CallbackModalProps {
  open: boolean;
  onClose: () => void;
}

const REASONS = [
  'Help choosing a diagnostic test',
  'Health package enquiry',
  'Home sample collection',
  'Laboratory availability',
  'Booking assistance',
  'Pricing enquiry',
  'General enquiry',
];

export const CallbackModal: React.FC<CallbackModalProps> = ({ open, onClose }) => {
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [preferredTime, setPreferredTime] = useState('Morning (9 AM – 12 PM)');
  const [reason, setReason] = useState(REASONS[0]);
  const [notes, setNotes] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [refNumber, setRefNumber] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[6-9]\d{9}$/.test(mobile.trim())) {
      toast.error('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!/^\d{6}$/.test(pincode.trim())) {
      toast.error('Please enter a valid 6-digit PIN code.');
      return;
    }
    if (!consent) {
      toast.error('Please consent to be contacted regarding this request.');
      return;
    }
    setSubmitting(true);
    try {
      const resp = await fetch(`${API_BASE}/website/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim() || 'support@pathline.in',
          mobile: mobile.trim(),
          city: `${city.trim()} (${pincode.trim()})`,
          enquiryType: 'Callback Request',
          subject: `${reason} • ${preferredTime}`,
          message: notes.trim() || `Callback requested for ${reason} at ${preferredTime}.`,
        }),
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json?.message || 'Unable to submit callback request');
      setRefNumber(json.data.referenceNumber);
      toast.success(`Callback request submitted (${json.data.referenceNumber})`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E4E7EC] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
              <PhoneCall className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#101828]">Need Assistance? We&apos;ll Call You Back.</h2>
              <p className="text-xs text-[#667085]">
                Request a callback from the Pathline support team.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close callback modal" className="rounded-lg p-1.5 text-[#667085]">
            <X className="h-5 w-5" />
          </button>
        </div>

        {refNumber ? (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-[#059669]" />
            <p className="mt-2 text-base font-bold text-[#101828]">Callback Request Received</p>
            <p className="mt-1 text-xs text-[#344054]">Reference: <strong>{refNumber}</strong></p>
            <button
              type="button"
              onClick={() => {
                setRefNumber(null);
                onClose();
              }}
              className="mt-4 h-10 rounded-xl bg-[#047857] px-5 text-xs font-bold text-white transition hover:bg-[#065F46] active:bg-[#064E3B]"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full Name *"
              className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm sm:col-span-2"
            />
            <input
              type="tel"
              required
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="10-digit Mobile Number *"
              className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm"
            />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email (optional)"
              className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm"
            />
            <input
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City *"
              className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm"
            />
            <input
              type="text"
              required
              maxLength={6}
              value={pincode}
              onChange={(e) => setPincode(e.target.value)}
              placeholder="6-digit PIN Code *"
              className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm"
            />
            <select
              value={preferredTime}
              onChange={(e) => setPreferredTime(e.target.value)}
              className="h-11 rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm"
            >
              <option>Morning (9 AM – 12 PM)</option>
              <option>Afternoon (12 PM – 4 PM)</option>
              <option>Evening (4 PM – 7 PM)</option>
            </select>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="h-11 rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm"
            >
              {REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Additional message (optional)"
              className="rounded-xl border border-[#E4E7EC] p-3 text-sm sm:col-span-2"
            />
            <label className="flex items-start gap-2 text-xs text-[#667085] sm:col-span-2">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#FDEC00]"
              />
              <span>I consent to be contacted by Pathline Diagnostics regarding this callback request.</span>
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="h-11 rounded-xl bg-[#047857] px-5 text-sm font-bold text-white transition hover:bg-[#065F46] active:bg-[#064E3B] disabled:bg-[#D1D5DB] sm:col-span-2"
            >
              {submitting ? 'Submitting...' : 'Request Callback'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
