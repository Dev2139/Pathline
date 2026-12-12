import React, { useEffect, useState } from 'react';
import { MapPin, ShieldCheck, LocateFixed, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { agentApi } from '../services/agentApi';
import type { AgentLocationState } from '../hooks/useAgentLocation';

interface ServiceAreaPageProps {
  location: AgentLocationState;
  onDetectLocation: () => void;
}

export const ServiceAreaPage: React.FC<ServiceAreaPageProps> = ({ location, onDetectLocation }) => {
  const [area, setArea] = useState<Awaited<ReturnType<typeof agentApi.getServiceArea>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [requestedArea, setRequestedArea] = useState('');
  const [requestedPincodes, setRequestedPincodes] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await agentApi.getServiceArea();
      setArea(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestedArea.trim() || !requestedPincodes.trim() || !reason.trim()) return;
    setSubmitting(true);
    try {
      await agentApi.submitAreaRequest({
        currentArea: area?.zone ?? 'Assigned Zone',
        requestedArea: requestedArea.trim(),
        requestedPincodes: requestedPincodes.split(',').map((p) => p.trim()).filter(Boolean),
        reason: reason.trim(),
      });
      toast.success('Service area expansion request submitted.');
      setRequestedArea('');
      setRequestedPincodes('');
      setReason('');
      void load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#101828]">Your Service Area</h2>
          <p className="text-xs text-[#667085]">
            Manage and understand the locations where you are authorized to perform collection assignments.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex h-10 items-center gap-1.5 self-start rounded-xl border border-[#E4E7EC] bg-white px-3.5 text-xs font-semibold text-[#101828]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Authorized Hierarchy & GPS */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#079669]" />
            <h3 className="text-sm font-bold text-[#101828]">Authorized Coverage Hierarchy</h3>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-[#F8F9FB] p-3">
              <dt className="text-[#667085]">Country / State</dt>
              <dd className="mt-0.5 font-semibold text-[#101828]">
                {area?.country ?? 'India'} • {area?.state ?? '—'}
              </dd>
            </div>
            <div className="rounded-xl bg-[#F8F9FB] p-3">
              <dt className="text-[#667085]">City / Zone</dt>
              <dd className="mt-0.5 font-semibold text-[#101828]">
                {area?.city ?? '—'} • {area?.zone ?? '—'}
              </dd>
            </div>
          </dl>
          <div className="mt-4">
            <p className="text-xs font-semibold text-[#667085]">Approved PIN Codes</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(area?.pincodes ?? []).map((pin) => (
                <span
                  key={pin}
                  className="rounded-lg bg-[#FFF5CC] px-2.5 py-1 text-xs font-bold text-[#101828]"
                >
                  {pin}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LocateFixed className="h-4 w-4 text-[#2563EB]" />
              <h3 className="text-sm font-bold text-[#101828]">Current Device Location</h3>
            </div>
            <button
              type="button"
              onClick={onDetectLocation}
              className="rounded-xl bg-[#FFC700] px-3 py-1.5 text-xs font-bold text-[#101828] hover:bg-[#F2B900]"
            >
              {location.status === 'detecting' ? 'Detecting...' : 'Update Location'}
            </button>
          </div>
          <div className="mt-4 rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] p-4 text-xs">
            {location.status === 'detected' && location.lat !== null && location.lng !== null ? (
              <div className="space-y-1">
                <p className="font-bold text-[#101828]">
                  GPS Coordinates: {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
                </p>
                <p className="text-[#667085]">
                  Accuracy: ±{location.accuracyMeters ?? 0}m • Updated{' '}
                  {location.updatedAt?.toLocaleTimeString('en-IN')}
                </p>
              </div>
            ) : (
              <p className="text-[#667085]">
                {location.errorMessage || 'Click Update Location to verify your current GPS coordinates.'}
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Request Additional Coverage */}
      <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
        <h3 className="text-base font-bold text-[#101828]">Request Additional Coverage</h3>
        <p className="mt-1 text-xs text-[#667085]">
          Only authorized regional administrators can approve service area expansion.
        </p>
        <form onSubmit={handleSubmit} className="mt-4 grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            required
            value={requestedArea}
            onChange={(e) => setRequestedArea(e.target.value)}
            placeholder="Requested locality / zone"
            className="h-11 rounded-xl border border-[#E5E7EB] px-3.5 text-sm outline-none focus:border-[#FFC700]"
          />
          <input
            type="text"
            required
            value={requestedPincodes}
            onChange={(e) => setRequestedPincodes(e.target.value)}
            placeholder="PIN codes (comma-separated)"
            className="h-11 rounded-xl border border-[#E5E7EB] px-3.5 text-sm outline-none focus:border-[#FFC700]"
          />
          <input
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason for expansion"
            className="h-11 rounded-xl border border-[#E5E7EB] px-3.5 text-sm outline-none focus:border-[#FFC700] sm:col-span-2"
          />
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="h-10 rounded-xl bg-[#FFC700] px-5 text-xs font-bold text-[#101828] hover:bg-[#F2B900] disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      </section>

      {/* Request History */}
      <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
        <h3 className="text-base font-bold text-[#101828]">Coverage Request History</h3>
        {!area?.requests?.length ? (
          <p className="mt-3 text-xs text-[#667085]">No service area requests submitted yet.</p>
        ) : (
          <div className="mt-3 divide-y divide-[#E5E7EB]">
            {area.requests.map((r) => (
              <div key={r._id} className="flex items-center justify-between py-3 text-xs">
                <div>
                  <p className="flex items-center gap-1.5 font-bold text-[#101828]">
                    <MapPin className="h-3.5 w-3.5 text-[#A66A00]" />
                    {r.requestCode} • {r.requestedArea}
                  </p>
                  <p className="mt-0.5 text-[#667085]">PINs: {r.requestedPincodes.join(', ')}</p>
                </div>
                <span className="rounded-full bg-[#FFF5CC] px-2.5 py-0.5 font-semibold text-[#101828]">
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
