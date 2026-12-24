import {contribution} from '@pathline/admin-portal';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { EnterpriseShell } from '@pathline/shared-ui';
import { AdminProfileDrawer } from './AdminProfileDrawer';
import {
  ADMIN_NAV_GROUPS,
  AdminPortalProvider,
  AdminPortalWorkspace,
  PatientsDirectoryErpPage,
  RewardsWalletsErpPage,
  SLABreachPanel,
  buildSuperAdminNavGroups,
  resolveSuperAdminActiveKey,
  type AdminApi,
  type AdminUserSummary,
  type SuperAdminApi,
} from '@pathline/admin-portal';

const superUser: AdminUserSummary = {
  id: 'sa-1',
  email: 'superadmin@pathlinehealth.in',
  fullName: 'Hardik Patel',
  role: 'SUPER_ADMIN',
  portalScope: 'super-admin',
  scopeType: 'GLOBAL',
  assignedStates: [],
  assignedCities: [],
  assignedPincodes: [],
  permissions: ['*'],
  assignedRegions: [],
};

const stateUser: AdminUserSummary = {
  id: 'adm-1',
  email: 'delhi.admin@pathlinehealth.in',
  fullName: 'Aarav Sharma',
  role: 'STATE_ADMIN',
  portalScope: 'admin',
  scopeType: 'REGIONAL',
  assignedStates: ['Delhi'],
  assignedCities: ['New Delhi'],
  assignedPincodes: ['110059'],
  permissions: ['bookings.read', 'bookings.manage', 'customers.read', 'payments.read'],
  assignedRegions: ['Delhi'],
};

const noopAsync = vi.fn().mockResolvedValue([]);
const mockAdminApi = new Proxy({} as AdminApi, {
  get: (_target, prop) => {
    if (prop === 'exportStateCsv' || prop === 'downloadAuthorizedCsv') {
      return vi.fn().mockResolvedValue(undefined);
    }
    return noopAsync;
  },
});

const mockSuperAdminApi = new Proxy({} as SuperAdminApi, {
  get: () => noopAsync,
});

function renderInPortal(
  node: React.ReactElement,
  user: AdminUserSummary = superUser,
  qc?: QueryClient,
): string {
  const queryClient =
    qc ??
    new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });

  return renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <AdminPortalProvider
        value={{
          adminApi: mockAdminApi,
          superAdminApi: mockSuperAdminApi,
          user,
          selectedStateFilter: 'ALL',
          selectedCityFilter: 'ALL',
          setRegionFilter: vi.fn(),
          hasPermission: () => true,
          onNavigate: vi.fn(),
        }}
      >
        {node}
      </AdminPortalProvider>
    </QueryClientProvider>,
  );
}

