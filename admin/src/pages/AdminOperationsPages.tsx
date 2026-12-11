import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Lock, Plus, UserCheck } from 'lucide-react';
import { Button, EnterpriseBadge, SideDrawer } from '@pathline/shared-ui';
import { VALID_BOOKING_TRANSITIONS, type BookingState } from '@pathline/shared-types';
import { adminApi, type BookingRecord } from '../services/adminApi';

function formatInr(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(paise / 100));
}

export const AdminBookingsView: React.FC = () => {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<BookingRecord | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState('');

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ['admin', 'bookings', statusFilter, search],
    queryFn: () => adminApi.getBookings({ status: statusFilter, q: search }),
  });

  const { data: agents = [] } = useQuery({
    queryKey: ['admin', 'agents'],
    queryFn: () => adminApi.getAgents(),
  });

  const assignMutation = useMutation({
    mutationFn: ({ bookingId, agentId }: { bookingId: string; agentId: string }) =>
      adminApi.assignAgent(bookingId, agentId),
    onSuccess: (updated) => {
      toast.success(`Assigned agent to ${updated.bookingNumber}`);
      setSelected(updated);
      void qc.invalidateQueries({ queryKey: ['admin', 'bookings'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Assignment failed'),
  });

  const transitionMutation = useMutation({
    mutationFn: ({ bookingId, nextStatus }: { bookingId: string; nextStatus: string }) =>
      adminApi.transitionBooking(bookingId, nextStatus),
    onSuccess: (updated) => {
      toast.success(`${updated.bookingNumber} transitioned to ${updated.status}`);
      setSelected(updated);
      void qc.invalidateQueries({ queryKey: ['admin', 'bookings'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Transition rejected'),
  });

  const phlebotomists = agents.filter(
    (a) => a.approvalStatus === 'APPROVED' && a.agentType === 'PHLEBOTOMIST',
  );

  const allowedNext = selected
    ? VALID_BOOKING_TRANSITIONS[selected.status as BookingState] ?? []
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101828]">
            Booking & Dispatch Management
          </h1>
          <p className="text-sm text-[#667085]">
            Enforced booking lifecycle state machine and phlebotomist assignment.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search booking #, customer, lab..."
            className="h-10 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter booking status"
            className="h-10 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-medium"
          >
            <option value="ALL">All Statuses</option>
            <option value="AGENT_ASSIGNMENT_PENDING">Assignment Pending</option>
            <option value="AGENT_ASSIGNED">Agent Assigned</option>
            <option value="AGENT_EN_ROUTE">Agent En Route</option>
            <option value="SAMPLE_COLLECTED">Sample Collected</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="p-3.5">Booking #</th>
              <th className="p-3.5">Customer & City</th>
              <th className="p-3.5">Laboratory</th>
              <th className="p-3.5">Appointment</th>
              <th className="p-3.5">Phlebotomist</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Amount</th>
              <th className="p-3.5 text-right">Manage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="p-6 text-center text-[#667085]">
                  Loading bookings...
                </td>
              </tr>
            ) : (
              bookings.map((b) => (
                <tr key={b._id} className="hover:bg-[#FFF9E5]/40">
                  <td className="p-3.5 font-bold text-[#101828]">{b.bookingNumber}</td>
                  <td className="p-3.5">
                    <p className="font-semibold text-[#101828]">{b.customerName}</p>
                    <p className="text-[#667085]">{b.city} • {b.pincode}</p>
                  </td>
                  <td className="p-3.5">{b.laboratoryName}</td>
                  <td className="p-3.5">
                    <p>{b.appointmentDate}</p>
                    <p className="text-[#667085]">{b.appointmentSlot}</p>
                  </td>
                  <td className="p-3.5">{b.assignedAgentName ?? 'Unassigned'}</td>
                  <td className="p-3.5">
                    <EnterpriseBadge tone="yellow">{b.status.replace(/_/g, ' ')}</EnterpriseBadge>
                  </td>
                  <td className="p-3.5 text-right font-bold tabular-nums">
                    {formatInr(b.totalPaise)}
                  </td>
                  <td className="p-3.5 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelected(b);
                        setSelectedAgentId('');
                      }}
                    >
                      Inspect
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <SideDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={`Booking ${selected?.bookingNumber ?? ''}`}
      >
        {selected ? (
          <div className="space-y-6 text-sm">
            <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4 space-y-1.5">
              <p><strong>Customer:</strong> {selected.customerName} ({selected.customerPhoneMasked})</p>
              <p><strong>Address:</strong> {selected.addressSummary}</p>
              <p><strong>Laboratory:</strong> {selected.laboratoryName}</p>
              <p><strong>Tests:</strong> {selected.testsSummary.join(', ')}</p>
              <p><strong>Current Status:</strong> {selected.status}</p>
            </div>

            <div className="space-y-3 rounded-xl border border-[#E4E7EC] p-4">
              <h4 className="flex items-center gap-2 font-bold text-[#101828]">
                <UserCheck className="h-4 w-4 text-[#A16207]" />
                Assign Qualified Phlebotomist
              </h4>
              <select
                value={selectedAgentId}
                onChange={(e) => setSelectedAgentId(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs"
              >
                <option value="">Select approved phlebotomist...</option>
                {phlebotomists.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.fullName} — {a.city} ({a.zone})
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                disabled={!selectedAgentId || assignMutation.isPending}
                className="w-full bg-[#FFCC00] hover:bg-[#F5B800] text-[#101828]"
                onClick={() =>
                  assignMutation.mutate({ bookingId: selected._id, agentId: selectedAgentId })
                }
              >
                Assign Phlebotomist
              </Button>
            </div>

            <div className="space-y-3 rounded-xl border border-[#E4E7EC] p-4">
              <h4 className="font-bold text-[#101828]">Valid State Transitions</h4>
              {allowedNext.length === 0 ? (
                <p className="text-xs text-[#667085]">Terminal state reached.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {allowedNext.map((next) => (
                    <Button
                      key={next}
                      size="sm"
                      variant="outline"
                      disabled={transitionMutation.isPending}
                      onClick={() =>
                        transitionMutation.mutate({ bookingId: selected._id, nextStatus: next })
                      }
                    >
                      Move to {next.replace(/_/g, ' ')}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </SideDrawer>
    </div>
  );
};

export const AdminCatalogueTestsView: React.FC = () => {
  const qc = useQueryClient();
  const { data: tests = [] } = useQuery({
    queryKey: ['admin', 'tests'],
    queryFn: () => adminApi.getTests(),
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form, setForm] = useState({
    code: '',
    name: '',
    categorySlug: 'full-body-checkup',
    sampleType: 'Serum (3 ml)',
    parameterCount: 5,
    mrpPaise: 70000,
    pricePaise: 49900,
    laboratoryName: 'Arogya Central Diagnostics (Demo)',
  });

  const createMutation = useMutation({
    mutationFn: () => adminApi.createTest(form),
    onSuccess: (created) => {
      toast.success(`Created test ${created.code} in MongoDB`);
      setDrawerOpen(false);
      void qc.invalidateQueries({ queryKey: ['admin', 'tests'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to create test'),
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101828]">
            Diagnostic Test Catalogue
          </h1>
          <p className="text-sm text-[#667085]">
            Manage master tests & laboratory offerings persisted in MongoDB.
          </p>
        </div>
        <Button
          size="sm"
          className="bg-[#FFCC00] hover:bg-[#F5B800] text-[#101828]"
          onClick={() => setDrawerOpen(true)}
        >
          <Plus className="mr-1.5 h-4 w-4" /> Create Test
        </Button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="p-3.5">Code</th>
              <th className="p-3.5">Test Name</th>
              <th className="p-3.5">Category</th>
              <th className="p-3.5">Sample</th>
              <th className="p-3.5">Laboratory</th>
              <th className="p-3.5 text-right">Price</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {tests.map((t) => (
              <tr key={t._id}>
                <td className="p-3.5 font-bold text-[#A16207]">{t.code}</td>
                <td className="p-3.5 font-semibold text-[#101828]">{t.name}</td>
                <td className="p-3.5">{t.categorySlug}</td>
                <td className="p-3.5">{t.sampleType}</td>
                <td className="p-3.5">{t.laboratoryName}</td>
                <td className="p-3.5 text-right font-bold tabular-nums">{formatInr(t.pricePaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <SideDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Create Diagnostic Test">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-semibold text-[#344054]">Test Code</label>
            <input
              required
              value={form.code}
              onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
              placeholder="e.g. TSH-02"
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Test Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Thyroid Stimulating Hormone (Ultrasensitive)"
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#344054]">MRP (Paise)</label>
              <input
                type="number"
                required
                value={form.mrpPaise}
                onChange={(e) => setForm((f) => ({ ...f, mrpPaise: Number(e.target.value) }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#344054]">Offer Price (Paise)</label>
              <input
                type="number"
                required
                value={form.pricePaise}
                onChange={(e) => setForm((f) => ({ ...f, pricePaise: Number(e.target.value) }))}
                className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
              />
            </div>
          </div>
          <Button
            type="submit"
            disabled={createMutation.isPending}
            className="w-full bg-[#FFCC00] hover:bg-[#F5B800] text-[#101828]"
          >
            {createMutation.isPending ? 'Saving...' : 'Publish Test to MongoDB'}
          </Button>
        </form>
      </SideDrawer>
    </div>
  );
};

export const AdminReportsMetadataView: React.FC = () => {
  const { data: reports = [] } = useQuery({
    queryKey: ['admin', 'reports'],
    queryFn: () => adminApi.getReports(),
  });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101828]">
            Report Workflow Metadata
          </h1>
          <p className="text-sm text-[#667085]">
            Operational status tracking only. Clinical report PDFs and values are hidden from Admin.
          </p>
        </div>
        <EnterpriseBadge tone="info">
          <Lock className="mr-1 h-3 w-3" /> PHI Protected
        </EnterpriseBadge>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white shadow-sm">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr>
              <th className="p-3.5">Report #</th>
              <th className="p-3.5">Booking #</th>
              <th className="p-3.5">Test</th>
              <th className="p-3.5">Laboratory</th>
              <th className="p-3.5">Version</th>
              <th className="p-3.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {reports.map((r) => (
              <tr key={r._id}>
                <td className="p-3.5 font-bold text-[#101828]">{r.reportNumber}</td>
                <td className="p-3.5">{r.bookingNumber}</td>
                <td className="p-3.5">{r.testName}</td>
                <td className="p-3.5">{r.laboratoryName}</td>
                <td className="p-3.5">v{r.version}</td>
                <td className="p-3.5">
                  <EnterpriseBadge tone={r.status === 'PUBLISHED' ? 'success' : 'yellow'}>
                    {r.status.replace(/_/g, ' ')}
                  </EnterpriseBadge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminGenericListView: React.FC<{ section: 'labs' | 'agents' | 'samples' | 'finance' | 'support' }> = ({
  section,
}) => {
  const { data: labs = [] } = useQuery({ queryKey: ['admin', 'labs'], queryFn: adminApi.getLabs, enabled: section === 'labs' });
  const { data: agents = [] } = useQuery({ queryKey: ['admin', 'agents'], queryFn: adminApi.getAgents, enabled: section === 'agents' });
  const { data: samples = [] } = useQuery({ queryKey: ['admin', 'samples'], queryFn: adminApi.getSamples, enabled: section === 'samples' });
  const { data: txs = [] } = useQuery({ queryKey: ['admin', 'txs'], queryFn: adminApi.getTransactions, enabled: section === 'finance' });
  const { data: tickets = [] } = useQuery({ queryKey: ['admin', 'tickets'], queryFn: adminApi.getTickets, enabled: section === 'support' });

  if (section === 'labs') {
    return (
      <div className="space-y-4">
        <h1 className="font-heading text-2xl font-extrabold text-[#101828]">Partner Laboratories</h1>
        <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
              <tr><th className="p-3.5">Laboratory</th><th className="p-3.5">City & Area</th><th className="p-3.5">Status</th><th className="p-3.5">Turnaround</th></tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {labs.map((l) => (
                <tr key={l._id}><td className="p-3.5 font-bold">{l.name}</td><td className="p-3.5">{l.branchArea}, {l.city}</td><td className="p-3.5"><EnterpriseBadge tone={l.verificationStatus === 'APPROVED' ? 'success' : 'warning'}>{l.verificationStatus}</EnterpriseBadge></td><td className="p-3.5">{l.reportTurnaroundHours} hrs</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (section === 'agents') {
    return (
      <div className="space-y-4">
        <h1 className="font-heading text-2xl font-extrabold text-[#101828]">Collection Professionals</h1>
        <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
              <tr><th className="p-3.5">Name</th><th className="p-3.5">Qualification</th><th className="p-3.5">City & Zone</th><th className="p-3.5">Availability</th><th className="p-3.5">Approval</th></tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {agents.map((a) => (
                <tr key={a._id}><td className="p-3.5 font-bold">{a.fullName}</td><td className="p-3.5">{a.agentType}</td><td className="p-3.5">{a.city} • {a.zone}</td><td className="p-3.5"><EnterpriseBadge tone={a.availability === 'ONLINE' ? 'success' : 'neutral'}>{a.availability}</EnterpriseBadge></td><td className="p-3.5">{a.approvalStatus}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (section === 'samples') {
    return (
      <div className="space-y-4">
        <h1 className="font-heading text-2xl font-extrabold text-[#101828]">Sample Chain of Custody</h1>
        <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
              <tr><th className="p-3.5">Sample Barcode</th><th className="p-3.5">Booking #</th><th className="p-3.5">Type</th><th className="p-3.5">Custody Holder</th><th className="p-3.5">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {samples.map((s) => (
                <tr key={s._id}><td className="p-3.5 font-bold text-[#A16207]">{s.sampleCode}</td><td className="p-3.5">{s.bookingNumber}</td><td className="p-3.5">{s.sampleType}</td><td className="p-3.5">{s.currentCustodyHolder}</td><td className="p-3.5"><EnterpriseBadge tone="info">{s.status}</EnterpriseBadge></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (section === 'finance') {
    return (
      <div className="space-y-4">
        <h1 className="font-heading text-2xl font-extrabold text-[#101828]">Transactions & Payments</h1>
        <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
              <tr><th className="p-3.5">Transaction Ref</th><th className="p-3.5">Booking #</th><th className="p-3.5">Customer</th><th className="p-3.5">Method</th><th className="p-3.5">Status</th><th className="p-3.5 text-right">Amount</th></tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {txs.map((tx) => (
                <tr key={tx._id}><td className="p-3.5 font-bold">{tx.transactionRef}</td><td className="p-3.5">{tx.bookingNumber}</td><td className="p-3.5">{tx.customerName}</td><td className="p-3.5">{tx.method}</td><td className="p-3.5"><EnterpriseBadge tone="success">{tx.status}</EnterpriseBadge></td><td className="p-3.5 text-right font-bold tabular-nums">{formatInr(tx.amountPaise)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="font-heading text-2xl font-extrabold text-[#101828]">Support Tickets</h1>
      <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
            <tr><th className="p-3.5">Ticket #</th><th className="p-3.5">Customer</th><th className="p-3.5">Category</th><th className="p-3.5">Subject</th><th className="p-3.5">Priority</th><th className="p-3.5">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {tickets.map((t) => (
              <tr key={t._id}><td className="p-3.5 font-bold">{t.ticketNumber}</td><td className="p-3.5">{t.customerName}</td><td className="p-3.5">{t.category}</td><td className="p-3.5">{t.subject}</td><td className="p-3.5"><EnterpriseBadge tone="warning">{t.priority}</EnterpriseBadge></td><td className="p-3.5"><EnterpriseBadge tone="info">{t.status}</EnterpriseBadge></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
