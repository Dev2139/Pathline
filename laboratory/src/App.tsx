import React, { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { labApi } from './services/labApi';
import { useLabAuthStore } from './stores/labAuthStore';
import { LabShell, type LabNavTab } from './components/layout/LabShell';
import {
  LabAuthCallbackPage,
  LabLoginPage,
  LabSsoBootstrapPage,
} from './pages/LabLoginPage';
import { LabDashboardPage } from './pages/LabDashboardPage';
import { LabBookingsPage } from './pages/LabBookingsPage';
import { LabSamplesPage } from './pages/LabSamplesPage';
import { LabReportsPage } from './pages/LabReportsPage';
import { LabCataloguePage } from './pages/LabCataloguePage';
import { LabManagementPage } from './pages/LabManagementPage';

const TAB_TITLES: Record<LabNavTab, string> = {
  dashboard: 'Laboratory Dashboard',
  bookings: 'Incoming Booking Requests',
  samples: 'Sample Receiving & Custody',
  reports: 'Diagnostic Reports & Results',
  catalogue: 'Tests & Packages',
  settlements: 'Earnings & Settlements',
  profile: 'Laboratory Profile',
};

function pathToTab(pathname: string): LabNavTab {
  if (pathname.includes('/bookings')) return 'bookings';
  if (pathname.includes('/samples')) return 'samples';
  if (pathname.includes('/reports')) return 'reports';
  if (pathname.includes('/catalogue')) return 'catalogue';
  if (pathname.includes('/settlements')) return 'settlements';
  if (pathname.includes('/profile')) return 'profile';
  return 'dashboard';
}

const LabRouterContent: React.FC = () => {
  const { token, staff } = useLabAuthStore();
  const routerLocation = useLocation();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [kpis, setKpis] = useState({
    incomingBookings: 0,
    pendingSamples: 0,
    processingSamples: 0,
    pendingReports: 0,
    publishedReports: 0,
  });
  const [bookings, setBookings] = useState<Awaited<ReturnType<typeof labApi.getBookings>>>([]);
  const [samples, setSamples] = useState<Awaited<ReturnType<typeof labApi.getSamples>>>([]);
  const [reports, setReports] = useState<Awaited<ReturnType<typeof labApi.getReports>>>([]);
  const [catalogue, setCatalogue] = useState<Awaited<ReturnType<typeof labApi.getCatalogue>>>({
    tests: [],
    packages: [],
    masterTests: [],
    diseaseCategories: [],
  });
  const [settlements, setSettlements] = useState<Awaited<ReturnType<typeof labApi.getSettlements>>>([]);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [dash, bks, smps, rpts, cat, stls] = await Promise.all([
        labApi.getDashboard().catch(() => null),
        labApi.getBookings().catch(() => []),
        labApi.getSamples().catch(() => []),
        labApi.getReports().catch(() => []),
        labApi.getCatalogue().catch(() => ({ tests: [], packages: [], masterTests: [], diseaseCategories: [] })),
        labApi.getSettlements().catch(() => []),
      ]);
      if (dash?.kpis) setKpis(dash.kpis);
      setBookings(bks);
      setSamples(smps);
      setReports(rpts);
      setCatalogue(cat);
      setSettlements(stls);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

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
    bookings: `/laboratory/${labEntityId}/bookings`,
    samples: `/laboratory/${labEntityId}/samples`,
    reports: `/laboratory/${labEntityId}/reports`,
    catalogue: `/laboratory/${labEntityId}/catalogue`,
    settlements: `/laboratory/${labEntityId}/settlements`,
    profile: `/laboratory/${labEntityId}/profile`,
  };
  const activeTab = pathToTab(routerLocation.pathname);
  const handleTabChange = (tab: LabNavTab) => navigate(tabPaths[tab]);

  return (
    <LabShell activeTab={activeTab} onTabChange={handleTabChange} title={TAB_TITLES[activeTab]}>
      <Routes>
        <Route path="/" element={<Navigate to={tabPaths.dashboard} replace />} />
        <Route path="/login" element={<Navigate to={tabPaths.dashboard} replace />} />
        <Route path="/auth/sso" element={<Navigate to={tabPaths.dashboard} replace />} />
        <Route path="/auth/callback" element={<Navigate to={tabPaths.dashboard} replace />} />
        <Route path="/dashboard" element={<Navigate to={tabPaths.dashboard} replace />} />
        <Route path="/laboratory/dashboard" element={<Navigate to={tabPaths.dashboard} replace />} />
        <Route
          path="/laboratory/:labId/dashboard"
          element={<LabDashboardPage kpis={kpis} loading={loading} onNavigate={handleTabChange} />}
        />
        <Route
          path="/bookings"
          element={<LabBookingsPage bookings={bookings} loading={loading} onRefresh={loadData} />}
        />
        <Route
          path="/laboratory/bookings"
          element={<LabBookingsPage bookings={bookings} loading={loading} onRefresh={loadData} />}
        />
        <Route
          path="/laboratory/:labId/bookings"
          element={<LabBookingsPage bookings={bookings} loading={loading} onRefresh={loadData} />}
        />
        <Route
          path="/samples"
          element={<LabSamplesPage samples={samples} loading={loading} onRefresh={loadData} />}
        />
        <Route
          path="/laboratory/samples"
          element={<LabSamplesPage samples={samples} loading={loading} onRefresh={loadData} />}
        />
        <Route
          path="/laboratory/:labId/samples"
          element={<LabSamplesPage samples={samples} loading={loading} onRefresh={loadData} />}
        />
        <Route
          path="/reports"
          element={<LabReportsPage reports={reports} loading={loading} onRefresh={loadData} />}
        />
        <Route
          path="/laboratory/reports"
          element={<LabReportsPage reports={reports} loading={loading} onRefresh={loadData} />}
        />
        <Route
          path="/laboratory/:labId/reports"
          element={<LabReportsPage reports={reports} loading={loading} onRefresh={loadData} />}
        />
        <Route
          path="/catalogue"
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
        <Route
          path="/laboratory/catalogue"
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
        <Route
          path="/settlements"
          element={<LabManagementPage mode="settlements" catalogue={catalogue} settlements={settlements} />}
        />
        <Route
          path="/laboratory/settlements"
          element={<LabManagementPage mode="settlements" catalogue={catalogue} settlements={settlements} />}
        />
        <Route
          path="/laboratory/:labId/settlements"
          element={<LabManagementPage mode="settlements" catalogue={catalogue} settlements={settlements} />}
        />
        <Route
          path="/profile"
          element={<LabManagementPage mode="profile" catalogue={catalogue} settlements={settlements} />}
        />
        <Route
          path="/laboratory/profile"
          element={<LabManagementPage mode="profile" catalogue={catalogue} settlements={settlements} />}
        />
        <Route
          path="/laboratory/:labId/profile"
          element={<LabManagementPage mode="profile" catalogue={catalogue} settlements={settlements} />}
        />
        <Route path="*" element={<Navigate to={tabPaths.dashboard} replace />} />
      </Routes>
    </LabShell>
  );
};

export const App: React.FC = () => (
  <BrowserRouter>
    <Toaster position="top-center" richColors />
    <LabRouterContent />
  </BrowserRouter>
);

export default App;
