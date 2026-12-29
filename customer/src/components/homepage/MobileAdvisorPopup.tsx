import React, { useEffect, useState } from 'react';
import { Phone, X } from 'lucide-react';
import { getSupportContactForLocation } from '../../config/brand';
import { useLocationStore } from '../../stores/locationStore';

const SESSION_KEY = 'pathline-mobile-advisor-popup-shown-v1';

/**
 * One-time mobile homepage call-advisor popup (shown 2 seconds after landing on `/`).
 * Never repeats within the same browser session.
 */
export const MobileAdvisorPopup: React.FC = () => {
  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const supportContact = getSupportContactForLocation(selectedLocation?.cityName);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    if (window.innerWidth >= 768) return undefined;
    try {
      if (window.sessionStorage.getItem(SESSION_KEY) === '1') return undefined;
    } catch {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      try {
        window.sessionStorage.setItem(SESSION_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      setOpen(true);
    }, 2_000);

    return () => window.clearTimeout(timer);
  }, []);

  if (!open) return null;

  const telHref = supportContact.telHref || 'tel:+916354236105';
  const phoneLabel = supportContact.phone || '+91-6354236105';

  return (
    <div className="fixed inset-0 z-[9990] flex items-center justify-center bg-[#101828]/45 px-5 backdrop-blur-[1px] md:hidden">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Speak to Pathline Care Desk"
        className="relative w-full max-w-[360px] rounded-2xl border border-[#E5E7EB] bg-white px-5 pb-5 pt-6 text-center shadow-2xl"
      >
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close popup"
          className="absolute -right-2.5 -top-2.5 flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#344054] shadow-md hover:bg-[#F8FAFC]"
        >
          <X className="h-4 w-4" />
        </button>

        <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#15803D]">
          <span className="h-2 w-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
          Trusted Diagnostic Care at Home
        </p>

        <h3 className="mt-2 font-heading text-lg font-extrabold leading-snug text-[#101828]">
          Need help choosing the right lab test?
        </h3>
        <p className="mt-1.5 text-xs text-[#475469]">
          Speak directly with our care desk for instant bookings, doorstep pickup &amp; personalized
          recommendations.
        </p>

        <a
          href={telHref}
          onClick={() => setOpen(false)}
          className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#F97316] px-4 text-sm font-extrabold text-white shadow-md transition hover:bg-[#EA580C]"
        >
          <Phone className="h-4 w-4 shrink-0 text-white" />
          <span className="whitespace-nowrap">Call Care Desk • {phoneLabel}</span>
        </a>
      </div>
    </div>
  );
};
