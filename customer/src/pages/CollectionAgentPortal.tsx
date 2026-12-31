import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BadgeIndianRupee,
  LayoutDashboard,
  PlusCircle,
  Route,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import { EnterpriseBadge } from '@pathline/shared-ui';
import { ApiClientError } from '@pathline/api-client';
import { useAgentHeartbeat } from '../hooks/useAgentHeartbeat';
import { useAgentSocket } from '../hooks/useAgentSocket';
import { useBackgroundLocation } from '../hooks/useBackgroundLocation';
import { agentPortalService, formatInr } from '../services/agentPortalService';
import type { AgentAvailability } from '../types/agent';
import { AgentDashboardView } from '../components/agent/AgentDashboardView';
import {
  AgentSupportDeskModal,
} from '../components/agent/AgentSupportAndNotifications';
import { AgentFloatingSupport } from '../components/agent/AgentSupportActions';

const AgentAwardsView = lazy(() =>
  import('../components/agent/AgentAwardsView').then((m) => ({ default: m.AgentAwardsView })),
);
const AgentFaqView = lazy(() =>
  import('../components/agent/AgentDocumentsFaqView').then((m) => ({ default: m.AgentFaqView })),
);
const SopDocumentsView = lazy(() =>
  import('../components/agent/AgentDocumentsFaqView').then((m) => ({
    default: m.SopDocumentsView,
  })),
);
const AgentEarningsView = lazy(() =>
  import('../components/agent/AgentEarningsView').then((m) => ({ default: m.AgentEarningsView })),
);
const AgentProfileView = lazy(() =>
  import('../components/agent/AgentProfileView').then((m) => ({ default: m.AgentProfileView })),
);
const AgentRoutePlannerView = lazy(() =>
  import('../components/agent/AgentRoutePlannerView').then((m) => ({
    default: m.AgentRoutePlannerView,
  })),
);
const AgentNotificationsView = lazy(() =>
  import('../components/agent/AgentSupportAndNotifications').then((m) => ({
    default: m.AgentNotificationsView,
  })),
);
const AgentSupportDeskView = lazy(() =>
  import('../components/agent/AgentSupportAndNotifications').then((m) => ({
    default: m.AgentSupportDeskView,
  })),
);
const AssignmentExecutionView = lazy(() =>
  import('../components/agent/AssignmentExecutionView').then((m) => ({
    default: m.AssignmentExecutionView,
  })),
);
const LabHandoverView = lazy(() =>
  import('../components/agent/LabHandoverView').then((m) => ({ default: m.LabHandoverView })),
);
const PatientQueueView = lazy(() =>
  import('../components/agent/PatientQueueView').then((m) => ({ default: m.PatientQueueView })),
);
const RegisterBookOrderView = lazy(() =>
  import('../components/agent/RegisterBookOrderView').then((m) => ({
    default: m.RegisterBookOrderView,
  })),
);
const SampleCustodyView = lazy(() =>
  import('../components/agent/SampleCustodyView').then((m) => ({ default: m.SampleCustodyView })),
);

const AgentSectionSkeleton: React.FC = () => (
  <div className="space-y-4 animate-pulse" role="status" aria-label="Loading section">
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="h-24 rounded-2xl border border-[#E4E7EC] bg-white p-4">
          <div className="h-3 w-24 rounded bg-[#F2F4F7]" />
          <div className="mt-3 h-7 w-16 rounded bg-[#E4E7EC]" />
        </div>
      ))}
    </div>
    <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 space-y-3">
      <div className="h-5 w-48 rounded bg-[#E4E7EC]" />
      <div className="h-12 w-full rounded-xl bg-[#F8FAFC]" />
      <div className="h-12 w-full rounded-xl bg-[#F8FAFC]" />
    </div>
  </div>
);

