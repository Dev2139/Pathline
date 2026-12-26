import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Banknote,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  RefreshCw,
  Wallet,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, EnterpriseBadge, KpiCard } from '@pathline/shared-ui';
import { useAdminPortal } from '../../context/AdminPortalContext.js';
import { formatInr, formatIstDateTime } from '../../utils/formatters.js';

interface CashLabSummary {
  laboratoryName: string;
  laboratoryId?: string;
  orderCount: number;
  cashCollectedPaise: number;
  settledPaise: number;
  unsettledPaise: number;
  doorstepPendingPaise: number;
}

interface CashOrderRow {
  _id: string;
  bookingNumber: string;
  patientName?: string;
  customerName?: string;
  customerPhoneMasked?: string;
  city?: string;
  state?: string;
  laboratoryName: string;
  assignedAgentName?: string;
  totalPaise: number;
  paymentStatus: string;
  manualPayment?: string;
  paymentCollectionMode?: string;
  paymentCollectionRef?: string;
  cashSettledToLab?: boolean;
  cashSettledAt?: string;
  cashSettlementRef?: string;
  cashSettlementNote?: string;
  appointmentDate?: string;
  status: string;
}

interface AgentPayoutRow {
  _id: string;
  agentId: string;
  agentName: string;
  agentPhone?: string;
  employeeCode?: string;
  city?: string;
  state?: string;
  periodLabel: string;
  totalPaise: number;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  payoutMethod?: string;
  destinationMasked?: string;
  utr?: string;
  rejectionReason?: string;
  requestedAt?: string;
  completedAt?: string;
  createdAt?: string;
}

export interface PaymentSettlementSummaryResponse {
  kpis: {
    totalCashCollectedPaise: number;
    totalDoorstepPendingPaise: number;
    labSettledPaise: number;
    labUnsettledPaise: number;
    cashOrdersCount: number;
    pendingAgentRequestsCount: number;
    pendingAgentPayoutsPaise: number;
    paidAgentPayoutsPaise: number;
  };
  labSummaries: CashLabSummary[];
  cashOrders: CashOrderRow[];
  agentPayouts: AgentPayoutRow[];
}

