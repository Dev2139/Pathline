import React from 'react';
import { AlertTriangle, MapPin, X } from 'lucide-react';

export interface PinLocationSummary {
  city: string;
  locality?: string;
  state?: string;
  pincode: string;
}

interface PinMismatchModalProps {
  open: boolean;
  currentLocation: PinLocationSummary;
  newLocation: PinLocationSummary;
  onUseNewLocation: () => void;
  onKeepCurrentLocation: () => void;
  onClose: () => void;
}

export const PinMismatchModal: React.FC<PinMismatchModalProps> = ({
  open,
  currentLocation,
  newLocation,
  onUseNewLocation,
  onKeepCurrentLocation,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-mismatch-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FEF3C7] text-[#B45309]">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h3 id="pin-mismatch-title" className="text-base font-extrabold text-[#0F172A]">
                Collection Location Is Different
              </h3>
              <p className="text-xs text-[#64748B]">
                Please confirm where you would like your sample to be collected.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1 text-[#64748B] hover:bg-[#F1F5F9]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[#475569]">
          Your collection address is in a different location from your currently selected website
          location. Your cart items and assigned patients will remain preserved either way.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Current Selected Location
            </p>
            <p className="mt-1.5 flex items-center gap-1.5 text-sm font-extrabold text-[#0F172A]">
              <MapPin className="h-4 w-4 shrink-0 text-[#64748B]" />
              {currentLocation.city}
            </p>
            {currentLocation.locality && currentLocation.locality !== currentLocation.city ? (
              <p className="mt-0.5 text-xs text-[#475569]">{currentLocation.locality}</p>
            ) : null}
            <p className="mt-1 text-xs font-semibold text-[#334155]">
              PIN code: {currentLocation.pincode}
            </p>
          </div>

          <div className="rounded-xl border border-[#047857] bg-[#ECFDF5]/70 p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#047857]">
              New Collection Location
            </p>
            <p className="mt-1.5 flex items-center gap-1.5 text-sm font-extrabold text-[#0F172A]">
              <MapPin className="h-4 w-4 shrink-0 text-[#047857]" />
              {newLocation.city}
            </p>
            {newLocation.locality && newLocation.locality !== newLocation.city ? (
              <p className="mt-0.5 text-xs text-[#065F46]">{newLocation.locality}</p>
            ) : null}
            <p className="mt-1 text-xs font-semibold text-[#065F46]">
              PIN code: {newLocation.pincode}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row-reverse">
          <button
            type="button"
            onClick={onUseNewLocation}
            className="flex-1 rounded-xl bg-[#047857] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#065F46]"
          >
            Continue with {newLocation.city} — {newLocation.pincode}
          </button>
          <button
            type="button"
            onClick={onKeepCurrentLocation}
            className="flex-1 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-xs font-bold text-[#334155] transition hover:bg-[#F8FAFC]"
          >
            Keep {currentLocation.city} — {currentLocation.pincode}
          </button>
        </div>
      </div>
    </div>
  );
};
