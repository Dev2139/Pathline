import React, { useState } from 'react';
import { FileUp, Lock, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';
import { YellowButton } from '../components/ui/Primitives';

export const PrescriptionUploadPage: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleFile = (selected: File | undefined) => {
    if (!selected) return;
    const allowed = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!allowed.includes(selected.type)) {
      toast.error('Please upload a PDF, JPG, or PNG file.');
      return;
    }
    if (selected.size > 10 * 1024 * 1024) {
      toast.error('Maximum file size is 10 MB.');
      return;
    }
    setFile(selected);
    setSubmitted(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      toast.error('Please select a prescription file first.');
      return;
    }
    setSubmitted(true);
    toast.success('Prescription queued for assisted review (Demo)');
  };

  return (
    <MainLayout>
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-8">
        <div className="rounded-[20px] border border-[#E4E7EC] bg-white p-6 shadow-sm sm:p-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF4C2] px-3 py-1 text-xs font-bold text-[#A16207]">
            <Lock className="h-3.5 w-3.5" />
            Private Encrypted Upload
          </span>
          <h1 className="mt-3 text-2xl font-extrabold text-[#101828] sm:text-3xl">
            Upload Doctor&apos;s Prescription
          </h1>
          <p className="mt-2 text-sm text-[#667085]">
            Share your prescription and we will help map the required diagnostic tests—you always
            review and confirm before anything is added to your cart.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#E4E7EC] bg-[#F8FAFC] p-8 text-center transition-colors hover:border-[#FFCC00] hover:bg-[#FFF9E5]/50">
              <FileUp className="h-10 w-10 text-[#A16207]" />
              <span className="mt-3 text-sm font-bold text-[#101828]">
                Drag & drop or click to browse
              </span>
              <span className="mt-1 text-xs text-[#667085]">PDF, JPG, PNG up to 10 MB</span>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => handleFile(e.target.files?.[0])}
                className="sr-only"
              />
            </label>

            {file ? (
              <div className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-[#FFF9E5] px-4 py-3 text-sm">
                <span className="font-semibold text-[#101828] truncate">{file.name}</span>
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  aria-label="Remove file"
                  className="text-[#DC2626] hover:opacity-80"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ) : null}

            <div>
              <label htmlFor="rx-notes" className="block text-xs font-semibold text-[#344054]">
                Additional Instructions (Optional)
              </label>
              <textarea
                id="rx-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferred morning slot, fasting availability, or specific lab preference..."
                className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] p-3 text-sm focus:border-[#FFCC00] focus:outline-none"
              />
            </div>

            <YellowButton type="submit" size="lg" className="w-full">
              Submit Prescription
            </YellowButton>
          </form>

          {submitted ? (
            <div className="mt-5 rounded-xl border border-[#BBF7D0] bg-[#DCFCE7] p-4 text-sm text-[#15803D]">
              Prescription received in demo mode. Connect <code>POST /api/v1/prescriptions</code>{' '}
              for live private storage upload.
            </div>
          ) : null}
        </div>
      </div>
    </MainLayout>
  );
};
