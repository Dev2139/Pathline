import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Droplets,
  FlaskConical,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  TestTubes,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import type { EvaluatedCartItem } from '../../types/marketplace';
import type { CartItem } from '../../stores/cartStore';
import { formatInr } from '../../utils/format';

interface CheckoutOrderSummaryProps {
  items: CartItem[];
  evaluatedItems: EvaluatedCartItem[];
  summary?: {
    totalPackages: number;
    totalTests: number;
    totalPatients: number;
    subtotalPaise: number;
    originalSubtotalPaise: number;
    groupDiscountPaise: number;
    couponDiscountPaise: number;
    collectionChargesPaise: number;
    taxPaise: number;
    totalPayablePaise: number;
    couponCode?: string;
  } | null;
  loading?: boolean;
}

export const CheckoutOrderSummary: React.FC<CheckoutOrderSummaryProps> = ({
  items,
  evaluatedItems,
  summary,
  loading = false,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [paramQuery, setParamQuery] = useState('');

  const totalMrp = summary?.originalSubtotalPaise || summary?.subtotalPaise || 0;
  const totalPayable = summary?.totalPayablePaise || 0;
  const totalSavings = Math.max(0, totalMrp - totalPayable);

  const packageCount = useMemo(
    () => items.filter((i) => i.kind === 'package').length,
    [items],
  );
  const testCount = useMemo(
    () => items.filter((i) => i.kind !== 'package').length,
    [items],
  );

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white shadow-sm overflow-hidden">
      {/* Header */}
      <div className="border-b border-[#E2E8F0] bg-gradient-to-r from-[#0F172A] to-[#1E293B] px-4 py-3 text-white">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#FDE047]">
              Order Summary
            </p>
            <h3 className="mt-0.5 text-sm font-extrabold text-white">
              {items.length} {items.length === 1 ? 'Diagnostic Item' : 'Diagnostic Items'}
            </h3>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-semibold text-white">
            <Users className="h-3 w-3 text-[#FDE047]" />
            {summary?.totalPatients ??
              items.reduce((sum, i) => sum + i.memberCount, 0)}{' '}
            Patient(s)
          </span>
        </div>
        <div className="mt-1.5 flex flex-wrap gap-2 text-[10px] text-slate-200">
          {packageCount > 0 ? <span>{packageCount} Health Package(s)</span> : null}
          {packageCount > 0 && testCount > 0 ? <span>•</span> : null}
          {testCount > 0 ? <span>{testCount} Individual Test(s)</span> : null}
        </div>
      </div>

      {/* Itemized List */}
      <div className="p-4 space-y-3">
        {loading ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-20 rounded-xl bg-slate-100" />
            <div className="h-16 rounded-xl bg-slate-100" />
          </div>
        ) : (
          items.map((item) => {
            const evalItem = evaluatedItems.find((vi) => vi.itemId === item.id);
            const details = evalItem?.includedTestDetails ?? [];
            const isExpanded = expandedId === item.id;
            const itemMrp =
              (evalItem?.originalUnitPricePaise ?? item.pricePaise) * item.memberCount;
            const itemTotal = evalItem?.lineTotalPaise ?? item.pricePaise;
            const itemDiscountPct =
              itemMrp > itemTotal ? Math.round(((itemMrp - itemTotal) / itemMrp) * 100) : 0;

            const filteredDetails =
              paramQuery.trim() && isExpanded
                ? details.filter(
                    (d) =>
                      d.name.toLowerCase().includes(paramQuery.toLowerCase()) ||
                      d.parameters.some((p) =>
                        p.toLowerCase().includes(paramQuery.toLowerCase()),
                      ),
                  )
                : details;

            return (
              <div
                key={item.id}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 transition hover:border-[#CBD5E1]"
              >
                <div className="flex items-start gap-2.5">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      item.kind === 'package'
                        ? 'bg-[#FEF3C7] text-[#B45309]'
                        : 'bg-[#ECFDF5] text-[#047857]'
                    }`}
                  >
                    {item.kind === 'package' ? (
                      <TestTubes className="h-4 w-4" />
                    ) : (
                      <FlaskConical className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-extrabold leading-snug text-[#0F172A]">
                        {item.name}
                      </p>
                      <div className="shrink-0 text-right">
                        <p className="text-xs font-extrabold text-[#0F172A]">
                          {formatInr(itemTotal)}
                        </p>
                        {itemMrp > itemTotal ? (
                          <p className="text-[10px] text-[#64748B] line-through">
                            {formatInr(itemMrp)}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-white px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#475569] border border-[#E2E8F0]">
                        {item.kind === 'package' ? 'Package' : 'Lab Test'}
                      </span>
                      {itemDiscountPct > 0 ? (
                        <span className="rounded bg-[#ECFDF5] px-1.5 py-0.5 text-[9px] font-bold text-[#047857]">
                          {itemDiscountPct}% OFF
                        </span>
                      ) : null}
                    </div>

                    {/* Key clinical pills */}
                    <div className="mt-2 flex flex-wrap gap-1 text-[10px]">
                      {evalItem?.testCount ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">
                          {evalItem.testCount} {evalItem.testCount === 1 ? 'Test' : 'Tests'}
                        </span>
                      ) : null}
                      {evalItem?.parameterCount ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 font-semibold text-violet-700">
                          {evalItem.parameterCount} Params
                        </span>
                      ) : null}
                      {evalItem?.reportTurnaroundHours ? (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-[#047857]">
                          <Clock className="h-2.5 w-2.5" />
                          {evalItem.reportTurnaroundHours}h
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                        <UtensilsCrossed className="h-2.5 w-2.5" />
                        {evalItem?.fastingRequired
                          ? `Fasting${evalItem.fastingHours ? ` ${evalItem.fastingHours}h` : ''}`
                          : 'No fasting'}
                      </span>
                    </div>

                    {evalItem?.sampleTypes?.length ? (
                      <p className="mt-1.5 flex items-center gap-1 text-[10px] text-[#475569]">
                        <Droplets className="h-3 w-3 shrink-0 text-[#0284C7]" />
                        <span className="truncate">{evalItem.sampleTypes.join(', ')}</span>
                      </p>
                    ) : null}

                    <p className="mt-1 text-[10px] text-[#64748B]">
                      <strong className="text-[#334155]">Patients:</strong>{' '}
                      {evalItem?.assignedPatients.map((p) => p.fullName).join(', ') ||
                        `${item.memberCount} member(s) pending`}
                    </p>

                    {details.length > 0 ? (
                      <div className="mt-2 border-t border-[#E2E8F0] pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            setExpandedId(isExpanded ? null : item.id);
                            setParamQuery('');
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#047857] hover:underline"
                        >
                          {isExpanded ? (
                            <>
                              Hide Included Tests <ChevronUp className="h-3.5 w-3.5" />
                            </>
                          ) : (
                            <>
                              View Included Tests ({details.length}){' '}
                              <ChevronDown className="h-3.5 w-3.5" />
                            </>
                          )}
                        </button>

                        {isExpanded ? (
                          <div className="mt-2 space-y-2">
                            {details.length > 4 ? (
                              <div className="relative">
                                <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-[#94A3B8]" />
                                <input
                                  type="text"
                                  value={paramQuery}
                                  onChange={(e) => setParamQuery(e.target.value)}
                                  placeholder="Search test or parameter..."
                                  className="w-full rounded-lg border border-[#CBD5E1] bg-white py-1 pl-6 pr-2 text-[11px] text-[#0F172A] focus:border-[#047857] focus:outline-none"
                                />
                              </div>
                            ) : null}
                            <ul className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                              {filteredDetails.map((td) => (
                                <li
                                  key={td.id}
                                  className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5"
                                >
                                  <p className="text-[11px] font-bold text-[#0F172A]">{td.name}</p>
                                  {td.parameters.length > 0 ? (
                                    <p className="mt-0.5 text-[10px] leading-relaxed text-[#64748B]">
                                      {td.parameters.slice(0, 6).join(', ')}
                                      {td.parameters.length > 6
                                        ? ` +${td.parameters.length - 6} more`
                                        : ''}
                                    </p>
                                  ) : null}
                                </li>
                              ))}
                              {filteredDetails.length === 0 ? (
                                <li className="py-2 text-center text-[10px] text-[#64748B]">
                                  No matching tests or parameters.
                                </li>
                              ) : null}
                            </ul>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })
        )}

        {/* Pricing Breakdown */}
        {summary ? (
          <dl className="mt-2 space-y-2 border-t border-[#E2E8F0] pt-3 text-xs">
            <div className="flex justify-between">
              <dt className="text-[#64748B]">MRP Subtotal</dt>
              <dd className="font-semibold text-[#0F172A]">
                {formatInr(summary.originalSubtotalPaise || summary.subtotalPaise)}
              </dd>
            </div>
            {summary.originalSubtotalPaise > summary.subtotalPaise ? (
              <div className="flex justify-between text-[#047857]">
                <dt>Catalog Discount</dt>
                <dd className="font-semibold">
                  -{formatInr(summary.originalSubtotalPaise - summary.subtotalPaise)}
                </dd>
              </div>
            ) : null}
            {summary.groupDiscountPaise > 0 ? (
              <div className="flex justify-between text-[#047857]">
                <dt>Multi-Member Savings</dt>
                <dd className="font-semibold">-{formatInr(summary.groupDiscountPaise)}</dd>
              </div>
            ) : null}
            {summary.couponDiscountPaise > 0 ? (
              <div className="flex justify-between text-[#047857]">
                <dt>Coupon ({summary.couponCode})</dt>
                <dd className="font-semibold">-{formatInr(summary.couponDiscountPaise)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between">
              <dt className="text-[#64748B]">Home Collection</dt>
              <dd className="font-bold text-[#047857]">
                {summary.collectionChargesPaise === 0
                  ? 'FREE'
                  : formatInr(summary.collectionChargesPaise)}
              </dd>
            </div>
            <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3">
              <dt className="text-sm font-extrabold text-[#0F172A]">Total Payable</dt>
              <dd className="text-lg font-extrabold text-[#0F172A]">
                {formatInr(summary.totalPayablePaise)}
              </dd>
            </div>
            {totalSavings > 0 ? (
              <div className="flex items-center justify-center gap-1.5 rounded-xl bg-[#ECFDF5] px-3 py-2 text-[11px] font-bold text-[#047857]">
                <Sparkles className="h-3.5 w-3.5" />
                Total Savings: {formatInr(totalSavings)}
              </div>
            ) : null}
          </dl>
        ) : null}

        {/* Trust Footer */}
        <div className="mt-2 flex items-center justify-center gap-4 border-t border-[#E2E8F0] pt-3 text-[10px] font-semibold text-[#64748B]">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-[#047857]" /> Verified Labs
          </span>
          <span className="inline-flex items-center gap-1">
            <Lock className="h-3.5 w-3.5 text-[#047857]" /> Secure Payment
          </span>
        </div>
      </div>
    </div>
  );
};
