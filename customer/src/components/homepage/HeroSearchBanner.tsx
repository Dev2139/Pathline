import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CheckCircle2, MapPin, Pause, Phone, Play } from 'lucide-react';
import { useLocationStore } from '../../stores/locationStore';
import { useAuthStore } from '../../stores/authStore';

const HERO_SLIDES = [
  {
    id: 'doorstep-care',
    imageSrc: 'https://res.cloudinary.com/urzka7oz/image/upload/v1797161769/WhatsApp_Image_2026-12-13_at_1.31.12_PM.jpg',
    imageAlt: 'Family receiving doorstep diagnostic sample collection',
  },
  {
    id: 'organ-panels',
    imageSrc: 'https://res.cloudinary.com/urzka7oz/image/upload/v1797161769/WhatsApp_Image_2026-12-13_at_1.31.12_PM_3.jpg',
    imageAlt: 'Man with liver, thyroid, kidney and lipid profile health indicators',
  },
  {
    id: 'health-progress',
    imageSrc: 'https://res.cloudinary.com/urzka7oz/image/upload/v1797161769/WhatsApp_Image_2026-12-13_at_1.31.12_PM_2.jpg',
    imageAlt: 'Family with illustrative health progress trend graph',
  },
  {
    id: 'preventive-screening',
    imageSrc: 'https://res.cloudinary.com/urzka7oz/image/upload/v1797161769/WhatsApp_Image_2026-12-13_at_1.31.12_PM_1.jpg',
    imageAlt: 'Laboratory professional operating diagnostic laboratory equipment',
  },
] as const;

