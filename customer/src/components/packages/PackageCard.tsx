import React from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock, Home, Plus } from 'lucide-react';
import { toast } from 'sonner';
import type { HealthPackage } from '../../types/marketplace';
import { discountPercent, formatInr, formatTurnaround } from '../../utils/format';
import { StatusBadge, YellowButton } from '../ui/Primitives';
import { useCartStore } from '../../stores/cartStore';

export const PackageCard: React.FC<{ pkg: HealthPackage }> = ({ pkg }) => {
  const { items, addItem } = useCartStore();
  const inCart = items.some((i) => i.id === pkg.id);
  const disc = discountPercent(pkg.mrpPaise, pkg.pricePaise);

  const handleAdd = () => {
    addItem({
      id: pkg.id,
      kind: 'package',
      slug: pkg.slug,
      name: pkg.name,
      labId: pkg.labId,
      labName: pkg.labName,
      pricePaise: pkg.pricePaise,
      mrpPaise: pkg.mrpPaise,
      fastingRequired: pkg.fastingRequired,
      preparation: pkg.preparation,
    });
    toast.success(`${pkg.name} added to cart`);
  };

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white transition-all duration-150 hover:-translate-y-0.5 hover:border-[#FFCC00] hover:shadow-md">
      {pkg.imageUrl ? (
        <div className="relative h-36 w-full overflow-hidden bg-[#FFF9E5]">
          <img
            src={pkg.imageUrl}
            alt={pkg.name}
            className="h-full w-full object-cover"
            loading="lazy"
          />
          {disc > 0 ? (
            <span className="absolute left-3 top-3 rounded-full bg-[#101828] px-2.5 py-1 text-[11px] font-bold text-[#FFCC00]">
              {disc}% OFF
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="yellow">{pkg.parameterCount} Parameters</StatusBadge>
            {pkg.homeCollection ? (
              <StatusBadge tone="success">
                <Home className="h-3 w-3" />
                Home Collection
              </StatusBadge>
            ) : null}
          </div>

          <Link to={`/packages/${pkg.slug}`} className="mt-3 block group">
            <h3 className="text-lg font-bold text-[#101828] group-hover:text-[#A16207] line-clamp-2">
              {pkg.name}
            </h3>
          </Link>
          <p className="mt-1.5 text-xs leading-relaxed text-[#667085] line-clamp-2">
            {pkg.shortDescription}
          </p>
          <p className="mt-2 text-xs font-medium text-[#344054]">{pkg.labName}</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-[#667085]">
            <Clock className="h-3.5 w-3.5 text-[#A16207]" />
            <span>
              Reports in {formatTurnaround(pkg.reportTurnaroundHours)} •{' '}
              {pkg.fastingRequired ? 'Fasting required' : 'No fasting'}
            </span>
          </p>
        </div>

        <div className="mt-5 space-y-3 border-t border-[#E4E7EC] pt-4">
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-extrabold text-[#101828]">
              {formatInr(pkg.pricePaise)}
            </span>
            {pkg.mrpPaise > pkg.pricePaise ? (
              <span className="text-xs text-[#667085] line-through">
                {formatInr(pkg.mrpPaise)}
              </span>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Link
              to={`/packages/${pkg.slug}`}
              className="inline-flex min-h-[40px] items-center justify-center rounded-[10px] border border-[#E4E7EC] px-3 text-xs font-semibold text-[#101828] hover:border-[#FFCC00] hover:bg-[#FFF9E5]"
            >
              View Details
            </Link>
            <YellowButton
              size="sm"
              variant={inCart ? 'outline' : 'primary'}
              onClick={handleAdd}
              disabled={inCart}
            >
              {inCart ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#15803D]" />
                  In Cart
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </>
              )}
            </YellowButton>
          </div>
        </div>
      </div>
    </article>
  );
};
