import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  HelpCircle,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, SideDrawer } from '@pathline/shared-ui';
import { useLabPortal } from '../context/LabPortalContext.js';
import type { LabBookingDetailed } from '../services/labApi.js';
import { formatDurationMinutes, formatInr, formatLabStatus } from '../utils/labFormatters.js';

interface LabBookingsPageProps {
  bookings: LabBookingDetailed[];
  loading: boolean;
  onRefresh: () => void;
}

const REJECTION_REASONS = [
  'Test unavailable at branch today',
  'Laboratory capacity unavailable for slot',
  'Analyzer / equipment undergoing calibration or maintenance',
  'Sample transport / temperature requirement cannot be fulfilled',
  'Other documented reason',
] as const;

export const LabBookingsPage: React.FC<LabBookingsPageProps> = ({ bookings, loading, onRefresh }) => {
  const { api } = useLabPortal();
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<'ALL' | 'PENDING' | 'ACCEPTED' | 'REJECTED'>('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [decisionTarget, setDecisionTarget] = useState<{
    booking: LabBookingDetailed;
    mode: 'REJECT' | 'CLARIFY';
  } | null>(null);
  const [selectedReason, setSelectedReason] = useState<string>(REJECTION_REASONS[0]);
  const [customNote, setCustomNote] = useState('');
  const [inspectBooking, setInspectBooking] = useState<LabBookingDetailed | null>(null);

  const summary = useMemo (() => {
    const awaiting = bookings.filter((b) => ['CONFIRMED','AGENT_ASSIGNMENT_PENDING'].includes(b.status) && (!b.acceptanceStatus || b.acceptanceStatus === 'PENDING'));
    const accepted = bookings.filter((b) => b.acceptanceStatus === 'ACCEPTED');
    const rejected = bookings.filter((b) => b.acceptanceStatus === 'REJECTED');
    const urgentDeadline = awaiting.filter((b) => {
      const createdMs = new Date(b.createdAt ?? Date.now()).getTime();
      return Date.now() - createdMs >= 10 * 60_000;
    });
    return {
      total: bookings.length,
      awaiting: awaiting.length,
      accepted: accepted.length,
      rejected: rejected.length,
      approaching: urgentDeadline.length,
    };
  }, [bookings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (filterTab === 'PENDING' && (!['CONFIRMED','AGENT_ASSIGNMENT_PENDING'].includes(b.status) || (b.acceptanceStatus && b.acceptanceStatus !== 'PENDING'))) return false;
      if (filterTab === 'ACCEPTED' && b.acceptanceStatus !== 'ACCEPTED') return false;
      if (filterTab === 'REJECTED' && b.acceptanceStatus !== 'REJECTED') return false;
      if (!q) return true;
      return (
        b.bookingNumber.toLowerCase().includes(q) ||
        b.patientName.toLowerCase().includes(q) ||
        b.testsSummary.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [bookings, search, filterTab]);

  const visitAction = async (booking: LabBookingDetailed, form?: HTMLFormElement) => {
    const data = form && new FormData(form);
    setBusyId(booking._id);
    try {
      await api.bookingDecision(booking._id, data ? {
        decision: 'COLLECT', barcode: String(data.get('barcode')), sampleType: String(data.get('sampleType')),
      } : { decision: 'CHECK_IN' });
      setInspectBooking(null);
      onRefresh();
      toast.success(data ? 'Sample collection recorded' : 'Patient checked in');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to update visit.');
    } finally { setBusyId(null); }
  };

  const handleAccept = async (booking: LabBookingDetailed) => {
    setBusyId(booking._id);
    try {
      await api.bookingDecision(booking._id, { decision: 'ACCEPT' });
      toast.success(`Accepted booking #${booking.bookingNumber}`);
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to accept booking');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitDecision = async () => {
    if (!decisionTarget) return;
    const reasonText =
      decisionTarget.mode === 'REJECT'
        ? selectedReason === 'Other documented reason'
          ? customNote.trim()
          : `${selectedReason}${customNote.trim() ? ` — ${customNote.trim()}` : ''}`
        : customNote.trim();
    if (reasonText.length < 4) {
      toast.error('Please enter a clear documented reason (at least 4 characters).');
      return;
    }
    setBusyId(decisionTarget.booking._id);
    try {
      await api.bookingDecision(decisionTarget.booking._id, {
        decision: decisionTarget.mode,
        reason: reasonText,
      });
      toast.success(
        decisionTarget.mode === 'REJECT'
          ? `Declined booking #${decisionTarget.booking.bookingNumber} and notified dispatch`
          : `Clarification note recorded on #${decisionTarget.booking.bookingNumber}`,
      );
      setDecisionTarget(null);
      setCustomNote('');
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update booking');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-xl font-extrabold text-[#101828]">
            Incoming Booking Requests
          </h1>
          <p className="text-xs text-[#667085]">
            Review incoming customer bookings, accept processing capacity or document structured rejections.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search booking, patient, test..."
              className="h-9 w-full rounded-xl border border-[#E5E7EB] bg-white pl-9 pr-3 text-xs outline-none focus:border-[#FFCC00]"
            />
          </div>
          <Button size="sm" variant="outline" onClick={onRefresh}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 text-xs">
        {[
          { key: 'ALL' as const, label: 'Total Incoming', val: summary.total, cls: 'bg-white border-[#E5E7EB]' },
          { key: 'PENDING' as const, label: 'Awaiting Acceptance', val: summary.awaiting, cls: 'bg-[#FFFBEB] border-[#FDE68A]' },
          { key: 'ACCEPTED' as const, label: 'Accepted', val: summary.accepted, cls: 'bg-[#F0FDF4] border-[#BBF7D0]' },
          { key: 'REJECTED' as const, label: 'Declined / Reassigned', val: summary.rejected, cls: 'bg-[#FEF2F2] border-[#FECACA]' },
          { key: 'PENDING' as const, label: 'Approaching SLA', val: summary.approaching, cls: 'bg-white border-[#E5E7EB]' },
        ].map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => setFilterTab(card.key)}
            className={`rounded-2xl border p-3.5 text-left transition hover:border-[#FFCC00] ${card.cls}`}
          >
            <p className="text-[11px] font-medium text-[#667085]">{card.label}</p>
            <p className="mt-1 text-xl font-extrabold text-[#101828]">{card.val}</p>
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
        {filtered.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-bold text-[#101828]">No Bookings Matching Filter</p>
            <p className="mt-1 text-xs text-[#667085]">
              Customer bookings routed to your laboratory will appear here immediately.
            </p>
          </div>
        ) : (
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-[#E5E7EB] bg-[#F6F8FA] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Booking #</th>
                <th className="p-3.5">Patient &amp; Location</th>
                <th className="p-3.5">Ordered Tests</th>
                <th className="p-3.5">Appointment &amp; Phlebotomist</th>
                <th className="p-3.5">Acceptance SLA</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filtered.map((b) => {
                const isPendingAcceptance = ['CONFIRMED','AGENT_ASSIGNMENT_PENDING'].includes(b.status) && (!b.acceptanceStatus || ['PENDING','CLARIFICATION_REQUESTED'].includes(b.acceptanceStatus));
                const elapsedMins = Math.max(
                  1,
                  Math.round((Date.now() - new Date(b.createdAt ?? Date.now()).getTime()) / 60_000),
                );
                return (
                  <tr key={b._id} className="hover:bg-[#FFFDF5]">
                    <td className="p-3.5 font-mono font-bold text-[#101828]">
                      #{b.bookingNumber}
                      {b.totalPaise ? (
                        <span className="block text-[10px] font-normal text-[#667085]">
                          {formatInr(b.totalPaise)}
                        </span>
                      ) : null}
                    </td>
                    <td className="p-3.5">
                      <p className="font-bold text-[#101828]">{b.patientName}</p>
                      <p className="text-[11px] text-[#667085]">
                        {b.city ?? 'Service Area'} {b.pincode ? `(${b.pincode})` : ''}
                      </p>
                    </td>
                    <td className="p-3.5">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {b.testsSummary.map((t) => (
                          <span
                            key={t}
                            className="rounded-md bg-[#F6F8FA] px-2 py-0.5 text-[11px] font-medium text-[#101828]"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="p-3.5">
                      <p className="flex items-center gap-1 font-medium text-[#101828]">
                        <CalendarDays className="h-3.5 w-3.5 text-[#A16207]" />
                        {b.appointmentDate} • {b.appointmentSlot}
                      </p>
                      <p className="text-[11px] text-[#667085]">
                        Agent: {b.assignedAgentName || 'Dispatch Pending'}
                      </p>
                    </td>
                    <td className="p-3.5">
                      {isPendingAcceptance ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#D97706]">
                          <Clock className="h-3.5 w-3.5" />
                          {formatDurationMinutes(elapsedMins)} elapsed
                        </span>
                      ) : (
                        <span className="font-semibold text-[#16A34A]">
                          {b.acceptanceStatus==='PENDING' ? 'Awaiting specimen acceptance' : formatLabStatus(b.acceptanceStatus).label}
                        </span>
                      )}
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                          formatLabStatus(b.status).badgeClass
                        }`}
                      >
                        {formatLabStatus(b.status).label}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setInspectBooking(b)}
                          className="rounded-lg border border-[#E5E7EB] px-2.5 py-1 text-[11px] font-semibold text-[#334155] hover:border-[#FFCC00]"
                        >
                          View
                        </button>
                        {b.collectionMethod === 'LAB_VISIT' && b.acceptanceStatus === 'ACCEPTED' &&
                          ['CONFIRMED', 'PATIENT_VERIFIED'].includes(b.status) && (
                          <button type="button" className="text-xs font-bold" onClick={() => setInspectBooking(b)}>
                            {b.status === 'CONFIRMED' ? 'Check in' : 'Collect sample'}
                          </button>
                        )}
                        {isPendingAcceptance ? (
                          <>
                            <button
                              type="button"
                              disabled={busyId === b._id}
                              onClick={() => void handleAccept(b)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#15803D]"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Accept
                            </button>
                            <button
                              type="button"
                              disabled={busyId === b._id}
                              onClick={() => setDecisionTarget({ booking: b, mode: 'REJECT' })}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-bold text-[#DC2626]"
                            >
                              <XCircle className="h-3 w-3" />
                              Decline
                            </button>
                          </>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setDecisionTarget({ booking: b, mode: 'CLARIFY' })}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] px-2 py-1 text-[11px] font-semibold text-[#667085]"
                          title="Request operational clarification"
                        >
                          <HelpCircle className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <SideDrawer
        open={Boolean(decisionTarget)}
        onClose={() => setDecisionTarget(null)}
        title={
          decisionTarget?.mode === 'REJECT'
            ? `Decline Booking #${decisionTarget.booking.bookingNumber}`
            : `Operational Clarification — #${decisionTarget?.booking.bookingNumber ?? ''}`
        }
      >
        {decisionTarget ? (
          <div className="space-y-4 text-xs">
            {decisionTarget.mode === 'REJECT' ? (
              <div>
                <label className="font-semibold text-[#101828]">Structured Rejection Reason</label>
                <select
                  value={selectedReason}
                  onChange={(e) => setSelectedReason(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3"
                >
                  {REJECTION_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div>
              <label className="font-semibold text-[#101828]">
                {decisionTarget.mode === 'REJECT' ? 'Supporting Notes' : 'Clarification Question for Dispatch'}
              </label>
              <textarea
                rows={3}
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="Document clinical, equipment, or capacity details..."
                className="mt-1 w-full rounded-xl border border-[#E5E7EB] p-3"
              />
            </div>

            <Button
              className="w-full"
              disabled={busyId === decisionTarget.booking._id}
              onClick={() => void handleSubmitDecision()}
            >
              {busyId === decisionTarget.booking._id
                ? 'Submitting...'
                : decisionTarget.mode === 'REJECT'
                  ? 'Confirm Booking Rejection'
                  : 'Send Clarification Request'}
            </Button>
          </div>
        ) : null}
      </SideDrawer>

      <SideDrawer
        open={Boolean(inspectBooking)}
        onClose={() => setInspectBooking(null)}
        title={`Booking Details — #${inspectBooking?.bookingNumber ?? ''}`}
      >
        {inspectBooking ? (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-[#E5E7EB] bg-[#F6F8FA] p-4 space-y-1.5">
              <p><strong>Patient:</strong> {inspectBooking.patientName} ({inspectBooking.customerPhoneMasked ?? 'Masked'})</p>
              <p><strong>Location:</strong> {inspectBooking.city ?? '—'}, {inspectBooking.state ?? '—'} {inspectBooking.pincode ? `(${inspectBooking.pincode})` : ''}</p>
              <p><strong>Slot:</strong> {inspectBooking.appointmentDate} • {inspectBooking.appointmentSlot}</p>
              {inspectBooking.collectionMethod === 'LAB_VISIT' ? <>
                <p>Laboratory visit</p>
                {inspectBooking.acceptanceStatus === 'ACCEPTED' && inspectBooking.status === 'CONFIRMED' &&
                  <button disabled={!!busyId} className="rounded-lg bg-amber-400 p-2" onClick={() => void visitAction(inspectBooking)}>Confirm patient identity and check in</button>}
                {inspectBooking.status === 'PATIENT_VERIFIED' &&
                  <form className="grid gap-3" onSubmit={event => { event.preventDefault(); void visitAction(inspectBooking, event.currentTarget); }}>
                    <label>Specimen type<input name="sampleType" className="block rounded border p-2" required minLength={2} maxLength={100}/></label>
                    <label>Sample barcode<input name="barcode" className="block rounded border p-2" required minLength={3} maxLength={100}/></label>
                    <button disabled={!!busyId} className="rounded-lg bg-amber-400 p-2">Record collection</button>
                  </form>}
              </> : <p><strong>Phlebotomist:</strong> {inspectBooking.assignedAgentName ?? 'Dispatch Pending'}</p>}
              <p><strong>Status:</strong> {formatLabStatus(inspectBooking.status).label}</p>
              {inspectBooking.rejectionReason ? (
                <p className="text-[#DC2626]"><strong>Rejection Reason:</strong> {inspectBooking.rejectionReason}</p>
              ) : null}
              {inspectBooking.clarificationNote ? (
                <p className="text-[#D97706]"><strong>Clarification Note:</strong> {inspectBooking.clarificationNote}</p>
              ) : null}
            </div>
            <div>
              <p className="font-bold text-[#101828]">Ordered Tests / Packages</p>
              <ul className="mt-1.5 list-disc pl-5 space-y-1 text-[#334155]">
                {inspectBooking.testsSummary.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}
      </SideDrawer>
    </div>
  );
};
