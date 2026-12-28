import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone, ShieldCheck, ArrowUpRight } from 'lucide-react';
import { BrandMark } from '../common/BrandMark';
import { BRAND } from '../../config/brand';
import { useCookieConsent } from '../../context/CookieConsentContext';

export const Footer: React.FC = () => {
  const { openPreferences } = useCookieConsent();

  return (
    <footer className="border-t border-[#F3DC9A]/70 bg-white pb-14 text-[#344054] lg:pb-5">
      <div className="mx-auto max-w-[1400px] px-4 pt-12 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 gap-8 border-b border-[#E4E7EC] pb-10 sm:grid-cols-2 lg:grid-cols-12">
          <div className="sm:col-span-2 lg:col-span-3">
            <BrandMark darkText size="footer" />
            <p className="mt-3 text-sm font-bold text-[#101828]">
              Pathline diagnostic lab
            </p>
            <div className="mt-4 space-y-2 text-sm text-[#344054]">
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-[#A16207]" />
                <a href={BRAND.supportTelHref} className="hover:text-[#A16207]">
                  {BRAND.supportPhone}
                </a>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0 text-[#A16207]" />
                <a href={`mailto:${BRAND.supportEmail}`} className="lowercase hover:text-[#A16207]">
                  {BRAND.supportEmail}
                </a>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0 text-[#A16207]" />
                <a href={`mailto:${BRAND.csEmail}`} className="lowercase hover:text-[#A16207]">
                  {BRAND.csEmail}
                </a>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0 text-[#A16207]" />
                <a href={`mailto:${BRAND.grievanceEmail}`} className="lowercase hover:text-[#A16207]">
                  {BRAND.grievanceEmail}
                </a>
              </p>
            </div>

            {/* Social Media Icons (Facebook, LinkedIn, YouTube, Instagram — excluding X/Twitter) */}
            <div className="mt-5">
              <p className="font-heading text-[11px] font-bold uppercase tracking-wider text-[#101828]">
                Follow Us
              </p>
              <div className="mt-2.5 flex items-center gap-2.5">
                <a
                  href="https://www.facebook.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Follow Pathline on Facebook"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1877F2] text-white shadow-xs transition hover:scale-105 hover:opacity-90"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                    <path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.6V3.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4.1 1.5-4.1 4.2V10H7.5v3h2.7v8h3.3z" />
                  </svg>
                </a>
                <a
                  href="https://www.linkedin.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Follow Pathline on LinkedIn"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0A66C2] text-white shadow-xs transition hover:scale-105 hover:opacity-90"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                    <path d="M6.9 8.5H3.8V20h3.1V8.5zM5.3 3.9a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6zM20.2 13.4c0-3.2-1.7-4.9-4.2-4.9-1.9 0-2.8 1-3.3 1.8V8.5H9.6V20h3.1v-6.1c0-1.6.3-2.9 2.2-2.9 1.8 0 1.9 1.5 1.9 3V20H20v-6.6h.2z" />
                  </svg>
                </a>
                <a
                  href="https://www.youtube.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Follow Pathline on YouTube"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FF0000] text-white shadow-xs transition hover:scale-105 hover:opacity-90"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                    <path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4a2.5 2.5 0 0 0-1.8 1.8C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8zM10 15V9l5.2 3L10 15z" />
                  </svg>
                </a>
                <a
                  href="https://www.instagram.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Follow Pathline on Instagram"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white shadow-xs transition hover:scale-105 hover:opacity-90"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
                    <rect x="3" y="3" width="18" height="18" rx="5" />
                    <circle cx="12" cy="12" r="4" />
                    <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                  </svg>
                </a>
              </div>
            </div>
          </div>

          <div className="lg:col-span-2">
            <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-[#101828]">
              Healthcare Services
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/tests" className="hover:text-[#A16207]">Lab Tests</Link></li>
              <li><Link to="/packages" className="hover:text-[#A16207]">Health Packages</Link></li>
              <li><Link to="/labs" className="hover:text-[#A16207]">Find Laboratories</Link></li>
              <li><Link to="/prescription/upload" className="hover:text-[#A16207]">Upload Prescription</Link></li>
              <li><Link to="/account/bookings" className="hover:text-[#A16207]">My Bookings</Link></li>
              <li><Link to="/account/reports" className="hover:text-[#A16207]">My Reports</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-[#101828]">
              Company &amp; Partners
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/about" className="hover:text-[#A16207]">About Pathline</Link></li>
              <li><Link to="/contact" className="hover:text-[#A16207]">Contact Us</Link></li>
              <li><Link to="/faq" className="hover:text-[#A16207]">FAQs</Link></li>
              <li><Link to="/careers" className="hover:text-[#A16207]">Careers</Link></li>
              <li><Link to="/partner/laboratory" className="hover:text-[#A16207]">Laboratory Collaboration</Link></li>
              <li><Link to="/partner/collection" className="hover:text-[#A16207]">Collection Partner</Link></li>
              <li><Link to="/govt-panel" className="hover:text-[#A16207]">Govt Panel</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-[#101828]">
              LEGAL &amp; POLICIES
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/refund-policy" className="hover:text-[#A16207]">
                  Money Back and Refund Policy
                </Link>
              </li>
              <li>
                <Link to="/privacy-policy" className="hover:text-[#A16207]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/phlebo-portal-policy" className="hover:text-[#A16207]">
                  Phlebo &amp; Lab Portal Policy
                </Link>
              </li>
              <li>
                <Link to="/terms-and-conditions" className="hover:text-[#A16207]">
                  Terms and Conditions
                </Link>
              </li>
            </ul>
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-[#101828]">
              Offices &amp; Legal
            </h3>
            <div className="mt-4 space-y-3 text-xs text-[#667085]">
              <div className="rounded-xl border border-[#E4E7EC] bg-white/80 p-3">
                <p className="flex items-center gap-1.5 font-bold text-[#101828]">
                  <MapPin className="h-3.5 w-3.5 text-[#A16207]" />
                  Registered Office
                </p>
                <p className="mt-1 leading-relaxed">
                  RU-1459/2, Doon Tent House, Near Dr. Sushila Tiwari Hospital, Rampur Road, Haldwani, (Nainital) U.K.
                </p>
              </div>
              <div className="rounded-xl border border-[#E4E7EC] bg-white/80 p-3">
                <p className="flex items-center gap-1.5 font-bold text-[#101828]">
                  <MapPin className="h-3.5 w-3.5 text-[#A16207]" />
                  Corporate Office
                </p>
                <p className="mt-1 leading-relaxed">
                  RZ-B3/255, Shiv Main Market, Vijay Enclave, New Delhi – 110045, India.
                </p>
              </div>
              <Link to="/contact" className="inline-flex items-center gap-1 font-semibold text-[#A16207] hover:underline">
                View All Locations <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-4 pt-6 text-xs text-[#667085] sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-4">
            <p>© {new Date().getFullYear()} {BRAND.name}. All rights reserved.</p>
            <Link to="/privacy-policy" className="hover:text-[#101828]">Privacy Policy</Link>
            <Link to="/cookie-policy" className="hover:text-[#101828]">Cookie Policy</Link>
            <button type="button" onClick={openPreferences} className="hover:text-[#101828]">
              Cookie Preferences
            </button>
            <Link to="/terms-and-conditions" className="hover:text-[#101828]">Terms and Conditions</Link>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-3 py-1 text-[#101828]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
            UPI • Cards • NetBanking
          </span>
        </div>
      </div>
    </footer>
  );
};
