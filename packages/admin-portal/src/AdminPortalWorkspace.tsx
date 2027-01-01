import React, { Suspense, lazy } from 'react';
import { useAdminPortal } from './context/AdminPortalContext.js';
import { AdminDashboardPage } from './pages/AdminDashboardPage.js';

const AdminSmsGatewayPage = lazy(() =>
  import('./pages/AdminSmsGatewayPage.js').then((m) => ({ default: m.AdminSmsGatewayPage })),
);
const PaymentSettlementPage = lazy(() =>
  import('./pages/erp/PaymentSettlementPage.js').then((m) => ({ default: m.PaymentSettlementPage })),
);
const CollectionApplicationsPage = lazy(() =>
  import('./pages/CollectionApplicationsPage.js').then((m) => ({
    default: m.CollectionApplicationsPage,
  })),
);
const EscalationsAndExtrasView = lazy(() =>
  import('./pages/ControlTowerModulesPage.js').then((m) => ({
    default: m.EscalationsAndExtrasView,
  })),
);
const PackageManagementPage = lazy(() =>
  import('./pages/PackageManagementPage.js').then((m) => ({ default: m.PackageManagementPage })),
);
const PaginatedBookingsDirectoryView = lazy(() =>
  import('./pages/StateAdminWorkspacePages.js').then((m) => ({
    default: m.PaginatedBookingsDirectoryView,
  })),
);
const StateLaboratoryDetailPage = lazy(() =>
  import('./pages/StateAdminWorkspacePages.js').then((m) => ({
    default: m.StateLaboratoryDetailPage,
  })),
);
const SuperAdminCatalogGovernancePage = lazy(() =>
  import('./pages/SuperAdminCatalogGovernancePage.js').then((m) => ({
    default: m.SuperAdminCatalogGovernancePage,
  })),
);
const SuperAdminDashboardPage = lazy(() =>
  import('./pages/SuperAdminDashboardPage.js').then((m) => ({
    default: m.SuperAdminDashboardPage,
  })),
);
const SuperAdminBiAnalyticsPage = lazy(() =>
  import('./pages/SuperAdminEnterprisePages.js').then((m) => ({
    default: m.SuperAdminBiAnalyticsPage,
  })),
);
const SuperAdminBookingsWorkspacePage = lazy(() =>
  import('./pages/SuperAdminEnterprisePages.js').then((m) => ({
    default: m.SuperAdminBookingsWorkspacePage,
  })),
);
const SuperAdminGovernanceDirectoryPage = lazy(() =>
  import('./pages/SuperAdminEnterprisePages.js').then((m) => ({
    default: m.SuperAdminGovernanceDirectoryPage,
  })),
);
const SuperAdminGrievancesPage = lazy(() =>
  import('./pages/SuperAdminEnterprisePages.js').then((m) => ({
    default: m.SuperAdminGrievancesPage,
  })),
);
const SuperAdminLiveCommandPage = lazy(() =>
  import('./pages/SuperAdminEnterprisePages.js').then((m) => ({
    default: m.SuperAdminLiveCommandPage,
  })),
);
const SuperAdminReconciliationPage = lazy(() =>
  import('./pages/SuperAdminEnterprisePages.js').then((m) => ({
    default: m.SuperAdminReconciliationPage,
  })),
);
const SuperAdminAdminsView = lazy(() =>
  import('./pages/SuperAdminGovernancePages.js').then((m) => ({ default: m.SuperAdminAdminsView })),
);
const SuperAdminApprovalsView = lazy(() =>
  import('./pages/SuperAdminGovernancePages.js').then((m) => ({
    default: m.SuperAdminApprovalsView,
  })),
);
const SuperAdminLocationsFinanceView = lazy(() =>
  import('./pages/SuperAdminGovernancePages.js').then((m) => ({
    default: m.SuperAdminLocationsFinanceView,
  })),
);
const SuperAdminSystemView = lazy(() =>
  import('./pages/SuperAdminGovernancePages.js').then((m) => ({ default: m.SuperAdminSystemView })),
);
const SuperAdminPlatformSettingsPage = lazy(() =>
  import('./pages/SuperAdminPlatformPages.js').then((m) => ({
    default: m.SuperAdminPlatformSettingsPage,
  })),
);
const SuperAdminRolesPermissionsPage = lazy(() =>
  import('./pages/SuperAdminPlatformPages.js').then((m) => ({
    default: m.SuperAdminRolesPermissionsPage,
  })),
);
const SuperAdminAnalyticsPage = lazy(() =>
  import('./pages/SuperAdminStatesControlPages.js').then((m) => ({
    default: m.SuperAdminAnalyticsPage,
  })),
);
const SuperAdminControlTowerPage = lazy(() =>
  import('./pages/SuperAdminStatesControlPages.js').then((m) => ({
    default: m.SuperAdminControlTowerPage,
  })),
);
const SuperAdminPayoutsPage = lazy(() =>
  import('./pages/SuperAdminStatesControlPages.js').then((m) => ({
    default: m.SuperAdminPayoutsPage,
  })),
);
const SuperAdminPricingSimulatorPage = lazy(() =>
  import('./pages/SuperAdminStatesControlPages.js').then((m) => ({
    default: m.SuperAdminPricingSimulatorPage,
  })),
);
const SuperAdminStateDetailPage = lazy(() =>
  import('./pages/SuperAdminStatesControlPages.js').then((m) => ({
    default: m.SuperAdminStateDetailPage,
  })),
);
const SuperAdminStatesPage = lazy(() =>
  import('./pages/SuperAdminStatesControlPages.js').then((m) => ({
    default: m.SuperAdminStatesPage,
  })),
);
const CategoriesErpPage = lazy(() =>
  import('./pages/erp/AdminCatalogErpPages.js').then((m) => ({ default: m.CategoriesErpPage })),
);
const LabsErpPage = lazy(() =>
  import('./pages/erp/AdminCatalogErpPages.js').then((m) => ({ default: m.LabsErpPage })),
);
const PackageEditorPage = lazy(() =>
  import('./pages/erp/AdminCatalogErpPages.js').then((m) => ({ default: m.PackageEditorPage })),
);
const PricingProfitMasterPage = lazy(() =>
  import('./pages/erp/AdminCatalogErpPages.js').then((m) => ({
    default: m.PricingProfitMasterPage,
  })),
);
const ServicePinsErpPage = lazy(() =>
  import('./pages/erp/AdminCatalogErpPages.js').then((m) => ({ default: m.ServicePinsErpPage })),
);
const TestEditorPage = lazy(() =>
  import('./pages/erp/AdminCatalogErpPages.js').then((m) => ({ default: m.TestEditorPage })),
);
const TestsErpPage = lazy(() =>
  import('./pages/erp/AdminCatalogErpPages.js').then((m) => ({ default: m.TestsErpPage })),
);
const ActivityLogsErpPage = lazy(() =>
  import('./pages/erp/AdminOrdersAndEnquiriesPages.js').then((m) => ({
    default: m.ActivityLogsErpPage,
  })),
);
const BookPatientOrderErpPage = lazy(() =>
  import('./pages/erp/AdminOrdersAndEnquiriesPages.js').then((m) => ({
    default: m.BookPatientOrderErpPage,
  })),
);
const PatientBookingsErpPage = lazy(() =>
  import('./pages/erp/AdminOrdersAndEnquiriesPages.js').then((m) => ({
    default: m.PatientBookingsErpPage,
  })),
);
const PrescriptionsAppointmentsPage = lazy(() =>
  import('./pages/erp/AdminOrdersAndEnquiriesPages.js').then((m) => ({
    default: m.PrescriptionsAppointmentsPage,
  })),
);
const ReportVaultErpPage = lazy(() =>
  import('./pages/erp/AdminOrdersAndEnquiriesPages.js').then((m) => ({
    default: m.ReportVaultErpPage,
  })),
);
const FieldTroubleshootingErpPage = lazy(() =>
  import('./pages/erp/AdminPhleboAndRewardsPages.js').then((m) => ({
    default: m.FieldTroubleshootingErpPage,
  })),
);
const PhleboAreaRequestsErpPage = lazy(() =>
  import('./pages/erp/AdminPhleboAndRewardsPages.js').then((m) => ({
    default: m.PhleboAreaRequestsErpPage,
  })),
);
const RewardsWalletsErpPage = lazy(() =>
  import('./pages/erp/AdminPhleboAndRewardsPages.js').then((m) => ({
    default: m.RewardsWalletsErpPage,
  })),
);
const TechniciansErpPage = lazy(() =>
  import('./pages/erp/AdminPhleboAndRewardsPages.js').then((m) => ({
    default: m.TechniciansErpPage,
  })),
);
const HealthBlogsCmsErpPage = lazy(() =>
  import('./pages/erp/AdminUsersAndCmsPages.js').then((m) => ({
    default: m.HealthBlogsCmsErpPage,
  })),
);
const InquiriesAndComplaintsErpPage = lazy(() =>
  import('./pages/erp/AdminUsersAndCmsPages.js').then((m) => ({
    default: m.InquiriesAndComplaintsErpPage,
  })),
);
const PatientsDirectoryErpPage = lazy(() =>
  import('./pages/erp/AdminUsersAndCmsPages.js').then((m) => ({
    default: m.PatientsDirectoryErpPage,
  })),
);
const AdminStaffAccessPage = lazy(() =>
  import('./pages/erp/AdminStaffAccessPage.js').then((m) => ({
    default: m.AdminStaffAccessPage,
  })),
);
const PolicyPagesCmsPage = lazy(() =>
  import('./pages/erp/PolicyPagesCmsPage.js').then((m) => ({
    default: m.PolicyPagesCmsPage,
  })),
);
const CareersManagementPage = lazy(() =>
  import('./pages/erp/CareersManagementPage.js').then((m) => ({
    default: m.CareersManagementPage,
  })),
);
const SupportConfigPage = lazy(() =>
  import('./pages/erp/SupportConfigPage.js').then((m) => ({
    default: m.SupportConfigPage,
  })),
);
const TestimonialsErpPage = lazy(() =>
  import('./pages/erp/AdminUsersAndCmsPages.js').then((m) => ({
    default: m.TestimonialsErpPage,
  })),
);
const WebsiteSlidersErpPage = lazy(() =>
  import('./pages/erp/AdminUsersAndCmsPages.js').then((m) => ({
    default: m.WebsiteSlidersErpPage,
  })),
);

