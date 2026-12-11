import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Copy, Tag } from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';
import { StatusBadge, YellowButton } from '../components/ui/Primitives';
import { marketplaceService } from '../services/marketplaceService';
import { useCartStore } from '../stores/cartStore';

export const OffersPage: React.FC = () => {
  const { data: offers = [] } = useQuery({
    queryKey: ['offers'],
    queryFn: () => marketplaceService.getOffers(),
  });
  const applyCoupon = useCartStore((s) => s.applyCoupon);

  return (
    <MainLayout>
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-16">
        <div className="rounded-[20px] border border-[#FDE68A] bg-[#FFF9E5] p-6 sm:p-10">
          <h1 className="text-3xl font-extrabold text-[#101828]">Active Offers & Coupons</h1>
          <p className="mt-2 text-sm text-[#344054]">
            Apply eligible coupon codes during cart or checkout for transparent savings.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
          {offers.map((offer) => (
            <article
              key={offer.id}
              className="flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-white p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge tone="yellow">
                    <Tag className="h-3.5 w-3.5" />
                    {offer.discountLabel}
                  </StatusBadge>
                  <span className="text-xs text-[#667085]">Valid until {offer.validUntil}</span>
                </div>
                <h2 className="mt-3 text-lg font-bold text-[#101828]">{offer.title}</h2>
                <p className="mt-1.5 text-sm text-[#344054]">{offer.description}</p>
                <p className="mt-3 text-xs text-[#667085]">{offer.terms}</p>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E7EC] pt-4">
                <code className="rounded-lg border border-dashed border-[#A16207] bg-[#FFF9E5] px-3 py-1.5 text-sm font-bold text-[#101828]">
                  {offer.code}
                </code>
                <div className="flex gap-2">
                  <YellowButton
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      void navigator.clipboard?.writeText(offer.code);
                      toast.success(`Copied ${offer.code}`);
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </YellowButton>
                  <YellowButton
                    size="sm"
                    onClick={() => {
                      applyCoupon(offer.code);
                      toast.success(`Applied ${offer.code} to cart`);
                    }}
                  >
                    Apply Offer
                  </YellowButton>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </MainLayout>
  );
};
