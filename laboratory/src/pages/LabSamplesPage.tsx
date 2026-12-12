import React, { useState } from 'react';
import { ScanBarcode, CheckCircle2, XCircle, FlaskConical, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { labApi } from '../services/labApi';

interface LabSample {
  _id: string;
  sampleCode: string;
  bookingNumber: string;
  sampleType: string;
  currentCustodyHolder: string;
  status: string;
}

interface LabSamplesPageProps {
  samples: LabSample[];
  loading: boolean;
  onRefresh: () => void;
}

export const LabSamplesPage: React.FC<LabSamplesPageProps> = ({ samples, loading, onRefresh }) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectModal, setRejectModal] = useState<LabSample | null>(null);
  const [rejectReason, setRejectReason] = useState('Damaged container / specimen leakage');

  const handleAction = async (id: string, action: 'RECEIVE' | 'ACCEPT' | 'REJECT', reason?: string) => {
    setBusyId(id);
    try {
      await labApi.sampleAction(id, action, reason);
      toast.success(`Specimen ${action.toLowerCase()}ed`);
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#101828]">Receive &amp; Verify Specimens</h2>
          <p className="text-xs text-[#667085]">
            Confirm specimen identity, condition and chain of custody before laboratory processing.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-xs font-semibold text-[#101828]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {samples.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E5E7EB] bg-white p-8 text-center">
          <FlaskConical className="mx-auto h-8 w-8 text-[#667085]" />
          <p className="mt-2 text-base font-bold text-[#101828]">No Incoming Specimens</p>
          <p className="mt-1 text-xs text-[#667085]">
            Specimens assigned to your laboratory will appear here during collection and transport.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {samples.map((s) => (
            <div key={s._id} className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#101828]">
                  <ScanBarcode className="h-4 w-4 text-[#A66A00]" />
                  {s.sampleCode}
                </span>
                <span className="rounded-full bg-[#FFF5CC] px-2.5 py-0.5 text-[11px] font-semibold text-[#101828]">
                  {s.status.replace(/_/g, ' ')}
                </span>
              </div>
              <p className="mt-2 text-sm font-bold text-[#101828]">
                {s.sampleType} • Booking #{s.bookingNumber}
              </p>
              <p className="mt-1 text-xs text-[#667085]">Custody Holder: {s.currentCustodyHolder}</p>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E5E7EB] pt-3">
                <button
                  type="button"
                  disabled={busyId === s._id}
                  onClick={() => handleAction(s._id, 'RECEIVE')}
                  className="h-9 rounded-xl bg-[#FFC700] px-3.5 text-xs font-bold text-[#101828] hover:bg-[#F2B900]"
                >
                  Confirm Receipt
                </button>
                <button
                  type="button"
                  disabled={busyId === s._id}
                  onClick={() => handleAction(s._id, 'ACCEPT')}
                  className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#079669] px-3.5 text-xs font-bold text-white"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Accept
                </button>
                <button
                  type="button"
                  disabled={busyId === s._id}
                  onClick={() => setRejectModal(s)}
                  className="inline-flex h-9 items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3.5 text-xs font-bold text-[#DC2626]"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {rejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-[#101828]">Reject Specimen {rejectModal.sampleCode}</h3>
            <p className="mt-1 text-xs text-[#667085]">Document the laboratory rejection reason.</p>
            <input
              type="text"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="mt-4 h-11 w-full rounded-xl border border-[#E5E7EB] px-3.5 text-sm outline-none focus:border-[#FFC700]"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModal(null)}
                className="h-10 rounded-xl border border-[#E5E7EB] px-4 text-xs font-semibold text-[#667085]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await handleAction(rejectModal._id, 'REJECT', rejectReason);
                  setRejectModal(null);
                }}
                className="h-10 rounded-xl bg-[#DC2626] px-4 text-xs font-bold text-white"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
