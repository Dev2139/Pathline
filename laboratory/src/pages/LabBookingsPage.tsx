import React, { useMemo, useState } from 'react';
import { CalendarDays, Search, RefreshCw } from 'lucide-react';

interface LabBooking {
  _id: string;
  bookingNumber: string;
  patientName: string;
  testsSummary: string[];
  appointmentDate: string;
  appointmentSlot: string;
  status: string;
}

interface LabBookingsPageProps {
  bookings: LabBooking[];
  loading: boolean;
  onRefresh: () => void;
}

export const LabBookingsPage: React.FC<LabBookingsPageProps> = ({ bookings, loading, onRefresh }) => {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return bookings;
    return bookings.filter(
      (b) =>
        b.bookingNumber.toLowerCase().includes(q) ||
        b.patientName.toLowerCase().includes(q) ||
        b.testsSummary.some((t) => t.toLowerCase().includes(q)),
    );
  }, [bookings, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#101828]">New Diagnostic Booking Requests</h2>
          <p className="text-xs text-[#667085]">Review and manage diagnostic bookings received through Pathline.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search booking, patient, test..."
              className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#FFC700]"
            />
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-[#101828]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E5E7EB] bg-white p-8 text-center">
          <p className="text-base font-bold text-[#101828]">No New Booking Requests</p>
          <p className="mt-1 text-xs text-[#667085]">
            New diagnostic bookings will appear here when customers select your laboratory.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((b) => (
            <div key={b._id} className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#667085]">#{b.bookingNumber}</span>
                <span className="rounded-full bg-[#FFF5CC] px-2.5 py-0.5 text-[11px] font-semibold text-[#101828]">
                  {b.status.replace(/_/g, ' ')}
                </span>
              </div>
              <p className="mt-2 text-base font-bold text-[#101828]">{b.patientName}</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-[#667085]">
                <CalendarDays className="h-3.5 w-3.5" />
                <span>{b.appointmentDate} • {b.appointmentSlot}</span>
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {b.testsSummary.map((t) => (
                  <span key={t} className="rounded-lg bg-[#F8F9FB] px-2 py-1 text-[11px] font-medium text-[#101828]">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
