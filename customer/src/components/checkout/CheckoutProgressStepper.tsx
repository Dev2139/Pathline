import React from 'react';
import { Calendar, Check, CheckCircle2, CreditCard, Users } from 'lucide-react';

export interface CheckoutProgressStepperProps {
  currentStep: number;
  confirmed?: boolean;
  onStepClick?: (step: number) => void;
}

const STEP_META = [
  { label: 'Patients & Tests', short: 'Patients', icon: Users },
  { label: 'Address & Slot', short: 'Address', icon: Calendar },
  { label: 'Review & Payment', short: 'Payment', icon: CreditCard },
  { label: 'Confirmation', short: 'Done', icon: CheckCircle2 },
] as const;

export const CheckoutProgressStepper: React.FC<CheckoutProgressStepperProps> = ({
  currentStep,
  confirmed = false,
  onStepClick,
}) => {
  const activeIndex = confirmed ? 3 : currentStep;

  return (
    <nav aria-label="Checkout progress" className="w-full">
      {/* Desktop / Tablet horizontal connected stepper */}
      <ol className="hidden sm:grid sm:grid-cols-4 gap-0 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3.5 shadow-sm">
        {STEP_META.map((item, idx) => {
          const Icon = item.icon;
          const isCompleted = idx < activeIndex || confirmed;
          const isActive = idx === activeIndex && !confirmed;
          const clickable = Boolean(onStepClick && idx < activeIndex && !confirmed);

          return (
            <li key={item.label} className="relative flex flex-col items-center text-center">
              {idx > 0 ? (
                <div
                  aria-hidden="true"
                  className={`absolute left-0 top-4 -translate-x-1/2 h-[2px] w-full transition-colors ${
                    idx <= activeIndex ? 'bg-[#047857]' : 'bg-[#E2E8F0]'
                  }`}
                  style={{ width: 'calc(100% - 2.5rem)' }}
                />
              ) : null}
              <button
                type="button"
                disabled={!clickable}
                onClick={() => clickable && onStepClick?.(idx)}
                className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-extrabold transition-all ${
                  isCompleted
                    ? 'border-[#047857] bg-[#047857] text-white'
                    : isActive
                      ? 'border-[#047857] bg-[#ECFDF5] text-[#047857] ring-4 ring-[#ECFDF5]'
                      : 'border-[#CBD5E1] bg-white text-[#64748B]'
                } ${clickable ? 'cursor-pointer hover:scale-105' : 'cursor-default'}`}
              >
                {isCompleted ? <Check className="h-4 w-4" strokeWidth={2.75} /> : <Icon className="h-3.5 w-3.5" />}
              </button>
              <span
                className={`mt-1.5 text-[11px] font-bold tracking-tight whitespace-nowrap ${
                  isCompleted || isActive ? 'text-[#0F172A]' : 'text-[#64748B]'
                }`}
              >
                {item.label}
              </span>
            </li>
          );
        })}
      </ol>

      {/* Mobile compact stepper (never wraps stage 4) */}
      <div className="sm:hidden rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#047857]">
              Step {activeIndex + 1} of 4
            </p>
            <p className="text-sm font-extrabold text-[#0F172A]">
              {STEP_META[activeIndex]?.label}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {STEP_META.map((item, idx) => (
              <span
                key={item.label}
                className={`h-2 rounded-full transition-all ${
                  idx < activeIndex || confirmed
                    ? 'w-4 bg-[#047857]'
                    : idx === activeIndex
                      ? 'w-6 bg-[#FFC700]'
                      : 'w-2 bg-[#E2E8F0]'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </nav>
  );
};
