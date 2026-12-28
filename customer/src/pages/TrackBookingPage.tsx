import { trackingRefresh } from './trackingRefresh';
import React, { useEffect, useState } from 'react';
import { bookingProgress } from './bookingProgress';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type { Socket } from 'socket.io-client';
import { CheckCircle2, Clock, MapPin, ShieldCheck, UserCheck } from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { EmptyState, LoadingSkeleton } from '../components/ui/Primitives';
import { customerApiClient, marketplaceService } from '../services/marketplaceService';

import { formatInr } from '../utils/format';
import { useAuthStore } from '../stores/authStore';
import type { CustomerBooking } from '../types/marketplace';
import {
  CalendarDays,
  Building2,
  Hash,
  Copy,
  RefreshCw,
  Truck,
  FlaskConical,
  TestTube,
  FileCheck,
  ClipboardList,
  MessageSquare,
  Microscope,
  FileSearch,
  AlertCircle,
  Check,
  PackageCheck,
  type LucideIcon,
} from 'lucide-react';
import './tracker.css';

type Status = CustomerBooking['status'];
const stages: Record<Status, [string, LucideIcon, string]> = {
  DRAFT: ['Booking started', ClipboardList, 'Finish your booking to confirm the appointment.'],
  PENDING_PAYMENT: ['Payment pending', Clock, 'We’re waiting for payment confirmation.'],
  PAYMENT_FAILED: ['Payment unsuccessful', AlertCircle, 'Check payment details in My Bookings.'],
  CONFIRMED: ['Booking confirmed', CheckCircle2, 'Your appointment is confirmed.'],
  AGENT_ASSIGNMENT_PENDING: [
    'Awaiting collection professional',
    Clock,
    'We’re arranging a professional for your scheduled visit.',
  ],
  AGENT_ASSIGNED: [
    'Collection professional assigned',
    UserCheck,
    'Your collection professional will visit during the scheduled window.',
  ],
  AGENT_EN_ROUTE: [
    'On the way',
    Truck,
    'Your collection professional is travelling to your address.',
  ],
  AGENT_ARRIVED: [
    'Professional arrived',
    MapPin,
    'Please confirm the professional’s identity before verification.',
  ],
  PATIENT_VERIFIED: ['Patient verified', ShieldCheck, 'Identity verification is complete.'],
  SAMPLE_COLLECTED: ['Sample collected', TestTube, 'Your sample has been collected for testing.'],
  SAMPLE_IN_TRANSIT: ['Sample in transit', Truck, 'Your sample is on its way to the laboratory.'],
  SAMPLE_RECEIVED: [
    'Sample received at laboratory',
    Building2,
    'Your sample has been received by the laboratory. Once your report is uploaded by our team, you will receive an SMS with an OTP to access it securely.',
  ],
  SAMPLE_ACCEPTED: [
    'Sample received at laboratory',
    PackageCheck,
    'Your sample is with the laboratory. You will receive an SMS OTP once your report is uploaded.',
  ],
  PROCESSING: ['Sample received at laboratory', Microscope, 'You will receive an SMS OTP once your report is uploaded.'],
  REPORT_UNDER_REVIEW: ['Sample received at laboratory', FileSearch, 'You will receive an SMS OTP once your report is uploaded.'],
  REPORT_APPROVED: [
    'Report ready',
    FileCheck,
    'Your report is being finalized. You will receive an SMS OTP to access it.',
  ],
  REPORT_PUBLISHED: ['Report delivered', FileCheck, 'Your report is ready! Use the OTP sent to your mobile number to view or download it in My Reports.'],
  COMPLETED: ['Report delivered', CheckCircle2, 'Your report is ready! Use the OTP sent to your mobile number to view or download it in My Reports.'],
  CANCELLED: ['Booking cancelled', AlertCircle, 'This appointment has been cancelled.'],
  RESCHEDULED: [
    'Booking rescheduled',
    CalendarDays,
    'Please check your updated appointment below.',
  ],
  ASSIGNMENT_FAILED: [
    'Assignment unsuccessful',
    AlertCircle,
    'A professional could not be assigned. Contact support for help.',
  ],
  COLLECTION_FAILED: [
    'Collection unsuccessful',
    AlertCircle,
    'Contact support to arrange another visit.',
  ],
  SAMPLE_REJECTED: ['Sample rejected', AlertCircle, 'The laboratory could not accept your sample.'],
  RECOLLECTION_REQUIRED: [
    'New sample required',
    TestTube,
    'Please contact support to arrange another collection.',
  ],
};
function date(value?: string, time = true) {
  if (!value || !Number.isFinite(Date.parse(value))) return '';
  return new Date(value).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
    ...(time ? { hour: 'numeric', minute: '2-digit', hour12: true } : {}),
  });
}
function slot(value: string) {
  return value
    .split(/\s*[-\u2013\u2014]\s*/)
    .map((part) =>
      part.replace(
        /^(\d{1,2}):(\d{2})$/,
        (_, hour, min) => (+hour % 12 || 12) + ':' + min + (+hour >= 12 ? ' PM' : ' AM'),
      ),
    )
    .join(' – ');
}
function Notifications({
  sms,
  records,
}: {
  sms: CustomerBooking['smsLifecycle'];
  records: CustomerBooking['notifications'];
}) {
  const entries = records?.length
    ? records.map((r, i) => (
        <div key={i} className="mt-2">
          <b>{r.templateKey.replaceAll('_', ' ').toLowerCase()}</b>
          <small>
            SMS &middot; PATHLI &middot;{' '}
            {r.status === 'API_ACCEPTED'
              ? 'Accepted by provider'
              : r.status.replaceAll('_', ' ').toLowerCase()}{' '}
            &middot; {date(r.deliveredAt ?? r.sentAt ?? r.createdAt)}
          </small>
        </div>
      ))
    : Object.entries({
        'Booking confirmed': sms?.confirmationSentAt,
        'Professional assigned': sms?.assignmentSentAt,
        'Booking rescheduled': sms?.rescheduledSentAt,
        'Booking cancelled': sms?.cancellationSentAt,
        'Report ready': sms?.reportDeliveredSentAt,
        'Appointment reminder': sms?.lastReminderAt,
      })
        .filter(([, at]) => date(at))
        .sort((a, b) => Date.parse(b[1]!) - Date.parse(a[1]!))
        .map(([title, at]) => (
          <div key={title} className="mt-2">
            <b>{title}</b>
            <small>SMS · PATHLI · Dispatched · {date(at)}</small>
          </div>
        ));
  return (
    <section>
      <h2>
        <MessageSquare />
        Notification history
      </h2>
      {entries[0] ?? 'No SMS updates recorded yet.'}
      {entries.length > 1 && (
        <details>
          <summary className="cursor-pointer py-2 font-semibold">
            Earlier updates ({entries.length - 1})
          </summary>
          {entries.slice(1)}
        </details>
      )}
    </section>
  );
}
export function TrackBookingPage({ socket }: { socket?: Socket }) {
  const { id = '' } = useParams();
  const user = useAuthStore((s) => s.user?.id);
  return <Tracker key={id + user} id={id} user={user} socket={socket} />;
}
function Tracker({ id, user, socket }: { id: string; user?: string; socket?: Socket }) {
  const [connected, setConnected] = useState(Boolean(socket?.connected));
  const [copy, setCopy] = useState('');
  const {
    data: booking,
    isLoading,
    isFetching,
    isPaused,
    error,
    refetch,
  } = useQuery<CustomerBooking | undefined>({
    queryKey: ['booking', id, user],
    queryFn: ({ signal }) => marketplaceService.getBookingById(id, signal),
    ...trackingRefresh,
    retry: (count, error) =>
      count < 1 && ![400, 401, 403, 404, 410].includes((error as { status?: number }).status ?? 0),
  });
  useEffect(() => {
    const sync = () => setConnected(Boolean(socket?.connected));
    sync();
    socket?.on('connect', sync).on('disconnect', sync);
    return () => {
      socket?.off('connect', sync).off('disconnect', sync);
    };
  }, [socket]);
  const [pin, setPin] = useState('');
  useEffect(() => {
    setPin('');
  }, [id, booking?.status]);
  useEffect(() => {
    if (!pin) return;
    const timeout = window.setTimeout(() => setPin(''), 30000);
    return () => window.clearTimeout(timeout);
  }, [pin]);
  if (isLoading) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 lg:px-16">
          <LoadingSkeleton count={2} className="lg:grid-cols-2" />
        </div>
      </MainLayout>
    );
  }

  const code = (error as { status?: number } | null)?.status;
  const denied = code === 401 || code === 403;
  const missing = code === 404 || code === 400 || code === 410;
  const refresh = (
    <button
      disabled={isFetching}
      onClick={() => void refetch({ cancelRefetch: false })}
      className="inline-flex items-center gap-2 rounded-xl border bg-white px-3 py-2 text-sm font-semibold"
    >
      <RefreshCw size={15} className={isFetching ? 'motion-safe:animate-spin' : ''} />
      Refresh
    </button>
  );
  if (!booking || denied || missing)
    return (
      <MainLayout>
        <div className="mx-auto max-w-xl p-6 text-center">
          <EmptyState
            title={
              denied
                ? 'Sign in to track your booking'
                : missing
                  ? 'Booking not found'
                  : 'Unable to refresh tracking'
            }
            description={
              denied
                ? 'Use the account that made this booking.'
                : missing
                  ? 'This link may be invalid or expired. Check your booking reference.'
                  : 'Check your connection and try again.'
            }
          />
          {denied || missing ? (
            <Link
              className="font-bold underline"
              to={
                denied
                  ? '/login?redirect=' + encodeURIComponent('/track/' + id)
                  : '/account/bookings'
              }
            >
              {denied ? 'Sign in' : 'My bookings'}
            </Link>
          ) : (
            refresh
          )}
        </div>
      </MainLayout>
    );
  const { status, agentName, bookingNumber } = booking;
  const visit = booking.collectionMethod === 'LAB_VISIT';
  const travelling = !visit && status === 'AGENT_EN_ROUTE';
  const agentLocation =
    travelling &&
    !error &&
    !isPaused &&
    booking.agentLocation &&
    Date.now() - Date.parse(booking.agentLocation.updatedAt) < 120_000
      ? booking.agentLocation
      : undefined;
  const {
    index,
    timeline: rawTimeline,
    success,
    ready,
    issue,
    next,
    completed,
    done: completedStages,
    timestamps,
  } = bookingProgress(booking);
  const HIDDEN_LAB_STAGES = new Set<Status>([
    'SAMPLE_ACCEPTED',
    'PROCESSING',
    'REPORT_UNDER_REVIEW',
    'REPORT_APPROVED',
    'REPORT_PUBLISHED',
  ]);
  const timeline = rawTimeline.filter((stage) => !HIDDEN_LAB_STAGES.has(stage));
  const collected =
    timestamps.has('SAMPLE_COLLECTED') ||
    (index >= timeline.indexOf('SAMPLE_COLLECTED') && index >= 0);
  const [stageTitle, Icon, description] = stages[status];
  const title =
    status === 'PROCESSING' && booking.testingCompletedAt
      ? 'Testing completed'
      : status === 'PROCESSING' &&
          (timestamps.has('SAMPLE_ACCEPTED') ||
            booking.samples?.some((sample) => sample.status === 'ACCEPTED'))
        ? 'Sample accepted · Laboratory testing'
        : stageTitle;
  const day = date(booking.appointmentDate, false);
  const windowLabel = slot(booking.appointmentSlot);
  const updated = date(booking.updatedAt ?? timestamps.get(status));
  const offline = error || isPaused;
  const tone = issue ? 'issue' : ready ? 'success' : '';
  return (
    <MainLayout>
      <div className="bg-slate-50">
        <div className="tracker">
          <section className="summary">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-yellow-800">
                  Live Booking Tracker
                </p>
                <h1 className="flex items-center gap-2 text-lg font-extrabold sm:text-2xl">
                  <Hash size={20} />
                  {bookingNumber}
                  <button
                    aria-label="Copy booking reference"
                    className="rounded-lg bg-slate-100 p-2"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(bookingNumber);
                        setCopy('Copied');
                      } catch {
                        setCopy('Select the reference to copy it manually.');
                      }
                    }}
                  >
                    <Copy size={16} />
                  </button>
                </h1>
                <span role="status">{copy}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <b className={'badge ' + tone}>{title}</b>
                {refresh}
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
              <span>
                <Building2 />
                {booking.labName}
              </span>
              <span>
                <CalendarDays />
                {day}
              </span>
              <span>
                <Clock />
                {windowLabel}
              </span>
            </div>
            <small role="status">
              {offline
                ? 'Connection interrupted · Showing saved information'
                : connected
                  ? '● Live connection'
                  : socket
                    ? 'Reconnecting · Periodic updates'
                    : success || status === 'CANCELLED'
                      ? 'Tracking ended'
                      : 'Periodic updates'}
              {updated && ' · Last updated ' + updated}
            </small>
          </section>
          <div className="track-left">
            <section aria-live="polite" className={'current ' + tone}>
              <h2>
                <Icon />
                {title}
              </h2>
              {status === 'PROCESSING' && booking.testingCompletedAt
                ? 'Testing is complete. Your results are awaiting review.'
                : description}
              {next && (
                <p className="mt-2">
                  <b>Next step</b> · {stages[next][0]}
                </p>
              )}
              <small>
                {day} · {windowLabel}
                {status === 'AGENT_EN_ROUTE' && booking.agentEta && ' · ETA ' + booking.agentEta}
              </small>
              {timestamps.has(status) && (
                <small>Status updated {date(timestamps.get(status))}</small>
              )}
              {ready && (
                <Link
                  to="/account/reports"
                  className="mt-3 inline-block rounded-xl bg-[#FDEC00] px-4 py-2 font-bold text-slate-900"
                >
                  View reports
                </Link>
              )}
            </section>
            {!!booking.samples?.length && (
              <section aria-live="polite">
                <h2>
                  <TestTube /> Sample tracking
                </h2>
                {booking.samples.map((sample) => (
                  <div key={sample.sampleCode} className="border-t border-slate-100 py-3">
                    <div className="flex flex-wrap justify-between gap-2">
                      <strong>{sample.sampleType}</strong>
                      <b
                        className={sample.status === 'REJECTED' ? 'text-red-700' : 'text-teal-700'}
                      >
                        {sample.status.replace(/_/g, ' ')}
                      </b>
                    </div>
                    <small>Sample ID {sample.sampleCode}</small>
                    {sample.collectedAt && <small>Collected {date(sample.collectedAt)}</small>}
                    {sample.receivedAt && (
                      <small>
                        Received at {booking.labName} {date(sample.receivedAt)}
                      </small>
                    )}
                    {sample.updatedAt && <small>Last updated {date(sample.updatedAt)}</small>}
                  </div>
                ))}
              </section>
            )}
            <section className="timeline">
              <h2>
                <ClipboardList />
                Collection &amp; Lab Timeline
              </h2>
              <div className="mb-3 flex items-center gap-3 text-xs">
                <progress
                  className="h-2 min-w-0 flex-1 accent-emerald-600"
                  value={completed}
                  max={timeline.length}
                />
                {completed} of {timeline.length} {index < 0 ? 'recorded ' : ''}stages complete
              </div>
              <ol>
                {timeline.map((key) => {
                  const [label, Symbol, detail] = stages[key];
                  const done = completedStages.has(key);
                  const active = key === status;
                  return (
                    <li
                      key={key}
                      aria-current={active ? 'step' : undefined}
                      className={done ? 'done' : active ? 'active ' + tone : ''}
                    >
                      <i>{done ? <Check /> : <Symbol />}</i>
                      <div>
                        <strong>{label}</strong>
                        {active && <p>{detail}</p>}
                        {(done || active) && timestamps.has(key) && (
                          <small>{date(timestamps.get(key))}</small>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          </div>
          <div className="track-right">
            {collected && !issue ? (
              <section className="professional">
                <h2>
                  <Building2 />
                  {ready
                    ? 'Report available'
                    : status === 'SAMPLE_IN_TRANSIT'
                      ? 'Destination laboratory'
                      : 'Laboratory'}
                </h2>
                <b>{booking.labName}</b>
                <small>{title}</small>
                {timestamps.has('SAMPLE_RECEIVED') && (
                  <small>Received {date(timestamps.get('SAMPLE_RECEIVED'))}</small>
                )}
                {booking.testingCompletedAt && (
                  <small>Testing completed {date(booking.testingCompletedAt)}</small>
                )}
                {ready &&
                  booking.reportIds?.map((reportId) => (
                    <div key={reportId}>
                      <Link to={'/account/reports/' + reportId}>View report</Link>
                      <button
                        className="ml-3"
                        onClick={async () => {
                          try {
                            const blob =
                              await marketplaceService.downloadAuthorizedReport(reportId);
                            const link = document.createElement('a');
                            link.href = URL.createObjectURL(blob);
                            link.download = 'Pathline-report.pdf';
                            link.click();
                            setTimeout(() => URL.revokeObjectURL(link.href), 30000);
                          } catch {
                            window.alert('Unable to download this report. Please try My Reports.');
                          }
                        }}
                      >
                        Download report
                      </button>
                    </div>
                  ))}
              </section>
            ) : (
              <section className="professional">
                <h2>
                  {visit ? <Building2 /> : <UserCheck />}
                  {visit ? 'Laboratory visit' : 'Collection professional'}
                </h2>
                {visit ? (
                  <b>{booking.labName}</b>
                ) : agentName ? (
                  <div className="flex items-center gap-3">
                    <b className="grid size-11 shrink-0 place-items-center rounded-full bg-amber-100 text-yellow-900">
                      {agentName
                        .trim()
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((word) => word[0])
                        .join('')
                        .toUpperCase()}
                    </b>
                    <div>
                      <b>{agentName}</b>
                      <small>
                        {booking.samples?.some((sample) => sample.status !== 'LABEL_GENERATED')
                          ? 'Collection professional for this sample'
                          : 'Assigned collection professional'}
                      </small>
                    </div>
                  </div>
                ) : issue || ready || index >= 6 ? (
                  'No professional listed.'
                ) : (
                  'Your professional’s details will appear here once assigned.'
                )}
                <small>
                  {day} · {windowLabel}
                </small>
                {!visit && !booking.requiresCollectionOtp && booking.status === 'AGENT_ARRIVED' && (
                  <button
                    type="button"
                    className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#FDEC00] px-4 py-2 text-sm font-bold text-[#101828] shadow-sm transition hover:bg-[#F5E000]"
                    onClick={async () => {
                      if (pin && /^\d{4}$/.test(pin)) {
                        setPin('');
                        return;
                      }
                      try {
                        setPin('Loading...');
                        const result = await customerApiClient.post<{ pin: string }>(
                          '/customer/collection-pin/reveal',
                          { bookingId: booking.id },
                        );
                        if (result?.pin && /^\d{4}$/.test(result.pin)) {
                          setPin(result.pin);
                        } else {
                          setPin('');
                        }
                      } catch (err) {
                        const message =
                          err instanceof Error && err.message
                            ? err.message
                            : 'Unable to load PIN. Tap to retry.';
                        setPin(message);
                      }
                    }}
                  >
                    {pin
                      ? /^\d{4}$/.test(pin)
                        ? `Collection PIN: ${pin}`
                        : pin
                      : 'Reveal collection PIN'}
                  </button>
                )}
                {travelling && !agentLocation && (
                  <small>Waiting for a recent GPS update from your collection professional.</small>
                )}
                {agentLocation && (
                  <div className="mt-4 overflow-hidden rounded-xl border border-[#E4E7EC]">
                    <div className="flex items-center justify-between bg-[#F8F9FB] px-3 py-2 text-[11px] font-semibold text-[#101828]">
                      <span>Last reported location</span>
                      <span className="text-[#15803D]">
                        Updated {new Date(agentLocation.updatedAt).toLocaleTimeString('en-IN')}
                      </span>
                    </div>
                    <iframe
                      referrerPolicy="no-referrer"
                      title="Collection Agent Last reported location"
                      src={`https://www.openstreetmap.org/export/embed.html?bbox=${agentLocation.lng - 0.012},${
                        agentLocation.lat - 0.012
                      },${agentLocation.lng + 0.012},${agentLocation.lat + 0.012}&layer=mapnik&marker=${
                        agentLocation.lat
                      },${agentLocation.lng}`}
                      className="h-48 w-full border-0"
                      loading="lazy"
                    />
                  </div>
                )}
              </section>
            )}
            {!visit && !collected && !issue && (
              <>
                <section>
                  <h2>
                    <MapPin />
                    Collection address
                  </h2>
                  <address className="not-italic">
                    {booking.addressLabel || 'Address unavailable'}
                    {booking.locality && <div>{booking.locality}</div>}
                  </address>
                  <small>
                    {day} · {windowLabel}
                  </small>
                </section>
                <section className="security">
                  <h2>
                    <ShieldCheck />
                    OTP verification
                  </h2>
                  {booking.pickupOtpVerifiedAt
                    ? 'Pickup verified ' + date(booking.pickupOtpVerifiedAt)
                    : status === 'CANCELLED'
                      ? 'This booking is cancelled. Do not share a code.'
                      : booking.requiresCollectionOtp
                        ? 'When your professional marks arrival, we send a pickup OTP to your registered mobile.'
                        : 'Your professional can request a pickup OTP at arrival or verify your collection PIN.'}
                  {!booking.pickupOtpVerifiedAt &&
                    status !== 'CANCELLED' &&
                    ' Share it only after sample collection, in person with your assigned professional. Never share it over a call or message.'}
                </section>
              </>
            )}
            <Notifications sms={booking.smsLifecycle} records={booking.notifications} />
            <section>
              <h2>
                <FlaskConical />
                Booking details
              </h2>
              {booking.packageName && <p>{booking.packageName}</p>}
              <b>Tests ({booking.items.length})</b>
              <p>{booking.items.map((item) => item.name).join(', ')}</p>
              <div className="my-2 border-y py-2">
                <b>{formatInr(booking.totalPaise)}</b>{' '}
                {booking.paymentStatus && ' · Payment ' + booking.paymentStatus.toLowerCase()}
              </div>
              {visit ? 'Laboratory visit' : 'Home collection'} · {day} · {windowLabel}
              <small>Booked {date(booking.createdAt)}</small>
              {!ready && !issue && <small>Report not yet available</small>}
              <Link
                to={'/account/bookings/' + booking.id}
                className="mt-2 inline-block font-bold underline"
              >
                Booking details
              </Link>
            </section>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
