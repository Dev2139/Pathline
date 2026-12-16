import React, { useEffect, useMemo } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { Toaster } from 'sonner';
import {
  LAB_TAB_TITLES,
  LabPortalProvider,
  LabPortalWorkspace,
  pathToLabTab,
  type LabNavTab,
  type LabStaffSummary,
} from '@pathline/lab-portal';
import { labApi } from './services/labApi';
import { useLabAuthStore } from './stores/labAuthStore';
import { LabShell } from './components/layout/LabShell';
import {
  LabAuthCallbackPage,
  LabLoginPage,
  LabSsoBootstrapPage,
} from './pages/LabLoginPage';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 25_000, retry: 1 } },
});

const LabRouterContent: React.FC = () => {
  const { token, staff } = useLabAuthStore();
  const routerLocation = useLocation();
  const navigate = useNavigate();

  const overviewBadgeQ = useQuery({
    queryKey: ['lab', 'overview-badges'],
    queryFn: () => labApi.getOverview({ preset: 'all' }),
    enabled: Boolean(token && staff),
    refetchInterval: 45_000,
  });

  const labEntityId = staff ? (staff.laboratoryId ?? staff.id) : '';
  const activeTab = pathToLabTab(routerLocation.pathname);

  const staffSummary: LabStaffSummary | null = useMemo(
    () =>
      staff
        ? {
            id: staff.id,
            fullName: staff.fullName,
            email: staff.email,
            role: staff.role,
            laboratoryId: staff.laboratoryId,
            laboratoryName: overviewBadgeQ.data?.meta.laboratoryName ?? staff.laboratoryName,
          }
        : null,
    [staff, overviewBadgeQ.data?.meta.laboratoryName],
  );

  if (!token || !staff || !staffSummary) {
    return (
      <Routes>
        <Route path="/login" element={<LabLoginPage />} />
        <Route path="/auth/sso" element={<LabSsoBootstrapPage />} />
        <Route path="/auth/callback" element={<LabAuthCallbackPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  const handleTabChange = (tab: LabNavTab) => navigate(`/laboratory/${labEntityId}/${tab}`);

  const badges = overviewBadgeQ.data
    ? {
        bookings: overviewBadgeQ.data.kpis.liveIncomingBookings,
        samples: overviewBadgeQ.data.kpis.samplesInProcessing,
        approvals: overviewBadgeQ.data.kpis.reportsAwaitingApproval,
        sla: overviewBadgeQ.data.kpis.overdueReportsCount,
        quality: overviewBadgeQ.data.kpis.criticalUnackCount,
      }
    : undefined;

  return (
    <LabPortalProvider
      value={{
        api: labApi,
        staff: staffSummary,
        onNavigate: handleTabChange,
      }}
    >
      <LabShell
        activeTab={activeTab}
        onTabChange={handleTabChange}
        title={LAB_TAB_TITLES[activeTab]}
        badges={badges}
        operationalStatus={overviewBadgeQ.data?.meta.operationalStatus ?? 'ACTIVE'}
      >
        <Routes>
          <Route path="/" element={<Navigate to={`/laboratory/${labEntityId}/dashboard`} replace />} />
          <Route path="/login" element={<Navigate to={`/laboratory/${labEntityId}/dashboard`} replace />} />
          <Route path="/auth/sso" element={<Navigate to={`/laboratory/${labEntityId}/dashboard`} replace />} />
          <Route path="/auth/callback" element={<Navigate to={`/laboratory/${labEntityId}/dashboard`} replace />} />
          <Route path="/laboratory/:labId/*" element={<LabPortalWorkspace activeTab={activeTab} />} />
          <Route path="*" element={<LabPortalWorkspace activeTab={activeTab} />} />
        </Routes>
      </LabShell>
    </LabPortalProvider>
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
