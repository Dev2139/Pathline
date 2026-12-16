import React from 'react';
import { useAdminPortal } from './context/AdminPortalContext.js';
import { AdminDashboardPage } from './pages/AdminDashboardPage.js';
import {
  AdminBookingsView,
  AdminCatalogueTestsView,
  AdminGenericListView,
  AdminReportsMetadataView,
} from './pages/AdminOperationsPages.js';
import { CollectionApplicationsPage } from './pages/CollectionApplicationsPage.js';
import {
  EscalationsAndExtrasView,
  ManualBookingView,
  PhleboAreaRequestsView,
  PricingSlabsView,
} from './pages/ControlTowerModulesPage.js';
import { PackageManagementPage } from './pages/PackageManagementPage.js';
import {
  PaginatedBookingsDirectoryView,
  StateActivityLogsPage,
  StateAgentsManagementView,
  StateAnalyticsPage,
  StateControlTowerPage,
  StateLaboratoryDetailPage,
  StateLabsListView,
  StateSettlementsPage,
  StateSupportTicketsView,
  StateTerritoriesPage,
} from './pages/StateAdminWorkspacePages.js';
import { SuperAdminCatalogGovernancePage } from './pages/SuperAdminCatalogGovernancePage.js';
import { SuperAdminDashboardPage } from './pages/SuperAdminDashboardPage.js';
import {
  SuperAdminBiAnalyticsPage,
  SuperAdminBookingsWorkspacePage,
  SuperAdminGovernanceDirectoryPage,
  SuperAdminGrievancesPage,
  SuperAdminLiveCommandPage,
  SuperAdminReconciliationPage,
} from './pages/SuperAdminEnterprisePages.js';
import {
  SuperAdminAdminsView,
  SuperAdminApprovalsView,
  SuperAdminLocationsFinanceView,
  SuperAdminSystemView,
} from './pages/SuperAdminGovernancePages.js';
import {
  SuperAdminAuditLogsSearchPage,
  SuperAdminAgentsNetworkPage,
  SuperAdminPlatformSettingsPage,
  SuperAdminReportsQualityPage,
  SuperAdminRolesPermissionsPage,
} from './pages/SuperAdminPlatformPages.js';
import {
  SuperAdminAnalyticsPage,
  SuperAdminControlTowerPage,
  SuperAdminPayoutsPage,
  SuperAdminPricingSimulatorPage,
  SuperAdminStateDetailPage,
  SuperAdminStatesPage,
} from './pages/SuperAdminStatesControlPages.js';