export function CollectionAgentPortal({
  basePrefix,
  supportModalOpen = false,
  onOpenSupportModal,
  onCloseSupportModal,
}: {
  basePrefix: string;
  supportModalOpen?: boolean;
  onOpenSupportModal?: () => void;
  onCloseSupportModal?: () => void;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();

  const rawPath =
    location.pathname.replace(/\/+$/, '').replace(new RegExp(`^${basePrefix}/?`), '') ||
    'dashboard';
  const [sectionSlug, routeParamId] = rawPath.split('/');
  const activeSection = sectionSlug === 'performance' ? 'awards' : sectionSlug || 'dashboard';

  const [historySearch, setHistorySearch] = useState('');
  const [debouncedHistorySearch, setDebouncedHistorySearch] = useState('');
  const [socketActive, setSocketActive] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedHistorySearch(historySearch.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [historySearch]);

  const dashboardQ = useQuery({
    queryKey: ['agent-dashboard', basePrefix],
    retry: false,
    queryFn: () => agentPortalService.getDashboard(),
    staleTime: 2 * 60_000,
    refetchInterval: query => query.state.status === 'error' ? false : socketActive ? 60_000 : 30_000,
  });

  const isAgentOnline = dashboardQ.data?.profile.availability === 'ONLINE';

  const offersQ = useQuery({
    queryKey: ['agent-offers',basePrefix],
    queryFn: () => agentPortalService.getOffers(),
    staleTime: 60_000,
    enabled: activeSection === 'dashboard' && isAgentOnline,
    refetchInterval: isAgentOnline ? (socketActive ? 60_000 : 25_000) : false,
  });

  const assignmentsQ = useQuery({
    queryKey: ['agent-assignments', basePrefix],
    retry: false,
    queryFn: () => agentPortalService.getAssignments(),
    staleTime: 2 * 60_000,
    refetchInterval: query => query.state.status === 'error' ? false : socketActive ? 60_000 : 30_000,
  });

  const samplesQ = useQuery({
    queryKey: ['agent-samples', basePrefix],
    queryFn: () => agentPortalService.getSamples(),
    staleTime: 3 * 60_000,
    enabled: activeSection === 'samples',
  });

  const earningsQ = useQuery({
    queryKey: ['agent-earnings'],
    queryFn: () => agentPortalService.getEarnings(),
    staleTime: 3 * 60_000,
    enabled: activeSection === 'earnings',
  });

  const awardsQ = useQuery({
    queryKey: ['agent-awards'],
    queryFn: () => agentPortalService.getAwards(),
    staleTime: 5 * 60_000,
    enabled: activeSection === 'awards',
  });

  const docsQ = useQuery({
    queryKey: ['agent-documents'],
    queryFn: () => agentPortalService.getDocuments(),
    staleTime: 5 * 60_000,
    enabled: activeSection === 'documents' || activeSection === 'awards',
  });

  const faqQ = useQuery({
    queryKey: ['agent-faqs'],
    queryFn: () => agentPortalService.getFaqs(),
    staleTime: 10 * 60_000,
    enabled: activeSection === 'faq',
  });

  const profileQ = useQuery({
    queryKey: ['agent-profile'],
    queryFn: () => agentPortalService.getProfile(),
    staleTime: 5 * 60_000,
    enabled:
      ['profile', 'earnings', 'support'].includes(activeSection) || Boolean(supportModalOpen),
  });

  const serviceAreaQ = useQuery({
    queryKey: ['agent-service-area'],
    queryFn: () => agentPortalService.getServiceArea(),
    staleTime: 5 * 60_000,
    enabled: activeSection === 'profile',
  });

  const notificationsQ = useQuery({
    queryKey: ['agent-notifications', basePrefix],
    retry: false,
    queryFn: () => agentPortalService.getNotifications(),
    staleTime: 2 * 60_000,
    enabled: activeSection === 'notifications',
  });

  const ticketsQ = useQuery({
    queryKey: ['agent-support-tickets'],
    queryFn: () => agentPortalService.getSupportTickets(),
    staleTime: 3 * 60_000,
    enabled: activeSection === 'support' || Boolean(supportModalOpen),
  });

  const historyQ = useQuery({
    queryKey: ['agent-history', debouncedHistorySearch],
    queryFn: () => agentPortalService.getHistory({ q: debouncedHistorySearch || undefined }),
    staleTime: 3 * 60_000,
    enabled: activeSection === 'history',
  });

  // Single consolidated bootstrap + 0ms sessionStorage hydration + lazy chunk preload for instant mobile tabs
  const prefetchedAgentRef = useRef<string>('');
  useEffect(() => {
    if (!basePrefix || prefetchedAgentRef.current === basePrefix) return;
    prefetchedAgentRef.current = basePrefix;

    const storageKey = `pathline_agent_bootstrap_v1:${basePrefix}`;
    const hydrateBundle = (bundle: {
      profile?: unknown;
      samples?: unknown[];
      notifications?: unknown[];
      supportTickets?: unknown[];
    }) => {
      if (bundle.profile !== undefined) qc.setQueryData(['agent-profile'], bundle.profile);
      if (bundle.samples !== undefined) qc.setQueryData(['agent-samples', basePrefix], bundle.samples);
      if (bundle.notifications !== undefined) {
        qc.setQueryData(['agent-notifications', basePrefix], bundle.notifications);
      }
      if (bundle.supportTickets !== undefined) {
        qc.setQueryData(['agent-support-tickets'], bundle.supportTickets);
      }
    };

    // 1. Instant 0ms restore from sessionStorage
    try {
      const cached = window.sessionStorage.getItem(storageKey);
      if (cached) hydrateBundle(JSON.parse(cached));
    } catch {
      // ignore corrupted session cache
    }

    // 2. Refresh ALL tab datasets in 1 single HTTP round-trip & persist
    void agentPortalService
      .getBootstrap()
      .then((bundle) => {
        if (!bundle) return;
        hydrateBundle(bundle);
        try {
          window.sessionStorage.setItem(storageKey, JSON.stringify(bundle));
        } catch {
          // ignore quota errors
        }
      })
      .catch(() => undefined);

    // 3. Preload all lazy tab JS bundles so switching tabs never flashes a Suspense skeleton
    void import('../components/agent/PatientQueueView');
    void import('../components/agent/AssignmentExecutionView');
    void import('../components/agent/LabHandoverView');
    void import('../components/agent/SampleCustodyView');
    void import('../components/agent/RegisterBookOrderView');
    void import('../components/agent/AgentEarningsView');
    void import('../components/agent/AgentProfileView');
    void import('../components/agent/AgentAwardsView');
    void import('../components/agent/AgentDocumentsFaqView');
    void import('../components/agent/AgentRoutePlannerView');
    void import('../components/agent/AgentSupportAndNotifications');
  }, [basePrefix, qc]);

  const agentId = dashboardQ.data?.profile.id ?? '';
  const availability: AgentAvailability =
    dashboardQ.data?.profile.availability === 'ONLINE' ? 'ONLINE' : 'OFFLINE';

  const availabilityMut = useMutation({
    mutationFn: (next: AgentAvailability) => agentPortalService.setAvailability(next),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['agent-dashboard'] });
      void qc.invalidateQueries({ queryKey: ['agent-offers'] });
      void qc.invalidateQueries({ queryKey: ['agent-profile'] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Unable to switch availability.');
    },
  });

  const travellingBooking = assignmentsQ.data?.find(
    assignment => assignment.isAssignedToMe && assignment.status === 'AGENT_EN_ROUTE',
  )?.bookingNumber;
  const gps = useBackgroundLocation(
    agentId,
    availability,
    (pt) => {
      void agentPortalService
        .sendLocation({
          lat: pt.lat,
          lng: pt.lng,
          accuracyMeters: pt.accuracy,
          bookingNumber: travellingBooking,
        })
        .catch(() => undefined);
    },
    () => undefined,
  );

  useEffect(() => {
    if (!travellingBooking || availability !== 'ONLINE') return;
    gps.refreshNow();
    // A stationary device may not trigger watchPosition again before the fix expires.
    const timer = window.setInterval(() => {
      if (!document.hidden) gps.refreshNow();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [travellingBooking, availability, gps.refreshNow]);

  const heartbeat = useAgentHeartbeat(
    agentId,
    availability,
    async (next) => {
      await availabilityMut.mutateAsync(next);
    },
    gps.location,
  );

  const socket = useAgentSocket(Boolean(agentId));

  useEffect(() => {
    setSocketActive(socket.connected);
  }, [socket.connected]);

  const invalidateCore = () => {
    void qc.invalidateQueries({ queryKey: ['agent-dashboard'] });
    void qc.invalidateQueries({ queryKey: ['agent-offers'] });
    void qc.invalidateQueries({ queryKey: ['agent-assignments'] });
    void qc.invalidateQueries({ queryKey: ['agent-samples'] });
    void qc.invalidateQueries({ queryKey: ['agent-earnings'] });
    void qc.invalidateQueries({ queryKey: ['agent-awards'] });
  };

  const acceptOfferMut = useMutation({
    mutationFn: (id: string) => agentPortalService.acceptAssignment(id),
    onSuccess: (accepted) => {
      toast.success(`Accepted booking #${accepted.bookingNumber}`);
      invalidateCore();
      navigate(`${basePrefix}/assignments/${accepted._id}`);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to accept offer.'),
  });

  const declineOfferMut = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      agentPortalService.declineAssignment(id, reason),
    onSuccess: () => {
      toast.info('Offer declined.');
      invalidateCore();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to decline offer.'),
  });

  const skipOfferMut = useMutation({
    mutationFn: (id: string) => agentPortalService.skipOffer(id),
    onSuccess: () => invalidateCore(),
  });

  const [busyAction, setBusyAction] = useState(false);

  const selectedAssignment = useMemo(() => {
    if (activeSection !== 'assignments' || !routeParamId) return null;
    return (assignmentsQ.data ?? []).find((a) => a._id === routeParamId) ?? null;
  }, [activeSection, routeParamId, assignmentsQ.data]);

  const navigateSection = (section: string) => navigate(`${basePrefix}/${section}`);

  const runAction = async (fn: () => Promise<unknown>, successMessage: string) => {
    setBusyAction(true);
    try {
      await fn();
      toast.success(successMessage);
      invalidateCore();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyAction(false);
    }
  };

  const renderSection = () => {
    const requiresAssignments=['dashboard','assignments','handover'].includes(activeSection);
    const requiresOffers=activeSection==='dashboard'&&isAgentOnline;
    const error = dashboardQ.error ?? (requiresAssignments ? assignmentsQ.error : null) ?? (requiresOffers?offersQ.error:null);
    if (!error && (dashboardQ.isLoading || (requiresAssignments && assignmentsQ.isLoading))) {
      return (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-10 text-center text-sm text-[#667085]">
          Loading Collection Agent ERP workspace...
        </div>
      );
    }

    if (error || !dashboardQ.data) {
      const retrying = dashboardQ.isFetching || (requiresAssignments && assignmentsQ.isFetching) || (requiresOffers&&offersQ.isFetching);
      const message = error instanceof ApiClientError && error.status === 403
        ? 'This account does not have access to the collection workspace.'
        : error instanceof ApiClientError && error.status === 0
          ? error.message
          : 'The collection workspace is temporarily unavailable. Please try again.';
      return (
        <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-8 text-center">
          <p className="text-sm font-bold text-[#991B1B]">
            {message}
            {error instanceof ApiClientError && error.correlationId && (
              <span className="block text-xs">Request ID {error.correlationId}</span>
            )}
          </p>
          <button
            type="button"
            disabled={retrying}
            onClick={() => void qc.refetchQueries({
              type: 'active',
              predicate: query => query.queryKey[1] === basePrefix && query.state.status === 'error',
            }, { cancelRefetch: false })}
            className="mt-3 rounded-xl bg-[#101828] px-4 py-2 text-xs font-extrabold text-[#FDEC00]"
          >
            {retrying ? 'Reconnecting…' : 'Retry Connection'}
          </button>
        </div>
      );
    }

    switch (activeSection) {
      case 'dashboard':
        return (
          <AgentDashboardView
            dashboard={dashboardQ.data}
            offers={requiresOffers?offersQ.data??[]:[]}
            assignments={assignmentsQ.data ?? []}
            socketConnected={socket.connected}
            onAcceptOffer={(id) => acceptOfferMut.mutate(id)}
            onSkipOffer={(id) => skipOfferMut.mutate(id)}
            onDeclineOffer={(id, reason) => declineOfferMut.mutate({ id, reason })}
            isAccepting={acceptOfferMut.isPending}
            onNavigateSection={navigateSection}
            onOpenAssignment={(id) => navigate(`${basePrefix}/assignments/${id}`)}
          />
        );

      case 'assignments':
        if (selectedAssignment) {
          return (
            <AssignmentExecutionView
              assignment={selectedAssignment}
              agentLocation={gps.location}
              onRefreshLocation={gps.refreshNow}
              onBack={() => navigateSection('assignments')}
              onUpdateStatus={(payload) =>
                runAction(
                  async () => {
                    const result = await agentPortalService.updateStatus(selectedAssignment._id, payload);
                    if (result.pickupOtpSent === false) {
                      invalidateCore();
                      throw new Error('Arrival recorded. SMS could not be sent. Retry with Send Pickup OTP.');
                    }
                  },
                  `Status updated to ${payload.nextStatus.replace(/_/g, ' ')}`,
                )
              }
              onVerifyPin={(pin) =>
                runAction(
                  () => agentPortalService.verifyPin(selectedAssignment._id, pin),
                  'Customer collection PIN verified!',
                )
              }
              onPickupOtpVerified={invalidateCore}
              onCollectPayment={(payload) =>
                runAction(
                  () => agentPortalService.collectPayment(selectedAssignment._id, payload),
                  'Doorstep payment recorded as PAID.',
                )
              }
              onCollectSample={(payload) =>
                runAction(
                  () => agentPortalService.collectSample(selectedAssignment._id, payload),
                  payload.startTransit
                    ? 'Specimen sealed and transit to laboratory started.'
                    : 'Specimen collection recorded.',
                )
              }
              onGoToHandover={() => navigateSection('handover')}
              busy={busyAction}
            />
          );
        }
        return (
          <PatientQueueView
            assignments={assignmentsQ.data ?? []}
            onOpenAssignment={(id) => navigate(`${basePrefix}/assignments/${id}`)}
            onNavigateRegisterOrder={() => navigateSection('register-order')}
            onNavigateSection={navigateSection}
          />
        );

      case 'routes':
        return (
          <AgentRoutePlannerView
            assignments={assignmentsQ.data ?? []}
            availability={availability}
            agentLocation={gps.location}
            isTracking={gps.isTracking}
            hasPermission={gps.hasPermission}
            gpsError={gps.error}
            lastHeartbeatSuccess={heartbeat.lastHeartbeatSuccess}
            lastHeartbeatAt={heartbeat.lastHeartbeatAt}
            heartbeatFailures={heartbeat.heartbeatFailures}
            onRefreshLocation={gps.refreshNow}
            onOpenAssignment={(id) => navigate(`${basePrefix}/assignments/${id}`)}
          />
        );

      case 'register-order':
        return (
          <RegisterBookOrderView
            onOrderCreated={invalidateCore}
            onGoToQueue={() => navigateSection('assignments')}
          />
        );

      case 'samples':
        return <SampleCustodyView samples={samplesQ.data ?? []} />;

      case 'handover':
        return (
          <LabHandoverView
            onOtpChanged={() => void assignmentsQ.refetch()}
            assignments={assignmentsQ.data ?? []}
            busy={busyAction}
            onSubmitHandover={(id, payload) =>
              runAction(
                () => agentPortalService.submitLabHandover(id, payload),
                'Chain-of-Custody handover submitted to laboratory!',
              )
            }
          />
        );

      case 'earnings':
        return earningsQ.data ? (
          <AgentEarningsView
            earnings={earningsQ.data}
            profile={profileQ.data}
            onRefresh={invalidateCore}
          />
        ) : (
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center text-xs text-[#667085]">
            Loading wallet ledger...
          </div>
        );

      case 'awards':
        if (dashboardQ.data?.profile.showAwardsSection === false) {
          return (
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center">
              <p className="font-heading text-base font-extrabold text-[#101828]">
                Awards &amp; 3-Tier Milestones Not Available
              </p>
              <p className="mt-1 text-xs text-[#667085]">
                This section is currently hidden for your account by your administrator.
              </p>
              <button
                type="button"
                onClick={() => navigateSection('dashboard')}
                className="mt-4 rounded-xl bg-[#101828] px-4 py-2 text-xs font-bold text-[#FDEC00]"
              >
                Back to Dashboard
              </button>
            </div>
          );
        }
        return awardsQ.data ? (
          <AgentAwardsView
            awards={awardsQ.data}
            guides={docsQ.data?.guides ?? []}
            onNavigateSection={navigateSection}
          />
        ) : (
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center text-xs text-[#667085]">
            Loading 3-tier milestone progress...
          </div>
        );

      case 'documents':
        return docsQ.data ? (
          <SopDocumentsView
            documents={docsQ.data}
            autoOpenPrimarySop={new URLSearchParams(location.search).get('quickSop') === '1'}
          />
        ) : (
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center text-xs text-[#667085]">
            Loading clinical SOP manuals...
          </div>
        );

      case 'faq':
        return faqQ.data ? (
          <AgentFaqView
            faqData={faqQ.data}
            onNavigateSection={navigateSection}
            onOpenSupportModal={onOpenSupportModal}
          />
        ) : (
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center text-xs text-[#667085]">
            Loading field FAQs...
          </div>
        );

      case 'profile':
        return profileQ.data && serviceAreaQ.data ? (
          <AgentProfileView
            profile={profileQ.data}
            serviceArea={serviceAreaQ.data}
            onRefresh={() => {
              void qc.invalidateQueries({ queryKey: ['agent-profile'] });
              void qc.invalidateQueries({ queryKey: ['agent-service-area'] });
              void qc.invalidateQueries({ queryKey: ['agent-dashboard'] });
            }}
            onToggleAvailability={(next) => availabilityMut.mutate(next)}
          />
        ) : (
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center text-xs text-[#667085]">
            Loading profile &amp; territory PINs...
          </div>
        );

      case 'notifications':
        return (
          <AgentNotificationsView
            notifications={notificationsQ.data ?? []}
            onMarkRead={(id) =>
              void agentPortalService
                .markNotificationRead(id)
                .then(() => void qc.invalidateQueries({ queryKey: ['agent-notifications'] }))
            }
            onMarkAllRead={() =>
              void agentPortalService
                .markAllNotificationsRead()
                .then(() => void qc.invalidateQueries({ queryKey: ['agent-notifications'] }))
            }
            onNavigateSection={navigateSection}
          />
        );

      case 'support':
        return (
          <AgentSupportDeskView
            profile={profileQ.data}
            support={dashboardQ.data?.support}
            tickets={ticketsQ.data ?? []}
            onTicketCreated={() =>
              void qc.invalidateQueries({ queryKey: ['agent-support-tickets'] })
            }
          />
        );

      case 'history':
        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-heading text-xl font-extrabold text-[#101828]">
                  Collection History ({historyQ.data?.total ?? 0})
                </h2>
                <p className="text-xs text-[#667085]">
                  Completed doorstep visits, delivered samples, and closed assignments.
                </p>
              </div>
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Filter by booking # or patient..."
                className="w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs text-[#101828] sm:w-64"
              />
            </div>

            <div className="space-y-2.5">
              {historyQ.isError ? (
                <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-6 text-center text-xs">
                  <p className="font-bold text-[#991B1B]">Unable to load collection history.</p>
                  <button
                    type="button"
                    onClick={() => void historyQ.refetch()}
                    className="mt-2 rounded-lg bg-[#101828] px-3 py-1.5 font-bold text-[#FDEC00]"
                  >
                    Retry
                  </button>
                </div>
              ) : (historyQ.data?.items ?? []).length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center text-xs text-[#667085]">
                  No historical collections match this filter.
                </div>
              ) : (
                (historyQ.data?.items ?? []).map((item) => (
                  <div
                    key={item._id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-4 text-xs shadow-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[#101828]">
                          {item.bookingNumber}
                        </span>
                        <EnterpriseBadge
                          tone={
                            ['COLLECTION_FAILED', 'CANCELLED'].includes(item.status)
                              ? 'error'
                              : 'success'
                          }
                        >
                          {item.status.replace(/_/g, ' ')}
                        </EnterpriseBadge>
                      </div>
                      <p className="mt-1 font-bold text-[#101828]">{item.patientName}</p>
                      <p className="text-[#667085]">
                        {item.appointmentDate} • {item.laboratoryName}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-extrabold text-[#101828]">{formatInr(item.totalPaise)}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        );

      default:
        return (
          <AgentDashboardView
            dashboard={dashboardQ.data}
            offers={offersQ.data ?? []}
            assignments={assignmentsQ.data ?? []}
            socketConnected={socket.connected}
            onAcceptOffer={(id) => acceptOfferMut.mutate(id)}
            onSkipOffer={(id) => skipOfferMut.mutate(id)}
            onDeclineOffer={(id, reason) => declineOfferMut.mutate({ id, reason })}
            isAccepting={acceptOfferMut.isPending}
            onNavigateSection={navigateSection}
            onOpenAssignment={(id) => navigate(`${basePrefix}/assignments/${id}`)}
          />
        );
    }
  };

  return (
    <div className="pb-20 lg:pb-0">
      <Suspense fallback={<AgentSectionSkeleton />}>
        {renderSection()}
      </Suspense>

      <AgentSupportDeskModal
        open={Boolean(supportModalOpen)}
        onClose={() => onCloseSupportModal?.()}
        profile={profileQ.data}
        support={dashboardQ.data?.support}
        tickets={ticketsQ.data ?? []}
        onTicketCreated={() =>
          void qc.invalidateQueries({ queryKey: ['agent-support-tickets'] })
        }
      />

      <AgentFloatingSupport support={dashboardQ.data?.support} />

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Field Quick Navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[#E4E7EC] bg-white/95 px-1 py-1.5 backdrop-blur lg:hidden"
      >
        {(
          [
            ['dashboard', 'Home', LayoutDashboard],
            ['assignments', 'Queue', Truck],
            ['register-order', 'Book', PlusCircle],
            ['routes', 'Map', Route],
            ['earnings', 'Wallet', BadgeIndianRupee],
          ] as const
        ).map(([key, label, Icon]) => {
          const active = activeSection === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => navigateSection(key)}
              className={`flex flex-col items-center justify-center rounded-xl py-1 text-[10px] font-bold ${
                active ? 'text-[#0F766E]' : 'text-[#667085]'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-[#0F766E]' : 'text-[#667085]'}`} />
              <span className="mt-0.5">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
