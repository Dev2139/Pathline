import React, { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { agentApi, type AgentAssignment } from './services/agentApi';
import { useAgentAuthStore } from './stores/agentAuthStore';
import { useAgentLocation } from './hooks/useAgentLocation';
import { AgentShell, type AgentNavTab } from './components/layout/AgentShell';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { AssignmentsPage } from './pages/AssignmentsPage';
import { ServiceAreaPage } from './pages/ServiceAreaPage';
import { SamplesPage } from './pages/SamplesPage';
import { EarningsPage } from './pages/EarningsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';

const TAB_TITLES: Record<AgentNavTab, string> = {
  overview: 'Field Operations Overview',
  assignments: 'Assignments',
  'service-area': 'Your Service Area',
  samples: 'Sample Custody',
  earnings: 'Earnings & Settlements',
  notifications: 'Notifications',
  profile: 'Partner Profile',
};

const TAB_PATHS: Record<AgentNavTab, string> = {
  overview: '/dashboard',
  assignments: '/assignments',
  'service-area': '/service-area',
  samples: '/samples',
  earnings: '/earnings',
  notifications: '/notifications',
  profile: '/profile',
};

function pathToTab(pathname: string): AgentNavTab {
  if (pathname.startsWith('/assignments')) return 'assignments';
  if (pathname.startsWith('/service-area')) return 'service-area';
  if (pathname.startsWith('/samples')) return 'samples';
  if (pathname.startsWith('/earnings')) return 'earnings';
  if (pathname.startsWith('/notifications')) return 'notifications';
  if (pathname.startsWith('/profile')) return 'profile';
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
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  const activeTab = pathToTab(routerLocation.pathname);
  const handleTabChange = (tab: AgentNavTab) => {
    navigate(TAB_PATHS[tab]);
  };

  return (
    <AgentShell
      activeTab={activeTab}
      onTabChange={handleTabChange}
      title={TAB_TITLES[activeTab]}
      location={gpsLocation}
      notificationCount={notificationCount}
    >
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/login" element={<Navigate to="/dashboard" replace />} />
        <Route
          path="/dashboard"
          element={
            <OverviewPage
              assignments={assignments}
              todayEarningsPaise={todayEarningsPaise}
              loading={loading}
              location={gpsLocation}
              onDetectLocation={detectLocation}
              onNavigate={handleTabChange}
              onRefresh={loadData}
            />
          }
        />
        <Route
          path="/assignments"
          element={<AssignmentsPage assignments={assignments} loading={loading} onRefresh={loadData} />}
        />
        <Route
          path="/service-area"
          element={<ServiceAreaPage location={gpsLocation} onDetectLocation={detectLocation} />}
        />
        <Route path="/samples" element={<SamplesPage />} />
        <Route path="/earnings" element={<EarningsPage />} />
        <Route path="/notifications" element={<NotificationsPage onNavigate={handleTabChange} />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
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
