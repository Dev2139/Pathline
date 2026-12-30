import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Bell,
  CalendarCheck,
  Download,
  FileText,
  Lock,
  MapPin,
  MessageSquarePlus,
  Plus,
  Star,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  clearCalculatorHistory,
  deleteCalculatorHistoryEntry,
  getCalculatorHistory,
  type CalculatorHistoryEntry,
} from '../lib/calculatorHistory';
import { toast } from 'sonner';
import { AccountLayout } from '../layouts/AccountLayout';
import { EmptyState, StatusBadge, YellowButton } from '../components/ui/Primitives';
import { useBookings, useReports } from '../hooks/useMarketplace';
import { marketplaceService } from '../services/marketplaceService';
import { useAuthStore } from '../stores/authStore';
import { formatInr } from '../utils/format';

function AccountStatus({title,query}:{title:string;query:{error:unknown;refetch:()=>unknown;data?:unknown}}){
  const status=(query.error as {status?:number})?.status;
  return <AccountLayout title={title}>{query.error?<div role="alert" className="rounded-xl border bg-white p-5">
    {status===401?'Please sign in again.':status===403?'Access denied.':status===0?'Network unavailable.':
      query.data?'Saved information may be out of date.':'Unable to load your information.'}
    <button className="ml-3 font-semibold underline" onClick={()=>void query.refetch()}>Retry</button>
  </div>:<p role="status">Loading…</p>}</AccountLayout>;
}
const completed=(s:string)=>['COMPLETED','REPORT_PUBLISHED'].includes(s);
const active=(s:string)=>!completed(s)&&!['CANCELLED','COLLECTION_FAILED','ASSIGNMENT_FAILED'].includes(s);

