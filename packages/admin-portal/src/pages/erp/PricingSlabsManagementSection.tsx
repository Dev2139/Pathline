import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Calculator,
  CreditCard,
  Home,
  Info,
  Layers,
  Pencil,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button, SideDrawer } from '@pathline/shared-ui';
import { useAdminPortal } from '../../context/AdminPortalContext.js';
import type { PricingConfigRuleRecord } from '../../services/adminApi.js';

function formatMoney2(rupees: number): string {
  return `₹${rupees.toFixed(2)}`;
}

function formatPaiseRange(minPaise = 0, maxPaise?: number | null): string {
  const minR = Math.round(minPaise / 100);
  if (maxPaise === undefined || maxPaise === null) {
    return `₹${minR.toLocaleString('en-IN')}+`;
  }
  const maxR = Math.round(maxPaise / 100);
  return `₹${minR.toLocaleString('en-IN')} – ₹${maxR.toLocaleString('en-IN')}`;
}

export const PricingProfitMasterPage: React.FC = () => {
  const { adminApi } = useAdminPortal();
  const qc = useQueryClient();

  const { data: config, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'pricing-config'],
    queryFn: () => adminApi.getPricingConfig(),
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });

  // Live Net Profit Simulator state
  const [selectedPresetId, setSelectedPresetId] = useState<string>('CUSTOM');
  const [sellingPriceRupees, setSellingPriceRupees] = useState<number>(1549);
  const [collectionFeeMode, setCollectionFeeMode] = useState<string>('0');
  const [collectionFeeRupees, setCollectionFeeRupees] = useState<number>(150);
  const [b2bNetCostRupees, setB2bNetCostRupees] = useState<number>(620);
  const [phleboPayoutMode, setPhleboPayoutMode] = useState<string>('MANUAL');
  const [phleboPayoutRupees, setPhleboPayoutRupees] = useState<number>(120);
  const [paymentFeePct, setPaymentFeePct] = useState<number>(0);

  // Sync defaults once pricing config arrives
  useEffect(() => {
    if (!config) return;
    if (paymentFeePct === 0 && config.combinedGatewayPct > 0) {
      setPaymentFeePct(config.combinedGatewayPct);
    }
    if (config.homeCollectionSlabs.length > 0 && collectionFeeMode === '0') {
      const firstSlab = config.homeCollectionSlabs.find((s) => s.isActive) ?? config.homeCollectionSlabs[0];
      if (firstSlab) {
        setCollectionFeeMode(firstSlab._id);
        setCollectionFeeRupees(Math.round((firstSlab.collectionChargePaise ?? 0) / 100));
      }
    }
    if (config.agentPayoutRules.length > 0 && phleboPayoutMode === 'MANUAL') {
      const firstRule = config.agentPayoutRules[0];
      if (firstRule) {
        setPhleboPayoutMode(firstRule._id);
        setPhleboPayoutRupees(Math.round((firstRule.baseFeePaise ?? 0) / 100));
      }
    }
  }, [config]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedPreset = useMemo(
    () => config?.officialPackages.find((p) => p._id === selectedPresetId) ?? null,
    [config?.officialPackages, selectedPresetId],
  );
  const presetMissingB2b =
    selectedPreset !== null &&
    (selectedPreset.b2bCostPaise === undefined ||
      selectedPreset.b2bCostPaise === null ||
      selectedPreset.b2bCostPaise <= 0);

  const handlePresetChange = (id: string) => {
    setSelectedPresetId(id);
    if (id === 'CUSTOM') return;
    const pkg = config?.officialPackages.find((p) => p._id === id);
    if (!pkg) return;
    setSellingPriceRupees(Math.round((pkg.pricePaise ?? 0) / 100));
    setB2bNetCostRupees(
      pkg.b2bCostPaise && pkg.b2bCostPaise > 0 ? Math.round(pkg.b2bCostPaise / 100) : 0,
    );
  };

  const handleCollectionModeChange = (mode: string) => {
    setCollectionFeeMode(mode);
    if (mode === 'NONE') {
      setCollectionFeeRupees(0);
      return;
    }
    const slab = config?.homeCollectionSlabs.find((s) => s._id === mode);
    if (slab) {
      setCollectionFeeRupees(Math.round((slab.collectionChargePaise ?? 0) / 100));
    }
  };

  const handlePhleboModeChange = (mode: string) => {
    setPhleboPayoutMode(mode);
    if (mode === 'MANUAL') return;
    const rule = config?.agentPayoutRules.find((r) => r._id === mode);
    if (rule) {
      setPhleboPayoutRupees(Math.round((rule.baseFeePaise ?? 0) / 100));
    }
  };

  const simulation = useMemo(() => {
    const selling = Math.max(0, Number(sellingPriceRupees) || 0);
    const collection = Math.max(0, Number(collectionFeeRupees) || 0);
    const b2b = Math.max(0, Number(b2bNetCostRupees) || 0);
    const phlebo = Math.max(0, Number(phleboPayoutRupees) || 0);
    const pct = Math.max(0, Number(paymentFeePct) || 0);

    const grossRevenue = Math.round((selling + collection) * 100) / 100;
    const gatewayCost = Math.round(((grossRevenue * pct) / 100) * 100) / 100;
    const netProfit = Math.round((grossRevenue - b2b - phlebo - gatewayCost) * 100) / 100;
    const marginPct = grossRevenue > 0 ? Math.round(((netProfit / grossRevenue) * 100) * 100) / 100 : 0;

    return {
      grossRevenue,
      b2b,
      phlebo,
      gatewayCost,
      netProfit,
      marginPct,
    };
  }, [sellingPriceRupees, collectionFeeRupees, b2bNetCostRupees, phleboPayoutRupees, paymentFeePct]);

  // Rule Editing Drawer State
  const [editingRule, setEditingRule] = useState<PricingConfigRuleRecord | null>(null);
  const [ruleError, setRuleError] = useState<string | null>(null);
  const [ruleForm, setRuleForm] = useState({
    name: '',
    description: '',
    zoneCategory: '',
    amountRupees: '0',
    minOrderRupees: '0',
    maxOrderRupees: '',
    percentageStr: '0',
    paymentMethod: '',
    isActive: true,
  });

  const openEditRule = (rule: PricingConfigRuleRecord) => {
    setEditingRule(rule);
    setRuleError(null);
    const amountRupees =
      rule.ruleType === 'HOME_COLLECTION'
        ? ((rule.collectionChargePaise ?? 0) / 100).toString()
        : ((rule.markupPaise ?? 0) / 100).toString();
    setRuleForm({
      name: rule.name,
      description: rule.description ?? '',
      zoneCategory: rule.zoneCategory ?? '',
      amountRupees,
      minOrderRupees: ((rule.minOrderPaise ?? 0) / 100).toString(),
      maxOrderRupees:
        rule.maxOrderPaise !== undefined && rule.maxOrderPaise !== null
          ? (rule.maxOrderPaise / 100).toString()
          : '',
      percentageStr: (((rule.percentageBps ?? rule.commissionBps ?? 0) / 100)).toFixed(2),
      paymentMethod: rule.paymentMethod ?? '',
      isActive: rule.isActive,
    });
  };

  const saveRuleMutation = useMutation({
    mutationFn: async () => {
      if (!editingRule) return;
      const payload: Record<string, unknown> = {
        name: ruleForm.name.trim(),
        description: ruleForm.description.trim(),
        isActive: ruleForm.isActive,
      };
      if (editingRule.ruleType === 'HOME_COLLECTION') {
        const fee = Number(ruleForm.amountRupees);
        if (!Number.isFinite(fee) || fee < 0) throw new Error('Collection fee cannot be negative.');
        payload.zoneCategory = ruleForm.zoneCategory.trim();
        payload.collectionChargePaise = Math.round(fee * 100);
      } else if (editingRule.ruleType === 'PLATFORM_FEE') {
        const cut = Number(ruleForm.amountRupees);
        const minR = Number(ruleForm.minOrderRupees);
        const maxR = ruleForm.maxOrderRupees.trim() === '' ? null : Number(ruleForm.maxOrderRupees);
        if (!Number.isFinite(cut) || cut < 0) throw new Error('Platform fee cannot be negative.');
        if (!Number.isFinite(minR) || minR < 0) throw new Error('Min order value cannot be negative.');
        if (maxR !== null && (!Number.isFinite(maxR) || maxR <= minR)) {
          throw new Error('Max order value must exceed min order value.');
        }
        payload.markupPaise = Math.round(cut * 100);
        payload.minOrderPaise = Math.round(minR * 100);
        payload.maxOrderPaise = maxR === null ? null : Math.round(maxR * 100);
      } else if (editingRule.ruleType === 'PAYMENT_GATEWAY') {
        const pct = Number(ruleForm.percentageStr);
        if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
          throw new Error('Processing rate must be between 0% and 100%.');
        }
        payload.percentageBps = Math.round(pct * 100);
        payload.paymentMethod = ruleForm.paymentMethod.trim();
      }
      await adminApi.updatePricingConfigRule(editingRule._id, payload);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'pricing-config'] });
      toast.success('Pricing slab updated.');
      setEditingRule(null);
    },
    onError: (err) => {
      setRuleError(err instanceof Error ? err.message : 'Unable to save pricing configuration.');
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-bold text-[#101828]">
              Pricing Slabs &amp; Live Net Profit Engine
            </h1>
            <p className="text-xs text-[#667085]">
              Live Diagnostic Net Profit Calculator and database-backed slab rules.
            </p>
          </div>
        </div>
        <div className="h-56 animate-pulse rounded-2xl border border-[#E4E7EC] bg-white" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="h-64 animate-pulse rounded-2xl border border-[#E4E7EC] bg-white" />
          ))}
        </div>
      </div>
    );
  }

  if (isError || !config) {
    return (
      <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-6 text-xs text-[#DC2626]">
        Unable to load Pricing Slabs &amp; Profit Configuration.{' '}
        <button type="button" onClick={() => void refetch()} className="underline">
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#101828]">
            Pricing Slabs &amp; Live Net Profit Engine
          </h1>
          <p className="text-xs text-[#667085]">
            Simulate diagnostic contribution margins and manage database-backed Home Collection Slabs, Platform Fee Slabs, and Payment Gateway Fees.
          </p>
        </div>
        <span className="rounded-full bg-[#FFF6CC] px-3 py-1 text-xs font-semibold text-[#8A5A00]">
          {config.centralCatalogueStandaloneCount} Official Central Standalone Tests
        </span>
      </div>

      {/* Live Diagnostic Net Profit Calculator */}
      <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF6CC] text-[#8A5A00]">
              <Calculator className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-heading text-base font-bold text-[#101828]">
                Live Diagnostic Net Profit Calculator
              </h2>
              <p className="text-[11px] text-[#667085]">
                Interactive margin simulator backed by live official packages, Home Collection slabs, Phlebo payouts, and Gateway rates.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-[#475569]">Preset Package:</label>
            <select
              value={selectedPresetId}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="h-9 rounded-lg border border-[#E4E7EC] bg-white px-3 text-xs font-medium text-[#101828]"
            >
              <option value="CUSTOM">Custom Manual Input</option>
              {config.officialPackages.map((pkg) => (
                <option key={pkg._id} value={pkg._id}>
                  {pkg.name} (₹{Math.round(pkg.pricePaise / 100)})
                </option>
              ))}
            </select>
          </div>
        </div>

        {presetMissingB2b && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#92400E]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>
              Selected package <strong>{selectedPreset?.name}</strong> does not have an internal Lab B2B Net Cost configured yet. Enter a simulated B2B cost below or update the package in Health Packages.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Calculator Inputs */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">
                Patient Selling Price (₹)
              </label>
              <input
                type="number"
                min={0}
                value={sellingPriceRupees}
                onChange={(e) => setSellingPriceRupees(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs font-semibold text-[#101828] focus:border-[#FFCC00] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">
                Doorstep Collection Fee (₹)
              </label>
              <div className="flex gap-2">
                <select
                  value={collectionFeeMode}
                  onChange={(e) => handleCollectionModeChange(e.target.value)}
                  className="h-9 flex-1 rounded-lg border border-[#E4E7EC] bg-white px-2.5 text-xs text-[#101828]"
                >
                  <option value="NONE">₹0 — Lab Visit (No Doorstep Fee)</option>
                  {config.homeCollectionSlabs.map((slab) => (
                    <option key={slab._id} value={slab._id}>
                      {slab.name} — ₹{Math.round((slab.collectionChargePaise ?? 0) / 100)}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0}
                  value={collectionFeeRupees}
                  onChange={(e) => {
                    setCollectionFeeMode('CUSTOM');
                    setCollectionFeeRupees(Number(e.target.value));
                  }}
                  className="h-9 w-24 rounded-lg border border-[#E4E7EC] px-2.5 text-xs font-semibold text-[#101828]"
                  aria-label="Doorstep Collection Fee custom amount"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">
                Partner Lab B2B Net Cost (₹)
              </label>
              <input
                type="number"
                min={0}
                value={b2bNetCostRupees}
                onChange={(e) => setB2bNetCostRupees(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs font-semibold text-[#101828] focus:border-[#FFCC00] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">
                Phlebotomist Doorstep Payout (₹)
              </label>
              <div className="flex gap-2">
                <select
                  value={phleboPayoutMode}
                  onChange={(e) => handlePhleboModeChange(e.target.value)}
                  className="h-9 flex-1 rounded-lg border border-[#E4E7EC] bg-white px-2.5 text-xs text-[#101828]"
                >
                  <option value="MANUAL">Manual Simulation Amount</option>
                  {config.agentPayoutRules.map((rule) => (
                    <option key={rule._id} value={rule._id}>
                      {rule.name} — ₹{Math.round((rule.baseFeePaise ?? 0) / 100)}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0}
                  value={phleboPayoutRupees}
                  onChange={(e) => {
                    setPhleboPayoutMode('MANUAL');
                    setPhleboPayoutRupees(Number(e.target.value));
                  }}
                  className="h-9 w-24 rounded-lg border border-[#E4E7EC] px-2.5 text-xs font-semibold text-[#101828]"
                  aria-label="Phlebotomist Payout custom amount"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">
                Payment Handling Fee (%)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                max={100}
                value={paymentFeePct}
                onChange={(e) => setPaymentFeePct(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs font-semibold text-[#101828] focus:border-[#FFCC00] focus:outline-none"
              />
              <p className="mt-1 text-[10px] text-[#667085]">
                Active gateway baseline: {config.combinedGatewayPct.toFixed(2)}% (override here for what-if checks)
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">
                Total Paid by Patient (Read-only)
              </label>
              <div className="flex h-9 items-center rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-3 text-xs font-bold text-[#101828]">
                {formatMoney2(simulation.grossRevenue)}
              </div>
            </div>
          </div>

          {/* Live Calculation Breakdown */}
          <div className="rounded-xl border border-[#E4E7EC] bg-[#FFFDF5] p-4 lg:col-span-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#667085]">
              Estimated Unit Economics
            </p>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#475569]">Gross Revenue Collected</span>
                <span className="font-semibold text-[#101828]">{formatMoney2(simulation.grossRevenue)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#475569]">Partner Lab B2B Settlement</span>
                <span className="font-medium text-[#DC2626]">- {formatMoney2(simulation.b2b)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#475569]">Phlebotomist Doorstep Payout</span>
                <span className="font-medium text-[#DC2626]">- {formatMoney2(simulation.phlebo)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#475569]">Payment Handling Cost ({paymentFeePct.toFixed(2)}%)</span>
                <span className="font-medium text-[#DC2626]">- {formatMoney2(simulation.gatewayCost)}</span>
              </div>
              <div className="my-2 border-t border-[#E4E7EC]" />
              <div className="flex items-center justify-between text-sm">
                <span className="font-bold text-[#101828]">Estimated Contribution Profit</span>
                <span
                  className={`font-bold ${
                    simulation.netProfit >= 0 ? 'text-[#059669]' : 'text-[#DC2626]'
                  }`}
                >
                  {formatMoney2(simulation.netProfit)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#475569]">Contribution Margin %</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    simulation.netProfit >= 0
                      ? 'bg-[#ECFDF5] text-[#047857]'
                      : 'bg-[#FEF2F2] text-[#DC2626]'
                  }`}
                >
                  {simulation.marginPct.toFixed(2)}%
                </span>
              </div>
            </div>
            <p className="mt-3 flex items-start gap-1.5 text-[10px] text-[#667085]">
              <Info className="mt-0.5 h-3 w-3 shrink-0" />
              Estimate represents unit contribution before customer coupons, promotional discounts, corporate overheads, and GST reconciliation.
            </p>
          </div>
        </div>
      </section>

      {/* Three Persistent Configuration Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Card 1: Home Collection Slabs */}
        <section className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2 border-b border-[#F1F5F9] pb-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D4ED8]">
              <Home className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-heading text-sm font-bold text-[#101828]">Home Collection Slabs</h3>
              <p className="text-[11px] text-[#667085]">Doorstep collection categories A–D</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E4E7EC] text-[10px] font-semibold uppercase text-[#667085]">
                <tr>
                  <th className="py-2">Slab</th>
                  <th className="py-2 text-right">Fee Amount</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {config.homeCollectionSlabs.map((slab) => (
                  <tr key={slab._id}>
                    <td className="py-2.5 pr-2">
                      <p className="font-semibold text-[#101828]">{slab.name}</p>
                      <p className="text-[11px] text-[#667085]">
                        {slab.description || slab.zoneCategory || 'Standard distance zone'}
                      </p>
                    </td>
                    <td className="py-2.5 text-right font-bold text-[#101828]">
                      ₹{Math.round((slab.collectionChargePaise ?? 0) / 100)}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        title={`Edit ${slab.name}`}
                        aria-label={`Edit ${slab.name}`}
                        onClick={() => openEditRule(slab)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E4E7EC] text-[#475569] hover:bg-[#FFF9E5] hover:text-[#8A5A00]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Card 2: Platform Fee Slabs */}
        <section className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2 border-b border-[#F1F5F9] pb-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FEFCE8] text-[#A16207]">
              <Layers className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-heading text-sm font-bold text-[#101828]">Platform Fee Slabs</h3>
              <p className="text-[11px] text-[#667085]">Internal settlement cut per booking tier</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E4E7EC] text-[10px] font-semibold uppercase text-[#667085]">
                <tr>
                  <th className="py-2">Slab</th>
                  <th className="py-2 text-right">Platform Cut</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {config.platformFeeSlabs.map((slab) => (
                  <tr key={slab._id}>
                    <td className="py-2.5 pr-2">
                      <p className="font-semibold text-[#101828]">
                        {slab.name} {!slab.isActive && <span className="text-[10px] text-[#94A3B8]">(Inactive)</span>}
                      </p>
                      <p className="text-[11px] text-[#667085]">
                        {slab.description || formatPaiseRange(slab.minOrderPaise, slab.maxOrderPaise)}
                      </p>
                    </td>
                    <td className="py-2.5 text-right font-bold text-[#101828]">
                      ₹{Math.round((slab.markupPaise ?? 0) / 100)}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        title={`Edit ${slab.name}`}
                        aria-label={`Edit ${slab.name}`}
                        onClick={() => openEditRule(slab)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E4E7EC] text-[#475569] hover:bg-[#FFF9E5] hover:text-[#8A5A00]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 rounded-lg bg-[#F8FAFC] p-2.5 text-[10px] text-[#475569]">
            Customer-facing prices stay fixed to the official centralized PATHLINE MRP &amp; Selling Price; Platform Fee Slabs govern inter-entity settlement only.
          </p>
        </section>

        {/* Card 3: Payment Gateway Fee */}
        <section className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between border-b border-[#F1F5F9] pb-3">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ECFDF5] text-[#047857]">
                <CreditCard className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-heading text-sm font-bold text-[#101828]">Payment Gateway Fee</h3>
                <p className="text-[11px] text-[#667085]">Online MDR &amp; reconciliation rates</p>
              </div>
            </div>
            <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#047857]">
              Combined {config.combinedGatewayPct.toFixed(2)}%
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E4E7EC] text-[10px] font-semibold uppercase text-[#667085]">
                <tr>
                  <th className="py-2">Gateway</th>
                  <th className="py-2 text-right">Processing Rate</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {config.paymentGatewayFees.map((fee) => {
                  const pct = ((fee.percentageBps ?? fee.commissionBps ?? 0) / 100).toFixed(2);
                  return (
                    <tr key={fee._id}>
                      <td className="py-2.5 pr-2">
                        <p className="font-semibold text-[#101828]">
                          {fee.name}{' '}
                          {!fee.isActive && <span className="text-[10px] text-[#94A3B8]">(Disabled)</span>}
                        </p>
                        <p className="text-[11px] text-[#667085]">{fee.description}</p>
                      </td>
                      <td className="py-2.5 text-right font-bold text-[#101828]">{pct}%</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          title={`Edit ${fee.name}`}
                          aria-label={`Edit ${fee.name}`}
                          onClick={() => openEditRule(fee)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E4E7EC] text-[#475569] hover:bg-[#FFF9E5] hover:text-[#8A5A00]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 rounded-lg bg-[#F8FAFC] p-2.5 text-[10px] text-[#475569]">
            Gateway processing rates are disabled by default until live gateway onboarding is enabled, preventing accidental inflation in baseline net-margin reporting.
          </p>
        </section>
      </div>

      {/* Edit Pricing Slab Drawer */}
      <SideDrawer
        open={Boolean(editingRule)}
        onClose={() => setEditingRule(null)}
        title={`Edit ${editingRule?.name ?? 'Pricing Slab'}`}
      >
        {editingRule && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveRuleMutation.mutate();
            }}
            className="space-y-4 text-xs"
          >
            {ruleError && (
              <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#DC2626]">
                {ruleError}
              </div>
            )}

            <div>
              <label className="mb-1 block font-semibold text-[#334155]">Slab Name *</label>
              <input
                required
                value={ruleForm.name}
                onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs focus:border-[#FFCC00] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#334155]">Description</label>
              <textarea
                rows={2}
                value={ruleForm.description}
                onChange={(e) => setRuleForm({ ...ruleForm, description: e.target.value })}
                className="w-full rounded-lg border border-[#E4E7EC] p-2.5 text-xs focus:border-[#FFCC00] focus:outline-none"
              />
            </div>

            {editingRule.ruleType === 'HOME_COLLECTION' && (
              <>
                <div>
                  <label className="mb-1 block font-semibold text-[#334155]">Zone / Distance Label</label>
                  <input
                    value={ruleForm.zoneCategory}
                    onChange={(e) => setRuleForm({ ...ruleForm, zoneCategory: e.target.value })}
                    className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#334155]">Collection Fee (₹) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={ruleForm.amountRupees}
                    onChange={(e) => setRuleForm({ ...ruleForm, amountRupees: e.target.value })}
                    className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs"
                  />
                </div>
              </>
            )}

            {editingRule.ruleType === 'PLATFORM_FEE' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-semibold text-[#334155]">Min Order Value (₹) *</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={ruleForm.minOrderRupees}
                      onChange={(e) => setRuleForm({ ...ruleForm, minOrderRupees: e.target.value })}
                      className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#334155]">
                      Max Order Value (₹, blank = unlimited)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={ruleForm.maxOrderRupees}
                      onChange={(e) => setRuleForm({ ...ruleForm, maxOrderRupees: e.target.value })}
                      className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#334155]">Platform Cut (₹) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={ruleForm.amountRupees}
                    onChange={(e) => setRuleForm({ ...ruleForm, amountRupees: e.target.value })}
                    className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs"
                  />
                </div>
              </>
            )}

            {editingRule.ruleType === 'PAYMENT_GATEWAY' && (
              <>
                <div>
                  <label className="mb-1 block font-semibold text-[#334155]">Processing Rate (%) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    max={100}
                    required
                    value={ruleForm.percentageStr}
                    onChange={(e) => setRuleForm({ ...ruleForm, percentageStr: e.target.value })}
                    className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#334155]">Payment Method Scope</label>
                  <input
                    value={ruleForm.paymentMethod}
                    onChange={(e) => setRuleForm({ ...ruleForm, paymentMethod: e.target.value })}
                    placeholder="ONLINE_ALL"
                    className="h-9 w-full rounded-lg border border-[#E4E7EC] px-3 text-xs"
                  />
                </div>
              </>
            )}

            <label className="flex items-center gap-2 font-medium text-[#101828]">
              <input
                type="checkbox"
                checked={ruleForm.isActive}
                onChange={(e) => setRuleForm({ ...ruleForm, isActive: e.target.checked })}
              />
              Rule Active
            </label>

            <div className="flex justify-end gap-2 border-t border-[#E4E7EC] pt-3">
              <Button type="button" variant="outline" onClick={() => setEditingRule(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveRuleMutation.isPending}>
                {saveRuleMutation.isPending ? 'Saving...' : 'Save Configuration'}
              </Button>
            </div>
          </form>
        )}
      </SideDrawer>
    </div>
  );
};
