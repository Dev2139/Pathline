import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { CheckCircle2, Clock, MapPin, ShieldCheck, UserCheck } from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { EmptyState, LoadingSkeleton, StatusBadge } from '../components/ui/Primitives';
import { customerApiClient, marketplaceService } from '../services/marketplaceService';

const stages = [
  ['CONFIRMED','Booking confirmed'],
  ['AGENT_ASSIGNMENT_PENDING','Awaiting collection professional'],
  ['AGENT_ASSIGNED','Collection professional assigned'],
  ['AGENT_EN_ROUTE','On the way'],
  ['AGENT_ARRIVED','Arrived'],
  ['PATIENT_VERIFIED','Patient verified'],
  ['SAMPLE_COLLECTED','Sample collected'],
  ['SAMPLE_IN_TRANSIT','Sample in transit'],
  ['SAMPLE_RECEIVED','Received by laboratory'],
  ['SAMPLE_ACCEPTED','Sample accepted'],
  ['PROCESSING','Testing in progress'],
  ['REPORT_UNDER_REVIEW','Report under review'],
  ['REPORT_APPROVED','Report approved'],
  ['REPORT_PUBLISHED','Report available'],
  ['COMPLETED','Completed'],
] as const;

export const TrackBookingPage: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { data: booking, isLoading } = useQuery({
    queryKey: ['booking', id],
    staleTime: 15_000,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status && ['COMPLETED', 'CANCELLED', 'REPORT_PUBLISHED'].includes(status)) {
        return false;
      }
      return 30_000;
    },
    queryFn: () => marketplaceService.getBookingById(id),
  });
  const [pin, setPin] = useState('');
  useEffect(() => {
    setPin('');
  }, [id, booking?.status]);
  useEffect(() => {
    if (!pin) return;
    const timeout = window.setTimeout(() => setPin(''), 30000);
    return () => window.clearTimeout(timeout);
  }, [pin]);
  const [agentLocation, setAgentLocation] = useState<{
    lat: number;
    lng: number;
    agentName: string;
    updatedAt: string;
  } | null>(null);

  useEffect(() => {
    setAgentLocation(null);
    if (!booking?.bookingNumber || booking.collectionMethod === 'LAB_VISIT' || booking.status !== 'AGENT_EN_ROUTE') return;
    const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
    const apiBase =
      import.meta.env.DEV
        ? (configuredApiBaseUrl || 'http://localhost:5000/api/v1')
        : !configuredApiBaseUrl || /pathlinebackend\.vercel\.app/i.test(configuredApiBaseUrl)
          ? window.location.origin
          : configuredApiBaseUrl;
    const socketUrl = apiBase.replace(/\/api\/v1\/?$/, '');
    if (!socketUrl.startsWith('http') || socketUrl.includes('.vercel.app')) return undefined;
    const socket = io(socketUrl, { transports: ['polling', 'websocket'], withCredentials: true });
    socket.on(
      'location:updated',
      (payload: { bookingNumber?: string | null; lat: number; lng: number; agentName: string; updatedAt: string }) => {
        if (payload.bookingNumber === booking.bookingNumber) {
          setAgentLocation({
            lat: payload.lat,
            lng: payload.lng,
            agentName: payload.agentName,
            updatedAt: payload.updatedAt,
          });
        }
      },
    );
    return () => {
      socket.disconnect();
    };
  }, [booking?.bookingNumber, booking?.collectionMethod, booking?.status]);

  if (isLoading) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 lg:px-16">
          <LoadingSkeleton count={2} className="lg:grid-cols-2" />
        </div>
      </MainLayout>
    );
  }

  if (!booking) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-[1440px] px-4 py-7 sm:px-8 lg:px-16">
          <EmptyState title="Booking not found" description="Check your booking reference ID." />
        </div>
      </MainLayout>
    );
  }

  const visit = booking.collectionMethod === 'LAB_VISIT';
  const timeline = stages.filter(([key]) => !visit || (!key.startsWith('AGENT_') && key !== 'SAMPLE_IN_TRANSIT'));
  const activeStageIndex = timeline.findIndex(([key]) => key === booking.status);

  return (
    <MainLayout>
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-16">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E7EC] pb-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#A16207]">
              Live Booking Tracker
            </p>
            <h1 className="mt-1 text-2xl font-extrabold text-[#101828] sm:text-3xl">
              {booking.bookingNumber}
            </h1>
            <p className="mt-1 text-sm text-[#667085]">
              {booking.labName} • {booking.appointmentDate} ({booking.appointmentSlot})
            </p>
          </div>
          <StatusBadge tone="yellow">{booking.status.replace(/_/g, ' ')}</StatusBadge>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 lg:col-span-7">
            <h2 className="text-lg font-bold text-[#101828]">Collection & Lab Timeline</h2>
            <ol className="mt-6 space-y-5">
              {timeline.map(([, stage], idx) => {
                const done = idx < activeStageIndex;
                const active = idx === activeStageIndex;
                return (
                  <li key={stage} className="flex items-start gap-3.5">
                    <span
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        done
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : active
                            ? 'bg-[#FFCC00] text-[#101828] ring-4 ring-[#FFF4C2]'
                            : 'bg-[#F8FAFC] text-[#667085] border border-[#E4E7EC]'
                      }`}
                    >
                      {done ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                    </span>
                    <div>
                      <p
                        className={`text-sm font-semibold ${
                          done || active ? 'text-[#101828]' : 'text-[#667085]'
                        }`}
                      >
                        {stage}
                      </p>
                      {active && booking.agentEta ? (
                        <p className="text-xs font-medium text-[#A16207]">
                          ETA: {booking.agentEta}
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="space-y-5 lg:col-span-5">
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6">
              <h2 className="flex items-center gap-2 text-base font-bold text-[#101828]">
                <UserCheck className="h-5 w-5 text-[#A16207]" />
                {visit ? 'Laboratory visit' : 'Collection Professional'}
              </h2>
              <p className="mt-3 text-sm font-semibold text-[#101828]">
                {visit ? booking.labName : booking.agentName ?? 'Assignment in progress'}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-[#667085]">
                <Clock className="h-3.5 w-3.5" />
                {booking.appointmentDate} {booking.appointmentSlot}
              </p>
              {!visit && !booking.requiresCollectionOtp && booking.status === 'AGENT_ARRIVED' && (
                <button type="button" className="mt-3 rounded-xl bg-[#FFC700] px-4 py-2 font-semibold"
                  onClick={async () => {
                    if (pin) { setPin(''); return; }
                    try {
                      const result = await customerApiClient.post<{pin:string}>('/customer/collection-pin/reveal');
                      setPin(result.pin);
                    } catch { setPin('Unable to load PIN. Tap to clear.'); }
                  }}>{pin || 'Reveal collection PIN'}</button>
              )}
              {agentLocation && (
                <div className="mt-4 overflow-hidden rounded-xl border border-[#E4E7EC]">
                  <div className="flex items-center justify-between bg-[#F8F9FB] px-3 py-2 text-[11px] font-semibold text-[#101828]">
                    <span>Live Location ({agentLocation.agentName})</span>
                    <span className="text-[#15803D]">
                      Updated {new Date(agentLocation.updatedAt).toLocaleTimeString('en-IN')}
                    </span>
                  </div>
                  <iframe
                    title="Collection Agent Live Location"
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
            </div>

            <div className="rounded-2xl border border-[#E4E7EC] bg-[#FFF9E5] p-6">
              <h3 className="flex items-center gap-2 text-base font-bold text-[#101828]">
                <MapPin className="h-5 w-5 text-[#A16207]" />
                {visit ? 'Laboratory' : 'Collection Address'}
              </h3>
              <p className="mt-2 text-sm text-[#344054]">{visit ? booking.labName : booking.addressLabel}</p>
              <p className="mt-3 flex items-center gap-1.5 text-xs text-[#15803D]">
                <ShieldCheck className="h-4 w-4" />
                {visit
                  ? 'Check in at the laboratory.'
                  : booking.requiresCollectionOtp
                    ? 'When the agent arrives, check your registered mobile for a six-digit OTP. Share it only after sample collection.'
                    : 'Share your pickup OTP or collection PIN only after sample collection.'}
              </p>
              {booking.smsLifecycle ? (
                <div className="mt-3 space-y-1 border-t border-[#FDE68A] pt-3 text-[11px] text-[#475467]">
                  <p className="font-bold text-[#101828]">SMS Updates (Sender: PATHLI)</p>
                  <p>
                    Booking Confirmation:{' '}
                    {booking.smsLifecycle.confirmationSentAt
                      ? `Sent ${new Date(booking.smsLifecycle.confirmationSentAt).toLocaleString('en-IN')}`
                      : 'Pending / In-App'}
                  </p>
                  {booking.smsLifecycle.rescheduledSentAt ? (
                    <p>
                      Reschedule Alert:{' '}
                      {new Date(booking.smsLifecycle.rescheduledSentAt).toLocaleString('en-IN')}
                    </p>
                  ) : null}
                  {booking.smsLifecycle.reportDeliveredSentAt ? (
                    <p className="font-semibold text-[#15803D]">
                      Report Ready SMS:{' '}
                      {new Date(booking.smsLifecycle.reportDeliveredSentAt).toLocaleString('en-IN')}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
};
