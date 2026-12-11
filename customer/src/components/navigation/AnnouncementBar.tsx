import React from 'react';
import { PhoneCall, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BRAND } from '../../config/brand';

export const AnnouncementBar: React.FC = () => (
  <div className="bg-[#101828] text-white">
    <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-8 lg:px-16">
      <p className="flex items-center gap-2 font-medium text-[#FFF4C2]">
        <Sparkles className="h-3.5 w-3.5 text-[#FFCC00]" aria-hidden="true" />
        <span>{BRAND.announcementText}</span>
      </p>
      <div className="hidden items-center gap-4 md:flex">
        <Link to="/offers" className="font-semibold text-[#FFCC00] hover:underline">
          View Offers
        </Link>
        <span className="text-[#475467]">|</span>
        <a href={`tel:${BRAND.supportPhone}`} className="inline-flex items-center gap-1.5 text-[#E4E7EC] hover:text-white">
          <PhoneCall className="h-3.5 w-3.5 text-[#FFCC00]" aria-hidden="true" />
          <span>{BRAND.supportPhone}</span>
        </a>
      </div>
    </div>
  </div>
);
