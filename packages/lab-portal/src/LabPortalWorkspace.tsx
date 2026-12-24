import React, { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@pathline/shared-ui';
import { useLabPortal } from './context/LabPortalContext.js';
import {
  canRoleAccessLabSection,
  canRoleViewFinance,
  formatLabStatus,
  type LabNavTab,
} from './utils/labFormatters.js';
import { LabDashboardPage } from './pages/LabDashboardPage.js';
import { LabWorklistPage } from './pages/LabWorklistPage.js';
import { LabBookingsPage } from './pages/LabBookingsPage.js';
import { LabSamplesPage } from './pages/LabSamplesPage.js';
import { LabProcessingPage, LabResultEntryPage } from './pages/LabProcessingResultsPage.js';
import { LabApprovalsPage, LabReportsPage } from './pages/LabReportsPage.js';
import { LabQualityControlPage, LabSlaEscalationsPage } from './pages/LabQualitySlaPages.js';
import { LabAnalyticsPage, LabFinancePage } from './pages/LabAnalyticsFinancePages.js';
import { LabCataloguePage } from './pages/LabCataloguePage.js';
import {
  LabGrievancesPage,
  LabProfilePage,
  LabSettingsPage,
  LabTeamPage,
} from './pages/LabOperationsMgmtPages.js';

export const LabPortalWorkspace: React.FC<{ activeTab: LabNavTab }> = ({ activeTab }) => {
  const { api, staff, onNavigate } = useLabPortal();
  const qc = useQueryClient();

  const canBookings = canRoleAccessLabSection(staff.role, 'bookings');
  const canSamples = canRoleAccessLabSection(staff.role, 'samples');
  const canCatalogue = canRoleAccessLabSection(staff.role, 'catalogue');

  const bookingsQ = useQuery({
    queryKey: ['lab', 'bookings', staff.laboratoryId ?? staff.id],
    queryFn: () => api.getBookings(),
    refetchInterval: 15_000,
    enabled: canBookings && activeTab === 'bookings',
  });

  const samplesQ = useQuery({
    queryKey: ['lab', 'samples', staff.laboratoryId ?? staff.id],
    queryFn: () => api.getSamples(),
    refetchInterval: 15_000,
    enabled: canSamples && activeTab === 'samples',
  });

  const reportsQ = useQuery({
    queryKey: ['lab', 'reports', staff.laboratoryId ?? staff.id],
    queryFn: () => api.getReports(),
    refetchInterval: 15_000,
    enabled: ['processing', 'results', 'approvals', 'published'].includes(activeTab),
  });

  const catalogueQ = useQuery({
    queryKey: ['lab', 'catalogue', staff.laboratoryId ?? staff.id],
    queryFn: () => api.getCatalogue(),
    enabled: canCatalogue && ['results', 'catalogue'].includes(activeTab),
  });

  const refreshAll = useCallback(() => {
    void qc.invalidateQueries({ queryKey: ['lab'] });
  }, [qc]);

  const accessDenied =
    (activeTab === 'settlements' && !canRoleViewFinance(staff.role)) ||
    !canRoleAccessLabSection(staff.role, activeTab);

  if (accessDenied) {
    return (
      <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-6 text-xs text-[#92400E]">
        <div className="flex items-center gap-2 font-bold text-[#101828]">
          <ShieldAlert className="h-4 w-4 text-[#D97706]" />
          Role Authorization Required
        </div>
        <p className="mt-2">
          Your current role (<strong>{formatLabStatus(staff.role).label}</strong>) does not have permission to view this laboratory module.
        </p>
        <Button size="sm" className="mt-4" onClick={() => onNavigate('dashboard')}>
          Return to Lab Overview
        </Button>
      </div>
    );
  }

  const failed=[bookingsQ,samplesQ,reportsQ,catalogueQ].find(q=>q.isEnabled&&q.isError);
  if(failed){
    const status=(failed.error as {status?:number})?.status;
    return <div role="alert" className="rounded-xl border bg-white p-6">
      {status===403?'Your role cannot access these records.':status===401?'Please sign in again.':status===0?'Network unavailable.':failed.data?'These records may be out of date.':'Unable to load laboratory records.'}
      <button className="ml-3 font-semibold underline" onClick={()=>void failed.refetch()}>Retry</button>
    </div>;
  }
  switch (activeTab) {
    case 'dashboard':
      return <LabDashboardPage />;
    case 'worklist':
      return <LabWorklistPage />;
    case 'bookings':
      return (
        <LabBookingsPage
          bookings={bookingsQ.data ?? []}
          loading={bookingsQ.isFetching || bookingsQ.isLoading}
          onRefresh={refreshAll}
        />
      );
    case 'samples':
      return (
        <LabSamplesPage
          samples={samplesQ.data ?? []}
          loading={samplesQ.isFetching || samplesQ.isLoading}
          onRefresh={refreshAll}
        />
      );
    case 'processing':
      return (
        <LabProcessingPage
          reports={reportsQ.data ?? []}
          loading={reportsQ.isFetching || reportsQ.isLoading}
          onRefresh={refreshAll}
          onOpenResults={() => onNavigate('results')}
        />
      );
    case 'results':
      return (
        <LabResultEntryPage
          reports={reportsQ.data ?? []}
          catalogueTests={catalogueQ.data?.tests ?? []}
          onRefresh={refreshAll}
        />
      );
    case 'approvals':
      return (
        <LabApprovalsPage
          reports={reportsQ.data ?? []}
          loading={reportsQ.isFetching || reportsQ.isLoading}
          onRefresh={refreshAll}
        />
      );
    case 'published':
      return (
        <LabReportsPage
          reports={reportsQ.data ?? []}
          loading={reportsQ.isFetching || reportsQ.isLoading}
          onRefresh={refreshAll}
        />
      );
    case 'quality':
      return <LabQualityControlPage />;
    case 'sla':
      return <LabSlaEscalationsPage />;
    case 'analytics':
      return <LabAnalyticsPage />;
    case 'settlements':
      return <LabFinancePage />;
    case 'catalogue':
      return (
        <LabCataloguePage
          tests={catalogueQ.data?.tests ?? []}
          packages={catalogueQ.data?.packages ?? []}
          masterTests={catalogueQ.data?.masterTests ?? []}
          diseaseCategories={catalogueQ.data?.diseaseCategories ?? []}
          loading={catalogueQ.isFetching || catalogueQ.isLoading}
          onRefresh={refreshAll}
        />
      );
    case 'team':
      return <LabTeamPage />;
    case 'profile':
      return <LabProfilePage />;
    case 'grievances':
      return <LabGrievancesPage />;
    case 'settings':
      return <LabSettingsPage />;
    default:
      return <LabDashboardPage />;
  }
};