export function HeroSearchBanner() {
  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const touchStart = useRef<number | null>(null);
  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  useEffect(() => {
    const handleVisibility = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', handleVisibility);
    handleVisibility();
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (media.matches || paused || hovered || focused || !tabVisible) return;
    const timer = window.setInterval(() => {
      setSlideIdx((index) => (index + 1) % HERO_SLIDES.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [paused, hovered, focused, tabVisible]);

  const cityName = selectedLocation?.cityName;
  const isHaldwani = !cityName || cityName.toLowerCase().includes('haldwani');
  const locationLabel = isHaldwani
    ? 'Haldwani & Surrounding Locations'
    : `${cityName} & Surrounding Locations`;
  const currentSlide = HERO_SLIDES[slideIdx] ?? HERO_SLIDES[0];
  const uploadDestination = isAuthenticated ? '/account/reports' : '/login?redirect=/account/reports';

  const goToSlide = (index: number) => setSlideIdx(index);

  const handleTouchEnd = (event: React.TouchEvent) => {
    if (touchStart.current === null) return;
    const changedTouch = event.changedTouches.item(0);
    if (!changedTouch) return;
    const delta = changedTouch.clientX - touchStart.current;
    if (Math.abs(delta) > 50) {
      setSlideIdx((index) => delta < 0
        ? (index + 1) % HERO_SLIDES.length
        : (index - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
    }
    touchStart.current = null;
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Pathline Diagnostics highlights"
      className="relative overflow-hidden border-b border-[#E5E7EB] bg-[#FCF9ED]"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) setFocused(false);
      }}
      onTouchStart={(event) => {
        const touch = event.touches.item(0);
        touchStart.current = touch?.clientX ?? null;
      }}
      onTouchEnd={handleTouchEnd}
    >
      <div className="relative mx-auto min-h-[640px] max-w-[1440px] overflow-hidden sm:min-h-[610px] lg:h-[520px] lg:min-h-0 xl:h-[540px]">
        <img
          key={currentSlide.imageSrc}
          src={currentSlide.imageSrc}
          alt=""
          aria-hidden="true"
          loading={slideIdx === 0 ? 'eager' : 'lazy'}
          className="absolute inset-0 h-full w-full object-cover object-[64%_50%] motion-safe:animate-[heroFade_700ms_ease] lg:object-cover lg:object-[50%_50%]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#FCF9ED]/98 via-[#FCF9ED]/90 to-[#FCF9ED]/35 lg:bg-gradient-to-r lg:from-[#FCF9ED] lg:from-[32%] lg:via-[#FCF9ED]/80 lg:to-transparent lg:to-[58%]" />

        <div className="relative z-10 flex h-full min-h-[640px] flex-col px-4 pb-20 pt-7 sm:px-6 sm:pt-9 lg:min-h-0 lg:max-w-[48%] lg:justify-center lg:px-12 lg:pb-16 lg:pt-10 xl:px-16">
          {slideIdx === 0 && (
            <>
              <Badge>Haldwani &amp; Surrounding Locations • 8 AM – 8 PM</Badge>
              <h1 className="mt-4 max-w-[620px] text-[32px] font-extrabold leading-[1.08] text-[#101828] sm:text-[38px] lg:text-[46px] xl:text-[48px]">
                <span className="block">Doorstep Care Across</span>
                <span className="block">Multiple Locations</span>
              </h1>
              <p className="mt-4 text-[14px] font-medium leading-relaxed text-[#475467] sm:text-[15px]">
                Easy Slot Booking • Home Sample Pickup • Safe Sample Transfer • Fast Digital Reports
              </p>
              <div className="mt-4 space-y-2 text-[13px] font-medium text-[#344054] sm:text-[14px]">
                {[
                  `Safe Home Sample Collection Across ${locationLabel}`,
                  'NABL-Aligned Lab Quality Processing',
                  'Verified Digital Reports via WhatsApp & Email in 12 Hours',
                ].map((item) => (
                  <div key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 fill-[#FFC700] text-[#9A6700]" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
              <HeroButtons primary="Book Home Visit →" primaryTo="/tests" secondary="Explore Test Packages" secondaryTo="/packages" />
            </>
          )}

          {slideIdx === 1 && (
            <>
              <Badge icon={<MapPin className="h-3.5 w-3.5" />}>
                {isHaldwani
                  ? 'Haldwani & Nearby • Near Sushila Tiwari Hospital • Open Daily 8 AM – 8 PM'
                  : `${cityName} • Service availability • Open hours vary by laboratory`}
              </Badge>
              <h1 className="mt-4 max-w-[620px] text-[32px] font-extrabold leading-[1.08] text-[#101828] sm:text-[38px] lg:text-[46px] xl:text-[48px]">
                <span className="block">Check Vital Organs</span>
                <span className="block">Before Symptoms Start</span>
              </h1>
              <p className="mt-4 text-[14px] font-medium leading-relaxed text-[#475467] sm:text-[15px]">
                LFT • KFT • TFT • Lipid Profile • CBC • Home Pickup in Haldwani
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {['Free Doorstep Sample Collection', 'NABL-Aligned Lab', 'Certified Phlebotomists'].map((item) => (
                  <span key={item} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white bg-white/95 px-3 text-[11px] font-semibold text-[#344054] shadow-sm">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#16835D]" />{item}
                  </span>
                ))}
              </div>
              <HeroButtons primary="Book Organ Panel →" primaryTo="/tests" secondary="View All Test Packages" secondaryTo="/packages" />
              <a href="tel:+918755245919" className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#475467]">
                <Phone className="h-3.5 w-3.5" /> Ph: +91 87552 45919 • Pathline Diagnostics Labs
              </a>
            </>
          )}

          {slideIdx === 2 && (
            <>
              <Badge>PATHLINE DIAGNOSTICS LABS • HEALTH TRACKING</Badge>
              <h1 className="mt-4 max-w-[620px] text-[32px] font-extrabold leading-[1.08] text-[#101828] sm:text-[38px] lg:text-[46px] xl:text-[48px]">
                <span className="block">Track Your Health</span>
                <span className="block">Progress Over Time</span>
              </h1>
              <p className="mt-4 text-[14px] font-medium leading-relaxed text-[#475467] sm:text-[15px]">
                HbA1c • Ferritin • Iron Studies • ESR • CRP • Digital Reports
              </p>
              <div className="mt-4 flex flex-wrap rounded-[10px] bg-white px-3 py-3 shadow-[0_4px_16px_rgba(16,24,40,0.08)]">
                {['Compare Reports', 'View Health Trends', 'Informed Decisions'].map((item) => (
                  <span key={item} className="flex items-center gap-1.5 px-2 text-[12px] font-semibold text-[#344054] sm:text-[13px]">
                    <Check className="h-4 w-4 text-[#16835D]" />{item}
                  </span>
                ))}
              </div>
              <HeroButtons primary="Start Tracking →" primaryTo={isAuthenticated ? '/account/reports' : '/login?redirect=/account/reports'} secondary="Upload Reports" secondaryTo={uploadDestination} />
              <p className="mt-4 text-[12px] font-medium text-[#475467]">
                NABL-aligned testing • Doorstep collection in Haldwani • <a href="tel:+918755245919" className="underline">Ph: +91 87552 45919</a>
              </p>
            </>
          )}

          {slideIdx === 3 && (
            <>
              <Badge>• Pathline Diagnostics Labs •</Badge>
              <h1 className="mt-4 max-w-[620px] text-[32px] font-extrabold leading-[1.08] text-[#101828] sm:text-[38px] lg:text-[46px] xl:text-[48px]">
                <span className="block">Test, Don't Guess</span>
                <span className="block">Your Health</span>
              </h1>
              <p className="mt-4 text-[14px] font-medium leading-relaxed text-[#475467] sm:text-[15px]">
                Sugar • HbA1c • Vitamin D &amp; B12 • Uric Acid • Pathline Diagnostics Labs
              </p>
              <div className="mt-4 max-w-[520px] rounded-[10px] border border-[#E5E7EB] bg-white p-4 shadow-[0_4px_16px_rgba(16,24,40,0.06)]">
                <h2 className="text-[15px] font-bold text-[#101828]">Essential Preventive Screenings</h2>
                <div className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2 text-[12px] font-medium text-[#344054] sm:text-[13px]">
                  {['HbA1c (Diabetes)', 'Glucose Fasting', 'PP (Post Prandial)', 'Vitamin D 25 Hydroxy', 'Vit B12 (Cyanocobalamin)', 'Uric Acid'].map((item, index) => (
                    <span key={item} className={`flex items-center gap-1.5 ${index === 2 ? 'col-start-1' : ''}`}>
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#16835D]" />{item}
                    </span>
                  ))}
                </div>
              </div>
              <HeroButtons primary="Book Sugar & Vitamin Tests →" primaryTo="/tests" secondary="View All Test Packages" secondaryTo="/tests" />
              <p className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-medium text-[#475467]">
                <span>✓ Doorstep Sample Pickup in Haldwani</span>
                <span>✓ NABL-Aligned Lab Process</span>
                <span>✓ Reports in 12 Hours</span>
                <a href="tel:+918755245919">Ph: +91 87552 45919</a>
              </p>
            </>
          )}
        </div>

        <div className="absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2">
          {HERO_SLIDES.map((slide, index) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => goToSlide(index)}
              aria-label={`View slide ${index + 1}`}
              aria-current={index === slideIdx ? 'true' : undefined}
              className={`h-2.5 rounded-full transition-all ${index === slideIdx ? 'w-7 bg-[#FFC700]' : 'w-2.5 bg-[#C9C3B4] hover:bg-[#A9A293]'}`}
            />
          ))}
          <button
            type="button"
            onClick={() => setPaused((value) => !value)}
            aria-label={paused ? 'Play hero carousel' : 'Pause hero carousel'}
            className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] bg-white/95 text-[#475467] shadow-sm"
          >
            {paused ? <Play className="h-3.5 w-3.5 fill-current" /> : <Pause className="h-3.5 w-3.5 fill-current" />}
          </button>
        </div>
      </div>
    </section>
  );
}

function Badge({ children, icon }: { children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#FFF1A8]/95 px-3 py-1.5 text-[11px] font-bold text-[#344054] sm:text-[12px]">
      {icon}{children}
    </div>
  );
}

function HeroButtons({ primary, primaryTo, secondary, secondaryTo }: { primary: string; primaryTo: string; secondary: string; secondaryTo: string }) {
  return (
    <div className="mt-5 flex flex-wrap gap-3">
      <Link to={primaryTo} className="inline-flex min-h-11 items-center justify-center rounded-[8px] bg-[#FFC700] px-5 text-[14px] font-bold text-[#101828] transition-colors hover:bg-[#F5B800]">
        {primary}
      </Link>
      <Link to={secondaryTo} className="inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[#E5E7EB] bg-white px-5 text-[14px] font-semibold text-[#101828] transition-colors hover:border-[#FFC700]">
        {secondary}
      </Link>
    </div>
  );
}
