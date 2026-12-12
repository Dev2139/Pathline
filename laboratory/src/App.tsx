import React, { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { Toaster, toast } from 'sonner';
import {
  CalendarCheck,
  CreditCard,
  FileText,
  FlaskConical,
  LayoutDashboard,
  TestTube,
} from 'lucide-react';
import { Button, EnterpriseBadge, EnterpriseShell, KpiCard, type NavGroup } from '@pathline/shared-ui';
import { labApi } from './services/labApi';
import { useLabAuthStore } from './stores/labAuthStore';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 20_000, retry: 1 } } });

const LAB_NAV: NavGroup[] = [
  {
    label: 'LABORATORY OPS',
    items: [
      { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { key: 'bookings', label: 'Incoming Bookings', icon: CalendarCheck },
      { key: 'samples', label: 'Sample Receipt & QC', icon: TestTube },
      { key: 'reports', label: 'Report Management', icon: FileText },
      { key: 'catalogue', label: 'Tests & Packages', icon: FlaskConical },
      { key: 'settlements', label: 'Settlements', icon: CreditCard },
    ],
  },
];

function LabLoginScreen() {
  const setSession = useLabAuthStore((s) => s.setSession);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await labApi.login(email, password);
      setSession(res.accessToken, res.staff);
      toast.success(`Signed in to ${res.staff.laboratoryName}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
      <div className="w-full max-w-md rounded-2xl border border-[#E4E7EC] bg-white p-8 shadow-sm">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFCC00] font-extrabold text-[#101828]">
            +
          </span>
          <div>
            <p className="font-bold text-[#101828]">Pathline Diagnostics</p>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A16207]">
              Partner Laboratory Portal
            </p>
          </div>
        </div>
        <h1 className="mt-5 text-2xl font-extrabold text-[#101828]">Laboratory Sign In</h1>
        <form onSubmit={handleSubmit} className="mt-5 space-y-4 text-xs">
          <input
            type="email"
            required
            placeholder="Laboratory Staff Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11 w-full rounded-xl border border-[#E4E7EC] px-3.5 text-sm"
          />
          <input
            type="password"
            required
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-11 w-full rounded-xl border border-[#E4E7EC] px-3.5 text-sm"
          />
          <Button
            type="submit"
            disabled={loading}
            className="w-full bg-[#FFCC00] hover:bg-[#F5B800] text-[#101828]"
          >
            {loading ? 'Signing in...' : 'Sign In to Laboratory'}
          </Button>
        </form>
      </div>
    </div>
  );
}

function LabPortalWorkspace() {
  const qc = useQueryClient();
  const { token, staff, logout } = useLabAuthStore();
  const [activeKey, setActiveKey] = useState('dashboard');

  const { data: dash } = useQuery({
    queryKey: ['lab', 'dashboard'],
    queryFn: labApi.getDashboard,
    enabled: Boolean(token),
  });
  const { data: bookings = [] } = useQuery({
    queryKey: ['lab', 'bookings'],
    queryFn: labApi.getBookings,
    enabled: Boolean(token) && activeKey === 'bookings',
  });
  const { data: samples = [] } = useQuery({
    queryKey: ['lab', 'samples'],
    queryFn: labApi.getSamples,
    enabled: Boolean(token) && activeKey === 'samples',
  });
  const { data: reports = [] } = useQuery({
    queryKey: ['lab', 'reports'],
    queryFn: labApi.getReports,
    enabled: Boolean(token) && activeKey === 'reports',
  });
  const { data: catalogue } = useQuery({
    queryKey: ['lab', 'catalogue'],
    queryFn: labApi.getCatalogue,
    enabled: Boolean(token) && activeKey === 'catalogue',
  });
  const { data: settlements = [] } = useQuery({
    queryKey: ['lab', 'settlements'],
    queryFn: labApi.getSettlements,
    enabled: Boolean(token) && activeKey === 'settlements',
  });

  const sampleMut = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'RECEIVE' | 'ACCEPT' | 'REJECT' }) =>
      labApi.sampleAction(id, action),
    onSuccess: () => {
      toast.success('Sample custody updated');
      void qc.invalidateQueries({ queryKey: ['lab'] });
    },
  });

  const publishMut = useMutation({
    mutationFn: (id: string) => labApi.publishReport(id),
    onSuccess: () => {
      toast.success('Verified report published to customer locker');
      void qc.invalidateQueries({ queryKey: ['lab'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Publication failed'),
  });

  if (!token || !staff) {
    return <LabLoginScreen />;
  }

  return (
    <EnterpriseShell
      portalTitle="LABORATORY PORTAL"
      userName={staff.fullName}
      userRole={`${staff.role} • ${staff.laboratoryName}`}
      navGroups={LAB_NAV}
      activeKey={activeKey}
      onSelectNav={setActiveKey}
      onLogout={logout}
    >
      {activeKey === 'dashboard' && dash ? (
        <div className="space-y-6">
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#101828]">
              {dash.laboratoryName}
            </h1>
            <p className="text-sm text-[#667085]">
              Tenant-isolated incoming bookings, sample receipt, and clinical report verification.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <KpiCard label="Incoming Bookings" value={dash.kpis.incomingBookings} icon={CalendarCheck} tone="yellow" />
            <KpiCard label="Awaiting Receipt" value={dash.kpis.pendingSamples} icon={TestTube} tone="warning" />
            <KpiCard label="Processing" value={dash.kpis.processingSamples} icon={FlaskConical} tone="info" />
            <KpiCard label="Pending Review" value={dash.kpis.pendingReports} icon={FileText} tone="warning" />
            <KpiCard label="Published Reports" value={dash.kpis.publishedReports} icon={FileText} tone="success" />
          </div>
        </div>
      ) : null}

      {activeKey === 'bookings' ? (
        <div className="space-y-4">
          <h1 className="font-heading text-2xl font-extrabold text-[#101828]">Incoming Bookings</h1>
          <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
                <tr><th className="p-3.5">Booking #</th><th className="p-3.5">Patient</th><th className="p-3.5">Tests</th><th className="p-3.5">Slot</th><th className="p-3.5">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {bookings.map((b) => (
                  <tr key={b._id}>
                    <td className="p-3.5 font-bold">{b.bookingNumber}</td>
                    <td className="p-3.5">{b.patientName}</td>
                    <td className="p-3.5">{b.testsSummary.join(', ')}</td>
                    <td className="p-3.5">{b.appointmentDate} • {b.appointmentSlot}</td>
                    <td className="p-3.5"><EnterpriseBadge tone="yellow">{b.status}</EnterpriseBadge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {activeKey === 'samples' ? (
        <div className="space-y-4">
          <h1 className="font-heading text-2xl font-extrabold text-[#101828]">Sample Receipt & QC</h1>
          <div className="space-y-3">
            {samples.map((s) => (
              <div key={s._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E7EC] bg-white p-4 text-xs">
                <div>
                  <p className="font-bold text-[#101828]">{s.sampleCode} • {s.bookingNumber}</p>
                  <p className="text-[#667085]">{s.sampleType} • Holder: {s.currentCustodyHolder}</p>
                </div>
                <div className="flex items-center gap-2">
                  <EnterpriseBadge tone="info">{s.status}</EnterpriseBadge>
                  <Button size="sm" variant="outline" onClick={() => sampleMut.mutate({ id: s._id, action: 'RECEIVE' })}>Receive</Button>
                  <Button size="sm" className="bg-[#FFCC00] hover:bg-[#F5B800] text-[#101828]" onClick={() => sampleMut.mutate({ id: s._id, action: 'ACCEPT' })}>Accept</Button>
                  <Button size="sm" variant="outline" onClick={() => sampleMut.mutate({ id: s._id, action: 'REJECT' })}>Reject</Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {activeKey === 'reports' ? (
        <div className="space-y-4">
          <h1 className="font-heading text-2xl font-extrabold text-[#101828]">Report Management</h1>
          <div className="space-y-3">
            {reports.map((r) => (
              <div key={r._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E7EC] bg-white p-4 text-xs">
                <div>
                  <p className="font-bold text-[#101828]">{r.reportNumber} • {r.testName}</p>
                  <p className="text-[#667085]">Booking {r.bookingNumber} • v{r.version}</p>
                </div>
                <div className="flex items-center gap-2">
                  <EnterpriseBadge tone={r.status === 'PUBLISHED' ? 'success' : 'yellow'}>{r.status}</EnterpriseBadge>
                  {r.status !== 'PUBLISHED' ? (
                    <Button size="sm" className="bg-[#FFCC00] hover:bg-[#F5B800] text-[#101828]" onClick={() => publishMut.mutate(r._id)}>
                      Verify & Publish
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {activeKey === 'catalogue' && catalogue ? (
        <div className="space-y-4">
          <h1 className="font-heading text-2xl font-extrabold text-[#101828]">Tests & Packages</h1>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {catalogue.tests.map((t) => (
              <div key={t._id} className="rounded-xl border border-[#E4E7EC] bg-white p-4 text-xs">
                <p className="font-bold text-[#101828]">{t.code} — {t.name}</p>
                <p className="mt-1 text-[#667085]">₹{Math.round(t.pricePaise / 100)}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {activeKey === 'settlements' ? (
        <div className="space-y-4">
          <h1 className="font-heading text-2xl font-extrabold text-[#101828]">Laboratory Settlements</h1>
          <div className="space-y-3">
            {settlements.map((s) => (
              <div key={s._id} className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-white p-4 text-xs">
                <div>
                  <p className="font-bold text-[#101828]">{s.settlementRef}</p>
                  <p className="text-[#667085]">{s.periodLabel}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold">₹{Math.round(s.netPayablePaise / 100)}</span>
                  <EnterpriseBadge tone={s.status === 'APPROVED' ? 'success' : 'warning'}>{s.status}</EnterpriseBadge>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </EnterpriseShell>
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
      void queryClient.invalidateQueries({ queryKey: ['lab'] });
    });
    return () => {
      socket.disconnect();
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <Toaster position="top-right" richColors />
      <LabPortalWorkspace />
    </QueryClientProvider>
  );
}