export const AdminPortalWorkspace: React.FC<{ routePath: string }> = ({ routePath }) => {
  const { user, onNavigate } = useAdminPortal();
  const isSuperAdmin = user.portalScope === 'super-admin';
  const clean = routePath.replace(/\/+$/, '').replace(/^\//, '');

  if (isSuperAdmin) {
    if (clean.startsWith('super/states/')) {
      const code = clean.slice('super/states/'.length).split('/')[0] ?? '';
      return <SuperAdminStateDetailPage stateCode={code} />;
    }
    if (clean.startsWith('super-admin/states/')) {
      const code = clean.slice('super-admin/states/'.length).split('/')[0] ?? '';
      return <SuperAdminStateDetailPage stateCode={code} />;
    }
    if (clean.startsWith('super-admin/labs/') || clean.startsWith('labs/')) {
      const labId = clean.split('/').slice(-1)[0] ?? '';
      return <StateLaboratoryDetailPage labId={labId} />;
    }

    switch (clean) {
      case '':
      case 'dashboard':
      case 'super/dashboard':
      case 'super-admin':
      case 'super-admin/dashboard':
        return <SuperAdminDashboardPage onNavigate={onNavigate} />;
      case 'admin/dashboard':
        return <AdminDashboardPage onNavigate={onNavigate} />;
      case 'super-admin/live':
      case 'super/live':
        return <SuperAdminLiveCommandPage />;
      case 'super-admin/bi':
      case 'super/bi':
        return <SuperAdminBiAnalyticsPage />;
      case 'super-admin/bookings':
      case 'super/bookings':
        return <SuperAdminBookingsWorkspacePage />;
      case 'super-admin/reconciliation':
      case 'super-admin/refunds':
      case 'super/reconciliation':
      case 'super/refunds':
        return <SuperAdminReconciliationPage />;
      case 'super-admin/grievances':
      case 'super/grievances':
        return <SuperAdminGrievancesPage />;
      case 'super-admin/labs':
      case 'super/labs':
        return <SuperAdminGovernanceDirectoryPage mode="labs" />;
      case 'super-admin/security':
      case 'super/security':
        return <SuperAdminGovernanceDirectoryPage mode="security" />;
      case 'super-admin/system-health':
        return <SuperAdminGovernanceDirectoryPage mode="health" />;
      case 'super-admin/reports-center':
        return <SuperAdminGovernanceDirectoryPage mode="reports" />;
      case 'super/analytics':
      case 'super-admin/analytics':
        return <SuperAdminAnalyticsPage />;
      case 'super/control-tower':
      case 'super-admin/control-tower':
        return <SuperAdminControlTowerPage />;
      case 'super/states':
      case 'super-admin/states':
        return <SuperAdminStatesPage />;
      case 'super/pricing-simulator':
      case 'super-admin/pricing-simulator':
        return <SuperAdminPricingSimulatorPage />;
      case 'super/payouts':
      case 'super-admin/payouts':
        return <SuperAdminPayoutsPage />;
      case 'super/catalog-governance':
      case 'super-admin/catalog-governance':
      case 'tests':
        return <SuperAdminCatalogGovernancePage />;
      case 'super/admins':
      case 'super-admin/admins':
        return <SuperAdminAdminsView />;
      case 'super/approvals':
      case 'super-admin/approvals':
        return <SuperAdminApprovalsView />;
      case 'super/locations':
      case 'super-admin/locations':
        return <SuperAdminLocationsFinanceView tab="locations" />;
      case 'super/finance':
      case 'super-admin/finance':
        return <SuperAdminLocationsFinanceView tab="finance" />;
      case 'super/audit-logs':
      case 'super-admin/audit-logs':
        return <SuperAdminAuditLogsSearchPage />;
      case 'super/agents':
      case 'super-admin/agents':
        return <SuperAdminAgentsNetworkPage />;
      case 'super/reports-quality':
      case 'super-admin/reports-quality':
        return <SuperAdminReportsQualityPage />;
      case 'super/roles':
      case 'super-admin/roles':
        return <SuperAdminRolesPermissionsPage />;
      case 'super/settings':
      case 'super-admin/settings':
        return <SuperAdminPlatformSettingsPage />;
      case 'super/feature-flags':
      case 'super-admin/feature-flags':
        return <SuperAdminSystemView mode="flags" />;
      case 'super/system-health':
        return <SuperAdminSystemView mode="health" />;
      case 'book-order':
      case 'super-admin/book-order':
      case 'super/book-order':
        return <ManualBookingView />;
      case 'packages':
        return <PackageManagementPage />;
      case 'pricing-slabs':
        return <PricingSlabsView />;
      default:
        return <SuperAdminDashboardPage onNavigate={onNavigate} />;
    }
  }

  // State Admin routes
  const section = clean.startsWith('admin/') ? clean.replace(/^admin\/[^/]+\/?/, '') : clean;
  if (section.startsWith('labs/')) {
    const labId = section.slice('labs/'.length).split('/')[0] ?? '';
    return <StateLaboratoryDetailPage labId={labId} />;
  }

  switch (section) {
    case '':
    case 'dashboard':
      return <AdminDashboardPage onNavigate={onNavigate} />;
    case 'analytics':
      return <StateAnalyticsPage />;
    case 'control-tower':
      return <StateControlTowerPage />;
    case 'territories':
      return <StateTerritoriesPage />;
    case 'labs':
      return <StateLabsListView />;
    case 'agents':
      return <StateAgentsManagementView />;
    case 'bookings':
      return <AdminBookingsView />;
    case 'bookings-directory':
      return <PaginatedBookingsDirectoryView />;
    case 'book-order':
      return <ManualBookingView />;
    case 'collection-applications':
      return <CollectionApplicationsPage />;
    case 'area-requests':
      return <PhleboAreaRequestsView />;
    case 'samples':
      return <AdminGenericListView section="samples" />;
    case 'tests':
      return <AdminCatalogueTestsView />;
    case 'packages':
      return <PackageManagementPage />;
    case 'pricing-slabs':
      return <PricingSlabsView />;
    case 'reports':
      return <AdminReportsMetadataView />;
    case 'settlements':
      return <StateSettlementsPage />;
    case 'finance':
      return <AdminGenericListView section="finance" />;
    case 'support':
      return <StateSupportTicketsView />;
    case 'activity-logs':
      return <StateActivityLogsPage />;
    case 'escalations':
      return <EscalationsAndExtrasView mode="escalations" />;
    case 'troubleshooting':
      return <EscalationsAndExtrasView mode="troubleshooting" />;
    case 'rewards':
      return <EscalationsAndExtrasView mode="rewards" />;
    default:
      return <AdminDashboardPage onNavigate={onNavigate} />;
  }
};
