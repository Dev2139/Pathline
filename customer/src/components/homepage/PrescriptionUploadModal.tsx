import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, FileText, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { customerApiClient } from '../../services/marketplaceService';
import { useAuthStore } from '../../stores/authStore';
import { useLocationStore } from '../../stores/locationStore';

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

export const PrescriptionUploadModal: React.FC<{ close: () => void }> = ({ close }) => {
  const user = useAuthStore((s) => s.user);
  const selectedLocation = useLocationStore((s) => s.selectedLocation);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState((user?.phone ?? '').replace(/\D/g, '').slice(-10));
  const [state, setState] = useState(selectedLocation?.state || 'Uttarakhand');
  const [city, setCity] = useState(selectedLocation?.cityName || '');
  const [pincode, setPincode] = useState(selectedLocation?.pincode || '');
  const [notes, setNotes] = useState('');

  const [fileName, setFileName] = useState('');
  const [mimeType, setMimeType] = useState('');
  const [dataUrl, setDataUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Lock background scroll while modal is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Please upload a file smaller than 5 MB.');
      return;
    }
    const allowed =
      file.type === 'application/pdf' || file.type.startsWith('image/');
    if (!allowed) {
      toast.error('Only PDF documents or image files (JPG/PNG) are allowed.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFileName(file.name);
        setMimeType(file.type);
        setDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = phone.replace(/\D/g, '').slice(-10);
    if (!fullName.trim() || fullName.trim().length < 2) {
      toast.error('Please enter your full name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(digits)) {
      toast.error('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!dataUrl) {
      toast.error('Please upload a prescription PDF/image or capture a photo.');
      return;
    }
    setSubmitting(true);
    try {
      const rxId = `RX-${Date.now().toString(36).toUpperCase()}`;
      await customerApiClient.post('/customer/callbacks', {
        fullName: fullName.trim(),
        phone: digits,
        state: state || 'Uttarakhand',
        city: city.trim() || state || 'Dehradun',
        pincode: /^[1-9]\d{5}$/.test(pincode.trim()) ? pincode.trim() : undefined,
        testOrPackage: `Prescription Upload (${fileName || 'File'})`,
        otherRequirements: notes.trim() || undefined,
        prescriptionId: rxId,
        prescriptionFileName: fileName,
        prescriptionMimeType: mimeType,
        prescriptionDataUrl: dataUrl,
        consentToContact: true,
      });
      setSubmitted(true);
      toast.success('Prescription sent to your regional Pathline team!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to upload prescription.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Upload Prescription"
    >
      <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E4E7EC] bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[#667085] hover:bg-[#F2F4F7]"
        >
          <X className="h-5 w-5" />
        </button>

        {submitted ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-[#047857]" />
            <h3 className="mt-3 font-heading text-xl font-extrabold text-[#101828]">
              Prescription Received!
            </h3>
            <p className="mt-1 text-xs text-[#667085]">
              Your prescription has been routed directly to the <strong>{state}</strong> admin
              operations team. We&apos;ll call you shortly on <strong>{phone}</strong> to confirm
              your booking.
            </p>
            <button
              type="button"
              onClick={close}
              className="mt-5 rounded-xl bg-[#101828] px-6 py-2.5 text-xs font-extrabold text-[#FFCC00]"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <h2 className="font-heading text-xl font-extrabold text-[#101828]">
                Upload Prescription
              </h2>
              <p className="mt-0.5 text-xs text-[#667085]">
                Upload a PDF or image, or capture a clear photo. Our regional team will review it
                and call you to schedule home collection.
              </p>
            </div>

            {/* File Upload / Camera Capture Actions */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[#F0D98A] bg-[#FFFCF2] px-3 py-4 text-xs font-bold text-[#A16207] transition hover:border-[#FFC700] hover:bg-[#FFF9E5]"
              >
                <Upload className="h-5 w-5" />
                <span>Upload PDF / Image</span>
                <span className="text-[10px] font-normal text-[#667085]">Max 5 MB</span>
              </button>
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[#A7F3D0] bg-[#ECFDF5] px-3 py-4 text-xs font-bold text-[#047857] transition hover:border-[#059669] hover:bg-[#D1FAE5]"
              >
                <Camera className="h-5 w-5" />
                <span>Capture Photo</span>
                <span className="text-[10px] font-normal text-[#065F46]">Use Camera</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,image/*"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
            </div>

            {dataUrl ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  {mimeType.startsWith('image/') ? (
                    <img
                      src={dataUrl}
                      alt="Prescription preview"
                      className="h-10 w-10 rounded-lg object-cover border border-white"
                    />
                  ) : (
                    <FileText className="h-8 w-8 shrink-0 text-[#047857]" />
                  )}
                  <span className="truncate font-semibold text-[#065F46]">{fileName}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFileName('');
                    setMimeType('');
                    setDataUrl('');
                  }}
                  className="text-[11px] font-bold text-[#DC2626] hover:underline"
                >
                  Remove
                </button>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div>
                <label className="block font-semibold text-[#344054]">Full Name *</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Patient full name"
                  className="mt-1 h-10 w-full rounded-xl border border-[#D0D5DD] px-3"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#344054]">Mobile Number *</label>
                <input
                  required
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="10-digit mobile"
                  className="mt-1 h-10 w-full rounded-xl border border-[#D0D5DD] px-3 font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
              <div>
                <label className="block font-semibold text-[#344054]">State / Region *</label>
                <select
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-[#D0D5DD] bg-white px-2.5"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#344054]">City / District</label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Dehradun"
                  className="mt-1 h-10 w-full rounded-xl border border-[#D0D5DD] px-3"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#344054]">PIN Code</label>
                <input
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                  placeholder="6-digit PIN"
                  className="mt-1 h-10 w-full rounded-xl border border-[#D0D5DD] px-3 font-mono"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block font-semibold text-[#344054]">Notes (Optional)</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferred time slot or instructions..."
                className="mt-1 w-full rounded-xl border border-[#D0D5DD] p-2.5"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={close}
                className="flex-1 rounded-xl border border-[#E4E7EC] py-2.5 text-xs font-bold text-[#344054]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 rounded-xl bg-[#101828] py-2.5 text-xs font-extrabold text-[#FFCC00] disabled:opacity-60"
              >
                {submitting ? 'Uploading...' : 'Submit Prescription'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
