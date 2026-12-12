import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, Phone, ShieldCheck } from 'lucide-react';
import { BrandMark } from '../common/BrandMark';
import { BRAND } from '../../config/brand';
import { useCookieConsent } from '../../context/CookieConsentContext';

export const Footer: React.FC = () => {
  const { openPreferences } = useCookieConsent();
  return (
    <footer className="bg-[#101828] pb-24 text-[#D0D5DD] lg:pb-10">
      <div className="mx-auto max-w-[1400px] px-4 pt-14 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 gap-10 border-b border-[#1D2939] pb-12 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <BrandMark darkText={false} />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#98A2B3]">
              {BRAND.name} connects patients with verified partner diagnostic laboratories for
              transparent test selection, doorstep sample collection, and private digital reports.
            </p>
            <div className="mt-5 space-y-2 text-sm text-[#D0D5DD]">
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-[#FFCC00]" />
                <span>{BRAND.supportPhone}</span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-[#FFCC00]" />
                <span>{BRAND.supportEmail}</span>
              </p>
            </div>
          </div>

          <div>
            <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-white">
              Customer Services
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/tests" className="hover:text-[#FFCC00]">Lab Tests</Link></li>
              <li><Link to="/packages" className="hover:text-[#FFCC00]">Health Packages</Link></li>
              <li><Link to="/labs" className="hover:text-[#FFCC00]">Partner Labs</Link></li>
              <li><Link to="/prescription/upload" className="hover:text-[#FFCC00]">Upload Prescription</Link></li>
              <li><Link to="/account/bookings" className="hover:text-[#FFCC00]">My Bookings</Link></li>
              <li><Link to="/account/reports" className="hover:text-[#FFCC00]">My Reports</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-white">
              Partner With Us
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/partner/laboratory" className="hover:text-[#FFCC00]">Laboratory Partnership</Link></li>
              <li><Link to="/partner/collection" className="hover:text-[#FFCC00]">Collection Partnership</Link></li>
              <li><a href="http://localhost:3004" target="_blank" rel="noreferrer" className="hover:text-[#FFCC00]">Laboratory Login</a></li>
              <li><a href="http://localhost:3003" target="_blank" rel="noreferrer" className="hover:text-[#FFCC00]">Collection Partner Login</a></li>
            </ul>
          </div>

          <div>
            <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-white">
              Company
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/about" className="hover:text-[#FFCC00]">About Us</Link></li>
              <li><Link to="/contact" className="hover:text-[#FFCC00]">Contact Us</Link></li>
              <li><Link to="/#how-it-works" className="hover:text-[#FFCC00]">How Pathline Works</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-white">
              Help & Policies
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/support" className="hover:text-[#FFCC00]">Help Centre</Link></li>
              <li><Link to="/privacy-policy" className="hover:text-[#FFCC00]">Privacy Policy</Link></li>
              <li><Link to="/cookie-policy" className="hover:text-[#FFCC00]">Cookie Policy</Link></li>
              <li>
                <button type="button" onClick={openPreferences} className="hover:text-[#FFCC00]">
                  Manage Cookie Preferences
                </button>
              </li>
              <li><Link to="/terms" className="hover:text-[#FFCC00]">Terms & Conditions</Link></li>
              <li><Link to="/cancellation-policy" className="hover:text-[#FFCC00]">Cancellation Policy</Link></li>
              <li><Link to="/refund-policy" className="hover:text-[#FFCC00]">Refund Policy</Link></li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-4 pt-8 text-xs text-[#98A2B3] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} {BRAND.name}. All rights reserved.</p>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#344054] px-3 py-1 text-[#E4E7EC]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#FFCC00]" />
            UPI • Cards • NetBanking
          </span>
        </div>
      </div>
    </footer>
  );
};
