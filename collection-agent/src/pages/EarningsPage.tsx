import React, { useEffect, useState } from 'react';
import { IndianRupee, RefreshCw } from 'lucide-react';
import { agentApi } from '../services/agentApi';

interface EarningsData {
  summary: {
    todayPaise: number;
    weekPaise: number;
    monthPaise: number;
    pendingPaise: number;
    paidPaise: number;
  };
  history: Array<{
    _id: string;
    bookingNumber: string;
    completedAt: string;
    assignmentType: string;
    collectionFeePaise: number;
    netEarningPaise: number;
    settlementStatus: 'PAID' | 'PENDING';
  }>;
}

export const EarningsPage: React.FC = () => {
  const [data, setData] = useState<EarningsData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await agentApi.getEarnings();
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const fmt = (paise: number) => `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#101828]">Your Earnings</h2>
          <p className="text-xs text-[#667085]">Track completed assignments, eligible earnings and payment settlements.</p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3.5 text-xs font-semibold text-[#101828]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: "Today's Eligible", val: fmt(data?.summary.todayPaise ?? 0) },
          { label: 'This Week', val: fmt(data?.summary.weekPaise ?? 0) },
          { label: 'This Month', val: fmt(data?.summary.monthPaise ?? 0) },
          { label: 'Pending Settlement', val: fmt(data?.summary.pendingPaise ?? 0) },
          { label: 'Paid Settlement', val: fmt(data?.summary.paidPaise ?? 0) },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
            <p className="text-xs font-medium text-[#667085]">{item.label}</p>
            <p className="mt-1.5 text-xl font-bold text-[#101828]">{loading ? '—' : item.val}</p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
        <h3 className="text-base font-bold text-[#101828]">Earnings History</h3>
        {!data || data.history.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-[#E4E7EC] bg-[#F7F8FA] p-6 text-center">
            <IndianRupee className="mx-auto h-7 w-7 text-[#667085]" />
            <p className="mt-2 text-sm font-bold text-[#101828]">Your Earnings Will Appear Here</p>
            <p className="mt-1 text-xs text-[#667085]">
              Eligible earnings are recorded according to completed assignments and settlement rules.
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-[#E4E7EC]">
            {data.history.map((h) => (
              <div key={h._id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-semibold text-[#101828]">#{h.bookingNumber}</p>
                  <p className="text-xs text-[#667085]">
                    {h.assignmentType} • {new Date(h.completedAt).toLocaleDateString('en-IN')}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-[#101828]">{fmt(h.netEarningPaise)}</p>
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      h.settlementStatus === 'PAID'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {h.settlementStatus}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
