import React, { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { Toaster, toast } from 'sonner';
import {
  CheckCircle2,
  ClipboardList,
  Home,
  IndianRupee,
  LogOut,
  MapPin,
  ShieldCheck,
  User,
} from 'lucide-react';
import { BrandLogo, Button } from '@pathline/shared-ui';
import { agentApi, type AgentAssignment } from './services/agentApi';
import { useAgentAuthStore } from './stores/agentAuthStore';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 20_000, retry: 1 } } });

const NEXT_STEP: Record<string, { next: string; label: string }> = {
  AGENT_ASSIGNED: { next: 'AGENT_EN_ROUTE', label: 'Start Trip' },
  AGENT_EN_ROUTE: { next: 'AGENT_ARRIVED', label: 'Mark Arrived' },
  AGENT_ARRIVED: { next: 'PATIENT_VERIFIED', label: 'Verify Patient Identity' },
  PATIENT_VERIFIED: { next: 'SAMPLE_COLLECTED', label: 'Confirm Sample Collection' },
  SAMPLE_COLLECTED: { next: 'SAMPLE_IN_TRANSIT', label: 'Start Lab Transit' },
  SAMPLE_IN_TRANSIT: { next: 'SAMPLE_RECEIVED', label: 'Confirm Lab Handover' },
};

