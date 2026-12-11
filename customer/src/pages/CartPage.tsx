import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Tag, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';
import { EmptyState, YellowButton } from '../components/ui/Primitives';
import { useCartStore } from '../stores/cartStore';
import { formatInr } from '../utils/format';

export const CartPage: React.FC = () => {
  const navigate = useNavigate();
  const { items, couponCode, removeItem, applyCoupon } = useCartStore();
  const [couponInput, setCouponInput] = useState(couponCode ?? '');

  const subtotalPaise = items.reduce((sum, i) => sum + i.pricePaise, 0);
  const collectionFeePaise = items.length > 0 && subtotalPaise < 100000 ? 9900 : 0;
  const discountPaise =
    couponCode === 'FIRSTCARE15'
      ? Math.min(Math.round(subtotalPaise * 0.15), 40000)
      : couponCode === 'FAMILY200' && subtotalPaise >= 149900
        ? 20000
        : 0;
  const totalPaise = Math.max(0, subtotalPaise + collectionFeePaise - discountPaise);

  return (
    <MainLayout>
      <div className="mx-auto max-w-[1440px] px-4 py-8 pb-24 sm:px-8 lg:px-16 lg:pb-12">
        <h1 className="text-2xl font-extrabold text-[#101828] sm:text-3xl">Your Diagnostic Cart</h1>

        {items.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              title="Your cart is waiting for your first health check."
              description="Explore individual lab tests or preventive health packages from verified partner laboratories."
              action={<YellowButton onClick={() => navigate('/tests')}>Explore Lab Tests</YellowButton>}
            />
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-8">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:flex-row sm:items-center"
                >
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#A16207]">
                      {item.kind === 'package' ? 'Health Package' : 'Lab Test'} • {item.labName}
                    </span>
                    <h2 className="mt-1 text-base font-bold text-[#101828]">{item.name}</h2>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-[#667085]">
                      <AlertCircle className="h-3.5 w-3.5 text-[#A16207]" />
                      {item.preparation}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <span className="text-lg font-extrabold text-[#101828]">
                      {formatInr(item.pricePaise)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        removeItem(item.id);
                        toast.info('Item removed from cart');
                      }}
                      aria-label={`Remove ${item.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-[#667085] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <aside className="lg:col-span-4">
              <div className="sticky top-28 rounded-2xl border border-[#E4E7EC] bg-white p-6 shadow-sm">
                <h2 className="text-lg font-bold text-[#101828]">Price Summary</h2>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const code = couponInput.trim().toUpperCase();
                    if (!code) return;
                    applyCoupon(code);
                    toast.success(`Coupon ${code} applied`);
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
                      className="h-10 w-full rounded-xl border border-[#E4E7EC] pl-8 pr-2 text-xs uppercase focus:border-[#FFCC00] focus:outline-none"
                    />
                  </div>
                  <YellowButton type="submit" variant="outline" size="sm">
                    Apply
                  </YellowButton>
                </form>

                <dl className="mt-5 space-y-2.5 border-t border-[#E4E7EC] pt-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-[#667085]">Tests Subtotal</dt>
                    <dd className="font-semibold text-[#101828]">{formatInr(subtotalPaise)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#667085]">Home Collection Fee</dt>
                    <dd className="font-semibold text-[#101828]">
                      {collectionFeePaise === 0 ? 'FREE' : formatInr(collectionFeePaise)}
                    </dd>
                  </div>
                  {discountPaise > 0 ? (
                    <div className="flex justify-between text-[#15803D]">
                      <dt>Coupon Discount ({couponCode})</dt>
                      <dd className="font-semibold">-{formatInr(discountPaise)}</dd>
                    </div>
                  ) : null}
                  <div className="flex justify-between border-t border-[#E4E7EC] pt-3 text-base font-extrabold text-[#101828]">
                    <dt>Total Payable</dt>
                    <dd>{formatInr(totalPaise)}</dd>
                  </div>
                </dl>

                <YellowButton
                  size="lg"
                  className="mt-6 w-full"
                  onClick={() => navigate('/checkout')}
                >
                  Proceed to Checkout
                  <ArrowRight className="h-4 w-4" />
                </YellowButton>
              </div>
            </aside>
          </div>
        )}
      </div>
    </MainLayout>
  );
};
