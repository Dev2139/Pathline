import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useCookieConsent } from '../../context/CookieConsentContext';

export const CookieConsentBanner: React.FC = () => {
  const { bannerVisible, preferencesOpen, acceptAll, rejectOptional, openPreferences } = useCookieConsent();

  if (!bannerVisible || preferencesOpen) return null;

  return (
    <aside
      role="dialog"
      aria-label="Cookie Consent"
      className="fixed bottom-[72px] left-3 right-3 z-40 mx-auto max-w-5xl rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-xl sm:p-5 lg:bottom-5"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#101828] sm:text-base">Your Privacy Matters</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#667085]">
              We use essential cookies to keep Pathline secure and functional. With your permission, we also
              use optional cookies to remember your preferences, improve your experience and understand how
              our platform is used. You can accept, reject or customize your cookie preferences at any time.{' '}
              <Link to="/privacy-policy" className="font-semibold text-[#101828] underline">
                Privacy Policy
              </Link>{' '}
              •{' '}
              <Link to="/cookie-policy" className="font-semibold text-[#101828] underline">
                Cookie Policy
              </Link>
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end lg:shrink-0">
          <button
            type="button"
            onClick={openPreferences}
            className="h-11 rounded-xl border border-[#E4E7EC] bg-white px-4 text-xs font-semibold text-[#101828] transition hover:bg-[#F7F8FA]"
          >
            Customize Preferences
          </button>
          <button
            type="button"
            onClick={() => rejectOptional('banner')}
            className="h-11 rounded-xl border border-[#E4E7EC] bg-white px-4 text-xs font-bold text-[#101828] transition hover:bg-[#F7F8FA]"
          >
            Reject Optional
          </button>
          <button
            type="button"
            onClick={() => acceptAll('banner')}
            className="h-11 rounded-xl bg-[#FFC700] px-5 text-xs font-bold text-[#101828] transition hover:bg-[#EAB308]"
          >
            Accept All
          </button>
        </div>
      </div>
    </aside>
  );
};
