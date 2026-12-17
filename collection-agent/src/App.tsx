import React, { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { agentApi, type AgentAssignment } from './services/agentApi';
import { useAgentAuthStore } from './stores/agentAuthStore';
import { useAgentLocation } from './hooks/useAgentLocation';
import { AgentShell, type AgentNavTab } from './components/layout/AgentShell';
import {
  AgentAuthCallbackPage,
  AgentSsoBootstrapPage,
  LoginPage,
} from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { AssignmentsPage } from './pages/AssignmentsPage';
import { ServiceAreaPage } from './pages/ServiceAreaPage';
import { SamplesPage } from './pages/SamplesPage';
import { EarningsPage } from './pages/EarningsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { RoutePlannerPage } from './pages/RoutePlannerPage';

const TAB_TITLES: Record<AgentNavTab, string> = {
  overview: 'Field Operations Overview',
  assignments: 'Assignments',
  'service-area': 'Your Service Area',
  samples: 'Sample Custody',
  earnings: 'Earnings & Settlements',
  notifications: 'Notifications',
  profile: 'Partner Profile',
};

function pathToTab(pathname: string): AgentNavTab {
  if (pathname.includes('/assignments')) return 'assignments';
  if (pathname.includes('/service-area')) return 'service-area';
  if (pathname.includes('/samples')) return 'samples';
  if (pathname.includes('/earnings')) return 'earnings';
  if (pathname.includes('/notifications')) return 'notifications';
  if (pathname.includes('/profile')) return 'profile';
  return 'overview';
}

const AgentRouterContent: React.FC = () => {
  const { token, agent } = useAgentAuthStore();
  const { location: gpsLocation, detectLocation } = useAgentLocation();
  const routerLocation = useLocation();
  const navigate = useNavigate();

  const [assignments, setAssignments] = useState<AgentAssignment[]>([]);
  const [todayEarningsPaise, setTodayEarningsPaise] = useState(0);
  const [notificationCount, setNotificationCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [list, earnings, notifications] = await Promise.all([
        agentApi.getAssignments(),
        agentApi.getEarnings().catch(() => null),
        agentApi.getNotifications().catch(() => []),
      ]);
      setAssignments(list);
      if (earnings?.summary) {
        setTodayEarningsPaise(earnings.summary.todayPaise);
      }
      setNotificationCount(notifications.length);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!token || gpsLocation.status !== 'detected' || gpsLocation.lat === null || gpsLocation.lng === null) {
      return;
    }
    const active = assignments.find((a) => ['AGENT_EN_ROUTE', 'ARRIVED'].includes(a.status));
    void agentApi
      .updateLocation({
        lat: gpsLocation.lat,
        lng: gpsLocation.lng,
        accuracyMeters: gpsLocation.accuracyMeters ?? undefined,
        bookingNumber: active?.bookingNumber,
      })
      .catch(() => null);
  }, [token, gpsLocation.status, gpsLocation.lat, gpsLocation.lng, gpsLocation.accuracyMeters, assignments]);

  if (!token || !agent) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/auth/sso" element={<AgentSsoBootstrapPage />} />
        <Route path="/auth/callback" element={<AgentAuthCallbackPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  const tabPaths: Record<AgentNavTab, string> = {
    overview: `/collection/${agent.id}/dashboard`,
    assignments: `/collection/${agent.id}/assignments`,
    'service-area': `/collection/${agent.id}/service-area`,
    samples: `/collection/${agent.id}/samples`,
    earnings: `/collection/${agent.id}/earnings`,
    notifications: `/collection/${agent.id}/notifications`,
    profile: `/collection/${agent.id}/profile`,
  };
  const activeTab = pathToTab(routerLocation.pathname);
  const handleTabChange = (tab: AgentNavTab) => {
    navigate(tabPaths[tab]);
  };

  const overviewElement = (
    <OverviewPage
      assignments={assignments}
      todayEarningsPaise={todayEarningsPaise}
      loading={loading}
      location={gpsLocation}
      onDetectLocation={detectLocation}
      onNavigate={handleTabChange}
      onRefresh={loadData}
    />
  );

  return (
    <AgentShell
      activeTab={activeTab}
      onTabChange={handleTabChange}
      title={TAB_TITLES[activeTab]}
      location={gpsLocation}
      notificationCount={notificationCount}
    >
      <Routes>
        <Route path="/" element={<Navigate to={tabPaths.overview} replace />} />
        <Route path="/login" element={<Navigate to={tabPaths.overview} replace />} />
        <Route path="/auth/sso" element={<Navigate to={tabPaths.overview} replace />} />
        <Route path="/auth/callback" element={<Navigate to={tabPaths.overview} replace />} />
        <Route path="/dashboard" element={<Navigate to={tabPaths.overview} replace />} />
        <Route path="/collection/dashboard" element={<Navigate to={tabPaths.overview} replace />} />
        <Route path="/collection/:agentId/dashboard" element={overviewElement} />
        <Route
          path="/assignments"
          element={<AssignmentsPage assignments={assignments} loading={loading} onRefresh={loadData} />}
        />
        <Route
          path="/collection/assignments"
          element={<AssignmentsPage assignments={assignments} loading={loading} onRefresh={loadData} />}
        />
        <Route
          path="/collection/:agentId/assignments"
          element={<AssignmentsPage assignments={assignments} loading={loading} onRefresh={loadData} />}
        />
        <Route
          path="/collection/:agentId/assignments/:assignmentId"
          element={<AssignmentsPage assignments={assignments} loading={loading} onRefresh={loadData} />}
        />
        <Route
          path="/service-area"
          element={<ServiceAreaPage location={gpsLocation} onDetectLocation={detectLocation} />}
        />
        <Route
          path="/collection/service-area"
          element={<ServiceAreaPage location={gpsLocation} onDetectLocation={detectLocation} />}
        />
        <Route
          path="/collection/:agentId/service-area"
          element={<ServiceAreaPage location={gpsLocation} onDetectLocation={detectLocation} />}
        />
        <Route path="/samples" element={<SamplesPage />} />
        <Route path="/collection/samples" element={<SamplesPage />} />
        <Route path="/collection/:agentId/samples" element={<SamplesPage />} />
        <Route path="/earnings" element={<EarningsPage />} />
        <Route path="/collection/earnings" element={<EarningsPage />} />
        <Route path="/collection/:agentId/earnings" element={<EarningsPage />} />
        <Route path="/notifications" element={<NotificationsPage onNavigate={handleTabChange} />} />
        <Route path="/collection/notifications" element={<NotificationsPage onNavigate={handleTabChange} />} />
        <Route path="/collection/:agentId/notifications" element={<NotificationsPage onNavigate={handleTabChange} />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/collection/profile" element={<ProfilePage />} />
        <Route path="/collection/:agentId/profile" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to={tabPaths.overview} replace />} />
      </Routes>
    </AgentShell>
  );
};

export const App: React.FC = () => (
  <BrowserRouter>
    <Toaster position="top-center" richColors />
    <AgentRouterContent />
  </BrowserRouter>
);

export default App;
