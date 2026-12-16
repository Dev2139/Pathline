import React, { useState } from 'react';
import { SideDrawer } from '@pathline/shared-ui';
import { useAdminPortal } from '../context/AdminPortalContext.js';
import type { GlobalSearchResponse } from '../services/superAdminApi.js';
import { formatInr, formatLifecycleStatus } from '../utils/formatters.js';

export const AdminGlobalSearchDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { adminApi, superAdminApi, user, onNavigate } = useAdminPortal();
  const isSuperAdmin = user.portalScope === 'super-admin';

  const [cmdQuery, setCmdQuery] = useState('');
  const [saCmdResults, setSaCmdResults] = useState<GlobalSearchResponse | null>(null);
  const [cmdResults, setCmdResults] = useState<{
    bookings: Array<{ _id: string; bookingNumber: string; customerName: string; status: string }>;
    labs: Array<{ _id: string; name: string; city: string }>;
    tests: Array<{ _id: string; code: string; name: string }>;
  } | null>(null);

  const handleGlobalSearch = async (val: string) => {
    setCmdQuery(val);
    if (val.trim().length < 2) {
      setCmdResults(null);
      setSaCmdResults(null);
      return;
    }
    if (isSuperAdmin) {
      const saRes = await superAdminApi.globalSearch(val.trim()).catch(() => null);
      setSaCmdResults(saRes);
      return;
    }
    const res = await adminApi.globalSearch(val.trim()).catch(() => null);
    setCmdResults(res);
  };

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      title="Global Operations Search (Ctrl + K)"
    >
      <input
        type="search"
        autoFocus
        value={cmdQuery}
        onChange={(e) => void handleGlobalSearch(e.target.value)}
        placeholder={
          isSuperAdmin
            ? 'Search bookings, labs, states, admins, agents, tickets, settlements...'
            : 'Search booking #, customer, lab, or test code...'
        }
        className="h-11 w-full rounded-xl border border-[#E4E7EC] px-3.5 text-sm focus:border-[#FFCC00] focus:outline-none"
      />
      {isSuperAdmin && saCmdResults ? (
        <div className="mt-4 space-y-2.5 text-xs">
          {saCmdResults.bookings.map((b) => (
            <button
              key={b._id}
              type="button"
              onClick={() => {
                onClose();
                onNavigate('super-admin/bookings');
              }}
              className="flex w-full justify-between rounded-lg border border-[#E4E7EC] p-2.5 hover:bg-[#FFF9E5]"
            >
              <strong>
                Booking {b.bookingNumber} • {b.city}, {b.state} ({b.customerPhoneMasked})
              </strong>
              <span>{formatLifecycleStatus(b.status).label}</span>
            </button>
          ))}
          {saCmdResults.labs.map((l) => (
            <button
              key={l._id}
              type="button"
              onClick={() => {
                onClose();
                onNavigate('super-admin/labs');
              }}
              className="flex w-full justify-between rounded-lg border border-[#E4E7EC] p-2.5 hover:bg-[#FFF9E5]"
            >
              <strong>Lab: {l.name}</strong>
              <span>{l.city}, {l.state}</span>
            </button>
          ))}
          {saCmdResults.states.map((st) => (
            <button
              key={st.code}
              type="button"
              onClick={() => {
                onClose();
                onNavigate(`super/states/${st.code}`);
              }}
              className="flex w-full justify-between rounded-lg border border-[#E4E7EC] p-2.5 hover:bg-[#FFF9E5]"
            >
              <strong>State: {st.name} ({st.code})</strong>
              <span>{formatLifecycleStatus(st.operationalStatus).label}</span>
            </button>
          ))}
          {saCmdResults.agents.map((ag) => (
            <button
              key={ag._id}
              type="button"
              onClick={() => {
                onClose();
                onNavigate('super/agents');
              }}
              className="flex w-full justify-between rounded-lg border border-[#E4E7EC] p-2.5 hover:bg-[#FFF9E5]"
            >
              <strong>Agent: {ag.fullName}</strong>
              <span>{ag.city} • {formatLifecycleStatus(ag.availability).label}</span>
            </button>
          ))}
          {saCmdResults.admins.map((ad) => (
            <button
              key={ad._id}
              type="button"
              onClick={() => {
                onClose();
                onNavigate('super/admins');
              }}
              className="flex w-full justify-between rounded-lg border border-[#E4E7EC] p-2.5 hover:bg-[#FFF9E5]"
            >
              <strong>Admin: {ad.fullName}</strong>
              <span>{ad.email}</span>
            </button>
          ))}
          {saCmdResults.tickets.map((t) => (
            <button
              key={t._id}
              type="button"
              onClick={() => {
                onClose();
                onNavigate('super-admin/grievances');
              }}
              className="flex w-full justify-between rounded-lg border border-[#E4E7EC] p-2.5 hover:bg-[#FFF9E5]"
            >
              <strong>Ticket {t.ticketNumber}: {t.subject}</strong>
              <span>{formatLifecycleStatus(t.status).label}</span>
            </button>
          ))}
          {saCmdResults.settlements.map((s) => (
            <button
              key={s._id}
              type="button"
              onClick={() => {
                onClose();
                onNavigate('super-admin/reconciliation');
              }}
              className="flex w-full justify-between rounded-lg border border-[#E4E7EC] p-2.5 hover:bg-[#FFF9E5]"
            >
              <strong>Settlement {s.settlementRef}: {s.laboratoryName}</strong>
              <span>{formatInr(s.netPayablePaise)}</span>
            </button>
          ))}
        </div>
      ) : cmdResults ? (
        <div className="mt-4 space-y-3 text-xs">
          {cmdResults.bookings.map((b) => (
            <button
              key={b._id}
              type="button"
              onClick={() => {
                onClose();
                onNavigate('bookings');
              }}
              className="flex w-full justify-between rounded-lg border border-[#E4E7EC] p-2.5 hover:bg-[#FFF9E5]"
            >
              <strong>
                {b.bookingNumber} — {b.customerName}
              </strong>
              <span>{b.status}</span>
            </button>
          ))}
          {cmdResults.labs.map((l) => (
            <button
              key={l._id}
              type="button"
              onClick={() => {
                onClose();
                onNavigate(`labs/${l._id}`);
              }}
              className="flex w-full justify-between rounded-lg border border-[#E4E7EC] p-2.5 hover:bg-[#FFF9E5]"
            >
              <strong>{l.name}</strong>
              <span>{l.city}</span>
            </button>
          ))}
          {cmdResults.tests.map((t) => (
            <button
              key={t._id}
              type="button"
              onClick={() => {
                onClose();
                onNavigate('tests');
              }}
              className="flex w-full justify-between rounded-lg border border-[#E4E7EC] p-2.5 hover:bg-[#FFF9E5]"
            >
              <strong>
                {t.code} — {t.name}
              </strong>
              <span>Test</span>
            </button>
          ))}
        </div>
      ) : null}
    </SideDrawer>
  );
};
