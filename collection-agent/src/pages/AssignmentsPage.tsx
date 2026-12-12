import React, { useMemo, useState } from 'react';
import {
  MapPin,
  Navigation,
  ScanBarcode,
  Search,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  FlaskConical,
  Clock,
} from 'lucide-react';
import { toast } from 'sonner';
import { agentApi, type AgentAssignment } from '../services/agentApi';

interface AssignmentsPageProps {
  assignments: AgentAssignment[];
  loading: boolean;
  onRefresh: () => void;
}

type AssignmentFilter = 'OFFERS' | 'UPCOMING' | 'IN_PROGRESS' | 'HANDOVER' | 'COMPLETED';

const STATUS_LABELS: Record<string, string> = {
  AGENT_ASSIGNMENT_PENDING: 'Available Offer',
  AGENT_ASSIGNED: 'Accepted',
  AGENT_EN_ROUTE: 'On the Way',
  ARRIVED: 'Arrived',
  SAMPLE_COLLECTED: 'Sample Collected',
  SAMPLE_HANDED_OVER: 'Handed Over',
  LAB_PROCESSING: 'Lab Processing',
  REPORT_READY: 'Report Ready',
  COMPLETED: 'Completed',
};

const EXCEPTION_REASONS = [
  'Patient unavailable',
  'Patient requested rescheduling',
  'Incorrect address',
  'Patient verification failed',
  'Required preparation not completed',
  'Patient declined collection',
  'Unable to complete collection safely',
  'Specimen damaged or barcode mismatch',
];