describe('Admin & Super Admin ERP navigation & views', () => {
  it('exposes complete ERP sidebar groups and normalizes query strings in active key resolution', () => {
    const adminKeys = ADMIN_NAV_GROUPS.flatMap((g) => g.items.map((i) => i.key));
    expect(adminKeys).toEqual(
      expect.arrayContaining([
        'dashboard',
        'categories',
        'tests',
        'packages',
        'labs',
        'territories',
        'pricing-slabs',
        'bookings',
        'book-order',
        'prescriptions',
        'agents',
        'area-requests',
        'rewards',
        'activity-logs',
        'troubleshooting',
        'reports',
        'patients',
        'inquiries',
      ]),
    );

    const superKeys = buildSuperAdminNavGroups({ escalations: 2 }).flatMap((g) =>
      g.items.map((i) => i.key),
    );
    expect(superKeys).toEqual(
      expect.arrayContaining([
        'super-admin/dashboard',
        'super/categories',
        'super/tests',
        'super/packages',
        'super/rewards',
        'super/troubleshooting',
        'super-admin/patients',
        'super-admin/website-sliders',
        'super-admin/testimonials',
        'super-admin/support-settings',
        'super-admin/policies',
        'super-admin/blogs',
      ]),
    );

    expect(resolveSuperAdminActiveKey('/super/tests?new=1')).toBe('super/tests');
    expect(resolveSuperAdminActiveKey('/packages?new=1')).toBe('super/packages');
    expect(resolveSuperAdminActiveKey('/super-admin/patients')).toBe('super-admin/patients');
  });

  it('routes Super Admin ERP sections cleanly through AdminPortalWorkspace', () => {
    expect(renderInPortal(<AdminPortalWorkspace routePath="super-admin/patients" />)).toContain(
      'Registered Patients Directory',
    );
    expect(renderInPortal(<AdminPortalWorkspace routePath="super/categories" />)).toContain(
      'Test &amp; Package Categories',
    );
    const rewardsHtml = renderInPortal(<AdminPortalWorkspace routePath="super/rewards" />);
    expect(rewardsHtml).toContain('Rewards, Wallets &amp; 3-Tier Awards Center');
    expect(rewardsHtml).toContain('Payout Requests');
    expect(rewardsHtml).toContain('Disburse Cashback &amp; Slips');
    expect(rewardsHtml).toContain('Payout Rates &amp; 3-Tier Policy');

    const agentsHtml = renderInPortal(<AdminPortalWorkspace routePath="super/agents" />);
    expect(agentsHtml).toContain('Phlebotomist Network &amp; Logistics');
    expect(agentsHtml).toContain('Onboarding Applications &amp; KYC');
    expect(agentsHtml).toContain('Onboarding Portal Link');

    const sopHtml = renderInPortal(<AdminPortalWorkspace routePath="super/troubleshooting" />);
    expect(sopHtml).toContain('Quick Field Troubleshooting Guides');
    expect(sopHtml).toContain('Live Phlebotomist View Preview');

    expect(renderInPortal(<AdminPortalWorkspace routePath="super/tests?new=1" />)).toContain(
      'Individual Pathology Tests',
    );
    expect(renderInPortal(<AdminPortalWorkspace routePath="super-admin/activity-logs" />)).toContain(
      'All Activity &amp; Audit Logs',
    );
    expect(renderInPortal(<AdminPortalWorkspace routePath="super-admin/reports" />)).toContain(
      'Report Status &amp; Delivery',
    );

    expect(renderInPortal(<AdminPortalWorkspace routePath="super-admin/website-sliders" />)).toContain(
      'Homepage Hero Sliders CMS',
    );
  });

  it('routes State Admin ERP sections cleanly including previously missing patients route', () => {
    expect(renderInPortal(<AdminPortalWorkspace routePath="patients" />, stateUser)).toContain(
      'Registered Patients Directory',
    );
    expect(renderInPortal(<AdminPortalWorkspace routePath="book-order" />, stateUser)).toContain(
      'Internal Diagnostic Package &amp; Test Booking',
    );
    expect(renderInPortal(<AdminPortalWorkspace routePath="prescriptions" />, stateUser)).toContain(
      'Prescriptions',
    );
    expect(renderInPortal(<AdminPortalWorkspace routePath="pricing-slabs" />, stateUser)).toContain(
      'Live Diagnostic Net Profit Calculator',
    );
  });

  it('renders SLABreachPanel with inline PIN dispatch selector and all-phlebo toggle', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    qc.setQueryData(
      ['admin', 'sla-breaches'],
      [
        {
          _id: 'b-1',
          bookingNumber: 'QRX-20261123-44E4',
          customerName: 'Mohit Rathore',
          customerPhoneMasked: '81XXXXXX34',
          patientName: 'Mohit Rathore',
          state: 'Delhi',
          city: 'New Delhi',
          pincode: '110059',
          addressSummary: 'Uttam Nagar West',
          laboratoryName: 'Medcom Path Lab',
          testsSummary: ['MEDCOM IMMUNITY PROFILE'],
          appointmentDate: '2026-12-21',
          appointmentSlot: '12:00 PM',
          status: 'AGENT_ASSIGNMENT_PENDING',
          paymentStatus: 'PREPAID',
          totalPaise: 139900,
          elapsedMinutes: 42,
          severity: 'CRITICAL',
          matchingPhlebotomistCount: 2,
        },
      ],
    );
    qc.setQueryData(
      ['admin', 'agents', 'sla-inline'],
      [
        {
          _id: 'ag-1',
          fullName: 'Hardik Patel',
          phone: '9876543210',
          agentType: 'PHLEBOTOMIST',
          qualification: 'DMLT',
          state: 'Delhi',
          city: 'New Delhi',
          zone: 'West',
          pincodes: ['110059'],
          approvalStatus: 'APPROVED',
          availability: 'ONLINE',
          activeAssignments: 1,
          completedCollections: 18,
        },
      ],
    );

    const html = renderInPortal(<SLABreachPanel />, superUser, qc);
    expect(html).toContain('SLA Breach: Unaccepted Requests');
    expect(html).toContain('QRX-20261123-44E4');
    expect(html).toContain('Filter Technicians by State');
    expect(html).toContain('Select Phlebotomist for PIN 110059');
    expect(html).toContain('Hardik Patel');
    expect(html).toContain('Escalate to Super Admin');
  });

  it('renders RewardsWalletsErpPage payout withdrawal queue actions for Super Admin', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    qc.setQueryData(['admin', 'rewards-workspace'], {
      payouts: [
        {
          _id: 'pay-1',
          agentId: 'ag-1',
          agentName: 'Hardik Patel',
          agentPhone: '6354236105',
          employeeCode: 'PHL-01',
          state: 'Delhi',
          city: 'New Delhi',
          periodLabel: 'Wallet Withdrawal (2026-12-21)',
          totalPaise: 45000,
          status: 'PENDING',
          payoutMethod: 'UPI',
          destinationMasked: 'hardik@okaxis',
        },
      ],
      rewardsLedger: [],
      compensationRule: null,
      awardsProgress: [],
    });

    const html = renderInPortal(<RewardsWalletsErpPage />, superUser, qc);
    expect(html).toContain('Hardik Patel');
    expect(html).toContain('hardik@okaxis');
    expect(html).toContain('Approve');
    expect(html).toContain('Mark Paid (UTR)');
    expect(html).toContain('Reject');
  });

  it('renders PatientsDirectoryErpPage with Pay at Home Authorised & Prepaid Only toggles', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    qc.setQueryData(['admin', 'patients', ''], [
      {
        _id: 'cust-1',
        phone: '8178607034',
        fullName: 'Mohit Rathore',
        email: 'mohit@example.com',
        gender: 'Male',
        status: 'ACTIVE',
        payAtHomeAuthorized: true,
        primaryPincode: '110059',
        city: 'New Delhi',
        state: 'Delhi',
        totalOrders: 3,
        completedOrders: 2,
        pendingOrders: 1,
        totalSpentPaise: 419700,
      },
      {
        _id: 'cust-2',
        phone: '9876543219',
        fullName: 'Neha Verma',
        status: 'ACTIVE',
        payAtHomeAuthorized: false,
        primaryPincode: '110043',
        city: 'New Delhi',
        state: 'Delhi',
        totalOrders: 1,
        completedOrders: 0,
        pendingOrders: 1,
        totalSpentPaise: 99900,
      },
    ]);

    const html = renderInPortal(<PatientsDirectoryErpPage />, stateUser, qc);
    expect(html).toContain('Mohit Rathore');
    expect(html).toContain('Pay at Home Authorised');
    expect(html).toContain('Neha Verma');
    expect(html).toContain('Prepaid Only');
  });

  it('renders modern State Admin EnterpriseShell without collapse toggle, theme toggle, or sidebar profile footer', () => {
    const adminHtml = renderToStaticMarkup(
      <EnterpriseShell
        portalTitle="STATE ADMIN"
        variant="admin-modern"
        collapsibleSidebar={false}
        showThemeToggle={false}
        profilePlacement="header"
        userName="Ananya Kulkarni"
        userRole="Maharashtra"
        navGroups={ADMIN_NAV_GROUPS}
        activeKey="dashboard"
        onSelectNav={vi.fn()}
        onLogout={vi.fn()}
      >
        <div>Dashboard Content</div>
      </EnterpriseShell>,
    );

    expect(adminHtml).toContain('STATE ADMIN');
    expect(adminHtml).toContain('Administrator profile menu');
    expect(adminHtml).toContain('bg-[#FFF8DF]');
    expect(adminHtml).not.toContain('Collapse sidebar');
    expect(adminHtml).not.toContain('Toggle theme');
    expect(adminHtml).not.toContain('aria-label="Sign out"');

    const defaultHtml = renderToStaticMarkup(
      <EnterpriseShell
        portalTitle="SUPER ADMIN"
        userName="Hardik Patel"
        userRole="Global Control Tower"
        navGroups={ADMIN_NAV_GROUPS}
        activeKey="dashboard"
        onSelectNav={vi.fn()}
        onLogout={vi.fn()}
      >
        <div>Default Content</div>
      </EnterpriseShell>,
    );

    expect(defaultHtml).toContain('Collapse sidebar');
    expect(defaultHtml).toContain('Toggle theme');
    expect(defaultHtml).toContain('aria-label="Sign out"');
    expect(defaultHtml).toContain('Hardik Patel');
  });

  it('renders AdminProfileDrawer personal actions and supports dialog trigger on EnterpriseShell', () => {
    const shellWithDrawerHtml = renderToStaticMarkup(
      <EnterpriseShell
        portalTitle="STATE ADMIN"
        variant="admin-modern"
        collapsibleSidebar={false}
        showThemeToggle={false}
        profilePlacement="header"
        userName="Ananya Kulkarni"
        userRole="Uttarakhand"
        navGroups={ADMIN_NAV_GROUPS}
        activeKey="dashboard"
        onSelectNav={vi.fn()}
        onLogout={vi.fn()}
        renderProfileDrawer={({ close }) => (
          <div>Custom drawer {typeof close}</div>
        )}
      >
        <div>Dashboard Content</div>
      </EnterpriseShell>,
    );

    expect(shellWithDrawerHtml).toContain('aria-label="Administrator profile menu"');
    expect(shellWithDrawerHtml).toContain('aria-haspopup="dialog"');

    const qc = new QueryClient();
    const drawerHtml = renderToStaticMarkup(
      <QueryClientProvider client={qc}>
        <AdminProfileDrawer
          user={{
            id: 'admin-uk-1',
            name: 'Ananya Kulkarni',
            email: 'ananya@pathline.in',
            phone: '+91-9876543210',
            role: 'admin',
            assignedStates: ['Uttarakhand'],
          }}
          assignedState="Uttarakhand"
          onNavigate={vi.fn()}
          onLogout={vi.fn()}
          onClose={vi.fn()}
        />
      </QueryClientProvider>,
    );

    expect(drawerHtml).toContain('Ananya Kulkarni');
    expect(drawerHtml).toContain('ananya@pathline.in');
    expect(drawerHtml).toContain('Uttarakhand');
    expect(drawerHtml).toContain('Personal Details');
    expect(drawerHtml).toContain('Save Name');
    expect(drawerHtml).toContain('Change Password');
    expect(drawerHtml).toContain('Update Password');
    expect(drawerHtml).toContain('Activity &amp; Audit Logs');
    expect(drawerHtml).toContain('Dashboard Overview');
    expect(drawerHtml).toContain('Logout');

    const superDrawerHtml = renderToStaticMarkup(
      <QueryClientProvider client={qc}>
        <AdminProfileDrawer
          user={{
            id: 'sa-1',
            name: 'Hardik Patel',
            email: 'superadmin@pathlinehealth.in',
            phone: '+91-9876500001',
            role: 'super-admin',
          }}
          assignedState="Global Control Tower"
          portalScope="super-admin"
          onNavigate={vi.fn()}
          onLogout={vi.fn()}
          onClose={vi.fn()}
        />
      </QueryClientProvider>,
    );

    expect(superDrawerHtml).toContain('Super Administrator Account');
    expect(superDrawerHtml).toContain('Audit Trail &amp; Governance');
    expect(superDrawerHtml).toContain('Executive Command Center');
    expect(superDrawerHtml).toContain('Global Control Tower');

    const superShellHtml = renderToStaticMarkup(
      <EnterpriseShell
        portalTitle="SUPER ADMIN"
        variant="admin-modern"
        collapsibleSidebar={false}
        showThemeToggle={false}
        profilePlacement="header"
        profileLabel="Super Administrator"
        userName="Hardik Patel"
        userRole="Global Control Tower"
        navGroups={ADMIN_NAV_GROUPS}
        activeKey="dashboard"
        onSelectNav={vi.fn()}
        onLogout={vi.fn()}
        renderProfileDrawer={() => <div>SA Drawer</div>}
      >
        <div>SA Content</div>
      </EnterpriseShell>,
    );

    expect(superShellHtml).toContain('aria-label="Super Administrator profile menu"');
    expect(superShellHtml).not.toContain('Collapse sidebar');
    expect(superShellHtml).not.toContain('Toggle theme');
    expect(superShellHtml).not.toContain('aria-label="Sign out"');
  });
});