const AdminPageSkeleton: React.FC = () => (
  <div className="space-y-4 animate-pulse" role="status" aria-label="Loading section">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="space-y-2">
        <div className="h-7 w-64 rounded-lg bg-[#E4E7EC]" />
        <div className="h-3.5 w-96 max-w-full rounded bg-[#F2F4F7]" />
      </div>
      <div className="h-9 w-36 rounded-xl bg-[#E4E7EC]" />
    </div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="h-20 rounded-2xl border border-[#E4E7EC] bg-white p-4">
          <div className="h-3 w-20 rounded bg-[#F2F4F7]" />
          <div className="mt-3 h-6 w-14 rounded bg-[#E4E7EC]" />
        </div>
      ))}
    </div>
    <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 space-y-3">
      <div className="h-10 w-full rounded-xl bg-[#F2F4F7]" />
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="h-12 w-full rounded-lg bg-[#F8FAFC]" />
      ))}
    </div>
  </div>
);

export const AdminPortalWorkspace: React.FC<{ routePath: string }> = ({ routePath }) => {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <AdminPortalWorkspaceInner routePath={routePath} />
    </Suspense>
  );
};

const AdminPortalWorkspaceInner: React.FC<{ routePath: string }> = ({ routePath }) => {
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
      case 'payment-settlement':
      case 'super/payment-settlement':
      case 'super-admin/payment-settlement':
        return <PaymentSettlementPage />;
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
      case 'prescriptions':
      case 'super-admin/prescriptions':
      case 'super/prescriptions':
        return <PrescriptionsAppointmentsPage />;
      case 'callbacks':
      case 'super-admin/callbacks':
      case 'super/callbacks':
        return <PrescriptionsAppointmentsPage appointments />;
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
      case 'support-settings':
      case 'super-admin/support-settings':
      case 'super/support-settings':
        return <SupportConfigPage />;
      case 'policies':
      case 'super-admin/policies':
      case 'super/policies':
        return <PolicyPagesCmsPage />;
      case 'careers':
      case 'super-admin/careers':
      case 'super/careers':
        return <CareersManagementPage />;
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
        return (
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-10 text-center shadow-sm">
            <h2 className="font-heading text-xl font-extrabold text-[#101828]">Page Not Found</h2>
            <p className="mt-1 text-xs text-[#667085]">
              The route <code className="rounded bg-[#F2F4F7] px-1.5 py-0.5">{clean || '/'}</code> does not exist.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('super-admin/dashboard')}
              className="mt-4 h-9 rounded-xl bg-[#047857] px-4 text-xs font-bold text-white hover:bg-[#065F46]"
            >
              Back to Dashboard
            </button>
          </div>
        );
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
    case 'prescriptions':
      return <PrescriptionsAppointmentsPage />;
    case 'callbacks':
      return <PrescriptionsAppointmentsPage appointments />;
    case 'agents':
      return <TechniciansErpPage />;
    case 'collection-applications':
      return <CollectionApplicationsPage />;
    case 'area-requests':
      return <PhleboAreaRequestsErpPage />;
    case 'rewards':
      return <RewardsWalletsErpPage />;
    case 'payment-settlement':
      return <PaymentSettlementPage />;
    case 'activity-logs':
      return <ActivityLogsErpPage />;
    case 'troubleshooting':
      return <FieldTroubleshootingErpPage />;
    case 'reports':
      return <ReportVaultErpPage />;
    case 'support':
      return <InquiriesAndComplaintsErpPage mode="COMPLAINTS" />;
    case 'inquiries':
      return <InquiriesAndComplaintsErpPage mode="INQUIRIES" />;
    case 'patients':
      return <PatientsDirectoryErpPage />;
    case 'staff-access':
      return <AdminStaffAccessPage />;
    case 'support-settings':
      return <SupportConfigPage />;
    case 'policies':
      return <PolicyPagesCmsPage />;
    case 'careers':
      return <CareersManagementPage />;
    case 'escalations':
      return <EscalationsAndExtrasView mode="escalations" />;
    default:
      return (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-10 text-center shadow-sm">
          <h2 className="font-heading text-xl font-extrabold text-[#101828]">Page Not Found</h2>
          <p className="mt-1 text-xs text-[#667085]">
            The route <code className="rounded bg-[#F2F4F7] px-1.5 py-0.5">{section || '/'}</code> does not exist.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="mt-4 h-9 rounded-xl bg-[#047857] px-4 text-xs font-bold text-white hover:bg-[#065F46]"
          >
            Back to Dashboard
          </button>
        </div>
      );
  }
};