export const AssignmentsPage: React.FC<AssignmentsPageProps> = ({ assignments, loading, onRefresh }) => {
  const [filter, setFilter] = useState<AssignmentFilter>('OFFERS');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [barcodeModal, setBarcodeModal] = useState<AgentAssignment | null>(null);
  const [barcodeValue, setBarcodeValue] = useState('');
  const [issueModal, setIssueModal] = useState<AgentAssignment | null>(null);
  const [issueReason, setIssueReason] = useState(EXCEPTION_REASONS[0]);
  const [issueNotes, setIssueNotes] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assignments.filter((a) => {
      const matchesTab =
        (filter === 'OFFERS' && a.status === 'AGENT_ASSIGNMENT_PENDING') ||
        (filter === 'UPCOMING' && a.status === 'AGENT_ASSIGNED') ||
        (filter === 'IN_PROGRESS' && ['AGENT_EN_ROUTE', 'ARRIVED'].includes(a.status)) ||
        (filter === 'HANDOVER' && a.status === 'SAMPLE_COLLECTED') ||
        (filter === 'COMPLETED' && ['SAMPLE_HANDED_OVER', 'LAB_PROCESSING', 'REPORT_READY', 'COMPLETED'].includes(a.status));
      if (!matchesTab) return false;
      if (!q) return true;
      return (
        a.bookingNumber.toLowerCase().includes(q) ||
        a.city.toLowerCase().includes(q) ||
        a.pincode.includes(q) ||
        a.laboratoryName.toLowerCase().includes(q)
      );
    });
  }, [assignments, filter, search]);

  const handleAccept = async (id: string) => {
    setBusyId(id);
    try {
      await agentApi.acceptAssignment(id);
      toast.success('Assignment accepted');
      setFilter('UPCOMING');
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not accept assignment');
      onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleTransition = async (id: string, nextStatus: string, barcode?: string, notes?: string) => {
    setBusyId(id);
    try {
      await agentApi.updateStatus(id, nextStatus, barcode, notes);
      toast.success(`Status updated to ${STATUS_LABELS[nextStatus] ?? nextStatus}`);
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setBusyId(null);
    }
  };

  const submitBarcodeCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcodeModal || !barcodeValue.trim()) return;
    await handleTransition(barcodeModal._id, 'SAMPLE_COLLECTED', barcodeValue.trim(), 'Specimen collected and labelled');
    setBarcodeModal(null);
    setBarcodeValue('');
  };

  const submitIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueModal) return;
    toast.success(`Issue recorded for #${issueModal.bookingNumber}: ${issueReason}`);
    setIssueModal(null);
    setIssueNotes('');
  };

  const tabs: Array<{ id: AssignmentFilter; label: string }> = [
    { id: 'OFFERS', label: 'Available Offers' },
    { id: 'UPCOMING', label: 'Upcoming' },
    { id: 'IN_PROGRESS', label: 'In Progress' },
    { id: 'HANDOVER', label: 'Awaiting Handover' },
    { id: 'COMPLETED', label: 'Completed' },
  ];

  return (
    <div className="space-y-4">
      {/* Header & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#101828]">
            {filter === 'OFFERS' ? 'Available Collection Opportunities' : 'My Assignments'}
          </h2>
          <p className="text-xs text-[#667085]">
            {filter === 'OFFERS'
              ? 'View eligible assignments in your authorized service area.'
              : 'Manage your accepted visits, sample collection, and lab handovers.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search booking, PIN, lab..."
              className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#FFC700]"
            />
          </div>
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Refresh assignments"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E4E7EC] bg-white text-[#101828] hover:bg-[#F7F8FA]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              filter === t.id
                ? 'bg-[#101828] text-white'
                : 'border border-[#E4E7EC] bg-white text-[#667085] hover:text-[#101828]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Assignment Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E4E7EC] bg-white p-8 text-center">
          <p className="text-base font-bold text-[#101828]">
            {filter === 'OFFERS' ? "You're All Caught Up" : 'No Assignments in This View'}
          </p>
          <p className="mt-1 text-xs text-[#667085]">
            {filter === 'OFFERS'
              ? 'There are no eligible collection assignments available in your service area right now.'
              : 'Accepted or active assignments matching this filter will appear here.'}
          </p>
          <button
            type="button"
            onClick={onRefresh}
            className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-[#FFC700] px-4 text-xs font-bold text-[#101828] hover:bg-[#F5B800]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Assignments
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((a) => {
            const isOffer = a.status === 'AGENT_ASSIGNMENT_PENDING';
            const payout = Math.round((a.payoutPaise || 8000) / 100);
            return (
              <div key={a._id} className="flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-white p-4 sm:p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#667085]">#{a.bookingNumber}</span>
                    <span className="rounded-full bg-[#FFF9E6] px-2.5 py-0.5 text-[11px] font-semibold text-[#101828] ring-1 ring-[#FFC700]">
                      {STATUS_LABELS[a.status] ?? a.status}
                    </span>
                  </div>

                  <p className="mt-2.5 text-base font-bold text-[#101828]">
                    {isOffer ? 'Patient details available after acceptance' : a.patientName}
                  </p>

                  <div className="mt-2 space-y-1.5 text-xs text-[#667085]">
                    <p className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      <span>{a.appointmentDate} • {a.appointmentSlot}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span>{a.addressSummary}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <FlaskConical className="h-3.5 w-3.5 shrink-0" />
                      <span>{a.laboratoryName}</span>
                    </p>
                  </div>

                  {a.testsSummary?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {a.testsSummary.slice(0, 3).map((t) => (
                        <span key={t} className="rounded-lg bg-[#F7F8FA] px-2 py-1 text-[11px] font-medium text-[#344054]">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E4E7EC] pt-3.5">
                  {isOffer && (
                    <button
                      type="button"
                      disabled={busyId === a._id}
                      onClick={() => handleAccept(a._id)}
                      className="h-10 flex-1 rounded-xl bg-[#FFC700] px-4 text-xs font-bold text-[#101828] hover:bg-[#F5B800] disabled:opacity-60"
                    >
                      {busyId === a._id ? 'Accepting...' : `Accept Assignment · ₹${payout}`}
                    </button>
                  )}

                  {a.status === 'AGENT_ASSIGNED' && (
                    <button
                      type="button"
                      disabled={busyId === a._id}
                      onClick={() => handleTransition(a._id, 'AGENT_EN_ROUTE')}
                      className="h-10 flex-1 rounded-xl bg-[#FFC700] px-4 text-xs font-bold text-[#101828] hover:bg-[#F5B800]"
                    >
                      Start Visit
                    </button>
                  )}

                  {a.status === 'AGENT_EN_ROUTE' && (
                    <button
                      type="button"
                      disabled={busyId === a._id}
                      onClick={() => handleTransition(a._id, 'ARRIVED')}
                      className="h-10 flex-1 rounded-xl bg-[#101828] px-4 text-xs font-bold text-white hover:bg-[#1D2939]"
                    >
                      Mark Arrived
                    </button>
                  )}

                  {a.status === 'ARRIVED' && (
                    <button
                      type="button"
                      disabled={busyId === a._id}
                      onClick={() => {
                        setBarcodeModal(a);
                        setBarcodeValue(`PL-${a.bookingNumber.slice(-6)}`);
                      }}
                      className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FFC700] px-4 text-xs font-bold text-[#101828] hover:bg-[#F5B800]"
                    >
                      <ScanBarcode className="h-4 w-4" />
                      Record Sample & Barcode
                    </button>
                  )}

                  {a.status === 'SAMPLE_COLLECTED' && (
                    <button
                      type="button"
                      disabled={busyId === a._id}
                      onClick={() => handleTransition(a._id, 'SAMPLE_HANDED_OVER')}
                      className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Confirm Lab Handover
                    </button>
                  )}

                  {!isOffer && (
                    <>
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a.addressSummary)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#E4E7EC] px-3 text-xs font-semibold text-[#101828] hover:bg-[#F7F8FA]"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        Map
                      </a>
                      <button
                        type="button"
                        onClick={() => setIssueModal(a)}
                        className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#E4E7EC] px-3 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Issue
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Barcode Recording Modal */}
      {barcodeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={submitBarcodeCollection}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-base font-bold text-[#101828]">Record Collected Specimen</h3>
            <p className="mt-1 text-xs text-[#667085]">
              Booking #{barcodeModal.bookingNumber} • {barcodeModal.patientName}
            </p>
            <label className="mt-4 block text-xs font-semibold text-[#344054]">
              Specimen Barcode
            </label>
            <input
              type="text"
              required
              value={barcodeValue}
              onChange={(e) => setBarcodeValue(e.target.value)}
              placeholder="Scan or enter specimen barcode"
              className="mt-1.5 h-11 w-full rounded-xl border border-[#E4E7EC] px-3.5 text-base outline-none focus:border-[#FFC700]"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBarcodeModal(null)}
                className="h-10 rounded-xl border border-[#E4E7EC] px-4 text-xs font-semibold text-[#667085]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-10 rounded-xl bg-[#FFC700] px-4 text-xs font-bold text-[#101828]"
              >
                Confirm Collection
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Report Issue Modal */}
      {issueModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={submitIssue} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-[#101828]">Report Operational Issue</h3>
            <p className="mt-1 text-xs text-[#667085]">Booking #{issueModal.bookingNumber}</p>
            <label className="mt-4 block text-xs font-semibold text-[#344054]">Reason</label>
            <select
              value={issueReason}
              onChange={(e) => setIssueReason(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm outline-none focus:border-[#FFC700]"
            >
              {EXCEPTION_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <label className="mt-3 block text-xs font-semibold text-[#344054]">Notes</label>
            <textarea
              rows={3}
              value={issueNotes}
              onChange={(e) => setIssueNotes(e.target.value)}
              placeholder="Concise operational details..."
              className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] p-3 text-sm outline-none focus:border-[#FFC700]"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIssueModal(null)}
                className="h-10 rounded-xl border border-[#E4E7EC] px-4 text-xs font-semibold text-[#667085]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-10 rounded-xl bg-red-600 px-4 text-xs font-bold text-white"
              >
                Submit Issue
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
