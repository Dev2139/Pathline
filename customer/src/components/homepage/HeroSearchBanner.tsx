import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SearchAutocomplete } from '../navigation/SearchAutocomplete';
import type { DiagnosticTest, HealthPackage } from '../../types/marketplace';
import { heroImages } from '../../config/illustrationRegistry';

interface HeroSlide {
  id: string;
  imageSrc: string;
  imageAlt: string;
  caption: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'home-collection',
    imageSrc: heroImages.homeCollection,
    imageAlt: 'Indian family smiling in a 3D preventive healthcare illustration',
    caption: 'Doorstep sample collection for your whole family',
  },
  {
    id: 'preventive-checkups',
    imageSrc: heroImages.preventivePackages,
    imageAlt: '3D medical protection shield and diagnostic testing kit',
    caption: 'Preventive health packages across verified partner laboratories',
  },
  {
    id: 'partner-labs',
    imageSrc: heroImages.labComparison,
    imageAlt: '3D diagnostic monitoring and blood screening illustration',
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

  const cleanTests = popularTests.filter(
    (t) => !t.name.toUpperCase().startsWith('SYNC-') && !t.slug.toLowerCase().startsWith('sync-'),
  );
  const popularLinks = [
    ...cleanTests.slice(0, 3).map((t) => ({
      label: t.shortName || t.name,
      to: `/tests/${t.slug}`,
    })),
    ...popularPackages.slice(0, 1).map((p) => ({
      label: p.name,
      to: `/packages/${p.slug}`,
    })),
  ];

  return (
    <section className="border-b border-[#E5E7EB] bg-gradient-to-br from-[#FFFBEB] via-[#FFFDF7] to-[#FEF3C7]/55">
      <div className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-10 lg:py-7">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left 55-60%: Calm, search-first discovery */}
          <div className="lg:col-span-7">
            <h1 className="font-heading text-[26px] font-extrabold leading-[1.15] tracking-tight text-[#111827] sm:text-[36px] lg:text-[42px]">
              Lab Tests Made Simple. Healthcare at Your Doorstep.
            </h1>
            <p className="mt-2.5 max-w-xl text-[14px] leading-relaxed text-[#475569] sm:mt-3 sm:text-base">
              Compare trusted laboratories, schedule doorstep sample collection and receive verified
              reports securely online.
            </p>

            {/* Prominent Hero Search Bar (desktop/tablet; mobile uses header search) */}
            <div className="mt-5 hidden max-w-2xl lg:block">
              <SearchAutocomplete
                placeholder="Search CBC, Thyroid, Full Body Checkup..."
                inputClassName="h-12 bg-white shadow-sm"
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Link
                to="/tests"
                className="inline-flex h-11 items-center justify-center rounded-[10px] bg-[#FACC15] px-5 text-sm font-bold text-[#111827] transition-colors hover:bg-[#EAB308]"
              >
                Book a Test
              </Link>
              <Link
                to="/prescription/upload"
                className="inline-flex h-11 items-center justify-center rounded-[10px] border border-[#E5E7EB] bg-white px-5 text-sm font-semibold text-[#111827] transition-colors hover:border-[#FACC15] hover:bg-[#FFFBEB]"
              >
                Upload Prescription
              </Link>
            </div>

            {/* Popular Searches from actual clinical catalogue */}
            {popularLinks.length > 0 ? (
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[#64748B]">Popular:</span>
                {popularLinks.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 font-medium text-[#111827] transition-colors hover:border-[#FACC15] hover:bg-[#FEF3C7]"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          {/* Right 40-45%: Authentic healthcare photography + subtle carousel */}
          <div className="relative lg:col-span-5">
            <div className="relative overflow-hidden rounded-[22px] border border-[#FEF3C7] shadow-[0_8px_24px_rgba(17,24,39,0.06)]">
              <img
                src={currentSlide.imageSrc}
                alt={currentSlide.imageAlt}
                className="h-[185px] w-full object-cover sm:h-[260px] lg:h-[300px]"
              />
              <div className="absolute bottom-3 right-3 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setSlideIdx((i) => (i - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)
                  }
                  aria-label="Previous hero visual"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#111827] shadow-sm transition-colors hover:bg-[#FACC15]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSlideIdx((i) => (i + 1) % HERO_SLIDES.length)}
                  aria-label="Next hero visual"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#111827] shadow-sm transition-colors hover:bg-[#FACC15]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
