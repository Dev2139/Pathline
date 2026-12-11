import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ShieldCheck } from 'lucide-react';
import { SearchAutocomplete } from '../navigation/SearchAutocomplete';
import type { DiagnosticTest, HealthPackage } from '../../types/marketplace';
import heroHomeImg from '../../assets/images/hero-home-collection.jpg';
import wellnessImg from '../../assets/images/health-package-wellness.jpg';
import partnerLabImg from '../../assets/images/partner-lab-modern.jpg';

interface HeroSlide {
  id: string;
  imageSrc: string;
  imageAlt: string;
  caption: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'home-collection',
    imageSrc: heroHomeImg,
    imageAlt: 'Qualified phlebotomist visiting a patient at home for sample collection',
    caption: 'Doorstep sample collection by qualified professionals',
  },
  {
    id: 'family-wellness',
    imageSrc: wellnessImg,
    imageAlt: 'Indian family reviewing preventive diagnostic health checkup options',
    caption: 'Preventive health packages across verified partner laboratories',
  },
  {
    id: 'partner-labs',
    imageSrc: partnerLabImg,
    imageAlt: 'Modern diagnostic laboratory testing facility',
    caption: 'Compare laboratories on price, turnaround and accreditation',
  },
];

interface HeroSearchBannerProps {
  popularTests: DiagnosticTest[];
  popularPackages: HealthPackage[];
}

export function HeroSearchBanner({ popularTests, popularPackages }: HeroSearchBannerProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const currentSlide = HERO_SLIDES[slideIdx] ?? HERO_SLIDES[0]!;

  const popularLinks = [
    ...popularTests.slice(0, 3).map((t) => ({
      label: t.shortName || t.name,
      to: `/tests/${t.slug}`,
    })),
    ...popularPackages.slice(0, 1).map((p) => ({
      label: p.name,
      to: `/packages/${p.slug}`,
    })),
  ];

  return (
    <section className="border-b border-[#E4E7EC] bg-gradient-to-br from-[#FFF9E5] via-[#FFFDF7] to-[#FFF4C2]/60">
      <div className="mx-auto max-w-[1360px] px-4 py-7 sm:px-6 lg:px-10 lg:py-9">
        <div className="grid grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-10">
          {/* Left 55-60%: Search-first discovery */}
          <div className="lg:col-span-7">
            <h1 className="font-heading text-[28px] font-extrabold leading-[1.15] tracking-tight text-[#111827] sm:text-[36px] lg:text-[42px]">
              Book Lab Tests &amp; Health Checkups at Home
            </h1>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-[#344054] sm:text-base">
              Compare trusted laboratories, schedule home sample collection and receive your reports
              securely online.
            </p>

            {/* Prominent Hero Search Bar */}
            <div className="mt-5 max-w-2xl">
              <SearchAutocomplete
                placeholder="Search CBC, Thyroid, Full Body Checkup..."
                inputClassName="h-12 bg-white shadow-sm"
              />
            </div>

            {/* Popular Searches from actual catalogue */}
            {popularLinks.length > 0 ? (
              <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[#64748B]">Popular:</span>
                {popularLinks.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="rounded-full border border-[#E5E7EB] bg-white px-3 py-1 font-medium text-[#111827] transition-colors hover:border-[#FACC15] hover:bg-[#FEF3C7]"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            ) : null}

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#344054]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#15803D]" />
                Verified Partner Laboratories
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#15803D]" />
                Home Sample Collection
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#15803D]" />
                Secure Digital Reports
              </span>
            </div>
          </div>

          {/* Right 40-45%: Naturally integrated healthcare photography + subtle carousel */}
          <div className="relative lg:col-span-5">
            <div className="relative overflow-hidden rounded-[20px]">
              <img
                src={currentSlide.imageSrc}
                alt={currentSlide.imageAlt}
                className="h-[220px] w-full object-cover sm:h-[270px] lg:h-[310px]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111827]/55 via-transparent to-transparent"
              />
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-white drop-shadow-sm">
                  {currentSlide.caption}
                </p>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setSlideIdx((i) => (i - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)
                    }
                    aria-label="Previous hero visual"
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#111827] transition-colors hover:bg-[#FACC15]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlideIdx((i) => (i + 1) % HERO_SLIDES.length)}
                    aria-label="Next hero visual"
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#111827] transition-colors hover:bg-[#FACC15]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
