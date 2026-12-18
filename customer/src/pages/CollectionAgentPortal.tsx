import React, { useMemo, useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  ArrowLeft,
  BadgeIndianRupee,
  Bell,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  Home,
  MapPin,
  Navigation,
  PackageCheck,
  Phone,
  Route,
  Search,
  Settings2,
  ShieldCheck,
  Truck,
  UserRound,
  Users,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { customerApiClient } from '../services/marketplaceService';
import { useAgentHeartbeat } from '../hooks/useAgentHeartbeat';
import { useBackgroundLocation } from '../hooks/useBackgroundLocation';

type AgentAssignment = {
  _id: string;
  bookingNumber: string;
  patientName: string;
  addressSummary: string;
  status: string;
  appointmentDate: string;
  appointmentSlot: string;
  city: string;
  pincode: string;
  laboratoryName: string;
  testsSummary: string[];
  payoutPaise?: number;
};

type AgentSample = {
  _id: string;
  sampleCode: string;
  bookingNumber: string;
  sampleType: string;
  laboratoryName: string;
  status: string;
  currentCustodyHolder: string;
  custodyEvents?: Array<{ eventType: string; actorName: string; timestamp: string }>;
};

const formatInr = (paise: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(
    paise / 100,
  );

const statusLabel = (status: string) => status.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

function StatusPill({ status }: { status: string }) {
  const success = ['COMPLETED', 'SAMPLE_COLLECTED', 'SAMPLE_RECEIVED', 'SAMPLE_ACCEPTED'].includes(status);
  const warning = ['AGENT_ASSIGNMENT_PENDING', 'AGENT_ASSIGNED', 'RESCHEDULED'].includes(status);
  const danger = ['CANCELLED', 'COLLECTION_FAILED', 'ASSIGNMENT_FAILED'].includes(status);
  return (
    <span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-bold ${
      success ? 'bg-[#ECFDF3] text-[#067647]' : warning ? 'bg-[#FFFAEB] text-[#B54708]' : danger ? 'bg-[#FEF3F2] text-[#B42318]' : 'bg-[#EFF8FF] text-[#175CD3]'
    }`}>
      {statusLabel(status)}
    </span>
  );
}

function AssignmentCard({ assignment, onOpen }: { assignment: AgentAssignment; onOpen: (id: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(assignment._id)}
      className="w-full rounded-2xl border border-[#E4E7EC] bg-white p-4 text-left shadow-[0_1px_2px_rgba(16,24,40,.04)] transition hover:border-[#FDE68A]"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-[#A16207]">#{assignment.bookingNumber}</p>
          <p className="mt-1 font-heading text-base font-bold text-[#101828]">{assignment.patientName}</p>
        </div>
        <StatusPill status={assignment.status} />
      </div>
      <div className="mt-3 grid grid-cols-1 gap-2 text-xs text-[#475467] sm:grid-cols-2">
        <span className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-[#2563EB]" />{assignment.appointmentDate} · {assignment.appointmentSlot}</span>
        <span className="flex items-center gap-2"><MapPin className="h-4 w-4 text-[#DC2626]" />{assignment.city} · {assignment.pincode}</span>
      </div>
      <p className="mt-3 text-xs text-[#667085]">{assignment.laboratoryName} · {(assignment.testsSummary ?? []).join(', ')}</p>
    </button>
  );
}

export function CollectionAgentPortal({ basePrefix }: { basePrefix: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const section = location.pathname.replace(/\/+$/, '').replace(new RegExp(`^${basePrefix}/?`), '') || 'dashboard';
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [offlineMode, setOfflineMode] = useState(!navigator.onLine);
  const [ticketForm, setTicketForm] = useState({ category: 'Patient unavailable', subject: '', description: '', bookingReference: '', priority: 'MEDIUM' as 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT' });

  const dashboardQ = useQuery({
    queryKey: ['agent', 'dashboard'],
    queryFn: () => customerApiClient.get<{
      profile: { id: string; name: string; city: string; state: string; zone: string; availability: 'ONLINE' | 'OFFLINE' | 'BUSY'; agentType: string; qualification: string; collectionAgentId?: string };
      summary: { todayAssigned: number; todayCompleted: number; pending: number; awaitingHandover: number; delayed: number };
      nextAssignment: AgentAssignment | null;
      synchronizedAt: string;
    }>('/agent/dashboard'),
    refetchInterval: 30_000,
  });

  // Agent heartbeat and background location management
  const dashboardProfile = dashboardQ.data?.profile;
  const onlineAvailability = dashboardProfile?.availability === 'ONLINE' ? 'ONLINE' as const : 'OFFLINE' as const;

  const [heartbeatLastSuccess, setHeartbeatLastSuccess] = useState(true);
  const [heartbeatFailures, setHeartbeatFailures] = useState(0);

  // Hooks must run unconditionally on every render; the dashboard profile
  // starts as undefined and populates after the query resolves.
  const collectionAgentId = dashboardProfile?.collectionAgentId ?? dashboardProfile?.id;

  const locationSource = useBackgroundLocation(
    collectionAgentId ?? '',
    onlineAvailability,
    () => {
      // Location updated - heartbeat hook will use this
    },
    (error) => {
      console.warn('Background location error:', error);
    }
  );

  const { lastHeartbeatSuccess: hookLastSuccess, heartbeatFailures: hookFailures } = useAgentHeartbeat(
    collectionAgentId ?? '',
    onlineAvailability,
    async (newAvailability) => {
      // Switch availability when heartbeat detects 3 consecutive failures
      await availabilityMutation.mutate(newAvailability);
    }
  );

  useEffect(() => {
    setHeartbeatLastSuccess(hookLastSuccess);
    setHeartbeatFailures(hookFailures);
  }, [hookLastSuccess, hookFailures]);

  // Background location feeds the heartbeat payload; stop the watcher when
  // the portal unmounts or the agent switches duty status.
  useEffect(() => {
    if (onlineAvailability !== 'ONLINE' || !collectionAgentId) return;
    return () => {
      locationSource.stopWatching();
    };
  }, [onlineAvailability, collectionAgentId, locationSource.stopWatching]);

  const assignmentsQ = useQuery({
    queryKey: ['agent', 'assignments'],
    queryFn: () => customerApiClient.get<AgentAssignment[]>('/agent/assignments'),
    refetchInterval: 30_000,
  });
  const samplesQ = useQuery({
    queryKey: ['agent', 'samples'],
    queryFn: () => customerApiClient.get<AgentSample[]>('/agent/samples'),
  });
  const earningsQ = useQuery({
    queryKey: ['agent', 'earnings'],
    queryFn: () => customerApiClient.get<{ integrationStatus: 'AVAILABLE' | 'UNAVAILABLE'; integrationReason: string; summary: { todayPaise: number | null; weekPaise: number | null; monthPaise: number | null; pendingPaise: number | null; paidPaise: number | null }; history: unknown[] }>('/agent/earnings'),
  });
  const profileQ = useQuery({
    queryKey: ['agent', 'profile'],
    queryFn: () => customerApiClient.get<{ agent: Record<string, unknown>; user: Record<string, unknown> }>('/agent/profile'),
  });
  const ticketsQ = useQuery({
    queryKey: ['agent', 'support'],
    queryFn: () => customerApiClient.get<Array<{ _id: string; ticketNumber: string; category: string; status: string; subject: string; createdAt: string }>>('/agent/support/tickets'),
  });
  const notificationsQ = useQuery({
    queryKey: ['agent', 'notifications'],
    queryFn: () => customerApiClient.get<{ items: Array<{ _id: string; title: string; message: string; isRead: boolean; createdAt: string }>; unreadCount: number }>('/notifications'),
    refetchInterval: 30_000,
  });

  const availabilityMutation = useMutation({
    mutationFn: (availability: 'ONLINE' | 'OFFLINE' | 'BUSY') =>
      customerApiClient.patch<{ availability: string }>('/agent/availability', { availability }),
    onSuccess: () => {
      toast.success('Duty status updated');
      void qc.invalidateQueries({ queryKey: ['agent', 'dashboard'] });
    },
  });
  const assignmentMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'accept' | 'decline'; reason?: string }) =>
      action === 'accept'
        ? customerApiClient.post(`/agent/assignments/${id}/accept`, {})
        : customerApiClient.post(`/agent/assignments/${id}/decline`, { reason: 'Reason provided by collection partner' }),
    onSuccess: () => {
      toast.success('Assignment updated');
      void qc.invalidateQueries({ queryKey: ['agent'] });
    },
  });
  const verifyPin = useMutation({
    mutationFn: ({id, pin}: { id: string; pin: string }) =>
      customerApiClient.post('/agent/assignments/' + id + '/verify-pin', { pin }),
    gcTime: 0,
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['agent'] }); },
    onError: (error) => toast.error(error.message),
    onSettled: (): void => { verifyPin.reset(); },
  });
  const statusMutation = useMutation({
    mutationFn: ({ id, nextStatus, barcode }: { id: string; nextStatus: string; barcode?: string }) =>
      customerApiClient.post(`/agent/assignments/${id}/status`, { nextStatus, barcode }),
    onSuccess: () => {
      toast.success('Collection status updated');
      void qc.invalidateQueries({ queryKey: ['agent'] });
    },
  });
  const ticketMutation = useMutation({
    mutationFn: () => customerApiClient.post('/agent/support/tickets', ticketForm),
    onSuccess: () => {
      toast.success('Support ticket submitted');
      setTicketForm({ category: 'Patient unavailable', subject: '', description: '', bookingReference: '', priority: 'MEDIUM' });
      void qc.invalidateQueries({ queryKey: ['agent', 'support'] });
    },
  });

  const assignments = assignmentsQ.data ?? [];
  const filteredAssignments = useMemo(() => {
    const term = search.trim().toLowerCase();
    return assignments.filter((assignment) => {
      const statusMatch =
        filter === 'ALL' ||
        (filter === 'NEW' && assignment.status === 'AGENT_ASSIGNMENT_PENDING') ||
        (filter === 'ACCEPTED' && ['AGENT_ASSIGNED', 'AGENT_EN_ROUTE', 'AGENT_ARRIVED', 'PATIENT_VERIFIED'].includes(assignment.status)) ||
        (filter === 'COMPLETED' && ['SAMPLE_COLLECTED', 'SAMPLE_IN_TRANSIT', 'SAMPLE_RECEIVED', 'COMPLETED'].includes(assignment.status));
      const termMatch = !term || assignment.bookingNumber.toLowerCase().includes(term) || assignment.patientName.toLowerCase().includes(term);
      return statusMatch && termMatch;
    });
  }, [assignments, filter, search]);

  const detailId = section.startsWith('assignments/') ? section.split('/')[1] : null;
  const selectedAssignment = detailId ? assignments.find((item) => item._id === detailId) : null;

  const go = (key: string) => navigate(`${basePrefix}/${key}`);

  const Loading = () => (
    <div className="space-y-3" aria-label="Loading">
      {[1, 2, 3].map((n) => <div key={n} className="h-24 animate-pulse rounded-2xl bg-[#EEF2F6]" />)}
    </div>
  );

  const dashboard = dashboardQ.data;
  const profile = dashboard?.profile;

  return (
    <div className="pb-24 md:pb-4">
      {offlineMode ? (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#FEDF89] bg-[#FFFAEB] px-3 py-2 text-xs font-semibold text-[#B54708]">
          <WifiOff className="h-4 w-4" /> Offline - changes will not be sent until the connection is restored.
        </div>
      ) : null}

      {(section === 'dashboard' || section === '') ? (
        dashboardQ.isLoading ? <Loading /> : (
          <div className="space-y-5">
            <div className="flex flex-col gap-4 rounded-2xl border border-[#E4E7EC] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FFCC00] text-sm font-extrabold text-[#101828]">
                  {(profile?.name ?? 'Agent').split(' ').map((part) => part[0]).join('').slice(0, 2)}
                </div>
                <div>
                  <p className="text-lg font-bold text-[#101828]">{profile?.name ?? 'Collection Agent'}</p>
                  <p className="text-xs text-[#667085]">{profile?.id} · {profile?.city}{profile?.zone ? ` · ${profile.zone}` : ''}</p>
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-[#667085]"><Clock3 className="h-3 w-3" /> Synced {dashboard ? new Date(dashboard.synchronizedAt).toLocaleTimeString('en-IN') : '--'}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => availabilityMutation.mutate(profile?.availability === 'ONLINE' ? 'OFFLINE' : 'ONLINE')}
                disabled={availabilityMutation.isPending}
                className={`min-h-11 rounded-xl px-4 text-xs font-bold ${profile?.availability === 'ONLINE' ? 'bg-[#ECFDF3] text-[#067647]' : 'border border-[#E4E7EC] bg-white text-[#475467]'}`}
              >
                <span className={`mr-2 inline-block h-2 w-2 rounded-full ${profile?.availability === 'ONLINE' ? 'bg-[#12B76A]' : 'bg-[#98A2B3]'}`} />
                {profile?.availability === 'ONLINE' ? 'On Duty' : 'Off Duty'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { label: "Today's visits", value: dashboard?.summary.todayAssigned ?? 0, icon: CalendarDays, tone: 'text-[#2563EB]', key: 'assignments' },
                { label: 'Completed', value: dashboard?.summary.todayCompleted ?? 0, icon: CheckCircle2, tone: 'text-[#16A34A]', key: 'history' },
                { label: 'Pending', value: dashboard?.summary.pending ?? 0, icon: Clock3, tone: 'text-[#D97706]', key: 'assignments' },
                { label: 'Awaiting handover', value: dashboard?.summary.awaitingHandover ?? 0, icon: PackageCheck, tone: 'text-[#7C3AED]', key: 'handover' },
              ].map((item) => (
                <button key={item.label} type="button" onClick={() => go(item.key)} className="min-h-28 rounded-2xl border border-[#E4E7EC] bg-white p-3 text-left sm:p-4">
                  <item.icon className={`h-5 w-5 ${item.tone}`} />
                  <p className="mt-3 text-2xl font-extrabold text-[#101828]">{item.value}</p>
                  <p className="mt-1 text-xs font-semibold text-[#667085]">{item.label}</p>
                </button>
              ))}
            </div>

            {dashboard?.nextAssignment ? (
              <section className="rounded-2xl border border-[#FDE68A] bg-[#FFFDF5] p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-[#A16207]">Next collection</p>
                    <h2 className="mt-1 text-lg font-bold text-[#101828]">#{dashboard.nextAssignment.bookingNumber}</h2>
                  </div>
                  <StatusPill status={dashboard.nextAssignment.status} />
                </div>
                <p className="mt-3 font-semibold text-[#344054]">{dashboard.nextAssignment.patientName}</p>
                <div className="mt-2 grid gap-2 text-sm text-[#475467] sm:grid-cols-2">
                  <span className="flex items-center gap-2"><CalendarDays className="h-4 w-4" />{dashboard.nextAssignment.appointmentDate} · {dashboard.nextAssignment.appointmentSlot}</span>
                  <span className="flex items-center gap-2"><MapPin className="h-4 w-4" />{dashboard.nextAssignment.addressSummary}</span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {dashboard.nextAssignment.status === 'AGENT_ASSIGNMENT_PENDING' ? (
                    <button type="button" onClick={() => assignmentMutation.mutate({ id: dashboard.nextAssignment!._id, action: 'accept' })} className="min-h-11 rounded-xl bg-[#FFCC00] px-4 text-xs font-bold text-[#101828]">Accept assignment</button>
                  ) : null}
                  {['AGENT_ASSIGNED', 'AGENT_EN_ROUTE', 'AGENT_ARRIVED', 'PATIENT_VERIFIED'].includes(dashboard.nextAssignment.status) ? (
                    <button type="button" onClick={() => go(`assignments/${dashboard.nextAssignment!._id}`)} className="min-h-11 rounded-xl border border-[#E4E7EC] bg-white px-4 text-xs font-bold text-[#101828]">View details</button>
                  ) : null}
                  {dashboard.nextAssignment.addressSummary ? (
                    <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(dashboard.nextAssignment.addressSummary)}`} target="_blank" rel="noreferrer" className="min-h-11 inline-flex items-center gap-2 rounded-xl border border-[#E4E7EC] bg-white px-4 text-xs font-bold text-[#101828]"><Navigation className="h-4 w-4" />Navigate</a>
                  ) : null}
                </div>
              </section>
            ) : (
              <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center text-sm text-[#667085]">No actionable collection is scheduled.</div>
            )}
          </div>
        )
      ) : null}

      {section.startsWith('assignments') ? (
        <div className="space-y-4">
          {detailId ? (
            selectedAssignment ? (
              <div className="space-y-4">
                <button type="button" onClick={() => go('assignments')} className="flex min-h-11 items-center gap-2 text-sm font-bold text-[#475467]"><ArrowLeft className="h-4 w-4" />All assignments</button>
                <section className="rounded-2xl border border-[#E4E7EC] bg-white p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div><p className="text-xs font-bold text-[#A16207]">#{selectedAssignment.bookingNumber}</p><h1 className="mt-1 text-xl font-bold text-[#101828]">{selectedAssignment.patientName}</h1></div>
                    <StatusPill status={selectedAssignment.status} />
                  </div>
                  <div className="mt-4 grid gap-3 text-sm text-[#475467] sm:grid-cols-2">
                    <p><strong>Schedule:</strong> {selectedAssignment.appointmentDate} · {selectedAssignment.appointmentSlot}</p>
                    <p><strong>Laboratory:</strong> {selectedAssignment.laboratoryName}</p>
                    <p><strong>Address:</strong> {selectedAssignment.addressSummary}</p>
                    <p><strong>Tests:</strong> {(selectedAssignment.testsSummary ?? []).join(', ')}</p>
                  </div>
                  <div className="mt-5 border-t border-[#F2F4F7] pt-4">
                    <p className="mb-3 text-xs font-bold uppercase tracking-wide text-[#667085]">Collection workflow</p>
                    <div className="flex gap-1 overflow-x-auto">{['AGENT_ASSIGNED','AGENT_EN_ROUTE','AGENT_ARRIVED','PATIENT_VERIFIED','SAMPLE_COLLECTED','SAMPLE_IN_TRANSIT'].map((s, index) => (
                      <div key={s} className="min-w-24 flex-1 text-center"><div className="mx-auto h-2 rounded-full bg-[#E4E7EC]" /><p className="mt-2 text-[10px] text-[#667085]">{index + 1}. {statusLabel(s)}</p></div>
                    ))}</div>
                  </div>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {selectedAssignment.status === 'AGENT_ASSIGNED' ? <button type="button" onClick={() => statusMutation.mutate({ id: selectedAssignment._id, nextStatus: 'AGENT_EN_ROUTE' })} className="min-h-11 rounded-xl bg-[#2563EB] px-4 text-xs font-bold text-white">Start journey</button> : null}
                    {selectedAssignment.status === 'AGENT_EN_ROUTE' ? <button type="button" onClick={() => statusMutation.mutate({ id: selectedAssignment._id, nextStatus: 'AGENT_ARRIVED' })} className="min-h-11 rounded-xl bg-[#2563EB] px-4 text-xs font-bold text-white">Mark arrived</button> : null}
                    {selectedAssignment.status === 'AGENT_ARRIVED' && (
                      <form onSubmit={event => {
                        event.preventDefault();
                        verifyPin.mutate({id: selectedAssignment._id, pin: String(new FormData(event.currentTarget).get('pin'))});
                        event.currentTarget.reset();
                      }}>
                        <input name="pin" type="password" autoComplete="off" required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} aria-label="Collection PIN" placeholder="Collection PIN" className="rounded-xl border p-2"/>
                        <button disabled={verifyPin.isPending} className="min-h-11 rounded-xl bg-[#2563EB] px-4 text-xs font-bold text-white">Verify patient</button>
                      </form>
                    )}
                    {selectedAssignment.status === 'PATIENT_VERIFIED' ? <button type="button" onClick={() => statusMutation.mutate({ id: selectedAssignment._id, nextStatus: 'SAMPLE_COLLECTED', barcode: `SMP-${Date.now().toString().slice(-8)}` })} className="min-h-11 rounded-xl bg-[#FFCC00] px-4 text-xs font-bold text-[#101828]">Complete collection</button> : null}
                    {selectedAssignment.status === 'SAMPLE_COLLECTED' ? <button type="button" onClick={() => statusMutation.mutate({ id: selectedAssignment._id, nextStatus: 'SAMPLE_IN_TRANSIT' })} className="min-h-11 rounded-xl bg-[#2563EB] px-4 text-xs font-bold text-white">Start handover</button> : null}
                    {selectedAssignment.status === 'SAMPLE_IN_TRANSIT' && <span>Awaiting laboratory receipt</span>}
                  </div>
                </section>
              </div>
            ) : <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center text-sm">Assignment not found or not authorized.</div>
          ) : (
            <>
              <div className="flex flex-col gap-3 sm:flex-row">
                <label className="relative flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-[#98A2B3]" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search booking or patient" className="h-10 w-full rounded-xl border border-[#E4E7EC] pl-9 pr-3 text-sm" /></label>
                <select value={filter} onChange={(e) => setFilter(e.target.value)} className="h-10 rounded-xl border border-[#E4E7EC] px-3 text-xs font-semibold"><option value="ALL">All assignments</option><option value="NEW">New</option><option value="ACCEPTED">Accepted</option><option value="COMPLETED">Completed</option></select>
              </div>
              {assignmentsQ.isLoading ? <Loading /> : <div className="grid gap-3 lg:grid-cols-2">{filteredAssignments.map((item) => <AssignmentCard key={item._id} assignment={item} onOpen={(id) => go(`assignments/${id}`)} />)}{filteredAssignments.length === 0 ? <div className="col-span-full rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center text-sm text-[#667085]">No assignments match this view.</div> : null}</div>}
            </>
          )}
        </div>
      ) : null}

      {section === 'samples' ? (
        <div className="space-y-3">
          <h1 className="text-xl font-bold text-[#101828]">Sample tracking</h1>
          {samplesQ.isLoading ? <Loading /> : (samplesQ.data ?? []).map((sample) => (
            <button key={sample._id} type="button" onClick={() => go('handover')} className="w-full rounded-2xl border border-[#E4E7EC] bg-white p-4 text-left">
              <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold text-[#2563EB]">{sample.sampleCode}</p><p className="mt-1 font-bold text-[#101828]">{sample.sampleType}</p></div><StatusPill status={sample.status} /></div>
              <p className="mt-3 text-xs text-[#667085]">Booking #{sample.bookingNumber} · {sample.laboratoryName} · Holder: {sample.currentCustodyHolder}</p>
            </button>
          ))}
          {(samplesQ.data ?? []).length === 0 ? <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center text-sm text-[#667085]">No samples are registered.</div> : null}
        </div>
      ) : null}

      {section === 'handover' ? (
        <div className="space-y-4">
          <h1 className="text-xl font-bold text-[#101828]">Laboratory handover</h1>
          {(samplesQ.data ?? []).filter((sample) => ['COLLECTED','IN_TRANSIT'].includes(sample.status)).length === 0 ? (
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center text-sm text-[#667085]">No samples are currently awaiting handover.</div>
          ) : (
            <div className="grid gap-3">
              {(samplesQ.data ?? []).filter((sample) => ['COLLECTED','IN_TRANSIT'].includes(sample.status)).map((sample) => (
                <div key={sample._id} className="rounded-2xl border border-[#E4E7EC] bg-white p-4"><div className="flex items-center justify-between"><div><p className="font-bold">{sample.sampleCode}</p><p className="text-xs text-[#667085]">{sample.laboratoryName}</p></div><StatusPill status={sample.status} /></div></div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {section === 'earnings' ? (
        <div className="space-y-4">
          <h1 className="text-xl font-bold text-[#101828]">My earnings</h1>
          {earningsQ.isLoading ? <Loading /> : earningsQ.data?.integrationStatus === 'UNAVAILABLE' ? (
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center">
              <BadgeIndianRupee className="mx-auto h-8 w-8 text-[#98A2B3]" />
              <p className="mt-3 font-bold text-[#101828]">Earnings integration unavailable</p>
              <p className="mt-1 text-sm text-[#667085]">{earningsQ.data.integrationReason}</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[
                  ['Today', earningsQ.data?.summary.todayPaise ?? 0],
                  ['This week', earningsQ.data?.summary.weekPaise ?? 0],
                  ['This month', earningsQ.data?.summary.monthPaise ?? 0],
                  ['Pending settlement', earningsQ.data?.summary.pendingPaise ?? 0],
                ].map(([label, amount]) => <div key={String(label)} className="rounded-2xl border border-[#E4E7EC] bg-white p-4"><CircleDollarSign className="h-5 w-5 text-[#7C3AED]" /><p className="mt-3 text-xl font-bold text-[#101828]">{formatInr(Number(amount))}</p><p className="mt-1 text-xs text-[#667085]">{label}</p></div>)}
              </div>
              <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4"><p className="text-sm font-bold text-[#101828]">Settlement ledger</p><p className="mt-2 text-xs text-[#667085]">{(earningsQ.data?.history ?? []).length ? 'Verified backend records are shown below.' : 'No approved earnings records are available.'}</p></div>
            </>
          )}
        </div>
      ) : null}

      {section === 'performance' ? (
        <div className="space-y-4">
          <h1 className="text-xl font-bold text-[#101828]">Performance</h1>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[['Assigned', assignments.length], ['Completed', assignments.filter((a) => ['SAMPLE_COLLECTED','SAMPLE_RECEIVED','COMPLETED'].includes(a.status)).length], ['Samples', (samplesQ.data ?? []).length], ['Handover pending', (samplesQ.data ?? []).filter((s) => ['COLLECTED','IN_TRANSIT'].includes(s.status)).length]].map(([label,value]) => <div key={String(label)} className="rounded-2xl border border-[#E4E7EC] bg-white p-4"><Activity className="h-5 w-5 text-[#2563EB]" /><p className="mt-3 text-2xl font-bold">{String(value)}</p><p className="mt-1 text-xs text-[#667085]">{String(label)}</p></div>)}
          </div>
        </div>
      ) : null}

      {section === 'history' ? (
        <div className="space-y-3">
          <h1 className="text-xl font-bold text-[#101828]">Collection history</h1>
          {assignments.filter((a) => ['SAMPLE_COLLECTED','SAMPLE_IN_TRANSIT','SAMPLE_RECEIVED','SAMPLE_ACCEPTED','COMPLETED','CANCELLED','COLLECTION_FAILED'].includes(a.status)).map((item) => <AssignmentCard key={item._id} assignment={item} onOpen={(id) => go(`assignments/${id}`)} />)}
        </div>
      ) : null}

      {section === 'routes' ? (
        <div className="space-y-4">
          <h1 className="text-xl font-bold text-[#101828]">Today's route</h1>
          {assignments.filter((a) => a.appointmentDate).sort((a,b) => a.appointmentSlot.localeCompare(b.appointmentSlot)).map((item) => (
            <div key={item._id} className="rounded-2xl border border-[#E4E7EC] bg-white p-4"><div className="flex items-start justify-between gap-3"><div><p className="font-bold">#{item.bookingNumber}</p><p className="mt-1 text-xs text-[#667085]">{item.appointmentSlot} · {item.addressSummary}</p></div><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.addressSummary)}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#E4E7EC] px-3 text-xs font-bold"><Navigation className="h-4 w-4" />Navigate</a></div></div>
          ))}
        </div>
      ) : null}

      {section === 'profile' ? (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
          <div className="flex items-center gap-3"><div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#FFCC00]"><UserRound className="h-6 w-6" /></div><div><h1 className="text-xl font-bold">{profile?.name}</h1><p className="text-xs text-[#667085]">Partner ID {profile?.id}</p></div></div>
          {profileQ.isLoading ? <div className="mt-4"><Loading /></div> : <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2"><p><strong>City:</strong> {profile?.city}</p><p><strong>State:</strong> {profile?.state}</p><p><strong>Role:</strong> {profile?.agentType}</p><p><strong>Qualification:</strong> {profile?.qualification || 'Not provided'}</p><p><strong>Duty:</strong> {profile?.availability}</p></div>}
        </div>
      ) : null}

      {section === 'notifications' ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between"><h1 className="text-xl font-bold text-[#101828]">Notifications</h1><button type="button" onClick={() => { void customerApiClient.patch('/notifications/read-all').then(() => void qc.invalidateQueries({ queryKey:['agent','notifications'] })); }} className="min-h-11 text-xs font-bold text-[#2563EB]">Mark all read</button></div>
          {(notificationsQ.data?.items ?? []).map((item) => (
            <button key={item._id} type="button" onClick={() => { if (!item.isRead) void customerApiClient.patch(`/notifications/${item._id}/read`).then(() => void qc.invalidateQueries({ queryKey:['agent','notifications'] })); }} className={`w-full rounded-2xl border p-4 text-left ${item.isRead ? 'border-[#E4E7EC] bg-white' : 'border-[#B2DDFF] bg-[#F5FAFF]'}`}>
              <div className="flex items-start justify-between gap-3"><p className="font-bold text-[#101828]">{item.title}</p>{!item.isRead ? <span className="h-2 w-2 rounded-full bg-[#2563EB]" /> : null}</div>
              <p className="mt-1 text-xs text-[#667085]">{item.message}</p>
              <p className="mt-2 text-[10px] text-[#98A2B3]">{new Date(item.createdAt).toLocaleString('en-IN')}</p>
            </button>
          ))}
          {(notificationsQ.data?.items ?? []).length === 0 ? <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center text-sm text-[#667085]">No notifications.</div> : null}
        </div>
      ) : null}

      {section === 'support' ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <form onSubmit={(e) => { e.preventDefault(); ticketMutation.mutate(); }} className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
            <h1 className="text-xl font-bold">Report an issue</h1>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold">Category<select value={ticketForm.category} onChange={(e) => setTicketForm({...ticketForm, category:e.target.value})} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3"><option>Patient unavailable</option><option>Incorrect address</option><option>Verification issue</option><option>Equipment shortage</option><option>Collection failure</option><option>Damaged sample</option><option>Transportation delay</option><option>Handover issue</option><option>Payment discrepancy</option><option>Technical issue</option><option>Personal safety concern</option></select></label>
              <label className="text-xs font-semibold">Booking reference<input value={ticketForm.bookingReference} onChange={(e) => setTicketForm({...ticketForm, bookingReference:e.target.value})} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3" /></label>
              <label className="text-xs font-semibold sm:col-span-2">Subject<input required value={ticketForm.subject} onChange={(e) => setTicketForm({...ticketForm, subject:e.target.value})} className="mt-1 h-11 w-full rounded-xl border border-[#E4E7EC] px-3" /></label>
              <label className="text-xs font-semibold sm:col-span-2">Details<textarea required minLength={10} value={ticketForm.description} onChange={(e) => setTicketForm({...ticketForm, description:e.target.value})} className="mt-1 min-h-28 w-full rounded-xl border border-[#E4E7EC] p-3" /></label>
            </div>
            <button type="submit" disabled={ticketMutation.isPending} className="mt-4 min-h-11 rounded-xl bg-[#FFCC00] px-5 text-xs font-bold text-[#101828]">Submit ticket</button>
          </form>
          <aside className="rounded-2xl border border-[#E4E7EC] bg-white p-4"><h2 className="font-bold">Recent tickets</h2><div className="mt-3 space-y-2">{(ticketsQ.data ?? []).map((ticket) => <div key={ticket._id} className="rounded-xl border border-[#F2F4F7] p-3"><p className="text-xs font-bold text-[#2563EB]">{ticket.ticketNumber}</p><p className="mt-1 text-xs font-semibold">{ticket.subject}</p><StatusPill status={ticket.status} /></div>)}</div></aside>
        </div>
      ) : null}

      <nav className="fixed bottom-0 left-0 right-0 z-40 grid h-[calc(64px+env(safe-area-inset-bottom))] grid-cols-5 border-t border-[#E4E7EC] bg-white px-1 pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Collection agent navigation">
        {[
          { key:'dashboard', label:'Home', icon:Home },
          { key:'assignments', label:'Assignments', icon:Truck },
          { key:'samples', label:'Samples', icon:PackageCheck },
          { key:'earnings', label:'Earnings', icon:BadgeIndianRupee },
          { key:'profile', label:'More', icon:Settings2 },
        ].map((item) => {
          const active = section === item.key || (item.key === 'assignments' && section.startsWith('assignments'));
          const Icon = item.icon;
          return <button key={item.key} type="button" onClick={() => go(item.key)} className={`flex min-h-[64px] flex-col items-center justify-center gap-1 text-[10px] font-bold ${active ? 'text-[#946200]' : 'text-[#667085]'}`}><Icon className="h-5 w-5" /><span>{item.label}</span></button>;
        })}
      </nav>
    </div>
  );
}
