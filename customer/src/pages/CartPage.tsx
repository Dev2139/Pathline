import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Building2,
  Home,
  ShoppingBag,
  Tag,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';
import { EmptyState, YellowButton } from '../components/ui/Primitives';
import { useAuthStore } from '../stores/authStore';
import { useCartStore } from '../stores/cartStore';
import { useLocationStore } from '../stores/locationStore';
import { marketplaceService } from '../services/marketplaceService';
import type { CartEvaluatedResponse } from '../types/marketplace';
import { formatInr } from '../utils/format';

export const CartPage: React.FC = () => {
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const {
    items,
    couponCode,
    updateItemMemberCount,
    updateItemCollectionMethod,
    removeItem,
    applyCoupon,
  } = useCartStore();
  const [couponInput, setCouponInput] = useState(couponCode ?? '');
  const [validated, setValidated] = useState<CartEvaluatedResponse | null>(null);
  const [validating, setValidating] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || items.length === 0) {
      setValidated(null);
      return;
    }
    let active = true;
    setValidating(true);
    void marketplaceService
      .validateCartCheckout({
        items: items.map((i) => ({
          itemType: i.kind === 'package' ? 'PACKAGE' : 'TEST',
          itemId: i.id,
          memberCount: i.memberCount,
          assignedPatientIds: i.assignedPatientIds,
          collectionMethod: i.collectionMethod ?? 'HOME',
          city: i.city ?? selectedLocation?.cityName,
          pincode: i.pincode ?? selectedLocation?.pincode,
        })),
        couponCode,
        city: selectedLocation?.cityName,
        pincode: selectedLocation?.pincode,
      })
      .then((res) => {
        if (active) setValidated(res);
      })
      .catch(() => {
        // Fallback to local summary if offline/expired
      })
      .finally(() => {
        if (active) setValidating(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, items, couponCode, selectedLocation]);

  const computeLocalLineTotal = (item: (typeof items)[number]) => {
    const tier = item.memberPricingTiers?.find((t) => t.memberCount === item.memberCount);
    if (tier) return tier.totalPricePaise;
    if (item.memberCount === 2 && item.twoMemberPricePaise) return item.twoMemberPricePaise;
    return item.pricePaise;
  };

  const localSubtotal = items.reduce((sum, i) => sum + computeLocalLineTotal(i), 0);
  const localCollectionFee =
    items.some((i) => i.collectionMethod !== 'LAB_VISIT') && localSubtotal > 0 && localSubtotal < 100000
      ? 9900
      : 0;
  const localDiscount =
    couponCode === 'FIRSTCARE15'
      ? Math.min(Math.round(localSubtotal * 0.15), 40000)
      : couponCode === 'FAMILY200' && localSubtotal >= 149900
        ? 20000
        : 0;
  const localTotal = Math.max(0, localSubtotal + localCollectionFee - localDiscount);

  const summary = validated?.summary ?? {
    totalPackages: items.filter((i) => i.kind === 'package').length,
    totalTests: items.filter((i) => i.kind === 'test').length,
    totalPatients: items.reduce((sum, i) => sum + i.memberCount, 0),
    subtotalPaise: localSubtotal,
    originalSubtotalPaise: localSubtotal,
    groupDiscountPaise: 0,
    couponDiscountPaise: localDiscount,
    collectionChargesPaise: localCollectionFee,
    taxPaise: 0,
    totalPayablePaise: localTotal,
    couponCode: localDiscount > 0 ? couponCode ?? undefined : undefined,
  };

  return (
    <MainLayout>
      <div className="bg-[#FFFCF2] min-h-screen">
        <div className="mx-auto max-w-[1440px] px-4 py-8 pb-24 sm:px-8 lg:px-16 lg:pb-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold text-[#101828] sm:text-3xl">
                Your Diagnostic Cart
              </h1>
              <p className="mt-1 text-xs text-[#667085]">
                Review selected health packages and tests, adjust members (1–4), and assign family members during checkout.
              </p>
            </div>
            <Link
              to="/packages"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E7E5DF] bg-white px-4 text-xs font-bold text-[#101828] hover:border-[#FFC700] hover:bg-[#FFF9E5]"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-[#B8860B]" /> Continue Browsing
            </Link>
          </div>

          {items.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                title="Your cart is waiting for your first health check."
                description="Explore preventive health packages or individual diagnostic lab tests from verified laboratories."
                action={
                  <YellowButton onClick={() => navigate('/packages')}>
                    Explore Health Packages
                  </YellowButton>
                }
              />
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-8">
                {validated?.overlaps && validated.overlaps.length > 0 ? (
                  <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                      <div>
                        <p className="font-bold">
                          Some selected packages contain overlapping laboratory tests. Review your
                          selection before continuing.
                        </p>
                        <ul className="mt-1.5 list-disc pl-4 space-y-0.5">
                          {validated.overlaps.map((o) => (
                            <li key={`${o.patientId}-${o.testId}`}>
                              <strong>{o.patientName}</strong>: {o.testName} appears in{' '}
                              {o.packageNames.join(' & ')}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                ) : null}

                {items.map((item) => {
                  const maxMembers = Math.max(1, Math.min(4, item.maxMembers ?? 4));
                  const serverItem = validated?.items.find((vi) => vi.itemId === item.id);
                  const lineTotal = serverItem?.lineTotalPaise ?? computeLocalLineTotal(item);
                  const unitPrice = serverItem?.unitPricePaise ?? Math.round(lineTotal / item.memberCount);

                  return (
                    <div
                      key={item.itemKey || item.id}
                      className="rounded-2xl border border-[#E7E5DF] bg-white p-5 shadow-xs"
                    >
                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                        <div className="min-w-0 flex-1">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#B8860B]">
                            {item.kind === 'package' ? 'Health Package' : 'Lab Test'} • {item.labName}
                          </span>
                          <Link
                            to={
                              item.kind === 'package'
                                ? `/health-packages/${item.slug}`
                                : `/tests/${item.slug}`
                            }
                            className="mt-1 block text-base font-bold text-[#101828] hover:text-[#B8860B]"
                          >
                            {item.name}
                          </Link>
                          <p className="mt-1 flex items-center gap-1.5 text-xs text-[#667085]">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#B8860B]" />
                            {item.preparation}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-4 sm:justify-end">
                          <div className="text-right">
                            <span className="block text-lg font-extrabold text-[#101828]">
                              {formatInr(lineTotal)}
                            </span>
                            {item.memberCount > 1 ? (
                              <span className="text-[11px] text-[#667085]">
                                {formatInr(Math.round(lineTotal / item.memberCount))} / person
                              </span>
                            ) : (
                              <span className="text-[11px] text-[#667085]">
                                {formatInr(unitPrice)} for 1 member
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              removeItem(item.id);
                              if (isAuthenticated) {
                                void marketplaceService
                                  .removeServerCartItem(item.itemKey || item.id)
                                  .catch(() => undefined);
                              }
                              toast.info('Item removed from cart');
                            }}
                            aria-label={`Remove ${item.name}`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#667085] hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#F2F4F7] pt-3">
                        <div className="flex items-center gap-2">
                          <label className="text-xs font-semibold text-[#667085]">Members:</label>
                          <select
                            aria-label={`Members for ${item.name}`}
                            value={item.memberCount}
                            onChange={(e) => {
                              const nextCount = Number(e.target.value) as 1 | 2 | 3 | 4;
                              updateItemMemberCount(item.id, nextCount);
                              if (isAuthenticated) {
                                void marketplaceService
                                  .updateServerCartItem(item.itemKey || item.id, {
                                    memberCount: nextCount,
                                  })
                                  .catch(() => undefined);
                              }
                            }}
                            className="h-9 rounded-lg border border-[#E7E5DF] bg-[#FFFCF2] px-2.5 text-xs font-bold text-[#101828]"
                          >
                            {Array.from({ length: maxMembers }, (_, idx) => idx + 1).map((m) => (
                              <option key={m} value={m}>
                                {m} {m === 1 ? 'Member' : 'Members'}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateItemCollectionMethod(item.id, 'HOME')}
                            className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold ${
                              item.collectionMethod !== 'LAB_VISIT'
                                ? 'border-[#FFC700] bg-[#FFFBEB] text-[#101828]'
                                : 'border-[#E7E5DF] bg-white text-[#667085]'
                            }`}
                          >
                            <Home className="h-3.5 w-3.5" /> Home Collection
                          </button>
                          <button
                            type="button"
                            onClick={() => updateItemCollectionMethod(item.id, 'LAB_VISIT')}
                            className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold ${
                              item.collectionMethod === 'LAB_VISIT'
                                ? 'border-[#FFC700] bg-[#FFFBEB] text-[#101828]'
                                : 'border-[#E7E5DF] bg-white text-[#667085]'
                            }`}
                          >
                            <Building2 className="h-3.5 w-3.5" /> Lab Visit
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <aside className="lg:col-span-4">
                <div className="sticky top-28 rounded-2xl border border-[#E7E5DF] bg-white p-6 shadow-sm">
                  <h2 className="text-lg font-bold text-[#101828]">Order &amp; Price Summary</h2>
                  <p className="mt-1 text-xs text-[#667085]">
                    {summary.totalPackages} {summary.totalPackages === 1 ? 'package' : 'packages'} ·{' '}
                    {summary.totalTests} individual {summary.totalTests === 1 ? 'test' : 'tests'} ·{' '}
                    {summary.totalPatients} {summary.totalPatients === 1 ? 'patient' : 'patients'}
                  </p>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const code = couponInput.trim().toUpperCase();
                      applyCoupon(code || null);
                      if (code) toast.success(`Coupon ${code} applied`);
                    }}
                    className="mt-4 flex gap-2"
                  >
                    <div className="relative flex-1">
                      <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        placeholder="Coupon (e.g. FIRSTCARE15)"
                        className="h-10 w-full rounded-xl border border-[#E7E5DF] pl-8 pr-2 text-xs uppercase focus:border-[#FFC700] focus:outline-none"
                      />
                    </div>
                    <YellowButton type="submit" variant="outline" size="sm">
                      Apply
                    </YellowButton>
                  </form>

                  <dl className="mt-5 space-y-2.5 border-t border-[#E7E5DF] pt-4 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-[#667085]">Packages &amp; Tests Subtotal</dt>
                      <dd className="font-semibold text-[#101828]">
                        {formatInr(summary.subtotalPaise)}
                      </dd>
                    </div>
                    {summary.groupDiscountPaise > 0 ? (
                      <div className="flex justify-between text-[#15803D]">
                        <dt>Group Member Savings</dt>
                        <dd className="font-semibold">
                          -{formatInr(summary.groupDiscountPaise)}
                        </dd>
                      </div>
                    ) : null}
                    <div className="flex justify-between">
                      <dt className="text-[#667085]">Sample Collection Charges</dt>
                      <dd className="font-semibold text-[#101828]">
                        {summary.collectionChargesPaise === 0
                          ? 'FREE'
                          : formatInr(summary.collectionChargesPaise)}
                      </dd>
                    </div>
                    {summary.couponDiscountPaise > 0 ? (
                      <div className="flex justify-between text-[#15803D]">
                        <dt>Coupon Discount ({summary.couponCode})</dt>
                        <dd className="font-semibold">
                          -{formatInr(summary.couponDiscountPaise)}
                        </dd>
                      </div>
                    ) : null}
                    <div className="flex justify-between border-t border-[#E7E5DF] pt-3 text-base font-extrabold text-[#101828]">
                      <dt>Total Payable</dt>
                      <dd>{validating ? 'Calculating...' : formatInr(summary.totalPayablePaise)}</dd>
                    </div>
                  </dl>

                  <YellowButton
                    size="lg"
                    className="mt-6 w-full"
                    onClick={() => navigate('/checkout')}
                  >
                    Proceed to Unified Checkout
                    <ArrowRight className="h-4 w-4" />
                  </YellowButton>
                </div>
              </aside>
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  );
};