function AgentLoginScreen() {
  const setSession = useAgentAuthStore((s) => s.setSession);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await agentApi.login(email, password);
      setSession(res.accessToken, res.agent);
      toast.success(`Welcome, ${res.agent.fullName}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F8FAFC] p-4">
      <div className="mx-auto w-full max-w-sm rounded-2xl border border-[#E4E7EC] bg-white p-6 shadow-sm">
        <BrandLogo brandName="Pathline" portalLabel="Collection Partner" />
        <h1 className="mt-5 text-xl font-extrabold text-[#101828]">Phlebotomist Field Sign In</h1>
        <p className="mt-1 text-xs text-[#667085]">
          Access assigned home sample collections, barcode custody, and payouts.
        </p>
        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5 text-xs">
          <input
            type="email"
            required
            placeholder="Partner Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm"
          />
          <input
            type="password"
            required
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm"
          />
          <Button
            type="submit"
            disabled={loading}
            className="w-full bg-[#FFCC00] hover:bg-[#F5B800] text-[#101828]"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>
      </div>
    </div>
  );
}

function AgentFieldApp() {
  const qc = useQueryClient();
  const { token, agent, logout } = useAgentAuthStore();
  const [tab, setTab] = useState<'home' | 'assignments' | 'earnings' | 'profile'>('home');
  const [online, setOnline] = useState(true);
  const [barcode, setBarcode] = useState('');
  const [areaForm, setAreaForm] = useState({
    requestedArea: '',
    requestedPincodes: '',
    reason: '',
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ['agent', 'assignments'],
    queryFn: () => agentApi.getAssignments(),
    enabled: Boolean(token),
  });

  const acceptMut = useMutation({
    mutationFn: (id: string) => agentApi.acceptAssignment(id),
    onSuccess: (b) => {
      toast.success(`Accepted ${b.bookingNumber}`);
      void qc.invalidateQueries({ queryKey: ['agent', 'assignments'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to accept'),
  });

  const stepMut = useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: string }) =>
      agentApi.updateStatus(id, nextStatus, barcode || undefined),
    onSuccess: (b) => {
      toast.success(`${b.bookingNumber} → ${b.status.replace(/_/g, ' ')}`);
      setBarcode('');
      void qc.invalidateQueries({ queryKey: ['agent', 'assignments'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Status update failed'),
  });

  if (!token || !agent) {
    return <AgentLoginScreen />;
  }

  const completed = assignments.filter((a) =>
    ['SAMPLE_RECEIVED', 'COMPLETED', 'REPORT_PUBLISHED'].includes(a.status),
  );
  const active = assignments.filter((a) => !completed.includes(a));

  const renderAssignmentCard = (a: AgentAssignment) => {
    const isOffer = a.status === 'AGENT_ASSIGNMENT_PENDING';
    const nextAction = NEXT_STEP[a.status];
    return (
      <div key={a._id} className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#A16207]">{a.bookingNumber}</span>
          <span className="rounded-full bg-[#FFF4C2] px-2.5 py-0.5 text-[11px] font-bold text-[#101828]">
            {a.status.replace(/_/g, ' ')}
          </span>
        </div>
        <div>
          <p className="text-sm font-bold text-[#101828]">{a.patientName}</p>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-[#667085]">
            <MapPin className="h-3.5 w-3.5 text-[#A16207]" />
            {a.addressSummary}
          </p>
          <p className="mt-1 text-xs text-[#344054]">
            {a.appointmentDate} • {a.appointmentSlot} • {a.laboratoryName}
          </p>
        </div>

        {a.status === 'PATIENT_VERIFIED' ? (
          <input
            type="text"
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
            placeholder="Scan or enter sample barcode (optional)"
            className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3 text-xs"
          />
        ) : null}

        {isOffer ? (
          <Button
            className="w-full bg-[#FFCC00] hover:bg-[#F5B800] text-[#101828]"
            disabled={acceptMut.isPending}
            onClick={() => acceptMut.mutate(a._id)}
          >
            Accept Assignment (₹{Math.round(a.payoutPaise / 100)})
          </Button>
        ) : nextAction ? (
          <Button
            className="w-full bg-[#101828] hover:bg-[#1F2937] text-white"
            disabled={stepMut.isPending}
            onClick={() => stepMut.mutate({ id: a._id, nextStatus: nextAction.next })}
          >
            {nextAction.label}
          </Button>
        ) : (
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
            <CheckCircle2 className="h-4 w-4" /> Handed over to laboratory
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-20">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#E4E7EC] bg-white px-4 py-3">
        <BrandLogo brandName="Pathline" portalLabel={agent.city} />
        <button
          type="button"
          onClick={() => setOnline((v) => !v)}
          className={`rounded-full px-3 py-1 text-xs font-bold ${
            online ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#F1F5F9] text-[#667085]'
          }`}
        >
          {online ? '● Online' : '○ Offline'}
        </button>
      </header>

      <main className="mx-auto max-w-md space-y-4 p-4">
        {tab === 'home' ? (
          <>
            <div className="rounded-2xl border border-[#FDE68A] bg-[#FFF9E5] p-4">
              <p className="text-xs font-bold uppercase text-[#A16207]">{agent.qualification}</p>
              <h1 className="mt-1 text-lg font-extrabold text-[#101828]">{agent.fullName}</h1>
              <p className="mt-1 text-xs text-[#344054]">
                Active queue: <strong>{active.length}</strong> • Completed:{' '}
                <strong>{completed.length}</strong>
              </p>
            </div>
            {active.slice(0, 2).map(renderAssignmentCard)}
          </>
        ) : null}

        {tab === 'assignments' ? (
          <div className="space-y-3">
            <h1 className="text-lg font-extrabold text-[#101828]">Assignments ({assignments.length})</h1>
            {assignments.map(renderAssignmentCard)}
          </div>
        ) : null}

        {tab === 'earnings' ? (
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 space-y-3">
            <h1 className="text-lg font-extrabold text-[#101828]">Collection Earnings</h1>
            <p className="text-2xl font-extrabold text-[#15803D]">
              ₹{completed.length * 80}
            </p>
            <p className="text-xs text-[#667085]">
              Based on {completed.length} completed sample handover(s) at ₹80 base payout.
            </p>
          </div>
        ) : null}

        {tab === 'profile' ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 text-xs space-y-1.5">
              <p className="text-base font-bold text-[#101828]">{agent.fullName}</p>
              <p>{agent.qualification} • Zone: {agent.zone}</p>
              <p className="flex items-center gap-1 text-[#15803D]">
                <ShieldCheck className="h-4 w-4" /> Medical reports are restricted from agent devices
              </p>
              <Button variant="outline" size="sm" className="mt-3" onClick={logout}>
                <LogOut className="mr-1.5 h-3.5 w-3.5" /> Logout
              </Button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await agentApi.submitAreaRequest({
                  currentArea: agent.zone,
                  requestedArea: areaForm.requestedArea,
                  requestedPincodes: areaForm.requestedPincodes.split(',').map((s) => s.trim()),
                  reason: areaForm.reason,
                });
                toast.success('Area change request sent to Regional Admin');
                setAreaForm({ requestedArea: '', requestedPincodes: '', reason: '' });
              }}
              className="rounded-2xl border border-[#E4E7EC] bg-white p-5 space-y-3 text-xs"
            >
              <h2 className="text-sm font-bold text-[#101828]">Request New Service Area / PIN</h2>
              <input
                required
                placeholder="Requested Locality (e.g. Bopal)"
                value={areaForm.requestedArea}
                onChange={(e) => setAreaForm((f) => ({ ...f, requestedArea: e.target.value }))}
                className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
              <input
                required
                placeholder="PIN Codes (e.g. 380058)"
                value={areaForm.requestedPincodes}
                onChange={(e) => setAreaForm((f) => ({ ...f, requestedPincodes: e.target.value }))}
                className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
              <input
                required
                placeholder="Reason"
                value={areaForm.reason}
                onChange={(e) => setAreaForm((f) => ({ ...f, reason: e.target.value }))}
                className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
              <Button type="submit" className="w-full bg-[#FFCC00] hover:bg-[#F5B800] text-[#101828]">
                Submit Area Request
              </Button>
            </form>
          </div>
        ) : null}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-20 grid grid-cols-4 border-t border-[#E4E7EC] bg-white py-1.5">
        {[
          { key: 'home', label: 'Home', icon: Home },
          { key: 'assignments', label: 'Assignments', icon: ClipboardList },
          { key: 'earnings', label: 'Earnings', icon: IndianRupee },
          { key: 'profile', label: 'Profile', icon: User },
        ].map((item) => {
          const Icon = item.icon;
          const isActive = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as typeof tab)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                isActive ? 'text-[#A16207]' : 'text-[#667085]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export function App() {
  useEffect(() => {
    const socketUrl = (import.meta.env.VITE_API_BASE_URL || 'https://pathlinebackend.vercel.app/api/v1').replace(
      /\/api\/v1\/?$/,
      '',
    );
    if (socketUrl.includes('.vercel.app')) return undefined;
    const socket = io(socketUrl, { withCredentials: true });
    socket.on('booking:updated', () => {
      void queryClient.invalidateQueries({ queryKey: ['agent', 'assignments'] });
    });
    return () => {
      socket.disconnect();
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <Toaster position="top-center" richColors />
      <AgentFieldApp />
    </QueryClientProvider>
  );
}
