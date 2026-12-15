import { Check } from 'lucide-react';
import type { ServicePinOption } from './types';

interface ServicePinCardProps {
  pin: ServicePinOption;
  selected: boolean;
  disabledByLimit: boolean;
  onToggle: (pin: ServicePinOption) => void;
}

export function ServicePinCard({
  pin,
  selected,
  disabledByLimit,
  onToggle,
}: ServicePinCardProps) {
  const unavailable = !pin.isActive || !pin.homeCollectionAvailable;
  const isDisabled = unavailable;

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={selected}
      disabled={isDisabled}
      onClick={() => onToggle(pin)}
      className={`flex w-full items-start gap-3 rounded-[12px] border p-3.5 text-left transition-all ${
        selected
          ? 'border-[#EAB308] bg-[#FFF4CC]/60 shadow-[0_2px_8px_rgba(234,179,8,0.14)]'
          : isDisabled
            ? 'cursor-not-allowed border-[#E5E7EB] bg-[#F8FAFC] opacity-60'
            : disabledByLimit
              ? 'border-[#E5E7EB] bg-white opacity-85 hover:border-[#FACC15]/70'
              : 'border-[#E5E7EB] bg-white hover:border-[#FACC15] hover:bg-[#FFFDF7]'
      }`}
    >
      <span
        aria-hidden="true"
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border transition-colors ${
          selected
            ? 'border-[#EAB308] bg-[#FACC15] text-[#101828]'
            : 'border-[#D0D5DD] bg-white'
        }`}
      >
        {selected ? <Check className="h-3.5 w-3.5 stroke-[2.75]" /> : null}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="font-heading text-sm font-extrabold tracking-wide text-[#101828]">
            {pin.pincode}
          </span>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
              unavailable
                ? 'bg-[#F2F4F7] text-[#667085]'
                : 'bg-[#F0FDF4] text-[#15803D]'
            }`}
          >
            {unavailable ? 'Unavailable' : 'Active'}
          </span>
        </div>

        <p className="mt-1 truncate text-xs font-medium text-[#344054]">
          {pin.locality}
        </p>
        <p className="mt-0.5 truncate text-[11px] text-[#667085]">
          {pin.cityName}, {pin.state}
        </p>
      </div>
    </button>
  );
}