export const PaymentSettlementPage: React.FC = () => {
  const { adminApi: api, selectedStateFilter, selectedCityFilter } = useAdminPortal();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'cash' | 'agents'>('cash');

  const [settleTarget, setSettleTarget] = useState<
    | { type: 'single'; booking: CashOrderRow }
    | { type: 'bulk'; lab: CashLabSummary }
    | null
  >(null);
  const [settleRef, setSettleRef] = useState('');
  const [settleNote, setSettleNote] = useState('');

  const [payoutTarget, setPayoutTarget] = useState<
    | { type: 'pay'; payout: AgentPayoutRow }
    | { type: 'reject'; payout: AgentPayoutRow }
    | null
  >(null);
  const [payoutInput, setPayoutInput] = useState('');

  const q = useQuery({
    queryKey: ['admin-payment-settlements', selectedStateFilter, selectedCityFilter],
    queryFn: () => api.getPaymentSettlementsSummary(),
    staleTime: 15_000,
  });

  const settleSingleMut = useMutation({
    mutationFn: (vars: { bookingId: string; reference: string; note?: string }) =>
      api.settleCashBookingToLab(vars.bookingId, vars.reference, vars.note),
    onSuccess: () => {
      toast.success('Cash payment settled with laboratory.');
      setSettleTarget(null);
      setSettleRef('');
      setSettleNote('');
      void qc.invalidateQueries({ queryKey: ['admin-payment-settlements'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to settle cash'),
  });

  const settleBulkMut = useMutation({
    mutationFn: (vars: { laboratoryName: string; reference: string; note?: string }) =>
      api.bulkSettleCashToLab(vars.laboratoryName, vars.reference, vars.note),
    onSuccess: (res) => {
      toast.success(`Settled ${res.settledCount} cash booking(s) with laboratory.`);
      setSettleTarget(null);
      setSettleRef('');
      setSettleNote('');
      void qc.invalidateQueries({ queryKey: ['admin-payment-settlements'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to bulk settle cash'),
  });

  const payAgentMut = useMutation({
    mutationFn: (vars: { payoutId: string; utr: string }) =>
      api.payAgentWithdrawal(vars.payoutId, vars.utr),
    onSuccess: () => {
      toast.success('Agent withdrawal request marked as paid.');
      setPayoutTarget(null);
      setPayoutInput('');
      void qc.invalidateQueries({ queryKey: ['admin-payment-settlements'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to mark payout paid'),
  });

  const rejectAgentMut = useMutation({
    mutationFn: (vars: { payoutId: string; reason: string }) =>
      api.rejectAgentWithdrawal(vars.payoutId, vars.reason),
    onSuccess: () => {
      toast.success('Withdrawal rejected and funds restored to agent wallet.');
      setPayoutTarget(null);
      setPayoutInput('');
      void qc.invalidateQueries({ queryKey: ['admin-payment-settlements'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to reject withdrawal'),
  });

  const data = q.data;
  const kpis = data?.kpis;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-2xl font-extrabold text-[#101828]">
            Payment Settlement
          </h2>
          <p className="text-xs text-[#667085]">
            Track admin cash bookings, settle cash payments with partner laboratories, and pay
            collection agent withdrawal requests.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void q.refetch()}
          disabled={q.isFetching}
        >
          <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${q.isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Cash Collected (Admin)"
          value={formatInr(kpis?.totalCashCollectedPaise ?? 0)}
          hint={`${kpis?.cashOrdersCount ?? 0} cash / doorstep orders`}
          icon={Banknote}
          tone="yellow"
        />
        <KpiCard
          label="Unsettled to Labs"
          value={formatInr(kpis?.labUnsettledPaise ?? 0)}
          hint={`Settled: ${formatInr(kpis?.labSettledPaise ?? 0)}`}
          icon={Building2}
          tone="error"
        />
        <KpiCard
          label="Doorstep Pending"
          value={formatInr(kpis?.totalDoorstepPendingPaise ?? 0)}
          hint="Admin pay-at-doorstep bookings"
          icon={Clock}
          tone="info"
        />
        <KpiCard
          label="Agent Withdrawal Requests"
          value={formatInr(kpis?.pendingAgentPayoutsPaise ?? 0)}
          hint={`${kpis?.pendingAgentRequestsCount ?? 0} pending • Paid ${formatInr(kpis?.paidAgentPayoutsPaise ?? 0)}`}
          icon={Wallet}
          tone="success"
        />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E4E7EC] pb-3">
        <button
          type="button"
          onClick={() => setTab('cash')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
            tab === 'cash'
              ? 'bg-[#22C55E] text-white shadow-sm'
              : 'border border-[#E4E7EC] bg-white text-[#344054] hover:border-[#22C55E]'
          }`}
        >
          <Banknote className="h-4 w-4" />
          Cash Payments &amp; Lab Settlement
        </button>
        <button
          type="button"
          onClick={() => setTab('agents')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
            tab === 'agents'
              ? 'bg-[#22C55E] text-white shadow-sm'
              : 'border border-[#E4E7EC] bg-white text-[#344054] hover:border-[#22C55E]'
          }`}
        >
          <CreditCard className="h-4 w-4" />
          Agent Withdrawal Requests
          {(kpis?.pendingAgentRequestsCount ?? 0) > 0 ? (
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold">
              {kpis?.pendingAgentRequestsCount}
            </span>
          ) : null}
        </button>
      </div>

      {q.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : tab === 'cash' ? (
        <div className="space-y-6">
          {/* Lab Summary Cards */}
          {(data?.labSummaries ?? []).length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {data!.labSummaries.map((lab) => (
                <div
                  key={lab.laboratoryName}
                  className="flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-[#101828]">{lab.laboratoryName}</h3>
                      <EnterpriseBadge tone={lab.unsettledPaise > 0 ? 'warning' : 'success'}>
                        {lab.unsettledPaise > 0 ? 'Pending' : 'Settled'}
                      </EnterpriseBadge>
                    </div>
                    <p className="mt-1 text-xs text-[#667085]">{lab.orderCount} cash / doorstep booking(s)</p>
                    <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[#F8FAFC] p-3 text-xs">
                      <div>
                        <span className="text-[#667085]">Cash Collected</span>
                        <p className="font-extrabold text-[#101828]">{formatInr(lab.cashCollectedPaise)}</p>
                      </div>
                      <div>
                        <span className="text-[#667085]">Unsettled Due</span>
                        <p className="font-extrabold text-[#D97706]">{formatInr(lab.unsettledPaise)}</p>
                      </div>
                    </div>
                  </div>
                  {lab.unsettledPaise > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSettleTarget({ type: 'bulk', lab });
                        setSettleRef('');
                        setSettleNote('');
                      }}
                      className="mt-3 inline-flex h-9 w-full items-center justify-center rounded-xl bg-[#22C55E] px-3 text-xs font-bold text-white hover:bg-[#16A34A]"
                    >
                      Settle All ({formatInr(lab.unsettledPaise)})
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}

          {/* Cash Bookings Table */}
          <div className="overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
            <div className="border-b border-[#E4E7EC] px-5 py-3.5">
              <h3 className="text-sm font-extrabold text-[#101828]">Cash &amp; Doorstep Bookings</h3>
            </div>
            {(data?.cashOrders ?? []).length === 0 ? (
              <div className="p-8 text-center text-xs text-[#667085]">
                No cash or doorstep payment bookings found in this region yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-xs">
                  <thead className="bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                    <tr>
                      <th className="px-4 py-3">Booking</th>
                      <th className="px-4 py-3">Patient</th>
                      <th className="px-4 py-3">Partner Lab</th>
                      <th className="px-4 py-3">Agent</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3">Mode</th>
                      <th className="px-4 py-3">Lab Settlement</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2F4F7]">
                    {data!.cashOrders.map((row) => {
                      const isCashPaid =
                        row.manualPayment === 'CASH_PAID' ||
                        (row.paymentCollectionMode === 'CASH' && row.paymentStatus === 'PAID');
                      return (
                        <tr key={row._id} className="hover:bg-[#FAFAFA]">
                          <td className="whitespace-nowrap px-4 py-3 font-bold text-[#101828]">
                            {row.bookingNumber}
                            <span className="block text-[10px] font-normal text-[#667085]">
                              {row.appointmentDate ?? '—'}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-semibold text-[#101828]">
                              {row.patientName || row.customerName || '—'}
                            </span>
                            <span className="block text-[10px] text-[#667085]">
                              {row.city || '—'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-[#344054]">{row.laboratoryName}</td>
                          <td className="px-4 py-3 text-[#344054]">
                            {row.assignedAgentName || 'Unassigned'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-extrabold text-[#101828]">
                            {formatInr(row.totalPaise)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <EnterpriseBadge tone={isCashPaid ? 'info' : 'warning'}>
                              {isCashPaid ? 'Cash Paid' : 'Doorstep Pending'}
                            </EnterpriseBadge>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            {row.cashSettledToLab ? (
                              <div>
                                <EnterpriseBadge tone="success">Settled</EnterpriseBadge>
                                <span className="mt-0.5 block text-[10px] text-[#667085]">
                                  Ref: {row.cashSettlementRef}
                                </span>
                              </div>
                            ) : (
                              <EnterpriseBadge tone="warning">Unsettled</EnterpriseBadge>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            {isCashPaid && !row.cashSettledToLab ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSettleTarget({ type: 'single', booking: row });
                                  setSettleRef('');
                                  setSettleNote('');
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#22C55E] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#16A34A]"
                              >
                                <CheckCircle2 className="h-3 w-3" /> Settle Lab
                              </button>
                            ) : row.cashSettledToLab ? (
                              <span className="text-[11px] text-[#15803D] font-semibold">Done</span>
                            ) : (
                              <span className="text-[11px] text-[#667085]">Await Cash</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
          <div className="border-b border-[#E4E7EC] px-5 py-3.5">
            <h3 className="text-sm font-extrabold text-[#101828]">
              Collection Agent Withdrawal Requests
            </h3>
          </div>
          {(data?.agentPayouts ?? []).length === 0 ? (
            <div className="p-8 text-center text-xs text-[#667085]">
              No withdrawal requests from collection agents yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                  <tr>
                    <th className="px-4 py-3">Agent</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Method &amp; Destination</th>
                    <th className="px-4 py-3">Requested</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2F4F7]">
                  {data!.agentPayouts.map((p) => (
                    <tr key={p._id} className="hover:bg-[#FAFAFA]">
                      <td className="px-4 py-3">
                        <span className="font-bold text-[#101828]">{p.agentName}</span>
                        <span className="block text-[10px] text-[#667085]">
                          {p.employeeCode || '—'} • {p.city || '—'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-extrabold text-[#101828]">
                        {formatInr(p.totalPaise)}
                      </td>
                      <td className="px-4 py-3 text-[#344054]">
                        <span className="font-semibold">{p.payoutMethod}</span>
                        <span className="block text-[10px] text-[#667085]">
                          {p.destinationMasked || '—'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-[#667085]">
                        {formatIstDateTime(p.requestedAt || p.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <EnterpriseBadge
                          tone={
                            p.status === 'COMPLETED'
                              ? 'success'
                              : p.status === 'FAILED'
                                ? 'error'
                                : 'warning'
                          }
                        >
                          {p.status}
                        </EnterpriseBadge>
                        {p.utr ? (
                          <span className="mt-0.5 block text-[10px] text-[#15803D]">
                            UTR: {p.utr}
                          </span>
                        ) : p.rejectionReason ? (
                          <span className="mt-0.5 block text-[10px] text-rose-600">
                            {p.rejectionReason}
                          </span>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {p.status === 'PENDING' || p.status === 'PROCESSING' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setPayoutTarget({ type: 'pay', payout: p });
                                setPayoutInput('');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#22C55E] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#16A34A]"
                            >
                              <CheckCircle2 className="h-3 w-3" /> Mark Paid
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPayoutTarget({ type: 'reject', payout: p });
                                setPayoutInput('');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                            >
                              <XCircle className="h-3 w-3" /> Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#667085]">Processed</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Settle Cash to Lab Modal */}
      {settleTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-xl">
            <h3 className="mb-3 font-heading text-base font-extrabold text-[#101828]">
              {settleTarget.type === 'bulk'
                ? `Settle All Cash — ${settleTarget.lab.laboratoryName}`
                : `Settle Cash — ${settleTarget.booking.bookingNumber}`}
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!settleRef.trim()) return;
                if (settleTarget.type === 'single') {
                  settleSingleMut.mutate({
                    bookingId: settleTarget.booking._id,
                    reference: settleRef.trim(),
                    note: settleNote.trim() || undefined,
                  });
                } else {
                  settleBulkMut.mutate({
                    laboratoryName: settleTarget.lab.laboratoryName,
                    reference: settleRef.trim(),
                    note: settleNote.trim() || undefined,
                  });
                }
              }}
              className="space-y-4 text-xs"
            >
              <div className="rounded-xl bg-[#ECFDF5] p-3 text-[#065F46]">
                Amount to settle:{' '}
                <strong>
                  {formatInr(
                    settleTarget.type === 'bulk'
                      ? settleTarget.lab.unsettledPaise
                      : settleTarget.booking.totalPaise,
                  )}
                </strong>
              </div>
              <div>
                <label className="mb-1 block font-bold text-[#344054]">
                  Payment Reference / UTR / Receipt *
                </label>
                <input
                  type="text"
                  required
                  value={settleRef}
                  onChange={(e) => setSettleRef(e.target.value)}
                  placeholder="e.g. UTR123456789 or CASH-LAB-01"
                  className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3 outline-none focus:border-[#22C55E]"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-[#344054]">Note (Optional)</label>
                <input
                  type="text"
                  value={settleNote}
                  onChange={(e) => setSettleNote(e.target.value)}
                  placeholder="Settled directly with lab manager"
                  className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3 outline-none focus:border-[#22C55E]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setSettleTarget(null)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={settleSingleMut.isPending || settleBulkMut.isPending}
                  className="bg-[#22C55E] font-bold text-white hover:bg-[#16A34A]"
                >
                  Confirm Settlement
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Agent Payout Modal */}
      {payoutTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-xl">
            <h3 className="mb-3 font-heading text-base font-extrabold text-[#101828]">
              {payoutTarget.type === 'pay'
                ? `Pay Agent Withdrawal — ${payoutTarget.payout.agentName}`
                : `Reject Withdrawal — ${payoutTarget.payout.agentName}`}
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!payoutInput.trim()) return;
                if (payoutTarget.type === 'pay') {
                  payAgentMut.mutate({
                    payoutId: payoutTarget.payout._id,
                    utr: payoutInput.trim(),
                  });
                } else {
                  rejectAgentMut.mutate({
                    payoutId: payoutTarget.payout._id,
                    reason: payoutInput.trim(),
                  });
                }
              }}
              className="space-y-4 text-xs"
            >
              <div className="rounded-xl bg-[#F8FAFC] p-3 text-[#344054]">
                Amount: <strong>{formatInr(payoutTarget.payout.totalPaise)}</strong> •{' '}
                {payoutTarget.payout.payoutMethod} ({payoutTarget.payout.destinationMasked || '—'})
              </div>
              <div>
                <label className="mb-1 block font-bold text-[#344054]">
                  {payoutTarget.type === 'pay'
                    ? 'Bank UTR / UPI Transaction Reference *'
                    : 'Rejection Reason *'}
                </label>
                <input
                  type="text"
                  required
                  value={payoutInput}
                  onChange={(e) => setPayoutInput(e.target.value)}
                  placeholder={
                    payoutTarget.type === 'pay'
                      ? 'e.g. 436123987654'
                      : 'e.g. Incorrect UPI ID, please update profile'
                  }
                  className="h-10 w-full rounded-xl border border-[#E4E7EC] px-3 outline-none focus:border-[#22C55E]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setPayoutTarget(null)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={payAgentMut.isPending || rejectAgentMut.isPending}
                  className={
                    payoutTarget.type === 'pay'
                      ? 'bg-[#22C55E] font-bold text-white hover:bg-[#16A34A]'
                      : 'bg-rose-600 font-bold text-white hover:bg-rose-700'
                  }
                >
                  {payoutTarget.type === 'pay' ? 'Confirm Paid' : 'Reject & Restore Balance'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
};