export const AccountOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const bookingQuery=useBookings();
  const summary=useQuery({queryKey:['bookings','summary',user?.id],queryFn:()=>marketplaceService.getAccountSummary(),gcTime:0,refetchInterval:15000});
  const [calcHistory, setCalcHistory] = useState<CalculatorHistoryEntry[]>(() =>
    getCalculatorHistory(user?.id || 'guest'),
  );
  const [reviewOpen, setReviewOpen] = useState(false);
  const [queryOpen, setQueryOpen] = useState(false);
  const [reviewBookingId, setReviewBookingId] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewConsent, setReviewConsent] = useState(true);
  const [reviewBusy, setReviewBusy] = useState(false);

  const [enquiryType, setEnquiryType] = useState('Patient Query / Issue');
  const [enquiryRegion, setEnquiryRegion] = useState(user?.assignedStates?.[0] || 'Gujarat');
  const [enquirySubject, setEnquirySubject] = useState('');
  const [enquiryMessage, setEnquiryMessage] = useState('');
  const [enquiryBusy, setEnquiryBusy] = useState(false);

  if(summary.isPending||summary.error)return <AccountStatus title="Your account" query={summary}/>;
  if(bookingQuery.isPending||bookingQuery.error)return <AccountStatus title="Your account" query={bookingQuery}/>;
  const bookings=bookingQuery.data;

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenId = reviewBookingId || bookings[0]?.id;
    if (!chosenId) {
      toast.error('Please select a booking to submit a review.');
      return;
    }
    if (reviewComment.trim().length < 10) {
      toast.error('Please write at least 10 characters for your review.');
      return;
    }
    setReviewBusy(true);
    try {
      await marketplaceService.submitCustomerReview({
        bookingId: chosenId,
        displayName: user?.name || 'Pathline Customer',
        rating: reviewRating,
        comment: reviewComment.trim(),
        reviewTarget: 'PLATFORM',
        consentToPublicDisplay: reviewConsent,
      });
      toast.success('Thank you! Your review has been sent for approval.');
      setReviewOpen(false);
      setReviewComment('');
      setReviewRating(5);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to submit review.');
    } finally {
      setReviewBusy(false);
    }
  };

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enquirySubject.trim() || enquiryMessage.trim().length < 10) {
      toast.error('Please enter a subject and detailed message (min 10 characters).');
      return;
    }
    setEnquiryBusy(true);
    try {
      const res = await marketplaceService.submitCustomerEnquiry({
        fullName: user?.name || 'Pathline Customer',
        email: user?.email || 'support@pathline.in',
        mobile: user?.phone || '9999999999',
        city: enquiryRegion,
        enquiryType,
        subject: enquirySubject.trim(),
        message: enquiryMessage.trim(),
      });
      toast.success(`Query sent to ${enquiryRegion} Admin (${res.referenceNumber}).`);
      setQueryOpen(false);
      setEnquirySubject('');
      setEnquiryMessage('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to submit query.');
    } finally {
      setEnquiryBusy(false);
    }
  };

  const handleDeleteCalcEntry = (id: string) => {
    deleteCalculatorHistoryEntry(id, user?.id || 'guest');
    setCalcHistory(getCalculatorHistory(user?.id || 'guest'));
  };

  const handleClearCalcHistory = () => {
    clearCalculatorHistory(user?.id || 'guest');
    setCalcHistory([]);
    toast.success('Local calculator history cleared.');
  };

  return (
    <AccountLayout
      title={`Welcome${user ? `, ${user.name}` : ' to your health portal'}`}
      subtitle="Manage upcoming home collections, private medical reports, and authorized family profiles."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
          <p className="text-xs font-semibold uppercase text-[#667085]">Active Bookings</p>
          <p className="mt-2 text-2xl font-extrabold text-[#101828]">{summary.data.active}</p>
          <p className="text-xs">{summary.data.total} total · {summary.data.completed} completed · {summary.data.cancelled} cancelled</p>
          <Link
            to="/account/bookings"
            className="mt-2 inline-block text-xs font-bold text-[#A16207]"
          >
            View bookings →
          </Link>
        </div>
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
          <p className="text-xs font-semibold uppercase text-[#667085]">Available Reports</p>
          <p className="mt-2 text-2xl font-extrabold text-[#101828]">{summary.data.availableReports}</p>
          <p className="text-xs">{summary.data.pendingReports} pending</p>
          <Link
            to="/account/reports"
            className="mt-2 inline-block text-xs font-bold text-[#A16207]"
          >
            Open report locker →
          </Link>
        </div>
        <div className="rounded-2xl border border-[#FDE68A] bg-[#FFF9E5] p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-[#A16207]">Quick Action</p>
            <p className="mt-1 text-sm font-bold text-[#101828]">Schedule a diagnostic test</p>
          </div>
          <YellowButton size="sm" className="mt-3 w-fit" onClick={() => navigate('/tests')}>
            Book a Test
          </YellowButton>
        </div>
      </div>

      {/* Health Calculators & 7-Day Local History */}
      <div className="rounded-2xl border border-[#A7F3D0] bg-gradient-to-br from-[#ECFDF5] via-white to-[#F0FDFA] p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#047857] text-white shadow-sm">
              <Activity className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#101828]">Health Calculators</h2>
              <p className="text-xs text-[#475467]">
                Your calculator history is saved on this device for up to 7 days. It is not uploaded to Pathline&apos;s servers.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {calcHistory.length > 0 ? (
              <button
                type="button"
                onClick={handleClearCalcHistory}
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold text-[#667085] hover:border-[#DC2626] hover:text-[#DC2626]"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear History
              </button>
            ) : null}
            <Link
              to="/health-calculators"
              className="inline-flex h-10 items-center rounded-xl bg-[#047857] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#065F46] active:bg-[#064E3B]"
            >
              Explore Health Calculators
            </Link>
          </div>
        </div>

        {calcHistory.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-[#A7F3D0] bg-white/70 px-4 py-3 text-xs text-[#667085]">
            No recent calculator results saved on this device yet.
          </p>
        ) : (
          <div className="mt-4 space-y-2">
            {calcHistory.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4E7EC] bg-white px-4 py-2.5"
              >
                <div>
                  <p className="text-xs font-bold text-[#101828]">{item.name}</p>
                  <p className="text-[11px] text-[#475467]">
                    {item.resultSummary} • {new Date(item.timestamp).toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    to={`/health-calculators/${item.slug}`}
                    className="text-xs font-bold text-[#047857] hover:underline"
                  >
                    Open
                  </Link>
                  <button
                    type="button"
                    aria-label={`Delete ${item.name} history item`}
                    onClick={() => handleDeleteCalcEntry(item.id)}
                    className="text-[#98A2B3] hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Give Review & Raise Query/Issue Card */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col justify-between rounded-2xl border border-[#FDE68A] bg-gradient-to-br from-[#FFFCF2] via-[#FFF9E5] to-white p-5 shadow-sm">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#A16207]">
                <Star className="h-4.5 w-4.5" />
              </span>
              <h2 className="text-base font-extrabold text-[#101828]">Share Your Review</h2>
            </div>
            <p className="mt-2 text-xs text-[#475467]">
              Rate your diagnostic booking and sample collection experience. Reviews are sent to your Admin team for verification.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setReviewOpen(true)}
            className="mt-4 inline-flex h-10 w-fit items-center gap-1.5 rounded-xl bg-[#047857] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#065F46]"
          >
            <Star className="h-3.5 w-3.5" /> Give a Review
          </button>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#BFDBFE] bg-gradient-to-br from-[#EFF6FF] via-[#F0F9FF] to-white p-5 shadow-sm">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#DBEAFE] text-[#1D4ED8]">
                <MessageSquarePlus className="h-4.5 w-4.5" />
              </span>
              <h2 className="text-base font-extrabold text-[#101828]">Raise a Query or Issue</h2>
            </div>
            <p className="mt-2 text-xs text-[#475467]">
              Need help with a booking, report, or payment? Send your query directly to your preferred regional Admin dashboard.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setQueryOpen(true)}
            className="mt-4 inline-flex h-10 w-fit items-center gap-1.5 rounded-xl bg-[#047857] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#065F46]"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" /> Raise Query / Issue
          </button>
        </div>
      </div>

      {reviewOpen ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <form onSubmit={handleReviewSubmit} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-3">
              <h3 className="text-base font-extrabold text-[#101828]">Give a Review</h3>
              <button type="button" onClick={() => setReviewOpen(false)} className="rounded-lg p-1 text-[#667085] hover:bg-[#F2F4F7]"><X className="h-4 w-4" /></button>
            </div>
            {bookings.length > 0 ? (
              <label className="block text-xs font-semibold text-[#344054]">
                Select Booking
                <select
                  value={reviewBookingId || bookings[0]?.id || ''}
                  onChange={(e) => setReviewBookingId(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm"
                >
                  {bookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bookingNumber} — {b.labName} ({b.appointmentDate})
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="rounded-xl bg-[#FFFBEB] p-3 text-xs text-[#92400E]">You need at least one booking to submit a verified booking review.</p>
            )}
            <div>
              <p className="text-xs font-semibold text-[#344054]">Rating</p>
              <div className="mt-1.5 flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setReviewRating(n)}
                    aria-label={`${n} stars`}
                    className="rounded-lg p-1 transition hover:scale-110"
                  >
                    <Star className={`h-6 w-6 ${n <= reviewRating ? 'fill-[#FDEC00] text-[#F59E0B]' : 'text-[#D0D5DD]'}`} />
                  </button>
                ))}
              </div>
            </div>
            <label className="block text-xs font-semibold text-[#344054]">
              Your Experience
              <textarea
                required
                minLength={10}
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share your feedback about booking, sample collection, or report delivery..."
                className="mt-1 w-full rounded-xl border border-[#E4E7EC] p-3 text-sm"
              />
            </label>
            <label className="flex items-start gap-2 text-xs text-[#475467]">
              <input type="checkbox" checked={reviewConsent} onChange={(e) => setReviewConsent(e.target.checked)} className="mt-0.5" />
              <span>Allow displaying my review publicly after Admin approval.</span>
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setReviewOpen(false)} className="h-10 rounded-xl border border-[#E4E7EC] px-4 text-xs font-semibold text-[#667085]">Cancel</button>
              <button type="submit" disabled={reviewBusy || bookings.length === 0} className="h-10 rounded-xl bg-[#047857] px-5 text-xs font-bold text-white hover:bg-[#065F46] disabled:opacity-50">
                {reviewBusy ? 'Submitting...' : 'Submit Review'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {queryOpen ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <form onSubmit={handleEnquirySubmit} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-3">
              <h3 className="text-base font-extrabold text-[#101828]">Raise a Query or Issue</h3>
              <button type="button" onClick={() => setQueryOpen(false)} className="rounded-lg p-1 text-[#667085] hover:bg-[#F2F4F7]"><X className="h-4 w-4" /></button>
            </div>
            <label className="block text-xs font-semibold text-[#344054]">
              Category
              <select value={enquiryType} onChange={(e) => setEnquiryType(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm">
                <option>Patient Query / Issue</option>
                <option>Booking Assistance</option>
                <option>Report Delay / Correction</option>
                <option>Payment / Refund Issue</option>
                <option>Sample Collection Feedback</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-[#344054]">
              Preferred Admin Region
              <select value={enquiryRegion} onChange={(e) => setEnquiryRegion(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm">
                <option value="Gujarat">Gujarat Admin</option>
                <option value="Uttarakhand">Uttarakhand Admin</option>
                <option value="Maharashtra">Maharashtra Admin</option>
                <option value="Delhi">Delhi Admin</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-[#344054]">
              Subject
              <input required type="text" value={enquirySubject} onChange={(e) => setEnquirySubject(e.target.value)} placeholder="Short summary of your query or issue" className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm" />
            </label>
            <label className="block text-xs font-semibold text-[#344054]">
              Details
              <textarea required minLength={10} rows={3} value={enquiryMessage} onChange={(e) => setEnquiryMessage(e.target.value)} placeholder="Describe your query or issue clearly..." className="mt-1 w-full rounded-xl border border-[#E4E7EC] p-3 text-sm" />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setQueryOpen(false)} className="h-10 rounded-xl border border-[#E4E7EC] px-4 text-xs font-semibold text-[#667085]">Cancel</button>
              <button type="submit" disabled={enquiryBusy} className="h-10 rounded-xl bg-[#047857] px-5 text-xs font-bold text-white hover:bg-[#065F46] disabled:opacity-50">
                {enquiryBusy ? 'Sending...' : 'Send to Admin'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6">
        <h2 className="text-base font-bold text-[#101828]">Recent Bookings</h2>
        <div className="mt-4 space-y-3">
          {!bookings.length&&<p>No bookings yet.</p>}
          {bookings.slice(0,5).map((b) => (
            <div
              key={b.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E7EC] p-4"
            >
              <div>
                <p className="text-sm font-bold text-[#101828]">
                  {b.bookingNumber} • {b.labName}
                </p>
                <p className="text-xs text-[#667085]">
                  {b.patientName} • {b.appointmentDate} ({b.appointmentSlot})
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge tone="yellow">{b.status.replace(/_/g, ' ')}</StatusBadge>
                <YellowButton
                  size="sm"
                  variant="outline"
                  onClick={() => navigate(`/track/${b.id}`)}
                >
                  Track
                </YellowButton>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AccountLayout>
  );
};

export const AccountBookingsPage: React.FC = () => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'all' | 'upcoming' | 'completed'>('all');
  const query=useBookings();
  if(query.error||query.isPending)return <AccountStatus title="My bookings" query={query}/>;
  const bookings=query.data;

  const filtered = bookings.filter((b) => {
    if (tab === 'completed') return completed(b.status);
    if (tab === 'upcoming') return active(b.status);
    return true;
  });

  return (
    <AccountLayout
      title="My Bookings"
      subtitle="Track sample collection and review appointment history."
    >
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'all', label: 'All Bookings' },
          { key: 'upcoming', label: 'In Progress / Upcoming' },
          { key: 'completed', label: 'Completed' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as typeof tab)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === t.key ? 'bg-[#FDEC00] text-[#101828]' : 'border border-[#E4E7EC] bg-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="You haven't booked a test yet."
          description="Explore diagnostic tests and schedule a convenient home collection."
          action={<YellowButton onClick={() => navigate('/tests')}>Book a Test</YellowButton>}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((b) => (
            <div key={b.id} className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-[#A16207]">{b.bookingNumber}</span>
                  <h2 className="mt-1 text-base font-bold text-[#101828]">{b.labName}</h2>
                  <p className="text-xs text-[#667085]">
                    Patient: {b.patientName} • {b.appointmentDate} ({b.appointmentSlot})
                  </p>
                </div>
                <StatusBadge tone={b.status === 'COMPLETED' ? 'success' : 'yellow'}>
                  {b.status.replace(/_/g, ' ')}
                </StatusBadge>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E7EC] pt-4">
                <span className="text-sm font-extrabold text-[#101828]">
                  Paid: {formatInr(b.totalPaise)}
                </span>
                <div className="flex gap-2">
                  <YellowButton
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`/account/bookings/${b.id}`)}
                  >
                    View Details
                  </YellowButton>
                  <YellowButton size="sm" onClick={() => navigate(`/track/${b.id}`)}>
                    Track Booking
                  </YellowButton>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AccountLayout>
  );
};

export const AccountBookingDetailsPage: React.FC = () => {
  const account = useAuthStore(s => s.user?.id);
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: booking,error,isPending,refetch } = useQuery({
    queryKey: ['booking', id, account],
    gcTime: 0,
    refetchInterval: query => query.state.data && !['CANCELLED', 'COMPLETED'].includes(query.state.data.status)
      ? 10_000 : false,
    queryFn: () => marketplaceService.getBookingById(id),
  });
  if(error||isPending)return <AccountStatus title="Booking" query={{error,refetch}}/>;

  return (
    <AccountLayout title={`Booking ${booking?.bookingNumber ?? id}`}>
      {!booking ? (
        <EmptyState title="Booking not found" description="Return to your bookings list." />
      ) : (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#101828]">{booking.labName}</h2>
            <StatusBadge tone="yellow">{booking.status.replace(/_/g, ' ')}</StatusBadge>
          </div>
          <p className="text-sm text-[#344054]">
            <strong>Patient:</strong> {booking.patientName}
          </p>
          <p className="text-sm text-[#344054]">
            <strong>Appointment:</strong> {booking.appointmentDate} • {booking.appointmentSlot}
          </p>
          <p className="text-sm text-[#344054]">
            <strong>Address:</strong> {booking.addressLabel}
          </p>
          <div className="border-t border-[#E4E7EC] pt-4">
            <h3 className="text-sm font-bold text-[#101828]">Booked Items</h3>
            <ul className="mt-2 space-y-1 text-sm">
              {booking.items.map((item) => (
                <li key={item.name} className="flex justify-between">
                  <span>{item.name}</span>
                  <span className="font-semibold">{formatInr(item.pricePaise)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex gap-3 pt-2">
            <YellowButton onClick={() => navigate(`/track/${booking.id}`)}>
              <CalendarCheck className="h-4 w-4" /> Track Live Status
            </YellowButton>
          </div>
        </div>
      )}
    </AccountLayout>
  );
};

async function detectReportMime(blob: Blob): Promise<{ mime: string; ext: string }> {
  try {
    const header = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
    if (header[0] === 0x25 && header[1] === 0x50 && header[2] === 0x44 && header[3] === 0x46) {
      return { mime: 'application/pdf', ext: '.pdf' };
    }
    if (header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47) {
      return { mime: 'image/png', ext: '.png' };
    }
    if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
      return { mime: 'image/jpeg', ext: '.jpg' };
    }
    if (
      header[0] === 0x52 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x46 &&
      header[8] === 0x57 && header[9] === 0x45 && header[10] === 0x42 && header[11] === 0x50
    ) {
      return { mime: 'image/webp', ext: '.webp' };
    }
  } catch {
    // Fall back to declared blob.type
  }
  const type = (blob.type || '').split(';')[0]?.trim().toLowerCase() ?? '';
  if (type === 'image/png') return { mime: type, ext: '.png' };
  if (type === 'image/jpeg' || type === 'image/jpg') return { mime: 'image/jpeg', ext: '.jpg' };
  if (type === 'image/webp') return { mime: type, ext: '.webp' };
  if (type === 'text/plain') return { mime: type, ext: '.txt' };
  if (type === 'application/pdf') return { mime: type, ext: '.pdf' };
  return { mime: type || 'application/octet-stream', ext: '' };
}

async function saveReport(id: string) {
  try {
    const rawBlob = await marketplaceService.downloadAuthorizedReport(id);
    const { mime, ext } = await detectReportMime(rawBlob);
    if (!ext || mime.includes('json') || mime.includes('html')) {
      toast.error('The attached report file appears invalid or corrupted. Please contact support.');
      return;
    }
    const blob = rawBlob.type === mime ? rawBlob : new Blob([rawBlob], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `report-${id}${ext}`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Unable to download report.');
  }
}

function ReportPreview({ id }: { id: string }) {
  const [url, setUrl] = useState('');
  const [isImage, setIsImage] = useState(false);
  const [failed, setFailed] = useState(false);
  React.useEffect(() => {
    let active = true;
    let objectUrl = '';
    marketplaceService
      .downloadAuthorizedReport(id)
      .then(async (rawBlob) => {
        if (!active) return;
        const { mime, ext } = await detectReportMime(rawBlob);
        if (!ext || mime.includes('json') || mime.includes('html')) {
          setFailed(true);
          return;
        }
        const blob = rawBlob.type === mime ? rawBlob : new Blob([rawBlob], { type: mime });
        objectUrl = URL.createObjectURL(blob);
        setIsImage(mime.startsWith('image/'));
        setUrl(objectUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id]);
  if (failed) return <p role="alert" className="text-sm font-medium text-[#DC2626]">Preview unavailable for this file. Try downloading the report or contact support.</p>;
  if (!url) return <p role="status" className="text-sm text-[#64748B]">Loading report...</p>;
  if (isImage) {
    return (
      <div className="flex justify-center rounded-xl border bg-[#F8FAFC] p-3">
        <img src={url} alt="Laboratory report" className="max-h-[75vh] w-auto rounded-lg object-contain" />
      </div>
    );
  }
  return <iframe title="Laboratory report" src={url} className="h-[70vh] w-full rounded-xl border" />;
}

export const AccountReportsPage: React.FC = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const query=useReports();
  if(query.error||query.isPending)return <AccountStatus title="My reports" query={query}/>;
  const reports=query.data;

  const filtered = reports.filter(
    (r) =>
      r.testName.toLowerCase().includes(search.toLowerCase()) ||
      r.patientName.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <AccountLayout
      title="My Reports Locker"
      subtitle="Private, encrypted diagnostic reports authorized for your account."
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by test or patient name..."
          className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white px-3.5 text-sm sm:w-80"
        />
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D]">
          <Lock className="h-3.5 w-3.5" /> Authorized access only
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Your verified laboratory reports will appear here."
          description="Once an authorized laboratory signatory approves your report, you can view and download it securely here."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((rep) => (
            <div
              key={rep.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E4E7EC] bg-white p-5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <StatusBadge tone="success">{rep.status}</StatusBadge>
                  <span className="text-xs text-[#667085]">
                    v{rep.version} • {rep.bookingNumber}
                  </span>
                </div>
                <h2 className="mt-2 text-base font-bold text-[#101828]">{rep.testName}</h2>
                <p className="text-xs text-[#667085]">
                  Patient: {rep.patientName} • {rep.labName}
                </p>
              </div>
              <div className="flex gap-2">
                <YellowButton
                  size="sm"
                  variant="outline"
                  onClick={() => navigate(`/account/reports/${rep.id}`)}
                >
                  <FileText className="h-4 w-4" /> View Report
                </YellowButton>
                <YellowButton
                  size="sm"
                  onClick={() => void saveReport(rep.id)}
                >
                  <Download className="h-4 w-4" /> Download
                </YellowButton>
              </div>
            </div>
          ))}
        </div>
      )}
    </AccountLayout>
  );
};

export const AccountReportViewerPage: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const account = useAuthStore((s) => s.user?.id);
  const { data: report, isPending,error,refetch } = useQuery({
    queryKey: ['report', account, id],
    gcTime: 0,
    queryFn: () => marketplaceService.getReportById(id),
  });
  if(error)return <AccountStatus title="Secure report viewer" query={{error,refetch}}/>;

  return (
    <AccountLayout title="Secure Report Viewer">
      {isPending ? <p role="status">Loading report...</p> : !report ? (
        <EmptyState title="Report not found" description="Check your authorized report list." />
      ) : (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-4">
            <div>
              <h2 className="text-lg font-bold text-[#101828]">{report.testName}</h2>
              <p className="text-xs text-[#667085]">
                {report.patientName} • {report.labName} • Version {report.version}
              </p>
            </div>
            <StatusBadge tone="success">Signed by {report.signatoryName}</StatusBadge>
          </div>
          <ReportPreview key={account + ':' + report.id + ':' + report.version} id={report.id} />
          <YellowButton size="sm" onClick={() => void saveReport(report.id)}>
            <Download className="h-4 w-4" /> Download report
          </YellowButton>
        </div>
      )}
    </AccountLayout>
  );
};

export const AccountPatientsPage: React.FC = () => {
  const qc = useQueryClient();
  const { data: patients = [] } = useQuery({
    queryKey: ['patients'],
    queryFn: () => marketplaceService.getPatients(),
  });
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [relationship, setRelationship] = useState<'Spouse' | 'Father' | 'Mother' | 'Son' | 'Daughter' | 'Brother' | 'Sister' | 'Grandfather' | 'Grandmother' | 'Other'>('Spouse');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent) {
      toast.error('Please confirm authorization consent.');
      return;
    }
    setSaving(true);
    try {
      await marketplaceService.createPatient({
        fullName: fullName.trim(),
        relationship,
        dateOfBirth: dob,
        gender,
        phone: phone.trim() || undefined,
        consentConfirmed: true,
      });
      await qc.invalidateQueries({ queryKey: ['patients'] });
      toast.success('Family member added.');
      setOpen(false);
      setFullName('');
      setDob('');
      setPhone('');
      setConsent(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to add family member.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AccountLayout
      title="Family Members"
      subtitle="Adult family profiles require explicit patient authorization to access medical reports."
    >
      <div className="flex justify-end">
        <YellowButton size="sm" onClick={() => setOpen(true)}>
          <UserPlus className="h-4 w-4" /> Add Family Member
        </YellowButton>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {patients.map((p) => (
          <div key={p.id} className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#101828]">{p.fullName}</h2>
              <StatusBadge tone={p.authorizationStatus === 'OWNER' ? 'yellow' : 'success'}>
                {p.authorizationStatus}
              </StatusBadge>
            </div>
            <p className="mt-1 text-xs text-[#667085]">
              {p.relationship} • {p.gender} • DOB: {p.dob}
              {(() => {
                if (!p.dob) return '';
                const d = new Date(p.dob);
                if (Number.isNaN(d.getTime())) return '';
                const now = new Date();
                let a = now.getFullYear() - d.getFullYear();
                const m = now.getMonth() - d.getMonth();
                if (m < 0 || (m === 0 && now.getDate() < d.getDate())) a -= 1;
                return a >= 0 ? ` (${a} yrs)` : '';
              })()}
            </p>
          </div>
        ))}
      </div>

      {open ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <form onSubmit={handleAdd} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-3">
              <h3 className="text-base font-extrabold text-[#101828]">Add Family Member</h3>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1 text-[#667085] hover:bg-[#F2F4F7]"><X className="h-4 w-4" /></button>
            </div>
            <input required type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name *" className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <select value={relationship} onChange={(e) => setRelationship(e.target.value as typeof relationship)} className="h-10 rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm">
                <option value="Spouse">Spouse</option>
                <option value="Father">Father</option>
                <option value="Mother">Mother</option>
                <option value="Son">Son</option>
                <option value="Daughter">Daughter</option>
                <option value="Brother">Brother</option>
                <option value="Sister">Sister</option>
                <option value="Grandfather">Grandfather</option>
                <option value="Grandmother">Grandmother</option>
                <option value="Other">Other</option>
              </select>
              <select value={gender} onChange={(e) => setGender(e.target.value as typeof gender)} className="h-10 rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm">
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <label className="col-span-2 block text-xs font-semibold text-[#344054]">
                Date of Birth *
                <input required type="date" max={new Date().toISOString().slice(0, 10)} value={dob} onChange={(e) => setDob(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm" />
              </label>
              <label className="block text-xs font-semibold text-[#344054]">
                Age
                <input
                  type="text"
                  readOnly
                  placeholder="Auto"
                  value={(() => {
                    if (!dob) return '';
                    const d = new Date(dob);
                    if (Number.isNaN(d.getTime())) return '';
                    const now = new Date();
                    let a = now.getFullYear() - d.getFullYear();
                    const m = now.getMonth() - d.getMonth();
                    if (m < 0 || (m === 0 && now.getDate() < d.getDate())) a -= 1;
                    return a >= 0 ? `${a} yrs` : '';
                  })()}
                  className="mt-1 h-10 w-full cursor-not-allowed rounded-xl border border-[#E4E7EC] bg-[#F2F4F7] px-3 text-sm font-semibold text-[#101828]"
                />
              </label>
            </div>
            <input type="tel" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10-digit Mobile (optional)" className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm" />
            <label className="flex items-start gap-2 text-xs text-[#475467]">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
              <span>I confirm I am authorized to add this family member&apos;s profile for diagnostic bookings.</span>
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setOpen(false)} className="h-10 rounded-xl border border-[#E4E7EC] px-4 text-xs font-semibold text-[#667085]">Cancel</button>
              <button type="submit" disabled={saving} className="h-10 rounded-xl bg-[#047857] px-5 text-xs font-bold text-white hover:bg-[#065F46] disabled:opacity-50">
                {saving ? 'Saving...' : 'Save Member'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </AccountLayout>
  );
};

export const AccountAddressesPage: React.FC = () => {
  const qc = useQueryClient();
  const { data: addresses = [] } = useQuery({
    queryKey: ['addresses'],
    queryFn: () => marketplaceService.getAddresses(),
  });
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState<'Home' | 'Office' | 'Other'>('Home');
  const [houseNumber, setHouseNumber] = useState('');
  const [buildingName, setBuildingName] = useState('');
  const [street, setStreet] = useState('');
  const [area, setArea] = useState('');
  const [landmark, setLandmark] = useState('');
  const [pincode, setPincode] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const openEditModal = (a: (typeof addresses)[number]) => {
    const parts = (a.line1 || '').split(',').map((s) => s.trim());
    setEditingId(a.id);
    setLabel(
      a.label === 'Work' ? 'Office' : a.label === 'Other' ? 'Other' : 'Home',
    );
    setHouseNumber(parts[0] || '');
    setBuildingName(parts.length > 2 ? parts[1] || '' : '');
    setStreet(parts.length > 2 ? parts.slice(2).join(', ') : parts[1] || a.line1 || '');
    setArea(a.area || '');
    setLandmark('');
    setPincode(a.pincode || '');
    setOpen(true);
  };

  const closeModal = () => {
    setOpen(false);
    setEditingId(null);
    setHouseNumber('');
    setBuildingName('');
    setStreet('');
    setArea('');
    setLandmark('');
    setPincode('');
  };

  const handleDelete = async (id: string, addrLabel: string) => {
    if (!window.confirm(`Delete this saved "${addrLabel}" address?`)) return;
    setDeletingId(id);
    try {
      await marketplaceService.deleteAddress(id);
      await qc.invalidateQueries({ queryKey: ['addresses'] });
      toast.success('Address deleted.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to delete address.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[1-9]\d{5}$/.test(pincode.trim())) {
      toast.error('Enter a valid 6-digit PIN code.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        label,
        houseNumber: houseNumber.trim(),
        buildingName: buildingName.trim() || undefined,
        street: street.trim(),
        area: area.trim(),
        landmark: landmark.trim() || undefined,
        pincode: pincode.trim(),
      };
      if (editingId) {
        await marketplaceService.updateAddress(editingId, payload);
        toast.success('Address updated.');
      } else {
        await marketplaceService.createAddress(payload);
        toast.success('Address saved.');
      }
      await qc.invalidateQueries({ queryKey: ['addresses'] });
      closeModal();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save address.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AccountLayout title="Saved Addresses" subtitle="Manage doorstep sample collection addresses.">
      <div className="flex justify-end">
        <YellowButton size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> Add Address
        </YellowButton>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {addresses.map((a) => (
          <div key={a.id} className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#101828]">
                <MapPin className="h-4 w-4 text-[#A16207]" /> {a.label}
              </span>
              <div className="flex items-center gap-2">
                {a.isDefault ? <StatusBadge tone="yellow">Default</StatusBadge> : null}
                <button
                  type="button"
                  onClick={() => openEditModal(a)}
                  aria-label={`Edit ${a.label} address`}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 text-[11px] font-bold text-[#047857] transition hover:bg-[#D1FAE5]"
                >
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  disabled={deletingId === a.id}
                  onClick={() => void handleDelete(a.id, a.label)}
                  aria-label={`Delete ${a.label} address`}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 text-[11px] font-bold text-[#DC2626] transition hover:bg-[#FEE2E2] disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{deletingId === a.id ? 'Deleting...' : 'Delete'}</span>
                </button>
              </div>
            </div>
            <p className="mt-2 text-sm text-[#344054]">{a.line1}</p>
            <p className="text-xs text-[#667085]">
              {a.area}, {a.city} • {a.pincode}
            </p>
          </div>
        ))}
      </div>

      {open ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <form onSubmit={handleAdd} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-3">
              <h3 className="text-base font-extrabold text-[#101828]">Add Collection Address</h3>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1 text-[#667085] hover:bg-[#F2F4F7]"><X className="h-4 w-4" /></button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['Home', 'Office', 'Other'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setLabel(opt)}
                  className={`h-9 rounded-xl border text-xs font-bold transition ${label === opt ? 'border-[#059669] bg-[#ECFDF5] text-[#065F46]' : 'border-[#E4E7EC] text-[#475467]'}`}
                >
                  {opt}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required type="text" value={houseNumber} onChange={(e) => setHouseNumber(e.target.value)} placeholder="House / Flat No. *" className="h-10 rounded-xl border border-[#E4E7EC] px-3 text-sm" />
              <input type="text" value={buildingName} onChange={(e) => setBuildingName(e.target.value)} placeholder="Building (optional)" className="h-10 rounded-xl border border-[#E4E7EC] px-3 text-sm" />
            </div>
            <input required type="text" value={street} onChange={(e) => setStreet(e.target.value)} placeholder="Street / Road *" className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <input required type="text" value={area} onChange={(e) => setArea(e.target.value)} placeholder="Area / Locality *" className="h-10 rounded-xl border border-[#E4E7EC] px-3 text-sm" />
              <input required type="text" maxLength={6} value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6-digit PIN *" className="h-10 rounded-xl border border-[#E4E7EC] px-3 text-sm" />
            </div>
            <input type="text" value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="Landmark (optional)" className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm" />
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setOpen(false)} className="h-10 rounded-xl border border-[#E4E7EC] px-4 text-xs font-semibold text-[#667085]">Cancel</button>
              <button type="submit" disabled={saving} className="h-10 rounded-xl bg-[#047857] px-5 text-xs font-bold text-white hover:bg-[#065F46] disabled:opacity-50">
                {saving ? 'Saving...' : 'Save Address'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </AccountLayout>
  );
};

export const AccountPaymentsPage: React.FC = () => {
  const account=useAuthStore(s=>s.user?.id);
  const [page,setPage]=useState(1);
  const query=useQuery({queryKey:['payments',account,page],queryFn:()=>marketplaceService.getPaymentHistory(page),gcTime:0,refetchInterval:30000});
  if(query.error||query.isPending)return <AccountStatus title="Payments" query={query}/>;
  return (
    <AccountLayout title="Payment history" subtitle="Review your recorded payment attempts.">
      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white">
        <table className="w-full min-w-[540px] text-left text-sm">
          <thead className="bg-[#F8FAFC] text-xs uppercase text-[#667085]">
            <tr>
              <th className="p-4">Booking Ref</th>
              <th className="p-4">Date</th>
              <th className="p-4">Amount</th>
              <th className="p-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {!query.data.items.length&&<tr><td colSpan={4} className="p-4">No transactions recorded.</td></tr>}
            {query.data.items.map((b) => (
              <tr key={b._id}>
                <td className="p-4 font-semibold text-[#101828]">{b.bookingId?.bookingNumber??'—'}</td>
                <td className="p-4 text-[#667085]">{new Date(b.createdAt).toLocaleString('en-IN')}</td>
                <td className="p-4 font-bold text-[#101828]">{formatInr(b.amountPaise)}</td>
                <td className="p-4">
                  <StatusBadge tone={b.status === 'SUCCEEDED' ? 'success' : 'yellow'}>
                    {b.status}
                  </StatusBadge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(page>1||query.data.total>20)&&<div className="flex gap-4"><button disabled={page===1} onClick={()=>setPage(page-1)}>Previous</button>Page {page}<button disabled={page*20>=query.data.total} onClick={()=>setPage(page+1)}>Next</button></div>}
    </AccountLayout>
  );
};

export const AccountNotificationsPage: React.FC = () => {
  const account=useAuthStore(s=>s.user?.id);
  const query = useQuery({
    queryKey: ['notifications',account],gcTime:0,refetchInterval:30000,
    queryFn: () => marketplaceService.getNotifications(),
  });
  if(query.error||query.isPending)return <AccountStatus title="Notifications" query={query}/>;
  const notifications=query.data;
  return (
    <AccountLayout
      title="Notifications"
      subtitle="Booking, collection, and report availability alerts."
    >
      <div className="space-y-3">
        {!notifications.length&&<p>No notifications available.</p>}
        {notifications.map((n) => (
          <div
            key={n.id}
            className="flex items-start gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-4"
          >
            <Bell className="mt-0.5 h-4 w-4 text-[#A16207]" />
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-[#101828]">{n.title}</p>
                <span className="text-xs text-[#667085]">{n.timestamp}</span>
              </div>
              <p className="mt-1 text-xs text-[#344054]">{n.message}</p>
            </div>
          </div>
        ))}
      </div>
    </AccountLayout>
  );
};

export const AccountSimpleSectionPage: React.FC<{
  title: string;
  subtitle: string;
  body: string;
}> = ({ title, subtitle, body }) => (
  <AccountLayout title={title} subtitle={subtitle}>
    <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 text-sm leading-relaxed text-[#344054]">
      {body}
    </div>
  </AccountLayout>
);
