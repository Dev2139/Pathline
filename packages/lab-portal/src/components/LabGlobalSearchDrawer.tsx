import React, { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { EnterpriseBadge, SideDrawer } from '@pathline/shared-ui';
import { useLabPortal } from '../context/LabPortalContext.js';
import type { LabGlobalSearchResponse } from '../services/labApi.js';
import { formatInr, formatLabStatus } from '../utils/labFormatters.js';

export const LabGlobalSearchDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { api, staff, onNavigate } = useLabPortal();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<LabGlobalSearchResponse | null>(null);
  const [searching, setSearching] = useState(false);

  const handleSearch = async (val: string) => {
    setSearchQuery(val);
    if (val.trim().length < 2) {
      setSearchResults(null);
      return;
    }
    setSearching(true);
    try {
      const res = await api.globalSearch(val.trim());
      setSearchResults(res);
    } catch {
      setSearchResults(null);
    } finally {
      setSearching(false);
    }
  };

  return (
    <SideDrawer open={open} onClose={onClose} title="Laboratory Global Search (Ctrl + K)">
      <div className="space-y-4 text-xs">
        <input
          type="search"
          autoFocus
          value={searchQuery}
          onChange={(e) => void handleSearch(e.target.value)}
          placeholder="Search booking #, sample barcode, report #, patient or test..."
          className="h-11 w-full rounded-xl border border-[#E5E7EB] px-3.5 text-sm outline-none focus:border-[#FFCC00]"
        />
        {searching ? (
          <p className="text-[#667085]">
            Searching records for {staff.laboratoryName || 'laboratory'}...
          </p>
        ) : null}
        {searchResults ? (
          <div className="space-y-3">
            {searchResults.bookings.map((b) => (
              <button
                key={b._id}
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('bookings');
                }}
                className="flex w-full items-center justify-between rounded-xl border border-[#E5E7EB] p-3 text-left hover:border-[#FFCC00] hover:bg-[#FFFBEB]"
              >
                <div>
                  <p className="font-bold text-[#101828]">Booking #{b.bookingNumber}</p>
                  <p className="text-[#667085]">
                    {b.patientName} • {b.appointmentDate}
                  </p>
                </div>
                <EnterpriseBadge tone="info">{formatLabStatus(b.status).label}</EnterpriseBadge>
              </button>
            ))}
            {searchResults.samples.map((s) => (
              <button
                key={s._id}
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('samples');
                }}
                className="flex w-full items-center justify-between rounded-xl border border-[#E5E7EB] p-3 text-left hover:border-[#FFCC00] hover:bg-[#FFFBEB]"
              >
                <div>
                  <p className="font-bold text-[#101828]">Sample {s.sampleCode}</p>
                  <p className="text-[#667085]">
                    {s.sampleType} • Booking #{s.bookingNumber}
                  </p>
                </div>
                <EnterpriseBadge tone="warning">{formatLabStatus(s.status).label}</EnterpriseBadge>
              </button>
            ))}
            {searchResults.reports.map((r) => (
              <button
                key={r._id}
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate(r.status === 'PUBLISHED' ? 'published' : 'approvals');
                }}
                className="flex w-full items-center justify-between rounded-xl border border-[#E5E7EB] p-3 text-left hover:border-[#FFCC00] hover:bg-[#FFFBEB]"
              >
                <div>
                  <p className="font-bold text-[#101828]">
                    Report {r.reportNumber} (v{r.version})
                  </p>
                  <p className="text-[#667085]">
                    {r.testName} • #{r.bookingNumber}
                  </p>
                </div>
                <EnterpriseBadge tone={r.status === 'PUBLISHED' ? 'success' : 'yellow'}>
                  {formatLabStatus(r.status).label}
                </EnterpriseBadge>
              </button>
            ))}
            {searchResults.tests.map((t) => (
              <button
                key={t._id}
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('catalogue');
                }}
                className="flex w-full items-center justify-between rounded-xl border border-[#E5E7EB] p-3 text-left hover:border-[#FFCC00] hover:bg-[#FFFBEB]"
              >
                <div>
                  <p className="font-bold text-[#101828]">{t.name}</p>
                  <p className="text-[#667085]">
                    {t.code} • {t.sampleType}
                  </p>
                </div>
                <strong className="text-[#101828]">{formatInr(t.pricePaise)}</strong>
              </button>
            ))}
            {searchResults.bookings.length === 0 &&
            searchResults.samples.length === 0 &&
            searchResults.reports.length === 0 &&
            searchResults.tests.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl border border-[#E5E7EB] p-4 text-[#667085]">
                <ShieldAlert className="h-4 w-4 text-[#D97706]" />
                No matching records found within {staff.laboratoryName || 'this laboratory'}.
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </SideDrawer>
  );
};
