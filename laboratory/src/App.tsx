import React, { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { Toaster } from 'sonner';
import {
  labApi,
  type LabBookingDetailed,
  type LabReportDetailed,
  type LabSampleDetailed,
} from './services/labApi';
import { useLabAuthStore } from './stores/labAuthStore';
import { LabShell, type LabNavTab } from './components/layout/LabShell';
import {
  LabAuthCallbackPage,
  LabLoginPage,
  LabSsoBootstrapPage,
} from './pages/LabLoginPage';
import { LabDashboardPage } from './pages/LabDashboardPage';
import { LabWorklistPage } from './pages/LabWorklistPage';
import { LabBookingsPage } from './pages/LabBookingsPage';
import { LabSamplesPage } from './pages/LabSamplesPage';
import { LabProcessingPage, LabResultEntryPage } from './pages/LabProcessingResultsPage';
import { LabApprovalsPage, LabReportsPage } from './pages/LabReportsPage';
import { LabQualityControlPage, LabSlaEscalationsPage } from './pages/LabQualitySlaPages';
import { LabAnalyticsPage, LabFinancePage } from './pages/LabAnalyticsFinancePages';
import { LabCataloguePage } from './pages/LabCataloguePage';
import {
  LabGrievancesPage,
  LabProfilePage,
  LabSettingsPage,
  LabTeamPage,
} from './pages/LabOperationsMgmtPages';
import { canRoleAccessLabSection, canRoleViewFinance } from './utils/labFormatters';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 25_000, retry: 1 } },
});

const TAB_TITLES: Record<LabNavTab, string> = {
  dashboard: 'Laboratory Overview',
  worklist: 'Live Diagnostic Worklist',
  bookings: 'Incoming Bookings',
  samples: 'Sample Management',
  processing: 'Test Processing',
  results: 'Result Entry',
  approvals: 'Clinical Report Approvals',
  published: 'Published Reports',
  quality: 'Quality Control & CAPA',
  sla: 'SLA & Escalations',
  analytics: 'Laboratory Analytics',
  settlements: 'Earnings & Settlements',
  catalogue: 'Test Catalogue',
  team: 'Laboratory Team',
  profile: 'Laboratory Profile',
  grievances: 'Support & Grievances',
  settings: 'Settings',
};

function pathToTab(pathname: string): LabNavTab {
  if (pathname.includes('/worklist')) return 'worklist';
  if (pathname.includes('/bookings')) return 'bookings';
  if (pathname.includes('/samples')) return 'samples';
  if (pathname.includes('/processing')) return 'processing';
  if (pathname.includes('/results')) return 'results';
  if (pathname.includes('/approvals')) return 'approvals';
  if (pathname.includes('/published')) return 'published';
  if (pathname.includes('/reports')) return 'published';
  if (pathname.includes('/quality')) return 'quality';
  if (pathname.includes('/sla')) return 'sla';
  if (pathname.includes('/analytics')) return 'analytics';
  if (pathname.includes('/settlements')) return 'settlements';
  if (pathname.includes('/catalogue')) return 'catalogue';
  if (pathname.includes('/team')) return 'team';
  if (pathname.includes('/profile')) return 'profile';
  if (pathname.includes('/grievances')) return 'grievances';
  if (pathname.includes('/settings')) return 'settings';
  return 'dashboard';
}

