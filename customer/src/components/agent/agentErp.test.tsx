import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { EnterpriseShell } from '@pathline/shared-ui';
import { LayoutDashboard } from 'lucide-react';
import { AdminProfileDrawer } from '../admin/AdminProfileDrawer';
import { formatInr } from '../../services/agentPortalService';
import type {
  AgentAssignmentDto,
  AgentAwardsDto,
  AgentDashboardDto,
  AgentEarningsDto,
  AgentOfferDto,
} from '../../types/agent';
import { AgentAwardsView } from './AgentAwardsView';
import { AgentDashboardView } from './AgentDashboardView';
import { AgentEarningsView } from './AgentEarningsView';
import { AgentMapRoute } from './AgentMapRoute';
import { AssignmentExecutionView } from './AssignmentExecutionView';
import { PatientQueueView } from './PatientQueueView';
import { RegisterBookOrderView } from './RegisterBookOrderView';

const mockDashboard: AgentDashboardDto = {
  profile: {
    id: 'agent-1',
    employeeCode: 'AG-0032',
    name: 'Hardik Patel',
    city: 'Ahmedabad',
    state: 'Gujarat',
    zone: 'Satellite',
    availability: 'ONLINE',
    agentType: 'PHLEBOTOMIST',
    qualification: 'DMLT',
    walletBalancePaise: 30000,
  },
  summary: {
    todayTarget: 10,
    todayAssigned: 3,
    todayCompleted: 1,
    pending: 2,
    todayEarningPaise: 15000,
    expectedTodayPaise: 30000,
    lifetimeDeliveries: 14,
    totalAssignedLifetime: 16,
    lastWeekReceivedPaise: 90000,
    currentWeekExpectedPaise: 60000,
    baseFeePaise: 15000,
    awaitingHandover: 1,
    delayed: 0,
  },
  activeMilestone: {
    tierName: 'Gold Champion Goal: Complete 100 Deliveries in 180 Days',
    current: 4,
    target: 100,
    progressPercent: 4,
    unlockCopy: 'Unlocks ₹30 Lakhs Term Insurance + Mobile Recharge + Silver Coins.',
  },
  charts: {
    dailySeries7d: [{ date: '2026-12-21', label: '21 Dec', collections: 1, earningsInr: 150 }],
    dailySeries30d: [{ date: '2026-12-21', label: '21 Dec', collections: 1, earningsInr: 150 }],
  },
  nextAssignment: null,
  synchronizedAt: '2026-12-21T10:00:00Z',
};

const mockOffers: AgentOfferDto[] = [
  {
    _id: 'bk-offer-1',
    bookingNumber: 'PL-2026-9910',
    collectionType: 'Home sample collection',
    locality: 'Ahmedabad · PIN 380015',
    appointmentDate: '2026-12-21',
    appointmentSlot: '08:00 – 09:00',
    testsSummary: ['Comprehensive Full Body Checkup'],
    testCount: 1,
    laboratoryName: 'Kaveri Pathology Lab',
    paymentStatus: 'PAID',
    totalPaise: 139900,
    leadSource: 'CUSTOMER_DIRECT',
    distanceKm: 2.3,
    expiresAt: '2026-12-21T18:00:00Z',
  },
];

const mockAssignments: AgentAssignmentDto[] = [
  {
    _id: 'bk-1',
    bookingNumber: 'PL-2026-1001',
    status: 'PATIENT_VERIFIED',
    city: 'Ahmedabad',
    pincode: '380015',
    appointmentDate: '2026-12-21',
    appointmentSlot: '09:00 – 10:00',
    laboratoryName: 'Kaveri Pathology Lab',
    testsSummary: ['CBC', 'HbA1c'],
    addressSummary: '14 Satellite Park, Ahmedabad',
    patientName: 'Ramesh Shah',
    collectionLocation: null,
    payoutPaise: 15000,
    totalPaise: 89900,
    paymentStatus: 'PENDING',
    leadSource: 'AGENT_SELF_COLLECT',
    pinVerifiedAt: '2026-12-21T09:05:00Z',
  },
];

