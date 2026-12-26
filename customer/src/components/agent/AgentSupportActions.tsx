import React from 'react';
import { PhoneCall } from 'lucide-react';
import { BRAND } from '../../config/brand';

export const AGENT_WHATSAPP_DEFAULT_MESSAGE =
  'Hello Pathline Operations Team, I am a collection agent and need assistance.';

export const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.82 14.07c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.83-.11-.42-.13-.96-.31-1.66-.61-2.92-1.26-4.82-4.21-4.96-4.4-.15-.19-1.19-1.58-1.19-3.02 0-1.44.75-2.15 1.02-2.44.27-.29.59-.36.79-.36.2 0 .4 0 .57.01.18.01.43-.07.67.51.25.6.85 2.07.92 2.22.07.15.12.32.02.52-.1.19-.15.31-.3.48-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.77 1.27 1.65 2.05 1.13 1.01 2.09 1.33 2.38 1.48.29.15.46.12.63-.07.17-.2.73-.85.92-1.14.19-.29.39-.24.65-.15.27.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.7-.17 1.38z" />
  </svg>
);

export function buildAgentSupportLinks(support?: {
  phone?: string;
  whatsapp?: string;
  availability?: string;
}) {
  const displayPhone = support?.phone?.trim() || BRAND.supportPhone;
  const phoneDigits = displayPhone.replace(/\D/g, '');
  const telHref = phoneDigits
    ? `tel:+${phoneDigits.startsWith('91') ? phoneDigits : `91${phoneDigits}`}`
    : BRAND.supportTelHref;

  const rawWa = support?.whatsapp?.trim() || BRAND.supportWhatsappNumber;
  const waDigits = rawWa.replace(/\D/g, '');
  const waNormalized = waDigits
    ? waDigits.startsWith('91')
      ? waDigits
      : `91${waDigits}`
    : '';
  const whatsappHref = waNormalized
    ? `https://wa.me/${waNormalized}?text=${encodeURIComponent(AGENT_WHATSAPP_DEFAULT_MESSAGE)}`
    : '';

  return {
    displayPhone,
    telHref,
    whatsappHref,
    availability: support?.availability?.trim() || '24/7 Pathline Operations Control Room',
  };
}

export const AgentFloatingSupport: React.FC<{
  support?: { phone?: string; whatsapp?: string; availability?: string };
}> = ({ support }) => {
  const { telHref, whatsappHref, displayPhone } = buildAgentSupportLinks(support);

  if (!telHref && !whatsappHref) return null;

  return (
    <div
      aria-label="24/7 Operations Support Shortcuts"
      className="fixed bottom-20 right-4 z-30 flex items-center gap-2 rounded-2xl border border-[#E4E7EC] bg-white/95 p-1.5 shadow-lg backdrop-blur lg:bottom-5"
    >
      {telHref ? (
        <a
          href={telHref}
          title={`Call Helpline (${displayPhone})`}
          aria-label="Call Operations Helpline"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#101828] px-3 text-xs font-extrabold text-[#FDEC00] transition hover:bg-[#1F2937]"
        >
          <PhoneCall className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Helpline</span>
        </a>
      ) : null}
      {whatsappHref ? (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          title="WhatsApp Operations Support"
          aria-label="WhatsApp Operations Support"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#16A34A] px-3 text-xs font-extrabold text-white transition hover:bg-[#15803D]"
        >
          <WhatsAppIcon className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">WhatsApp</span>
        </a>
      ) : null}
    </div>
  );
};
