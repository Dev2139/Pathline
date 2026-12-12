import React, { useEffect, useState } from 'react';
import { X, ShieldCheck, Sliders, BarChart3, Sparkles, Megaphone } from 'lucide-react';
import { useCookieConsent } from '../../context/CookieConsentContext';

export const CookiePreferencesModal: React.FC = () => {
  const { consent, preferencesOpen, acceptAll, rejectOptional, saveCustomPreferences, closePreferences } =
    useCookieConsent();

  const [functional, setFunctional] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [personalization, setPersonalization] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    if (preferencesOpen) {
      setFunctional(consent?.functional ?? false);
      setAnalytics(consent?.analytics ?? false);
      setPersonalization(consent?.personalization ?? false);
      setMarketing(consent?.marketing ?? false);
    }
  }, [preferencesOpen, consent]);

  useEffect(() => {
    if (!preferencesOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePreferences();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [preferencesOpen, closePreferences]);

  if (!preferencesOpen) return null;

  const categories = [
    {
      key: 'functional' as const,
      title: 'Functional and Preference Cookies',
      desc: 'Remember your selected city, PIN code, language, and display preferences.',
      icon: Sliders,
      checked: functional,
      onChange: setFunctional,
    },
    {
      key: 'analytics' as const,
      title: 'Analytics and Performance Cookies',
      desc: 'Measure aggregate page performance and navigation without sending sensitive medical data.',
      icon: BarChart3,
      checked: analytics,
      onChange: setAnalytics,
    },
    {
      key: 'personalization' as const,
      title: 'Personalization Cookies',
      desc: 'Customize general non-sensitive browsing presentation. Never uses diagnostic reports.',
      icon: Sparkles,
      checked: personalization,
      onChange: setPersonalization,
    },
    {
      key: 'marketing' as const,
      title: 'Marketing Cookies',
      desc: 'Measure general promotional campaigns. Never used on report, checkout, or patient pages.',
      icon: Megaphone,
      checked: marketing,
      onChange: setMarketing,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cookie-prefs-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-[#E4E7EC] pb-4">
          <div>
            <h2 id="cookie-prefs-title" className="text-lg font-bold text-[#101828]">
              Manage Your Privacy Preferences
            </h2>
            <p className="mt-1 text-xs text-[#667085]">
              Choose which optional cookies Pathline may use. Essential cookies are required for core website
              functionality. You can change your preferences at any time.
            </p>
          </div>
          <button
            type="button"
            onClick={closePreferences}
            aria-label="Close preferences"
            className="rounded-lg p-2 text-[#667085] hover:bg-[#F7F8FA] hover:text-[#101828]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {/* Strictly Necessary */}
          <div className="rounded-xl border border-[#E4E7EC] bg-[#FFFBEB] p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 text-[#059669]" />
                <span className="text-sm font-bold text-[#101828]">Strictly Necessary Cookies</span>
              </div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#059669]">
                Always Active
              </span>
            </div>
            <p className="mt-1.5 text-xs text-[#667085]">
              Required for secure authentication, session management, shopping cart, and consent storage.
            </p>
          </div>

          {/* Optional Categories */}
          {categories.map((cat) => {
            const Icon = cat.icon;
            return (
              <div key={cat.key} className="rounded-xl border border-[#E4E7EC] bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-[#A16207]" />
                    <label htmlFor={`toggle-${cat.key}`} className="text-sm font-bold text-[#101828]">
                      {cat.title}
                    </label>
                  </div>
                  <input
                    id={`toggle-${cat.key}`}
                    type="checkbox"
                    checked={cat.checked}
                    onChange={(e) => cat.onChange(e.target.checked)}
                    className="h-5 w-5 cursor-pointer accent-[#FFC700]"
                  />
                </div>
                <p className="mt-1.5 text-xs text-[#667085]">{cat.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex flex-col gap-2 border-t border-[#E4E7EC] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={() => rejectOptional('preferences_modal')}
            className="h-11 rounded-xl border border-[#E4E7EC] bg-white px-4 text-xs font-bold text-[#101828] hover:bg-[#F7F8FA]"
          >
            Reject Optional
          </button>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() =>
                saveCustomPreferences({
                  functional,
                  analytics,
                  personalization,
                  marketing,
                })
              }
              className="h-11 rounded-xl border border-[#E4E7EC] bg-white px-4 text-xs font-bold text-[#101828] hover:bg-[#F7F8FA]"
            >
              Save My Preferences
            </button>
            <button
              type="button"
              onClick={() => acceptAll('preferences_modal')}
              className="h-11 rounded-xl bg-[#FFC700] px-5 text-xs font-bold text-[#101828] hover:bg-[#EAB308]"
            >
              Accept All
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