it('computes handling costs and contribution in paise',()=>{
 expect(contribution(200000,20000,60000,15000,389)).toEqual({gross:220000,handling:8558,net:136442,margin:'62.02'})
 expect(contribution(0,0,100,0,0).margin).toBe('0.00')
})
it('resolves the dedicated admin editors and removes obsolete navigation',()=>{
 const keys=ADMIN_NAV_GROUPS.flatMap(group=>group.items.map(item=>item.key))
 expect(keys).not.toContain('analytics')
 expect(keys).not.toContain('control-tower')
 expect(renderInPortal(<AdminPortalWorkspace routePath="catalog/tests/new"/>,stateUser)).toContain('Create New Pathology Test')
 expect(renderInPortal(<AdminPortalWorkspace routePath="catalog/packages/new"/>,stateUser)).toContain('Create New Health Package')
})

it('renders upgraded 6-col Categories, 9-col Tests/Packages/Labs, 7-col Service PINs, and Pricing Slabs calculator', () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const categories = [
    {
      _id: 'cat-1',
      name: 'Diabetes & Blood Sugar',
      slug: 'diabetes',
      description: 'Glycemic screening panels',
      displayOrder: 1,
      isActive: true,
      testsCount: 4,
      packagesCount: 5,
    },
  ];
  qc.setQueryData(['admin','categories'],categories);
  qc.setQueryData(['admin','categories',stateUser.id,stateUser.assignedStates],categories);
  const catHtml = renderInPortal(<AdminPortalWorkspace routePath="categories" />, stateUser, qc);
  expect(catHtml).toContain('Category Name &amp; Slug');
  expect(catHtml).toContain('Tests &amp; Packages Count');
  expect(catHtml).not.toContain('Group Type');
  expect(catHtml).toContain('4 Tests');
  expect(catHtml).toContain('5 Packages');

  qc.setQueryData(['admin', 'tests', stateUser.id, stateUser.assignedStates], [
    {
      _id: 'test-1',
      code: 'PL-HBA1C',
      name: 'HbA1c',
      categorySlug: 'diabetes',
      sampleType: 'EDTA Blood',
      parameterCount: 2,
      reportTurnaroundHours: 12,
      mrpPaise: 60000,
      pricePaise: 50000,
      diagnosticBrand: 'PATHLINE Diagnostics',
      eligibleFranchiseCount: 2,
      inheritedPinCount: 18,
      isRecommended: true,
      isActive: true,
      laboratoryName: 'PATHLINE Diagnostics',
      clinicalReviewed: true,
    },
  ]);
  const testsHtml = renderInPortal(<AdminPortalWorkspace routePath="tests" />, stateUser, qc);
  expect(testsHtml).toContain('Test Name &amp; Code');
  expect(testsHtml).toContain('MRP vs Selling Price');
  expect(testsHtml).toContain('Covered PINs');
  expect(testsHtml).toContain('PL-HBA1C');

  qc.setQueryData(['admin', 'lab-performance', stateUser.id, stateUser.assignedStates], [
    {
      _id: 'lab-1',
      name: 'Pathline Dehradun Central',
      brandName: 'PATHLINE Diagnostics',
      laboratoryCode: 'PL-UK-DDN01',
      laboratoryType: 'Franchise Diagnostic Centre',
      state: 'Uttarakhand',
      city: 'Dehradun',
      branchArea: 'Rajpur Road',
      primaryPincode: '248001',
      pincodes: ['248001'],
      accreditationStatus: 'PENDING_VERIFICATION',
      contactEmail: 'ddn@pathline.in',
      contactPhone: '+91-8755245919',
      contactPersonName: 'Ramesh Negi',
      contactPersonMobile: '9876543210',
      contactPersonDesignation: 'Centre Head',
      verificationStatus: 'APPROVED',
      isActive: true,
      reportTurnaroundHours: 12,
      testsSold: 0,
      testsCatalogCount: 37,
      packagesCatalogCount: 5,
      bookings: 0,
      grossPaise: 0,
      commissionPaise: 0,
      labPayablePaise: 0,
      contributionPct: 0,
    },
  ]);
  const labsHtml = renderInPortal(<AdminPortalWorkspace routePath="labs" />, stateUser, qc);
  expect(labsHtml).toContain('Brand &amp; Logo');
  expect(labsHtml).toContain('Branch / Diagnostics Centre');
  expect(labsHtml).toContain('Catalog Density');
  expect(labsHtml).toContain('PL-UK-DDN01');
  expect(labsHtml).toContain('37 Tests');

  qc.setQueryData(['admin', 'territories', stateUser.id, stateUser.assignedStates], {
    cities: [{ _id: 'c1', name: 'Dehradun', slug: 'dehradun', state: 'Uttarakhand', district: 'Dehradun', isActive: true }],
    areas: [
      {
        _id: 'a1',
        pincode: '248001',
        locality: 'Dehradun GPO',
        cityName: 'Dehradun',
        district: 'Dehradun',
        state: 'Uttarakhand',
        isActive: true,
        coveringLabsCount: 0,
        coveringAgentsCount: 0,
        catalogTestsCount: 0,
        catalogPackagesCount: 0,
        status: 'PENDING_COVERAGE',
      },
    ],
  });
  const pinsHtml = renderInPortal(<AdminPortalWorkspace routePath="territories" />, stateUser, qc);
  expect(pinsHtml).toContain('PIN Code');
  expect(pinsHtml).toContain('Active Phlebos');
  expect(pinsHtml).toContain('Pending Coverage');
  expect(pinsHtml).toContain('248001');

  qc.setQueryData(['admin', 'pricing-config'], {
    homeCollectionSlabs: [
      { _id: 'hc-a', name: 'Category A', description: 'Same Day', ruleType: 'HOME_COLLECTION', collectionChargePaise: 20000, markupPaise: 0, commissionBps: 0, phleboPayoutPaise: 0, isActive: true },
    ],
    platformFeeSlabs: [
      { _id: 'pf-a', name: 'Category A', description: 'Above ₹2,000', ruleType: 'PLATFORM_FEE', collectionChargePaise: 0, markupPaise: 30000, commissionBps: 0, phleboPayoutPaise: 0, minOrderPaise: 200001, maxOrderPaise: null, isActive: true },
    ],
    paymentGatewayFees: [
      { _id: 'gw-1', name: 'Payment Gateway MDR', description: 'MDR', ruleType: 'PAYMENT_GATEWAY', percentageBps: 290, collectionChargePaise: 0, markupPaise: 0, commissionBps: 290, phleboPayoutPaise: 0, isActive: false },
    ],
    combinedGatewayPct: 0,
    agentPayoutRules: [],
    officialPackages: [
      { _id: 'pkg-1', name: 'Basic Health Package', pricePaise: 74900, mrpPaise: 135500, b2bCostPaise: null },
    ],
    centralCatalogueStandaloneCount: 37,
  });
  const pricingHtml = renderInPortal(<AdminPortalWorkspace routePath="pricing-slabs" />, stateUser, qc);
  expect(pricingHtml).toContain('Live Diagnostic Net Profit Calculator');
  expect(pricingHtml).toContain('Home Collection Slabs');
  expect(pricingHtml).toContain('Platform Fee Slabs');
  expect(pricingHtml).toContain('Payment Gateway Fee');
  expect(pricingHtml).toContain('Basic Health Package');
});
