import React, { useState } from 'react';
import { ShieldCheck, MapPin, LogOut, Headset } from 'lucide-react';
import { toast } from 'sonner';
import { agentApi } from '../services/agentApi';
import { useAgentAuthStore } from '../stores/agentAuthStore';

export const ProfilePage: React.FC = () => {
  const { agent, logout } = useAgentAuthStore();
  const [requestedArea, setRequestedArea] = useState('');
  const [requestedPincodes, setRequestedPincodes] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleAreaRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestedArea.trim() || !requestedPincodes.trim() || !reason.trim()) return;
    setSubmitting(true);
    try {
      await agentApi.submitAreaRequest({
        currentArea: agent?.zone ?? 'Assigned Zone',
        requestedArea: requestedArea.trim(),
        requestedPincodes: requestedPincodes.split(',').map((p) => p.trim()).filter(Boolean),
        reason: reason.trim(),
      });
      toast.success('Service area expansion request submitted for review.');
      setRequestedArea('');
      setRequestedPincodes('');
      setReason('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Verified Partner
            </span>
            <h2 className="mt-2 text-xl font-bold text-[#101828]">{agent?.fullName}</h2>
            <p className="text-xs text-[#667085]">{agent?.email} • {agent?.qualification}</p>
            <p className="mt-1 flex items-center gap-1 text-xs text-[#667085]">
              <MapPin className="h-3.5 w-3.5" />
              <span>{agent?.city} • {agent?.zone}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-xs font-bold text-red-700 hover:bg-red-100"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
        <h3 className="text-base font-bold text-[#101828]">Request Service Area Update</h3>
        <p className="mt-1 text-xs text-[#667085]">
          Submit a request to regional operations to add new PIN codes or localities.
        </p>
        <form onSubmit={handleAreaRequest} className="mt-4 grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            required
            value={requestedArea}
            onChange={(e) => setRequestedArea(e.target.value)}
            placeholder="Requested locality / zone"
            className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm outline-none focus:border-[#FFC700]"
          />
          <input
            type="text"
            required
            value={requestedPincodes}
            onChange={(e) => setRequestedPincodes(e.target.value)}
            placeholder="PIN codes (comma-separated)"
            className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm outline-none focus:border-[#FFC700]"
          />
          <input
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason for coverage request"
            className="h-11 rounded-xl border border-[#E4E7EC] px-3.5 text-sm outline-none focus:border-[#FFC700] sm:col-span-2"
          />
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="h-10 rounded-xl bg-[#FFC700] px-5 text-xs font-bold text-[#101828] hover:bg-[#F5B800] disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Area Request'}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
        <div className="flex items-center gap-2">
          <Headset className="h-5 w-5 text-[#101828]" />
          <h3 className="text-base font-bold text-[#101828]">We&apos;re Here to Support Your Work</h3>
        </div>
        <p className="mt-1 text-xs text-[#667085]">
          For urgent assignment, specimen custody, or settlement support, contact your regional coordinator.
        </p>
      </section>
    </div>
  );
};
