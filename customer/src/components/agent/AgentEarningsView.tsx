import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  BadgeIndianRupee,
  CalendarClock,
  CheckCircle2,
  Download,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { EnterpriseBadge, KpiCard } from '@pathline/shared-ui';
import { agentPortalService, formatInr } from '../../services/agentPortalService';
import type { AgentEarningsDto, AgentProfileDto } from '../../types/agent';

interface AgentEarningsViewProps {
  earnings: AgentEarningsDto;
  profile?: AgentProfileDto | null;
  onRefresh: () => void;
}

export const AgentEarningsView: React.FC<AgentEarningsViewProps> = ({
  earnings,
  profile,
  onRefresh,
}) => {
  const { summary, transactions, payouts } = earnings;
  const minWithdrawalPaise = summary.minWithdrawalPaise ?? 20000;
  const minWithdrawalInr = Math.ceil(minWithdrawalPaise / 100);
  const maxWithdrawableInr = Math.floor(summary.withdrawablePaise / 100);
  const belowMinThreshold = summary.withdrawablePaise < minWithdrawalPaise;

  const [searchQuery, setSearchQuery] = useState('');
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawAmountInr, setWithdrawAmountInr] = useState(() =>
    maxWithdrawableInr > 0 ? String(maxWithdrawableInr) : '',
  );
  const [withdrawMethod, setWithdrawMethod] = useState<'UPI' | 'BANK_TRANSFER'>(
    profile?.agent?.payoutAccount?.mode === 'BANK' ? 'BANK_TRANSFER' : 'UPI',
  );
  const [upiId, setUpiId] = useState(profile?.agent?.payoutAccount?.upiId ?? '');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolderName, setAccountHolderName] = useState(
    profile?.agent?.payoutAccount?.accountHolderName ?? profile?.agent?.fullName ?? '',
  );
  const [ifscCode, setIfscCode] = useState(profile?.agent?.payoutAccount?.ifscCode ?? '');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (showWithdrawModal) {
      setWithdrawAmountInr(maxWithdrawableInr > 0 ? String(maxWithdrawableInr) : '');
    }
  }, [showWithdrawModal, maxWithdrawableInr]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return transactions;
    return transactions.filter((tx) =>
      `${tx.bookingNumber} ${tx.status} ${tx.remarks ?? ''} ${tx.payoutId ?? ''}`
        .toLowerCase()
        .includes(q),
    );
  }, [transactions, searchQuery]);

  const handleExportCsv = async () => {
    try {
      const blob = await agentPortalService.downloadEarningsCsv();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pathline-earnings-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to export earnings CSV.');
    }
  };

  const parsedAmountPaise = Math.round((Number(withdrawAmountInr) || 0) * 100);
  const amountError =
    belowMinThreshold
      ? `Minimum withdrawal threshold is ${formatInr(minWithdrawalPaise)}.`
      : parsedAmountPaise < minWithdrawalPaise
        ? `Enter at least ${formatInr(minWithdrawalPaise)}.`
        : parsedAmountPaise > summary.withdrawablePaise
          ? `Amount exceeds available balance (${formatInr(summary.withdrawablePaise)}).`
          : null;

  const handleRequestWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || amountError) return;
    setSubmitting(true);
    try {
      await agentPortalService.requestWithdrawal({
        method: withdrawMethod,
        amountPaise: parsedAmountPaise,
        ...(withdrawMethod === 'UPI'
          ? { upiId: upiId.trim() }
          : {
              accountNumber: accountNumber.trim() || undefined,
              accountHolderName: accountHolderName.trim() || undefined,
              ifscCode: ifscCode.trim().toUpperCase(),
            }),
      });
      toast.success('Withdrawal request submitted for settlement!');
      setShowWithdrawModal(false);
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to submit withdrawal request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-extrabold text-[#101828]">
            Phlebotomist Wallet &amp; Payouts Center
          </h2>
          <p className="text-xs text-[#667085]">
            Track approved order credits, reserved withdrawals, disbursed payouts, and payout
            policies.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-4 py-2 text-xs font-bold text-[#344054] hover:border-[#FDEC00]"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => setShowWithdrawModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#22C55E] px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-[#16A34A]"
          >
            <Wallet className="h-3.5 w-3.5 text-white" /> Ask for Payment / Withdraw
          </button>
        </div>
      </div>

      {/* 4 Financial Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Wallet Balance"
          value={formatInr(summary.withdrawablePaise)}
          hint={
            belowMinThreshold
              ? `Min withdrawal: ${formatInr(minWithdrawalPaise)}`
              : '✓ Ready to withdraw'
          }
          icon={Wallet}
          tone="yellow"
        />
        <KpiCard
          label="Today's Earnings"
          value={formatInr(summary.todayPaise)}
          hint={`${earnings.today.completedCount} completed today`}
          icon={BadgeIndianRupee}
          tone="info"
        />
        <KpiCard
          label="Last Week Received"
          value={formatInr(summary.lastWeekReceivedPaise)}
          hint="Actual payouts disbursed"
          icon={CheckCircle2}
          tone="success"
        />
        <KpiCard
          label="Current Week Expected"
          value={formatInr(summary.currentWeekExpectedPaise ?? summary.weekPaise)}
          hint={`Week earned: ${formatInr(summary.weekPaise)} • Month: ${formatInr(summary.monthPaise)}`}
          icon={CalendarClock}
          tone="purple"
        />
      </div>

      {/* Daily Earnings Calculation & Balance Split */}
      <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-3">
          <h3 className="font-heading text-sm font-extrabold text-[#101828]">
            Daily Earnings Calculation &amp; Payout Rates
          </h3>
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <span className="rounded-full bg-[#EFF6FF] px-3 py-1 text-[#1D4ED8]">
              Collection: {formatInr(summary.baseFeePaise)} + {formatInr(summary.perKmPaise)}/km
            </span>
            {typeof summary.sampleOnlyFeePaise === 'number' &&
            summary.sampleOnlyFeePaise !== summary.baseFeePaise ? (
              <span className="rounded-full bg-[#F8FAFC] px-3 py-1 text-[#344054]">
                Sample Only: {formatInr(summary.sampleOnlyFeePaise)}
              </span>
            ) : null}
            {typeof summary.leadCommissionPaise === 'number' &&
            summary.leadCommissionPaise !== summary.baseFeePaise ? (
              <span className="rounded-full bg-[#FFFBEB] px-3 py-1 text-[#B45309]">
                Lead Rate: {formatInr(summary.leadCommissionPaise)}
              </span>
            ) : null}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
          <div className="rounded-xl bg-[#ECFDF5] p-3">
            <p className="text-[11px] font-bold uppercase text-[#065F46]">Delivered &amp; Credited</p>
            <p className="mt-1 font-heading text-lg font-extrabold text-[#047857]">
              {earnings.today.completedCount} ({formatInr(summary.todayPaise)})
            </p>
          </div>
          <div className="rounded-xl bg-[#FFFBEB] p-3">
            <p className="text-[11px] font-bold uppercase text-[#92400E]">Pending Assignments</p>
            <p className="mt-1 font-heading text-lg font-extrabold text-[#B45309]">
              {summary.todayPendingCount ?? 0}
            </p>
          </div>
          <div className="rounded-xl bg-[#FEF2F2] p-3">
            <p className="text-[11px] font-bold uppercase text-[#991B1B]">Cancelled Orders</p>
            <p className="mt-1 font-heading text-lg font-extrabold text-[#DC2626]">
              {summary.todayCancelledCount ?? 0}
            </p>
          </div>
          <div className="rounded-xl bg-[#EFF6FF] p-3">
            <p className="text-[11px] font-bold uppercase text-[#1E40AF]">Expected Total Today</p>
            <p className="mt-1 font-heading text-lg font-extrabold text-[#1D4ED8]">
              {formatInr(summary.expectedTodayTotalPaise ?? summary.todayPaise)}
            </p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
          <div className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2">
            <span className="font-semibold text-[#475467]">Pending Lab QC Approval:</span>
            <span className="font-extrabold text-[#B45309]">
              {formatInr(summary.pendingQcPaise ?? summary.pendingPaise)}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2">
            <span className="font-semibold text-[#475467]">Reserved in Pending Withdrawals:</span>
            <span className="font-extrabold text-[#1D4ED8]">
              {formatInr(summary.reservedWithdrawalPaise ?? 0)}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2">
            <span className="font-semibold text-[#475467]">Total Disbursed All-Time:</span>
            <span className="font-extrabold text-[#15803D]">{formatInr(summary.paidPaise)}</span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Recent Wallet Transactions */}
        <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-heading text-base font-extrabold text-[#101828]">
              Recent Wallet Transactions ({filteredTransactions.length})
            </h3>
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#98A2B3]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by booking, status..."
                className="w-full rounded-xl border border-[#D0D5DD] py-1.5 pl-8 pr-3 text-xs text-[#101828]"
              />
            </div>
          </div>

          {filteredTransactions.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#667085]">
              No wallet credits recorded yet. Credits appear automatically upon Lab specimen
              acceptance.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E4E7EC] text-[10px] font-bold uppercase tracking-wider text-[#667085]">
                  <tr>
                    <th className="py-2 pr-3">Date &amp; Time</th>
                    <th className="py-2 pr-3">Booking &amp; Description</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7EC]">
                  {filteredTransactions.map((tx) => (
                    <tr key={tx._id}>
                      <td className="py-2.5 pr-3 text-[#475467]">
                        {new Date(tx.generatedAt).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="font-mono font-bold text-[#101828]">
                          {tx.bookingNumber}
                        </span>
                        {tx.remarks ? (
                          <span className="block text-[11px] text-[#667085]">{tx.remarks}</span>
                        ) : null}
                      </td>
                      <td className="py-2.5 pr-3 text-[11px] font-semibold text-[#475467]">
                        {tx.incentivesPaise > 0 && tx.baseFeePaise === 0
                          ? 'Bonus'
                          : tx.adjustmentsPaise !== 0
                            ? 'Adjustment'
                            : 'Credit'}
                      </td>
                      <td className="py-2.5 pr-3">
                        <EnterpriseBadge
                          tone={
                            tx.status === 'PAID'
                              ? 'success'
                              : tx.status === 'APPROVED'
                                ? 'info'
                                : tx.status === 'CANCELLED'
                                  ? 'error'
                                  : 'warning'
                          }
                        >
                          {tx.status}
                        </EnterpriseBadge>
                      </td>
                      <td className="py-2.5 text-right font-extrabold tabular-nums text-[#15803D]">
                        +{formatInr(tx.totalPaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Withdrawal Requests */}
        <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-5">
          <h3 className="flex items-center gap-2 font-heading text-base font-extrabold text-[#101828]">
            <ArrowDownToLine className="h-4 w-4 text-[#0F766E]" /> Withdrawal Requests (
            {payouts.length})
          </h3>
          {payouts.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#667085]">No withdrawal requests yet.</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {payouts.map((p) => (
                <div
                  key={p._id}
                  className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#101828]">{p.periodLabel}</span>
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
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[#475467]">
                    <span>
                      {p.payoutMethod || 'UPI'}{' '}
                      {p.destinationMasked ? `• ${p.destinationMasked}` : ''}
                    </span>
                    <span className="font-extrabold text-[#101828]">{formatInr(p.totalPaise)}</span>
                  </div>
                  {p.requestedAt || p.createdAt ? (
                    <p className="mt-1 text-[11px] text-[#667085]">
                      Requested:{' '}
                      {new Date(p.requestedAt ?? p.createdAt).toLocaleDateString('en-IN')}
                    </p>
                  ) : null}
                  {p.utr ? (
                    <p className="mt-1 font-mono text-[11px] text-[#15803D]">UTR: {p.utr}</p>
                  ) : null}
                  {p.rejectionReason ? (
                    <p className="mt-1 text-[11px] font-semibold text-[#DC2626]">
                      Reason: {p.rejectionReason}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Request Withdrawal Modal */}
      {showWithdrawModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Request wallet withdrawal"
        >
          <form
            onSubmit={handleRequestWithdrawal}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-lg font-extrabold text-[#101828]">
                Request Wallet Withdrawal
              </h3>
              <button
                type="button"
                onClick={() => setShowWithdrawModal(false)}
                aria-label="Close"
                className="rounded-lg p-1 text-[#667085] hover:bg-[#F8FAFC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#ECFDF5] p-3 text-xs text-[#065F46]">
              <div>
                <span className="block text-[10px] font-bold uppercase">Withdrawable Balance</span>
                <strong className="text-sm">{formatInr(summary.withdrawablePaise)}</strong>
              </div>
              <div>
                <span className="block text-[10px] font-bold uppercase">Minimum Withdrawal</span>
                <strong className="text-sm">{formatInr(minWithdrawalPaise)}</strong>
              </div>
            </div>

            {belowMinThreshold ? (
              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-semibold text-[#991B1B]">
                Your withdrawable balance ({formatInr(summary.withdrawablePaise)}) is currently below
                the minimum withdrawal threshold of {formatInr(minWithdrawalPaise)}. Complete more
                approved deliveries before requesting a payout.
              </div>
            ) : null}

            <div>
              <label className="mb-1 block text-xs font-bold text-[#344054]">
                Withdrawal Amount (₹) *
              </label>
              <input
                type="number"
                required
                min={minWithdrawalInr}
                max={Math.max(minWithdrawalInr, maxWithdrawableInr)}
                step="1"
                disabled={belowMinThreshold}
                value={withdrawAmountInr}
                onChange={(e) => setWithdrawAmountInr(e.target.value)}
                placeholder={`Min ₹${minWithdrawalInr}`}
                className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs font-bold text-[#101828] disabled:bg-[#F8FAFC]"
              />
              {!belowMinThreshold && amountError ? (
                <p className="mt-1 text-[11px] font-semibold text-[#DC2626]">{amountError}</p>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['UPI', 'BANK_TRANSFER'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setWithdrawMethod(m)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                    withdrawMethod === m
                      ? 'border-[#101828] bg-[#101828] text-[#FDEC00]'
                      : 'border-[#E4E7EC] text-[#475467]'
                  }`}
                >
                  {m === 'UPI' ? 'UPI Instant' : 'Bank Transfer'}
                </button>
              ))}
            </div>

            {withdrawMethod === 'UPI' ? (
              <div>
                <label className="mb-1 block text-xs font-bold text-[#344054]">UPI ID *</label>
                <input
                  type="text"
                  required
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="name@okicici"
                  className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
                />
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#344054]">
                    Account Holder Name
                  </label>
                  <input
                    type="text"
                    value={accountHolderName}
                    onChange={(e) => setAccountHolderName(e.target.value)}
                    placeholder="Account holder full name"
                    className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#344054]">
                    Bank Account Number (optional if saved)
                  </label>
                  <input
                    type="text"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder={
                      profile?.agent?.payoutAccount?.accountNumberMasked || 'Enter account number'
                    }
                    className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#344054]">IFSC Code *</label>
                  <input
                    type="text"
                    required
                    value={ifscCode}
                    onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                    placeholder="HDFC0001234"
                    className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowWithdrawModal(false)}
                className="rounded-xl border border-[#E4E7EC] px-4 py-2.5 text-xs font-bold text-[#344054]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || Boolean(amountError)}
                className="rounded-xl bg-[#0F766E] px-5 py-2.5 text-xs font-extrabold text-white disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Withdrawal Request'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
};