const LabRouterContent: React.FC = () => {
  const { token, staff } = useLabAuthStore();
  const routerLocation = useLocation();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [bookings, setBookings] = useState<LabBookingDetailed[]>([]);
  const [samples, setSamples] = useState<LabSampleDetailed[]>([]);
  const [reports, setReports] = useState<LabReportDetailed[]>([]);
  const [catalogue, setCatalogue] = useState<Awaited<ReturnType<typeof labApi.getCatalogue>>>({
    tests: [],
    packages: [],
    masterTests: [],
    diseaseCategories: [],
  });

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [bks, smps, rpts, cat] = await Promise.all([
        labApi.getBookings().catch(() => []),
        labApi.getSamples().catch(() => []),
        labApi.getReports().catch(() => []),
        labApi.getCatalogue().catch(() => ({ tests: [], packages: [], masterTests: [], diseaseCategories: [] })),
      ]);
      setBookings(bks as LabBookingDetailed[]);
      setSamples(smps as LabSampleDetailed[]);
      setReports(rpts as LabReportDetailed[]);
      setCatalogue(cat);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const overviewBadgeQ = useQuery({
    queryKey: ['lab', 'overview-badges'],
    queryFn: () => labApi.getOverview({ preset: 'all' }),
    enabled: Boolean(token && staff),
    refetchInterval: 45_000,
  });

  if (!token || !staff) {
    return (
      <Routes>
        <Route path="/login" element={<LabLoginPage />} />
        <Route path="/auth/sso" element={<LabSsoBootstrapPage />} />
        <Route path="/auth/callback" element={<LabAuthCallbackPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  const labEntityId = staff.laboratoryId ?? staff.id;
  const tabPaths: Record<LabNavTab, string> = {
    dashboard: `/laboratory/${labEntityId}/dashboard`,
    worklist: `/laboratory/${labEntityId}/worklist`,
    bookings: `/laboratory/${labEntityId}/bookings`,
    samples: `/laboratory/${labEntityId}/samples`,
    processing: `/laboratory/${labEntityId}/processing`,
    results: `/laboratory/${labEntityId}/results`,
    approvals: `/laboratory/${labEntityId}/approvals`,
    published: `/laboratory/${labEntityId}/published`,
    quality: `/laboratory/${labEntityId}/quality`,
    sla: `/laboratory/${labEntityId}/sla`,
    analytics: `/laboratory/${labEntityId}/analytics`,
    settlements: `/laboratory/${labEntityId}/settlements`,
    catalogue: `/laboratory/${labEntityId}/catalogue`,
    team: `/laboratory/${labEntityId}/team`,
    profile: `/laboratory/${labEntityId}/profile`,
    grievances: `/laboratory/${labEntityId}/grievances`,
    settings: `/laboratory/${labEntityId}/settings`,
  };
  const activeTab = pathToTab(routerLocation.pathname);
  const handleTabChange = (tab: LabNavTab) => navigate(tabPaths[tab]);

  const badges = overviewBadgeQ.data
    ? {
        bookings: overviewBadgeQ.data.kpis.liveIncomingBookings,
        samples: overviewBadgeQ.data.kpis.samplesInProcessing,
        approvals: overviewBadgeQ.data.kpis.reportsAwaitingApproval,
        sla: overviewBadgeQ.data.kpis.overdueReportsCount,
        quality: overviewBadgeQ.data.kpis.criticalUnackCount,
      }
    : undefined;

  const GuardedFinance = canRoleViewFinance(staff.role) ? (
    <LabFinancePage />
  ) : (
    <Navigate to={tabPaths.dashboard} replace />
  );
  const GuardedTeam = canRoleAccessLabSection(staff.role, 'team') ? (
    <LabTeamPage />
  ) : (
    <Navigate to={tabPaths.dashboard} replace />
  );
  const GuardedSettings = canRoleAccessLabSection(staff.role, 'settings') ? (
    <LabSettingsPage />
  ) : (
    <Navigate to={tabPaths.dashboard} replace />
  );

  return (
    <LabShell
      activeTab={activeTab}
      onTabChange={handleTabChange}
      title={TAB_TITLES[activeTab]}
      badges={badges}
      operationalStatus={overviewBadgeQ.data?.meta.operationalStatus ?? 'ACTIVE'}
    >
      <Routes>
        <Route path="/" element={<Navigate to={tabPaths.dashboard} replace />} />
        <Route path="/login" element={<Navigate to={tabPaths.dashboard} replace />} />
        <Route path="/auth/sso" element={<Navigate to={tabPaths.dashboard} replace />} />
        <Route path="/auth/callback" element={<Navigate to={tabPaths.dashboard} replace />} />
        <Route path="/dashboard" element={<Navigate to={tabPaths.dashboard} replace />} />
        <Route path="/laboratory/dashboard" element={<Navigate to={tabPaths.dashboard} replace />} />

        <Route path="/laboratory/:labId/dashboard" element={<LabDashboardPage onNavigate={handleTabChange} />} />
        <Route path="/laboratory/:labId/worklist" element={<LabWorklistPage onNavigate={handleTabChange} />} />
        <Route path="/laboratory/:labId/bookings" element={<LabBookingsPage bookings={bookings} loading={loading} onRefresh={loadData} />} />
        <Route path="/bookings" element={<Navigate to={tabPaths.bookings} replace />} />
        <Route path="/laboratory/:labId/samples" element={<LabSamplesPage samples={samples} loading={loading} onRefresh={loadData} />} />
        <Route path="/samples" element={<Navigate to={tabPaths.samples} replace />} />
        <Route
          path="/laboratory/:labId/processing"
          element={
            <LabProcessingPage
              reports={reports}
              loading={loading}
              onRefresh={loadData}
              onOpenResults={() => handleTabChange('results')}
            />
          }
        />
        <Route
          path="/laboratory/:labId/results"
          element={
            <LabResultEntryPage
              reports={reports}
              catalogueTests={catalogue.tests}
              onRefresh={loadData}
            />
          }
        />
        <Route path="/laboratory/:labId/approvals" element={<LabApprovalsPage reports={reports} loading={loading} onRefresh={loadData} />} />
        <Route path="/laboratory/:labId/published" element={<LabReportsPage reports={reports} loading={loading} onRefresh={loadData} />} />
        <Route path="/laboratory/:labId/reports" element={<Navigate to={tabPaths.published} replace />} />
        <Route path="/reports" element={<Navigate to={tabPaths.published} replace />} />
        <Route path="/laboratory/:labId/quality" element={<LabQualityControlPage />} />
        <Route path="/laboratory/:labId/sla" element={<LabSlaEscalationsPage />} />
        <Route path="/laboratory/:labId/analytics" element={<LabAnalyticsPage />} />
        <Route path="/laboratory/:labId/settlements" element={GuardedFinance} />
        <Route path="/settlements" element={<Navigate to={tabPaths.settlements} replace />} />
        <Route
          path="/laboratory/:labId/catalogue"
          element={
            <LabCataloguePage
              tests={catalogue.tests}
              packages={catalogue.packages}
              masterTests={catalogue.masterTests ?? []}
              diseaseCategories={catalogue.diseaseCategories ?? []}
              loading={loading}
              onRefresh={loadData}
            />
          }
        />
        <Route path="/catalogue" element={<Navigate to={tabPaths.catalogue} replace />} />
        <Route path="/laboratory/:labId/team" element={GuardedTeam} />
        <Route path="/laboratory/:labId/profile" element={<LabProfilePage />} />
        <Route path="/profile" element={<Navigate to={tabPaths.profile} replace />} />
        <Route path="/laboratory/:labId/grievances" element={<LabGrievancesPage />} />
        <Route path="/laboratory/:labId/settings" element={GuardedSettings} />

        <Route path="*" element={<Navigate to={tabPaths.dashboard} replace />} />
      </Routes>
    </LabShell>
  );
};

export const App: React.FC = () => {
  useEffect(() => {
    const socketUrl = (
      import.meta.env.VITE_API_BASE_URL || 'https://pathlinebackend.vercel.app/api/v1'
    ).replace(/\/api\/v1\/?$/, '');
    if (socketUrl.includes('.vercel.app')) return undefined;
    const socket = io(socketUrl, { withCredentials: true });
    socket.on('booking:updated', () => {
      void queryClient.invalidateQueries({ queryKey: ['lab'] });
    });
    socket.on('catalog:updated', () => {
      void queryClient.invalidateQueries({ queryKey: ['lab'] });
    });
    return () => {
      socket.disconnect();
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <Toaster position="top-center" richColors />
      <BrowserRouter>
        <LabRouterContent />
      </BrowserRouter>
    </QueryClientProvider>
  );
};

export default App;
