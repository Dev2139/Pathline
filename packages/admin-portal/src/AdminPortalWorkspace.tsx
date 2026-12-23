import React from 'react';
import { useAdminPortal } from './context/AdminPortalContext.js';
import { AdminDashboardPage } from './pages/AdminDashboardPage.js';
import { AdminSmsGatewayPage } from './pages/AdminSmsGatewayPage.js';
import { AdminGenericListView } from './pages/AdminOperationsPages.js';
import { CollectionApplicationsPage } from './pages/CollectionApplicationsPage.js';
import { EscalationsAndExtrasView } from './pages/ControlTowerModulesPage.js';
import { PackageManagementPage } from './pages/PackageManagementPage.js';
import {
  PaginatedBookingsDirectoryView,
  StateLaboratoryDetailPage,
  StateSettlementsPage,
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
  SuperAdminPlatformSettingsPage,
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
import {
  CategoriesErpPage,
  LabsErpPage,
  PackageEditorPage,
  PricingProfitMasterPage,
  ServicePinsErpPage,
  TestEditorPage,
  TestsErpPage,
} from './pages/erp/AdminCatalogErpPages.js';
import {
  ActivityLogsErpPage,
  BookPatientOrderErpPage,
  PatientBookingsErpPage,
  PrescriptionsAppointmentsPage,
  ReportVaultErpPage,
} from './pages/erp/AdminOrdersAndEnquiriesPages.js';
import {
  FieldTroubleshootingErpPage,
  PhleboAreaRequestsErpPage,
  RewardsWalletsErpPage,
  TechniciansErpPage,
} from './pages/erp/AdminPhleboAndRewardsPages.js';
import {
  HealthBlogsCmsErpPage,
  InquiriesAndComplaintsErpPage,
  PatientsDirectoryErpPage,
  PoliciesCmsErpPage,
  SupportSettingsErpPage,
  TestimonialsErpPage,
  WebsiteSlidersErpPage,
} from './pages/erp/AdminUsersAndCmsPages.js';

export const AdminPortalWorkspace: React.FC<{ routePath: string }> = ({ routePath }) => {
  const { user, onNavigate } = useAdminPortal();
  const isSuperAdmin = user.portalScope === 'super-admin';
  const [rawPath, rawQuery = ''] = routePath.split('?');
  const clean = (rawPath ?? '').replace(/\/+$/, '').replace(/^\//, '');
  const initialOpenNew = new URLSearchParams(rawQuery).get('new') === '1';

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
    const saEditor = /^(?:(?:super|super-admin)\/)?catalog\/(tests|packages)\/(new|[^/]+)(\/edit)?$/i.exec(clean);
    if (saEditor) {
      const id = saEditor[2] === 'new' ? undefined : saEditor[2];
      const mode = !id ? 'new' : saEditor[3] ? 'edit' : 'view';
      return saEditor[1] === 'tests' ? (
        <TestEditorPage key={clean} mode={mode} testId={id} />
      ) : (
        <PackageEditorPage key={clean} mode={mode} packageId={id} />
      );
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
      case 'bookings':
      case 'super-admin/bookings':
      case 'super/bookings':
        return <PatientBookingsErpPage />;
      case 'super-admin/bookings-inspector':
        return <SuperAdminBookingsWorkspacePage />;
      case 'super-admin/reconciliation':
      case 'super-admin/refunds':
      case 'super/reconciliation':
      case 'super/refunds':
        return <SuperAdminReconciliationPage />;
      case 'super-admin/grievances':
      case 'super/grievances':
        return <SuperAdminGrievancesPage />;
      case 'super-admin/inquiries':
      case 'super/inquiries':
      case 'inquiries':
        return <InquiriesAndComplaintsErpPage mode="INQUIRIES" />;
      case 'labs':
      case 'super-admin/labs':
      case 'super/labs':
        return <LabsErpPage />;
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
      case 'categories':
      case 'super/categories':
      case 'super-admin/categories':
        return <CategoriesErpPage />;
      case 'tests':
      case 'super/tests':
      case 'super-admin/tests':
        return <TestsErpPage initialOpenNew={initialOpenNew} />;
      case 'packages':
      case 'super/packages':
      case 'super-admin/packages':
        return <PackageManagementPage initialOpenNew={initialOpenNew} />;
      case 'territories':
      case 'super/territories':
      case 'super-admin/territories':
        return <ServicePinsErpPage />;
      case 'pricing-slabs':
      case 'super/pricing-slabs':
      case 'super-admin/pricing-slabs':
        return <PricingProfitMasterPage />;
      case 'super/catalog-governance':
      case 'super-admin/catalog-governance':
        return <SuperAdminCatalogGovernancePage />;
      case 'book-order':
      case 'super-admin/book-order':
      case 'super/book-order':
        return <BookPatientOrderErpPage />;
      case 'super/appointments':
      case 'super-admin/appointments':
      case 'appointments': return <PrescriptionsAppointmentsPage appointments />;
      case 'prescriptions':
      case 'super-admin/prescriptions':
      case 'super/prescriptions':
        return <PrescriptionsAppointmentsPage />;
      case 'agents':
      case 'super/agents':
      case 'super-admin/agents':
        return <TechniciansErpPage />;
      case 'area-requests':
      case 'super/area-requests':
      case 'super-admin/area-requests':
        return <PhleboAreaRequestsErpPage />;
      case 'rewards':
      case 'super/rewards':
      case 'super-admin/rewards':
        return <RewardsWalletsErpPage />;
      case 'activity-logs':
      case 'super/activity-logs':
      case 'super-admin/activity-logs':
      case 'super/audit-logs':
      case 'super-admin/audit-logs':
        return <ActivityLogsErpPage />;
      case 'troubleshooting':
      case 'super/troubleshooting':
      case 'super-admin/troubleshooting':
        return <FieldTroubleshootingErpPage />;
      case 'reports':
      case 'super/reports':
      case 'super-admin/reports':
      case 'super/reports-quality':
      case 'super-admin/reports-quality':
        return <ReportVaultErpPage />;
      case 'patients':
      case 'super-admin/patients':
      case 'super/patients':
        return <PatientsDirectoryErpPage />;
      case 'super-admin/website-sliders':
      case 'super/website-sliders':
        return <WebsiteSlidersErpPage />;
      case 'super-admin/testimonials':
      case 'super/testimonials':
        return <TestimonialsErpPage />;
      case 'super-admin/support-settings':
      case 'super/support-settings':
        return <SupportSettingsErpPage />;
      case 'super-admin/policies':
      case 'super/policies':
        return <PoliciesCmsErpPage />;
      case 'super-admin/blogs':
      case 'super/blogs':
        return <HealthBlogsCmsErpPage />;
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
      case 'super/roles':
      case 'super-admin/roles':
        return <SuperAdminRolesPermissionsPage />;
      case 'super/settings':
      case 'super-admin/settings':
        return <SuperAdminPlatformSettingsPage />;
      case 'super/sms-gateway':
      case 'super-admin/sms-gateway':
        return <AdminSmsGatewayPage />;
      case 'super/feature-flags':
      case 'super-admin/feature-flags':
        return <SuperAdminSystemView mode="flags" />;
      case 'super/system-health':
        return <SuperAdminSystemView mode="health" />;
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

  const editor = /^catalog\/(tests|packages)\/(new|[^/]+)(\/edit)?$/i.exec(section);
  if (editor) {
    const id = editor[2] === 'new' ? undefined : editor[2];
    const mode = !id ? 'new' : editor[3] ? 'edit' : 'view';
    return editor[1] === 'tests'
      ? <TestEditorPage key={section} mode={mode} testId={id} />
      : <PackageEditorPage key={section} mode={mode} packageId={id} />;
  }
  switch (section) {
    case '':
    case 'dashboard':
      return <AdminDashboardPage onNavigate={onNavigate} />;
    case 'categories':
      return <CategoriesErpPage />;
    case 'tests':
      return <TestsErpPage initialOpenNew={initialOpenNew} />;
    case 'packages':
      return <PackageManagementPage initialOpenNew={initialOpenNew} />;
    case 'labs':
      return <LabsErpPage />;
    case 'territories':
      return <ServicePinsErpPage />;
    case 'pricing-slabs':
      return <PricingProfitMasterPage />;
    case 'bookings':
      return <PatientBookingsErpPage />;
    case 'bookings-directory':
      return <PaginatedBookingsDirectoryView />;
    case 'book-order':
      return <BookPatientOrderErpPage />;
    case 'appointments': return <PrescriptionsAppointmentsPage appointments />;
    case 'prescriptions':
      return <PrescriptionsAppointmentsPage />;
    case 'agents':
      return <TechniciansErpPage />;
    case 'collection-applications':
      return <CollectionApplicationsPage />;
    case 'area-requests':
      return <PhleboAreaRequestsErpPage />;
    case 'rewards':
      return <RewardsWalletsErpPage />;
    case 'activity-logs':
      return <ActivityLogsErpPage />;
    case 'troubleshooting':
      return <FieldTroubleshootingErpPage />;
    case 'reports':
      return <ReportVaultErpPage />;
    case 'samples':
      return <AdminGenericListView section="samples" />;
    case 'support':
      return <InquiriesAndComplaintsErpPage mode="COMPLAINTS" />;
    case 'inquiries':
      return <InquiriesAndComplaintsErpPage mode="INQUIRIES" />;
    case 'patients':
      return <PatientsDirectoryErpPage />;
    case 'settlements':
      return <StateSettlementsPage />;
    case 'finance':
      return <AdminGenericListView section="finance" />;
    case 'escalations':
      return <EscalationsAndExtrasView mode="escalations" />;
    case 'sms-gateway':
      return <AdminSmsGatewayPage />;
    default:
      return <AdminDashboardPage onNavigate={onNavigate} />;
  }
};
