import React, { useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  BadgeIndianRupee,
  Building2,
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
  const [searchQuery, setSearchQuery] = useState('');
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawMethod, setWithdrawMethod] = useState<'UPI' | 'BANK_TRANSFER'>(
    profile?.agent?.payoutAccount?.mode === 'BANK' ? 'BANK_TRANSFER' : 'UPI',
  );
  const [upiId, setUpiId] = useState(profile?.agent?.payoutAccount?.upiId ?? '');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState(profile?.agent?.payoutAccount?.ifscCode ?? '');
  const [submitting, setSubmitting] = useState(false);

  const { summary, transactions, payouts } = earnings;

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return transactions;
    return transactions.filter((tx) =>
      `${tx.bookingNumber} ${tx.status} ${tx.remarks ?? ''}`.toLowerCase().includes(q),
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

  const handleRequestWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await agentPortalService.requestWithdrawal({
        method: withdrawMethod,
        ...(withdrawMethod === 'UPI'
          ? { upiId: upiId.trim() }
          : {
              accountNumber: accountNumber.trim() || undefined,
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
            Track approved order credits, disbursed payouts, compensation rates, and withdrawal
            requests.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-4 py-2 text-xs font-bold text-[#344054] hover:border-[#FFCC00]"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => setShowWithdrawModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFCC00] px-4 py-2 text-xs font-extrabold text-[#101828] shadow-sm hover:bg-[#F59E0B]"
          >
            <Wallet className="h-3.5 w-3.5" /> Request Withdrawal
          </button>
        </div>
      </div>

      {/* 4 Wallet Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Wallet Balance"
          value={formatInr(summary.withdrawablePaise)}
          hint={summary.withdrawablePaise > 0 ? '✓ Ready to withdraw' : 'Awaiting approved orders'}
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
          hint="Disbursed to Bank / UPI"
          icon={CheckCircle2}
          tone="success"
        />
        <KpiCard
          label="Pending / Lifetime Paid"
          value={`${formatInr(summary.pendingPaise)} / ${formatInr(summary.paidPaise)}`}
          hint={`Week: ${formatInr(summary.weekPaise)} • Month: ${formatInr(summary.monthPaise)}`}
          icon={Building2}
          tone="purple"
        />
      </div>

      {/* Daily Earnings Formula Strip */}
      <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-3">
          <h3 className="font-heading text-sm font-extrabold text-[#101828]">
            Active Compensation Rule &amp; Calculation Logic
          </h3>
          <span className="rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-bold text-[#1D4ED8]">
            Rate: {formatInr(summary.baseFeePaise)} Base + {formatInr(summary.perKmPaise)}/km
          </span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 text-center">
          <div className="rounded-xl bg-[#ECFDF5] p-3">
            <p className="text-[11px] font-bold uppercase text-[#065F46]">Withdrawable Now</p>
            <p className="mt-1 font-heading text-lg font-extrabold text-[#047857]">
              {formatInr(summary.withdrawablePaise)}
            </p>
          </div>
          <div className="rounded-xl bg-[#FFFBEB] p-3">
            <p className="text-[11px] font-bold uppercase text-[#92400E]">Pending Lab QC / Approval</p>
            <p className="mt-1 font-heading text-lg font-extrabold text-[#B45309]">
              {formatInr(summary.pendingPaise)}
            </p>
          </div>
          <div className="rounded-xl bg-[#EFF6FF] p-3">
            <p className="text-[11px] font-bold uppercase text-[#1E40AF]">Total Disbursed All-Time</p>
            <p className="mt-1 font-heading text-lg font-extrabold text-[#1D4ED8]">
              {formatInr(summary.paidPaise)}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Recent Transactions */}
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
                placeholder="Filter transactions..."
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
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Booking</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7EC]">
                  {filteredTransactions.map((tx) => (
                    <tr key={tx._id}>
                      <td className="py-2.5 pr-3 text-[#475467]">
                        {new Date(tx.generatedAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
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
                      <td className="py-2.5 pr-3">
                        <EnterpriseBadge
                          tone={
                            tx.status === 'PAID'
                              ? 'success'
                              : tx.status === 'APPROVED'
                                ? 'info'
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
                      {p.payoutMethod || 'UPI'} {p.destinationMasked ? `• ${p.destinationMasked}` : ''}
                    </span>
                    <span className="font-extrabold text-[#101828]">{formatInr(p.totalPaise)}</span>
                  </div>
                  {p.utr ? (
                    <p className="mt-1 font-mono text-[11px] text-[#15803D]">UTR: {p.utr}</p>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Withdrawal Modal */}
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

            <div className="rounded-xl bg-[#ECFDF5] p-3 text-xs text-[#065F46]">
              Available approved balance:{' '}
              <strong className="text-sm">{formatInr(summary.withdrawablePaise)}</strong>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['UPI', 'BANK_TRANSFER'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setWithdrawMethod(m)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                    withdrawMethod === m
                      ? 'border-[#101828] bg-[#101828] text-[#FFCC00]'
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

            <button
              type="submit"
              disabled={submitting || summary.withdrawablePaise <= 0}
              className="w-full rounded-xl bg-[#0F766E] py-2.5 text-xs font-extrabold text-white disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Withdrawal Request'}
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
};
