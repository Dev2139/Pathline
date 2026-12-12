import React, { useCallback, useEffect, useState } from 'react';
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

export const App: React.FC = () => {
  const { token, agent } = useAgentAuthStore();
  const { location, detectLocation } = useAgentLocation();
  const [activeTab, setActiveTab] = useState<AgentNavTab>('overview');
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
    if (!token || location.status !== 'detected' || location.lat === null || location.lng === null) {
      return;
    }
    const active = assignments.find((a) => ['AGENT_EN_ROUTE', 'ARRIVED'].includes(a.status));
    void agentApi
      .updateLocation({
        lat: location.lat,
        lng: location.lng,
        accuracyMeters: location.accuracyMeters ?? undefined,
        bookingNumber: active?.bookingNumber,
      })
      .catch(() => null);
  }, [token, location.status, location.lat, location.lng, location.accuracyMeters, assignments]);

  return (
    <>
      <Toaster position="top-center" richColors />
      {!token || !agent ? (
        <LoginPage />
      ) : (
        <AgentShell
          activeTab={activeTab}
          onTabChange={setActiveTab}
          title={TAB_TITLES[activeTab]}
          location={location}
          notificationCount={notificationCount}
        >
          {activeTab === 'overview' && (
            <OverviewPage
              assignments={assignments}
              todayEarningsPaise={todayEarningsPaise}
              loading={loading}
              location={location}
              onDetectLocation={detectLocation}
              onNavigate={setActiveTab}
              onRefresh={loadData}
            />
          )}
          {activeTab === 'assignments' && (
            <AssignmentsPage
              assignments={assignments}
              loading={loading}
              onRefresh={loadData}
            />
          )}
          {activeTab === 'service-area' && (
            <ServiceAreaPage location={location} onDetectLocation={detectLocation} />
          )}
          {activeTab === 'samples' && <SamplesPage />}
          {activeTab === 'earnings' && <EarningsPage />}
          {activeTab === 'notifications' && <NotificationsPage onNavigate={setActiveTab} />}
          {activeTab === 'profile' && <ProfilePage />}
        </AgentShell>
      )}
    </>
  );
};

export default App;
