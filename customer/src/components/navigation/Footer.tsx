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
              <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3">
                <p className="flex items-center gap-1.5 font-bold text-[#9A6B12]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#047857]" />
                  Empanelled With
                </p>
                <p className="mt-1 font-semibold leading-relaxed text-[#101828]">
                  ESIS, CGHS &amp; Uttarakhand Government Panel and Other Government Organizations.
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
