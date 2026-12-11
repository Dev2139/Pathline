import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Home, MapPin, ShieldCheck, Star } from 'lucide-react';
import type { PartnerLab } from '../../types/marketplace';
import { formatInr, formatTurnaround } from '../../utils/format';
import { StatusBadge } from '../ui/Primitives';

export const LaboratoryCard: React.FC<{ lab: PartnerLab }> = ({ lab }) => {
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white transition-all duration-150 hover:-translate-y-0.5 hover:border-[#FFCC00] hover:shadow-md">
      <div className="relative h-40 w-full overflow-hidden bg-[#FFF9E5]">
        {lab.coverImageUrl ? (
          <img
            src={lab.coverImageUrl}
            alt={lab.name}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : null}
        {lab.rating !== null ? (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg bg-[#101828]/90 px-2.5 py-1 text-xs font-bold text-white">
            <Star className="h-3.5 w-3.5 fill-[#FFCC00] text-[#FFCC00]" />
            {lab.rating.toFixed(1)}
            <span className="font-normal text-[#D0D5DD]">({lab.reviewCount})</span>
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex flex-wrap gap-1.5">
            {lab.accreditations.map((acc) => (
              <StatusBadge key={acc} tone="info">
                <ShieldCheck className="h-3 w-3" />
                {acc}
              </StatusBadge>
            ))}
          </div>

          <Link to={`/labs/${lab.slug}`} className="mt-3 block group">
            <h3 className="text-lg font-bold text-[#101828] group-hover:text-[#A16207]">
              {lab.name}
            </h3>
          </Link>

          <p className="mt-1 flex items-center gap-1.5 text-xs text-[#667085]">
            <MapPin className="h-3.5 w-3.5 text-[#A16207]" />
            <span>
              {lab.branchArea}, {lab.city}
            </span>
          </p>

          <div className="mt-3 space-y-1.5 text-xs text-[#344054]">
            <p className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#A16207]" />
              <span>Reports in {formatTurnaround(lab.reportTurnaroundHours)} • {lab.nextSlotLabel}</span>
            </p>
            {lab.homeCollection ? (
              <p className="flex items-center gap-1.5 text-[#15803D] font-medium">
                <Home className="h-3.5 w-3.5" />
                <span>Doorstep sample collection available</span>
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-[#E4E7EC] pt-4">
          <div>
            <p className="text-[11px] font-medium text-[#667085]">Tests starting at</p>
            <p className="text-base font-extrabold text-[#101828]">
              {formatInr(lab.startingPricePaise)}
            </p>
          </div>

          <Link
            to={`/labs/${lab.slug}`}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] bg-[#FFCC00] px-4 text-xs font-bold text-[#101828] hover:bg-[#F5B800]"
          >
            <span>View Lab</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
};
