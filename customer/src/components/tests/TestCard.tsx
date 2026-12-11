import React from 'react';
import { Link } from 'react-router-dom';
import { Clock, Droplets, FlaskConical, Home, Plus, Check } from 'lucide-react';
import { toast } from 'sonner';
import type { DiagnosticTest } from '../../types/marketplace';
import { formatInr, formatTurnaround, discountPercent } from '../../utils/format';
import { StatusBadge, YellowButton } from '../ui/Primitives';
import { useCartStore } from '../../stores/cartStore';

export const TestCard: React.FC<{ test: DiagnosticTest }> = ({ test }) => {
  const { items, addItem } = useCartStore();
  const inCart = items.some((i) => i.id === test.id);
  const disc = discountPercent(test.mrpPaise, test.pricePaise);

  const handleAdd = () => {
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
    toast.success(`${test.shortName} added to cart`);
  };

  return (
    <article className="flex h-full flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-white p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#FFCC00] hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-2">
          <StatusBadge tone="yellow">
            <FlaskConical className="h-3 w-3" />
            {test.parameterCount} {test.parameterCount === 1 ? 'Parameter' : 'Parameters'}
          </StatusBadge>
          {test.homeCollection ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#15803D]">
              <Home className="h-3 w-3" />
              Home Visit
            </span>
          ) : null}
        </div>

        <Link to={`/tests/${test.slug}`} className="mt-3 block group">
          <h3 className="text-base font-bold text-[#101828] group-hover:text-[#A16207] line-clamp-2">
            {test.name}
          </h3>
        </Link>
        <p className="mt-1 text-xs font-medium text-[#667085] line-clamp-1">{test.labName}</p>

        <div className="mt-3 space-y-1.5 text-xs text-[#344054]">
          <p className="flex items-center gap-1.5">
            <Droplets className="h-3.5 w-3.5 text-[#A16207]" />
            <span>{test.sampleType}</span>
          </p>
          <p className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[#A16207]" />
            <span>
              Report in {formatTurnaround(test.reportTurnaroundHours)} •{' '}
              {test.fastingRequired ? `Fasting ${test.fastingHours ?? 8}h` : 'No fasting'}
            </span>
          </p>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#E4E7EC] pt-4">
        <div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-lg font-extrabold text-[#101828]">
              {formatInr(test.pricePaise)}
            </span>
            {test.mrpPaise > test.pricePaise ? (
              <span className="text-xs text-[#667085] line-through">
                {formatInr(test.mrpPaise)}
              </span>
            ) : null}
          </div>
          {disc > 0 ? (
            <span className="text-[11px] font-bold text-[#15803D]">{disc}% off</span>
          ) : null}
        </div>

        <YellowButton
          size="sm"
          variant={inCart ? 'outline' : 'primary'}
          onClick={handleAdd}
          disabled={inCart}
        >
          {inCart ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#15803D]" />
              Added
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" />
              Add
            </>
          )}
        </YellowButton>
      </div>
    </article>
  );
};
