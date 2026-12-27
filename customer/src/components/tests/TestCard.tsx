import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Clock, Droplets, Home, ShoppingCart } from 'lucide-react';
import { toast } from 'sonner';
import type { DiagnosticTest } from '../../types/marketplace';
import { formatInr, formatTurnaround, discountPercent } from '../../utils/format';
import { useCartStore } from '../../stores/cartStore';
import { useAuthStore } from '../../stores/authStore';
import { marketplaceService } from '../../services/marketplaceService';

export const TestCard: React.FC<{ test: DiagnosticTest }> = ({ test }) => {
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { items, addItem, removeItem } = useCartStore();
  const disc = discountPercent(test.mrpPaise, test.pricePaise);
  const summaryText = test.description?.trim() || test.preparation?.trim();
  const inCart = items.some((i) => i.id === test.id || i.itemKey === `TEST:${test.id}`);

  const handleToggleCart = () => {
    if (inCart) {
      removeItem(test.id);
      if (isAuthenticated) {
        void marketplaceService.removeServerCartItem(`TEST:${test.id}`).catch(() => undefined);
      }
      toast.success(`${test.name} removed from cart`);
      return;
    }
    addItem({
      id: test.id,
      kind: 'test',
      slug: test.slug,
      name: test.name,
      labId: test.labId,
      labName: test.labName,
      pricePaise: test.pricePaise,
      mrpPaise: test.mrpPaise,
      fastingRequired: test.fastingRequired,
      preparation: test.preparation,
    });
    toast.success(`${test.name} added to cart`);
  };

  const handleBookNow = () => {
    addItem({
      id: test.id,
      kind: 'test',
      slug: test.slug,
      name: test.name,
      labId: test.labId,
      labName: test.labName,
      pricePaise: test.pricePaise,
      mrpPaise: test.mrpPaise,
      fastingRequired: test.fastingRequired,
      preparation: test.preparation,
    });
    navigate('/checkout');
  };

  return (
    <article className="group flex h-full min-h-[300px] flex-col overflow-hidden rounded-[20px] border border-[#F3DC9A] bg-[#FFFCF2] shadow-[0_4px_18px_rgba(16,24,40,0.06)] transition-all duration-200 hover:-translate-y-1 hover:border-[#FDEC00] hover:shadow-[0_18px_40px_rgba(16,24,40,0.12)]">
      {/* Header with corner parameter count badge */}
      <div className="flex items-stretch">
        <div className="min-w-0 flex-1 px-5 pb-4 pt-5">
          <Link to={`/tests/${test.slug}`} className="block">
            <h3 className="font-heading text-[16.5px] font-bold leading-[1.3] text-[#101828] transition-colors group-hover:text-[#A16207] line-clamp-2">
              {test.name}
            </h3>
          </Link>
          <p className="mt-1 text-xs font-medium text-[#667085] line-clamp-1">{test.labName}</p>
          {test.homeCollection ? (
            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#ECFDF3] px-2 py-0.5 text-[10.5px] font-semibold text-[#15803D]">
              <Home className="h-3 w-3" />
              Home Visit
            </span>
          ) : null}
        </div>
        <div className="flex w-[86px] shrink-0 flex-col items-center justify-center rounded-bl-[20px] bg-gradient-to-b from-[#FFE380] via-[#FFF1C2] to-[#FFFCF2] px-2 text-center">
          <strong className="font-heading text-[26px] font-extrabold leading-none text-[#101828]">
            {Math.max(1, test.parameterCount ?? 1)}
          </strong>
          <span className="mt-1 text-[11px] font-bold text-[#8A5A00]">
            {(test.parameterCount ?? 1) === 1 ? 'Test' : 'Params'}
          </span>
        </div>
      </div>

      {/* Body with dashed divider */}
      <div className="flex flex-1 flex-col px-5">
        <div className="border-t border-dashed border-[#E4D9B8] pt-3.5">
          <p className="min-h-[40px] text-[12.5px] leading-[1.5] text-[#475467] line-clamp-2">
            {summaryText ? `${summaryText} ` : 'Verified diagnostic laboratory test with digital report. '}
            <Link
              to={`/tests/${test.slug}`}
              className="inline whitespace-nowrap font-bold text-[#F97316] hover:text-[#EA580C] hover:underline"
            >
              + Know More
            </Link>
          </p>
        </div>

        <div className="mt-auto space-y-1.5 py-4 text-[11.5px] text-[#475467]">
          <p className="flex items-center gap-1.5">
            <Droplets className="h-3.5 w-3.5 shrink-0 text-[#A16207]" />
            <span className="truncate">{test.sampleType}</span>
          </p>
          <p className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 shrink-0 text-[#A16207]" />
            <span className="truncate">
              Report in {formatTurnaround(test.reportTurnaroundHours)} •{' '}
              {test.fastingRequired ? `Fasting ${test.fastingHours ?? 8}h` : 'No fasting'}
            </span>
          </p>
        </div>
      </div>

      {/* Price bar with orange Book Now button */}
      <div className="flex items-center justify-between gap-3 border-t border-[#F3DC9A] bg-[#FFF8E1] px-5 py-4">
        <div className="min-w-0">
          <div className="flex items-baseline gap-1.5">
            <span className="text-[19px] font-extrabold text-[#101828]">
              {formatInr(test.pricePaise)}
            </span>
            {test.mrpPaise > test.pricePaise ? (
              <span className="text-xs text-[#98A2B3] line-through">
                {formatInr(test.mrpPaise)}
              </span>
            ) : null}
          </div>
          {disc > 0 ? (
            <span className="text-[12px] font-bold text-[#15803D]">{disc}% OFF</span>
          ) : (
            <span className="text-[11px] font-medium text-[#8A5A00]">Standardized Price</span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleToggleCart}
            aria-label={inCart ? `Remove ${test.name} from cart` : `Add ${test.name} to cart`}
            title={inCart ? 'Click to remove from cart' : 'Add to cart'}
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
              inCart
                ? 'border-[#16A34A] bg-[#F0FDF4] text-[#15803D] hover:border-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#DC2626]'
                : 'border-[#E4D9B8] bg-white text-[#101828] hover:border-[#FDEC00] hover:bg-[#FFF9E5]'
            }`}
          >
            {inCart ? <Check className="h-4 w-4 stroke-[2.75]" /> : <ShoppingCart className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={handleBookNow}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#F97316] px-4 text-xs font-extrabold text-white shadow-[0_6px_16px_rgba(249,115,22,0.3)] transition hover:bg-[#EA580C] active:bg-[#C2410C]"
          >
            <span className="text-white">Book Now</span>
            <ArrowRight className="h-3.5 w-3.5 text-white" />
          </button>
        </div>
      </div>
    </article>
  );
};
