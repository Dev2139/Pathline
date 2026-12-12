import React, { useState } from 'react';
import { FileCheck2, ShieldAlert, CheckCircle2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { labApi } from '../services/labApi';

interface LabReport {
  _id: string;
  reportNumber: string;
  bookingNumber: string;
  testName: string;
  status: string;
  version: number;
}

interface LabReportsPageProps {
  reports: LabReport[];
  loading: boolean;
  onRefresh: () => void;
}

export const LabReportsPage: React.FC<LabReportsPageProps> = ({ reports, loading, onRefresh }) => {
  const [confirmReport, setConfirmReport] = useState<LabReport | null>(null);
  const [publishing, setPublishing] = useState(false);

  const handlePublish = async () => {
    if (!confirmReport) return;
    setPublishing(true);
    try {
      await labApi.publishReport(confirmReport._id);
      toast.success(`Report ${confirmReport.reportNumber} published securely to customer.`);
      setConfirmReport(null);
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Publication failed');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#101828]">Diagnostic Reports &amp; Results</h2>
          <p className="text-xs text-[#667085]">
            Prepare, review, authorize and securely deliver diagnostic reports to the correct patient.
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

      {reports.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E5E7EB] bg-white p-8 text-center">
          <FileCheck2 className="mx-auto h-8 w-8 text-[#667085]" />
          <p className="mt-2 text-base font-bold text-[#101828]">No Reports Awaiting Review</p>
          <p className="mt-1 text-xs text-[#667085]">Reports requiring your attention will appear here.</p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {reports.map((r) => (
            <div key={r._id} className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#667085]">
                  {r.reportNumber} • v{r.version}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    r.status === 'PUBLISHED'
                      ? 'bg-emerald-50 text-[#079669]'
                      : 'bg-[#FFF5CC] text-[#A66A00]'
                  }`}
                >
                  {r.status}
                </span>
              </div>
              <p className="mt-2 text-sm font-bold text-[#101828]">{r.testName}</p>
              <p className="mt-1 text-xs text-[#667085]">Booking #{r.bookingNumber}</p>

              {r.status !== 'PUBLISHED' && (
                <div className="mt-4 border-t border-[#E5E7EB] pt-3">
                  <button
                    type="button"
                    onClick={() => setConfirmReport(r)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FFC700] px-4 text-xs font-bold text-[#101828] hover:bg-[#F2B900]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Authorize &amp; Publish
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Mandatory Publication Confirmation Modal */}
      {confirmReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center gap-2 text-[#A66A00]">
              <ShieldAlert className="h-5 w-5" />
              <h3 className="text-base font-bold text-[#101828]">Confirm Secure Report Publication</h3>
            </div>
            <div className="mt-3 space-y-1 rounded-xl bg-[#F8F9FB] p-3 text-xs text-[#101828]">
              <p><strong>Report:</strong> {confirmReport.reportNumber} (v{confirmReport.version})</p>
              <p><strong>Booking:</strong> #{confirmReport.bookingNumber}</p>
              <p><strong>Test:</strong> {confirmReport.testName}</p>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#667085]">
              Confirm that this report belongs to the selected patient. Published reports will be available
              only to the authorized account associated with this booking.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReport(null)}
                className="h-10 rounded-xl border border-[#E5E7EB] px-4 text-xs font-semibold text-[#667085]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={handlePublish}
                className="h-10 rounded-xl bg-[#FFC700] px-4 text-xs font-bold text-[#101828] hover:bg-[#F2B900] disabled:opacity-60"
              >
                {publishing ? 'Publishing...' : 'Confirm & Publish'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