let adminChunksPreloaded = false;
let superAdminChunksPreloaded = false;

/**
 * Preload all lazy-loaded Admin / Staff / Super Admin route JS chunks immediately
 * so clicking any sidebar section renders with ZERO Suspense loading spinner.
 */
export function preloadAllAdminPortalChunks(scope: 'admin' | 'super-admin' = 'admin'): void {
  if (!adminChunksPreloaded) {
    adminChunksPreloaded = true;
    void import('./pages/erp/AdminCatalogErpPages.js');
    void import('./pages/erp/AdminOrdersAndEnquiriesPages.js');
    void import('./pages/erp/AdminPhleboAndRewardsPages.js');
    void import('./pages/erp/AdminUsersAndCmsPages.js');
    void import('./pages/erp/AdminStaffAccessPage.js');
    void import('./pages/erp/PaymentSettlementPage.js');
    void import('./pages/erp/PolicyPagesCmsPage.js');
    void import('./pages/erp/CareersManagementPage.js');
    void import('./pages/erp/SupportConfigPage.js');
    void import('./pages/CollectionApplicationsPage.js');
    void import('./pages/ControlTowerModulesPage.js');
    void import('./pages/PackageManagementPage.js');
    void import('./pages/StateAdminWorkspacePages.js');
    void import('./pages/AdminSmsGatewayPage.js');
  }
  if (scope === 'super-admin' && !superAdminChunksPreloaded) {
    superAdminChunksPreloaded = true;
    void import('./pages/SuperAdminDashboardPage.js');
    void import('./pages/SuperAdminCatalogGovernancePage.js');
    void import('./pages/SuperAdminEnterprisePages.js');
    void import('./pages/SuperAdminGovernancePages.js');
    void import('./pages/SuperAdminPlatformPages.js');
    void import('./pages/SuperAdminStatesControlPages.js');
  }
}
