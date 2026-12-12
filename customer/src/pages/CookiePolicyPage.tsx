import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { COOKIE_INVENTORY, CONSENT_POLICY_VERSION } from '../services/consentService';
import { useCookieConsent } from '../context/CookieConsentContext';

export const CookiePolicyPage: React.FC = () => {
  const { openPreferences } = useCookieConsent();

  return (
    <MainLayout>
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] pb-5">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF4C2] px-3 py-1 text-xs font-bold text-[#A16207]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Policy v{CONSENT_POLICY_VERSION}
              </span>
              <h1 className="mt-2 text-2xl font-extrabold text-[#101828]">Cookie Policy</h1>
              <p className="mt-1 text-xs text-[#667085]">
                How Pathline Diagnostics uses essential and optional cookies &amp; browser storage.
              </p>
            </div>
            <button
              type="button"
              onClick={openPreferences}
              className="h-10 rounded-xl bg-[#FFC700] px-4 text-xs font-bold text-[#101828] hover:bg-[#EAB308]"
            >
              Manage Cookie Preferences
            </button>
          </div>

          <div className="mt-6 space-y-4 text-sm leading-relaxed text-[#344054]">
            <p>
              Pathline Diagnostics uses strictly necessary cookies and local storage to keep authentication,
              shopping cart items, and your privacy preferences working securely. Optional cookies (Functional,
              Analytics, Personalization, and Marketing) remain disabled until you provide affirmative consent.
            </p>
            <p>
              Sensitive healthcare information—including diagnostic reports, prescriptions, and patient medical
              histories—is never stored in ordinary cookies or transmitted to analytics or advertising providers.
            </p>
          </div>

          <h2 className="mt-8 text-base font-bold text-[#101828]">Cookie &amp; Storage Inventory</h2>
          <div className="mt-3 overflow-x-auto rounded-xl border border-[#E4E7EC]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F8FA] text-[#667085]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Purpose</th>
                  <th className="px-4 py-3 font-semibold">Duration</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC] bg-white">
                {COOKIE_INVENTORY.map((item) => (
                  <tr key={item.name}>
                    <td className="px-4 py-3 font-mono font-semibold text-[#101828]">{item.name}</td>
                    <td className="px-4 py-3 capitalize text-[#344054]">{item.category}</td>
                    <td className="px-4 py-3 text-[#667085]">{item.purpose}</td>
                    <td className="px-4 py-3 text-[#344054]">{item.duration}</td>
                    <td className="px-4 py-3 text-[#344054]">{item.party}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </MainLayout>
  );
};
