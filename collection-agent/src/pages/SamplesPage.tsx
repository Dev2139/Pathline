import React, { useEffect, useState } from 'react';
import { PackageCheck, FlaskConical, ScanBarcode, RefreshCw, CheckCircle2 } from 'lucide-react';
import { agentApi } from '../services/agentApi';

interface SampleItem {
  _id: string;
  barcode: string;
  bookingNumber: string;
  patientName: string;
  status: string;
  laboratoryName: string;
  bookingStatus: string;
  updatedAt?: string;
}

export const SamplesPage: React.FC = () => {
  const [samples, setSamples] = useState<SampleItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const data = await agentApi.getSamples();
      setSamples(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#101828]">Sample Custody & Lab Handover</h2>
          <p className="text-xs text-[#667085]">Track collected specimens, barcodes, and laboratory handovers.</p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3.5 text-xs font-semibold text-[#101828] hover:bg-[#F7F8FA]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {samples.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E4E7EC] bg-white p-8 text-center">
          <PackageCheck className="mx-auto h-8 w-8 text-[#667085]" />
          <p className="mt-3 text-base font-bold text-[#101828]">No Pending Specimens</p>
          <p className="mt-1 text-xs text-[#667085]">
            Collected specimens awaiting transport or handover will appear here.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {samples.map((s) => (
            <div key={s._id} className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#101828]">
                  <ScanBarcode className="h-4 w-4 text-[#667085]" />
                  {s.barcode}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    s.status === 'HANDED_OVER'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  <CheckCircle2 className="h-3 w-3" />
                  {s.status.replace(/_/g, ' ')}
                </span>
              </div>
              <p className="mt-2 text-sm font-bold text-[#101828]">{s.patientName}</p>
              <p className="mt-1 text-xs text-[#667085]">Booking #{s.bookingNumber}</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-[#667085]">
                <FlaskConical className="h-3.5 w-3.5" />
                <span>{s.laboratoryName}</span>
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