describe('Collection Agent ERP UI Modules', () => {
  it('formats paise currency consistently without float noise', () => {
    expect(formatInr(15000)).toBe('₹150');
    expect(formatInr(15050)).toBe('₹150.50');
  });

  it('renders Dashboard 8 KPI cards, live dispatch offers, and Gold milestone banner', () => {
    const html = renderToStaticMarkup(
      <AgentDashboardView
        dashboard={mockDashboard}
        offers={mockOffers}
        assignments={mockAssignments}
        socketConnected={true}
        onAcceptOffer={vi.fn()}
        onSkipOffer={vi.fn()}
        onDeclineOffer={vi.fn()}
        onNavigateSection={vi.fn()}
        onOpenAssignment={vi.fn()}
      />,
    );

    expect(html).toContain("Today&#x27;s Target");
    expect(html).toContain('Lifetime Deliveries');
    expect(html).toContain('14/16');
    expect(html).toContain('PL-2026-9910');
    expect(html).toContain('Accept Pickup Request');
    expect(html).toContain('Gold Champion Goal');
  });

  it('renders Patient Queue filters and Execution doorstep payment + sample checklist for verified patients', () => {
    const queueHtml = renderToStaticMarkup(
      <PatientQueueView
        assignments={mockAssignments}
        onOpenAssignment={vi.fn()}
        onNavigateRegisterOrder={vi.fn()}
      />,
    );
    expect(queueHtml).toContain('Ramesh Shah');
    expect(queueHtml).toContain('Self-Booked');

    const execHtml = renderToStaticMarkup(
      <AssignmentExecutionView
        assignment={mockAssignments[0]!}
        agentLocation={null}
        onRefreshLocation={vi.fn()}
        onBack={vi.fn()}
        onUpdateStatus={async () => undefined}
        onVerifyPin={async () => undefined}
        onCollectPayment={async () => undefined}
        onCollectSample={async () => undefined}
        onGoToHandover={vi.fn()}
      />,
    );
    expect(execHtml).toContain('Collect Doorstep Payment');
    expect(execHtml).toContain('Clinical Sample Collection');
    expect(execHtml).toContain('Unique Tube / Vial Barcode ID');
  });

  it('renders Earnings wallet cards, 3-Tier Milestones, and Register Order routing options', () => {
    const earnings: AgentEarningsDto = {
      integrationStatus: 'ACTIVE',
      summary: {
        todayPaise: 15000,
        weekPaise: 45000,
        monthPaise: 120000,
        pendingPaise: 15000,
        paidPaise: 90000,
        walletBalancePaise: 30000,
        withdrawablePaise: 30000,
        lastWeekReceivedPaise: 60000,
        baseFeePaise: 15000,
        perKmPaise: 1000,
      },
      today: { totalPaise: 15000, completedCount: 1 },
      week: { totalPaise: 45000, completedCount: 3 },
      month: { totalPaise: 120000, completedCount: 8 },
      transactions: [],
      payouts: [],
    };
    const earningsHtml = renderToStaticMarkup(
      <AgentEarningsView earnings={earnings} onRefresh={vi.fn()} />,
    );
    expect(earningsHtml).toContain('Wallet Balance');
    expect(earningsHtml).toContain('₹300');
    expect(earningsHtml).toContain('Request Withdrawal');

    const awards: AgentAwardsDto = {
      walletBalancePaise: 30000,
      activeBannerTier: {
        key: 'GOLD_CHAMPION',
        badge: 'Gold Champion Tier',
        title: 'Business &amp; Sample Collection',
        subtitle: 'Lead + Collection',
        windowLabel: 'Target (180 Days)',
        current: 4,
        target: 100,
        unitLabel: 'Orders',
        progressPercent: 4,
        perks: ['₹30L Term Insurance'],
        ctaHint: '96 more orders to achieve Gold',
      },
      tiers: [
        {
          key: 'GOLD_CHAMPION',
          badge: 'Gold Champion Tier',
          title: 'Business & Sample Collection',
          subtitle: 'Lead + Collection',
          windowLabel: 'Target (180 Days)',
          current: 4,
          target: 100,
          unitLabel: 'Orders',
          progressPercent: 4,
          perks: ['₹30L Term Insurance'],
          ctaHint: '96 more orders to achieve Gold',
        },
      ],
      personalRewards: [],
    };
    const awardsHtml = renderToStaticMarkup(
      <AgentAwardsView awards={awards} guides={[]} onNavigateSection={vi.fn()} />,
    );
    expect(awardsHtml).toContain('Gold Champion Tier');
    expect(awardsHtml).toContain('4 / 100 Orders');

    const qc = new QueryClient();
    const registerHtml = renderToStaticMarkup(
      <QueryClientProvider client={qc}>
        <RegisterBookOrderView onOrderCreated={vi.fn()} onGoToQueue={vi.fn()} />
      </QueryClientProvider>,
    );
    expect(registerHtml).toContain('Collection Category Routing');
    expect(registerHtml).toContain('Business &amp; sample collection (Assigned to Me)');
    expect(registerHtml).toContain('Lead Generation Only');

    const transitPayHtml = renderToStaticMarkup(
      <AssignmentExecutionView
        assignment={{ ...mockAssignments[0]!, status: 'SAMPLE_IN_TRANSIT', paymentStatus: 'PENDING' }}
        agentLocation={null}
        onRefreshLocation={vi.fn()}
        onBack={vi.fn()}
        onUpdateStatus={async () => undefined}
        onVerifyPin={async () => undefined}
        onCollectPayment={async () => undefined}
        onCollectSample={async () => undefined}
        onGoToHandover={vi.fn()}
      />,
    );
    expect(transitPayHtml).toContain('Collect Doorstep Payment');
    expect(transitPayHtml).toContain('Proceed to Lab Handover Desk');

    const mapHtml = renderToStaticMarkup(
      <AgentMapRoute
        agentLocation={{ lat: 23.0225, lng: 72.5714, accuracy: 12 }}
        patientCoords={[72.52, 23.03]}
        patientAddress="Satellite Rd"
        laboratoryName="Kaveri Lab"
        city="Ahmedabad"
        stage="TO_LAB"
      />,
    );
    expect(mapHtml).toContain('Stage 2 • Transit to Laboratory');
    expect(mapHtml).toContain('Kaveri Lab');
  });

  it('renders Collection Agent modern EnterpriseShell and half-width profile drawer actions', () => {
    const qc = new QueryClient();
    const agentShellHtml = renderToStaticMarkup(
      <EnterpriseShell
        portalTitle="COLLECTION PARTNER"
        variant="admin-modern"
        collapsibleSidebar={false}
        showThemeToggle={false}
        profilePlacement="header"
        profileLabel="Collection Partner"
        userName="Vikram Rawat"
        userRole="COLLECTION_AGENT"
        navGroups={[
          {
            label: 'FIELD OPERATIONS',
            items: [{ key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
          },
        ]}
        activeKey="dashboard"
        onSelectNav={vi.fn()}
        onLogout={vi.fn()}
        renderProfileDrawer={() => <div>Agent drawer</div>}
      >
        <div>Agent Body</div>
      </EnterpriseShell>,
    );

    expect(agentShellHtml).toContain('COLLECTION PARTNER');
    expect(agentShellHtml).toContain('aria-label="Collection Partner profile menu"');
    expect(agentShellHtml).toContain('aria-haspopup="dialog"');
    expect(agentShellHtml).not.toContain('Collapse sidebar');
    expect(agentShellHtml).not.toContain('Toggle theme');
    expect(agentShellHtml).not.toContain('aria-label="Sign out"');

    const agentDrawerHtml = renderToStaticMarkup(
      <QueryClientProvider client={qc}>
        <AdminProfileDrawer
          user={{
            id: 'agent-1',
            name: 'Vikram Rawat',
            email: 'vikram@pathline.in',
            phone: '+91-9876543211',
            role: 'agent',
            assignedStates: ['Uttarakhand'],
          }}
          assignedState="Dehradun, Uttarakhand"
          portalScope="agent"
          onNavigate={vi.fn()}
          onLogout={vi.fn()}
          onClose={vi.fn()}
        />
      </QueryClientProvider>,
    );

    expect(agentDrawerHtml).toContain('Vikram Rawat');
    expect(agentDrawerHtml).toContain('Collection Partner Account');
    expect(agentDrawerHtml).toContain('Dehradun, Uttarakhand');
    expect(agentDrawerHtml).toContain('Profile &amp; Coverage PINs');
    expect(agentDrawerHtml).toContain('Earnings &amp; Payouts');
    expect(agentDrawerHtml).toContain('Save Name');
    expect(agentDrawerHtml).toContain('Update Password');
    expect(agentDrawerHtml).toContain('Logout');
  });
});
