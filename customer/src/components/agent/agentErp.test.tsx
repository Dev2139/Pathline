import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { EnterpriseShell } from '@pathline/shared-ui';
import {
  BookOpen,
  CalendarDays,
  CircleHelp,
  CircleUserRound,
  FileText,
  Headset,
  LayoutDashboard,
  PhoneCall,
  Trophy,
  UserRoundPlus,
  Wallet,
} from 'lucide-react';
import { AdminProfileDrawer } from '../admin/AdminProfileDrawer';
import { formatInr } from '../../services/agentPortalService';
import type {
  AgentAssignmentDto,
  AgentAwardsDto,
  AgentDashboardDto,
  AgentDocumentsDto,
  AgentEarningsDto,
  AgentFaqDto,
  AgentOfferDto,
} from '../../types/agent';
import { AgentAwardsView } from './AgentAwardsView';
import { AgentDashboardView } from './AgentDashboardView';
import { AgentFaqView, SopDocumentsView } from './AgentDocumentsFaqView';
import { AgentEarningsView } from './AgentEarningsView';
import { AgentMapRoute } from './AgentMapRoute';
import { AgentFloatingSupport, WhatsAppIcon, buildAgentSupportLinks } from './AgentSupportActions';
import { AgentSupportDeskModal } from './AgentSupportAndNotifications';
import { AssignmentExecutionView } from './AssignmentExecutionView';
import { LabHandoverView } from './LabHandoverView';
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

  const futureOfferExpiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const futureOfferDate = new Date(Date.now() + 5.5 * 3600 * 1000 + 86400000)
    .toISOString()
    .slice(0, 10);
  const offersWithValidWindow: AgentOfferDto[] = [
    {
      ...mockOffers[0]!,
      patientDisplayName: 'Sunita M.',
      servicePincode: '380015',
      appointmentDate: futureOfferDate,
      expiresAt: futureOfferExpiresAt,
    },
  ];

  it('renders Dashboard 8 KPI cards, live dispatch offers, and Gold milestone banner', () => {
    const html = renderToStaticMarkup(
      <AgentDashboardView
        dashboard={mockDashboard}
        offers={offersWithValidWindow}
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
    expect(html).toContain('Current Week Expected');
    expect(html).toContain('Lifetime Deliveries');
    expect(html).toContain('14/16');
    expect(html).toContain('PL-2026-9910');
    expect(html).toContain('Sunita M.');
    expect(html).toContain('PIN 380015');
    expect(html).toContain('Accept Pickup Request');
    expect(html).toContain('Gold Champion Goal');
    expect(html).toContain('96 orders remaining');
    expect(html).toContain('7 Days');
    expect(html).toContain('30 Days');
    expect(html).toContain('Lifetime');
  });

  it('renders Patient Queue filters and Execution doorstep payment + sample checklist for verified patients', () => {
    const queueHtml = renderToStaticMarkup(
      <PatientQueueView
        assignments={mockAssignments}
        onOpenAssignment={vi.fn()}
        onNavigateRegisterOrder={vi.fn()}
        onNavigateSection={vi.fn()}
      />,
    );
    expect(queueHtml).toContain('Ramesh Shah');
    expect(queueHtml).toContain('Business + Sample');
    expect(queueHtml).toContain('Apply Filters');
    expect(queueHtml).toContain('Reset Filters');
    expect(queueHtml).toContain('Custom Date Range');
    expect(queueHtml).toContain('Route Planner');
    expect(queueHtml).toContain('Sample Custody');
    expect(queueHtml).toContain('Lab Handover');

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
    expect(registerHtml).toContain('Sample Collection Only');
    expect(registerHtml).toContain('Business Generation Only');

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

    const arrivedOtpHtml = renderToStaticMarkup(
      <AssignmentExecutionView
        assignment={{ ...mockAssignments[0]!, status: 'AGENT_ARRIVED', requiresCollectionOtp: true, pinVerifiedAt: null }}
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
    expect(arrivedOtpHtml).toContain('Patient pickup OTP');
    expect(arrivedOtpHtml).not.toContain('Verify Patient PIN');
    expect(arrivedOtpHtml).toContain('Send Pickup OTP');

    const handoverOtpHtml = renderToStaticMarkup(
      <LabHandoverView
        assignments={[{ ...mockAssignments[0]!, status: 'SAMPLE_IN_TRANSIT' }]}
        onSubmitHandover={async () => undefined}
      />,
    );
    const dedicated = renderToStaticMarkup(
      <LabHandoverView
        assignments={[{ ...mockAssignments[0]!, status: 'SAMPLE_IN_TRANSIT', requiresCollectionOtp: true }]}
        onSubmitHandover={async () => undefined}
      />,
    );
    expect(dedicated).toContain('Send Drop OTP');
    expect(handoverOtpHtml).not.toContain('Send Drop OTP');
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

  it('renders exact reorganized Collection Agent sidebar without Trending Videos, plus SOP, FAQ, Support Modal & Floating Helplines', () => {
    const supportLinks = buildAgentSupportLinks({
      phone: '+91-8755245919',
      whatsapp: '918755245919',
      availability: '24/7 Operations Desk',
    });

    const sidebarHtml = renderToStaticMarkup(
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
            items: [
              { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { key: 'assignments', label: 'Patient Queue', icon: CalendarDays },
              { key: 'register-order', label: 'Register & Book Order', icon: UserRoundPlus },
            ],
          },
          {
            label: 'REWARDS & WALLET',
            items: [
              { key: 'earnings', label: 'Earnings & Payouts', icon: Wallet },
              { key: 'awards', label: 'Awards & 3-Tier Milestones', icon: Trophy },
            ],
          },
          {
            label: 'GUIDELINES & ACCOUNT',
            items: [
              { key: 'documents', label: 'SOP Documents', icon: BookOpen },
              { key: 'profile', label: 'Profile & Coverage PINs', icon: CircleUserRound },
            ],
          },
          {
            label: 'QUICK RESOURCES',
            items: [
              { key: 'quick-sop', label: 'Quick SOP (PDF)', icon: FileText, onClick: vi.fn() },
              { key: 'faq', label: 'FAQ Guide', icon: CircleHelp },
              { key: 'support', label: 'Live Support Desk', icon: Headset, onClick: vi.fn() },
            ],
          },
          {
            label: '24/7 HELPLINES',
            items: [
              { key: 'call-helpline', label: 'Call Helpline', icon: PhoneCall, href: supportLinks.telHref },
              {
                key: 'whatsapp-support',
                label: 'WhatsApp Support',
                icon: WhatsAppIcon,
                href: supportLinks.whatsappHref,
              },
            ],
          },
        ]}
        activeKey="dashboard"
        onSelectNav={vi.fn()}
        onLogout={vi.fn()}
      >
        <div>Body</div>
      </EnterpriseShell>,
    );

    expect(sidebarHtml).toContain('FIELD OPERATIONS');
    expect(sidebarHtml).toContain('REWARDS &amp; WALLET');
    expect(sidebarHtml).toContain('GUIDELINES &amp; ACCOUNT');
    expect(sidebarHtml).toContain('QUICK RESOURCES');
    expect(sidebarHtml).toContain('24/7 HELPLINES');
    expect(sidebarHtml).toContain('Quick SOP (PDF)');
    expect(sidebarHtml).toContain('Live Support Desk');
    expect(sidebarHtml).toContain('Call Helpline');
    expect(sidebarHtml).toContain('WhatsApp Support');
    expect(sidebarHtml).toContain('tel:+918755245919');
    expect(sidebarHtml).toContain('https://wa.me/918755245919');
    expect(sidebarHtml).not.toContain('Trending Videos');
    expect(sidebarHtml).not.toContain('youtube.com');

    const docs: AgentDocumentsDto = {
      manuals: [
        {
          id: 'sop-1',
          title: 'Standard Sample Collection Manual',
          category: 'Clinical Phlebotomy',
          description: 'SOP description',
          version: 'v2.6',
          updatedAt: 'Pathline Clinical QC',
          downloadAllowed: true,
          highlights: ['Verify PIN first'],
        },
      ],
      guides: [
        {
          id: 'g-1',
          title: 'Summer Cold Chain Protocol',
          category: 'Cold Chain',
          season: 'SUMMER',
          summary: 'Keep samples between 2C and 8C',
          steps: ['Use gel packs'],
          approvalStatus: 'APPROVED',
        },
      ],
    };
    const docsHtml = renderToStaticMarkup(<SopDocumentsView documents={docs} />);
    expect(docsHtml).toContain('Standard Sample Collection Manual');
    expect(docsHtml).toContain('Summer Cold Chain Protocol');
    expect(docsHtml).toContain('Summer SOPs');

    const faqData: AgentFaqDto = {
      helplinePhone: '+91-8755245919',
      whatsappNumber: '918755245919',
      helplineLabel: '24/7 Pathline Operations Control Room',
      faqs: [
        {
          id: 'faq-1',
          category: 'Sample Collection & Vials',
          question: 'Which vacuum tube is used for CBC?',
          answer: 'Lavender/Purple EDTA tube.',
        },
      ],
    };
    const faqHtml = renderToStaticMarkup(
      <AgentFaqView faqData={faqData} onNavigateSection={vi.fn()} onOpenSupportModal={vi.fn()} />,
    );
    expect(faqHtml).toContain('Phlebotomist Field Guide &amp; FAQs');
    expect(faqHtml).toContain('WhatsApp Dispatch Desk');

    const modalHtml = renderToStaticMarkup(
      <AgentSupportDeskModal
        open={true}
        onClose={vi.fn()}
        tickets={[]}
        onTicketCreated={vi.fn()}
      />,
    );
    expect(modalHtml).toContain('Field Operations &amp; Admin Support Desk');
    expect(modalHtml).toContain('Send to Admin Team');

    const floatingHtml = renderToStaticMarkup(
      <AgentFloatingSupport support={{ phone: '+91-8755245919', whatsapp: '918755245919' }} />,
    );
    expect(floatingHtml).toContain('tel:+918755245919');
    expect(floatingHtml).toContain('https://wa.me/918755245919');
  });
});
