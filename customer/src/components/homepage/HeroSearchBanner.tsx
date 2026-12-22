import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  CalendarDays,
  Check,
  CheckCircle2,
  Droplets,
  FileText,
  FlaskConical,
  Home,
  MapPin,
  Phone,
  TrendingUp,
} from 'lucide-react';
import { useLocationStore } from '../../stores/locationStore';
import { useAuthStore } from '../../stores/authStore';
import { IntegratedQuickAccess, QuickActions } from './QuickActions';

const AUTOPLAY_INTERVAL = 5000;
const MOBILE_BREAKPOINT = '(max-width: 1023px)';

interface HeroSlide {
  id: string;
  imageSrc: string;
  mobileImageSrc: string;
  imageAlt: string;
  title: string[];
  description: string;
  mobileHighlights: (locationLabel: string) => string[];
  desktopHighlights: (locationLabel: string) => string[];
  primaryLabel: string;
  primaryTo: string;
  secondaryLabel: string;
  secondaryTo: string;
  phoneNote?: string;
  integratedLayout?: boolean;
}

const BASE_HERO_SLIDES: [HeroSlide, HeroSlide, HeroSlide, HeroSlide] = [
  {
    id: 'doorstep-care',
    integratedLayout: true,
    imageSrc:
      'https://res.cloudinary.com/urzka7oz/image/upload/v1797921276/Confident_Health_Journey_Banner.webp',
    mobileImageSrc:
      'https://res.cloudinary.com/urzka7oz/image/upload/v1797921276/Confident_Health_Journey_Banner.webp',
    imageAlt:
      'Confident health journey diagnostic laboratory banner with clinical photography and service highlights',
    title: ['Doorstep Care Across', 'Multiple Locations'],
    description:
      'Easy Slot Booking • Home Sample Pickup • Safe Sample Transfer • Fast Digital Reports',
    mobileHighlights: (locationLabel: string) => [
      `Safe Home Sample Collection Across ${locationLabel}`,
      'NABL-Aligned Lab Quality Processing',
      'Verified Digital Reports via WhatsApp & Email',
    ],
    desktopHighlights: (locationLabel: string) => [
      `Safe Home Sample Collection Across ${locationLabel}`,
      'NABL-Aligned Lab Quality Processing',
      'Verified Digital Reports via WhatsApp & Email in 12 Hours',
    ],
    primaryLabel: 'Book Home Visit →',
    primaryTo: '/tests',
    secondaryLabel: 'Explore Test Packages',
    secondaryTo: '/packages',
  },
  {
    id: 'organ-panels',
    integratedLayout: true,
    imageSrc:
      'https://res.cloudinary.com/urzka7oz/image/upload/v1797921625/Health_Progress_Lab_Insights.webp',
    mobileImageSrc:
      'https://res.cloudinary.com/urzka7oz/image/upload/v1797921625/Health_Progress_Lab_Insights.webp',
    imageAlt: 'Health progress and laboratory insights diagnostic banner',
    title: ['Check Vital Organs', 'Before Symptoms Start'],
    description: 'LFT • KFT • TFT • Lipid Profile • CBC • Home Pickup in Haldwani',
    mobileHighlights: () => [
      'Home Sample Collection',
      'NABL-Aligned Lab Quality Processing',
      'Certified Phlebotomists',
    ],
    desktopHighlights: () => [
      'Free Doorstep Sample Collection',
      'NABL-Aligned Lab',
      'Certified Phlebotomists',
    ],
    primaryLabel: 'Book Organ Panel →',
    primaryTo: '/tests',
    secondaryLabel: 'View All Test Packages',
    secondaryTo: '/packages',
    phoneNote: 'Ph: +91 87552 45919 • Pathline Diagnostics Labs',
  },
  {
    id: 'health-progress',
    integratedLayout: true,
    imageSrc:
      'https://res.cloudinary.com/urzka7oz/image/upload/v1797920658/Accurate_Diagnostics_Better_Health.webp',
    mobileImageSrc:
      'https://res.cloudinary.com/urzka7oz/image/upload/v1797920658/Accurate_Diagnostics_Better_Health.webp',
    imageAlt: 'Accurate diagnostics laboratory banner with clinical photography and service highlights',
    title: ['Track Your Health', 'Progress Over Time'],
    description: 'HbA1c • Ferritin • Iron Studies • ESR • CRP • Digital Reports',
    mobileHighlights: () => ['Compare Reports', 'View Health Trends', 'Make Informed Decisions'],
    desktopHighlights: () => ['Compare Reports', 'View Health Trends', 'Informed Decisions'],
    primaryLabel: 'Start Tracking →',
    primaryTo: 'reports',
    secondaryLabel: 'Upload Reports',
    secondaryTo: 'reports',
    phoneNote: 'NABL-aligned testing • Doorstep collection in Haldwani • Ph: +91 87552 45919',
  },
  {
    id: 'preventive-screening',
    integratedLayout: true,
    imageSrc:
      'https://res.cloudinary.com/urzka7oz/image/upload/v1797921437/Test_Don_t_Guess_Your_Health.webp',
    mobileImageSrc:
      'https://res.cloudinary.com/urzka7oz/image/upload/v1797921437/Test_Don_t_Guess_Your_Health.webp',
    imageAlt: "Test, Don't Guess Your Health preventive screening diagnostic banner",
    title: ["Test, Don't Guess", 'Your Health'],
    description: 'Sugar • HbA1c • Vitamin D & B12 • Uric Acid • Pathline Diagnostics Labs',
    mobileHighlights: () => [
      'HbA1c (Diabetes)',
      'Glucose Fasting',
      'PP (Post Prandial)',
      'Vitamin D 25 Hydroxy',
      'Vit B12 (Cyanocobalamin)',
      'Uric Acid',
      'Doorstep Sample Pickup in Haldwani',
      'NABL-Aligned Lab Process',
    ],
    desktopHighlights: () => [
      'HbA1c (Diabetes)',
      'Glucose Fasting',
      'PP (Post Prandial)',
      'Vitamin D 25 Hydroxy',
      'Vit B12 (Cyanocobalamin)',
      'Uric Acid',
    ],
    primaryLabel: 'Book Sugar & Vitamin Tests →',
    primaryTo: '/tests',
    secondaryLabel: 'View All Test Packages',
    secondaryTo: '/tests',
    phoneNote: 'Ph: +91 87552 45919',
  },
];

const HERO_SLIDES: [HeroSlide, HeroSlide, HeroSlide, HeroSlide] = [
  BASE_HERO_SLIDES[3],
  BASE_HERO_SLIDES[0],
  BASE_HERO_SLIDES[1],
  BASE_HERO_SLIDES[2],
];

const TRACK_SLIDES: HeroSlide[] = [HERO_SLIDES[3], ...HERO_SLIDES, HERO_SLIDES[0]];

export function HeroSearchBanner() {
  const [trackPosition, setTrackPosition] = useState(1);
  const [transitionEnabled, setTransitionEnabled] = useState(true);
  const [isMobileLayout, setIsMobileLayout] = useState(
    () => window.matchMedia(MOBILE_BREAKPOINT).matches,
  );
  const [reducedMotion, setReducedMotion] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);
  const touchStart = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const selectedLocation = useLocationStore((state) => state.selectedLocation);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const activeSlideIndex = (trackPosition - 1 + HERO_SLIDES.length) % HERO_SLIDES.length;
  const isIntegratedSlideActive = Boolean(HERO_SLIDES[activeSlideIndex]?.integratedLayout);
  const cityName = selectedLocation?.cityName;
  const isHaldwani = !cityName || cityName.toLowerCase().includes('haldwani');
  const locationLabel = isHaldwani
    ? 'Haldwani & Surrounding Locations'
    : `${cityName} & Surrounding Locations`;
  const uploadDestination = isAuthenticated
    ? '/account/reports'
    : '/login?redirect=/account/reports';
  const mobileCardWidth = Math.min(viewportWidth * 0.88, 640);
  const mobileGap = 8;
  const mobileOffset =
    (viewportWidth - mobileCardWidth) / 2 - trackPosition * (mobileCardWidth + mobileGap);

  useEffect(() => {
    const breakpoint = window.matchMedia(MOBILE_BREAKPOINT);
    const updateLayout = () => setIsMobileLayout(breakpoint.matches);
    breakpoint.addEventListener('change', updateLayout);
    updateLayout();
    return () => breakpoint.removeEventListener('change', updateLayout);
  }, []);

  useEffect(() => {
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotionPreference = () => setReducedMotion(motionPreference.matches);
    motionPreference.addEventListener('change', updateMotionPreference);
    updateMotionPreference();
    return () => motionPreference.removeEventListener('change', updateMotionPreference);
  }, []);

  useEffect(() => {
    if (!reducedMotion) return;
    if (trackPosition <= 0) setTrackPosition(HERO_SLIDES.length);
    if (trackPosition >= HERO_SLIDES.length + 1) setTrackPosition(1);
  }, [reducedMotion, trackPosition]);

  useEffect(() => {
    const updateViewportWidth = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', updateViewportWidth);
    return () => window.removeEventListener('resize', updateViewportWidth);
  }, []);

  useEffect(() => {
    const handleVisibility = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', handleVisibility);
    handleVisibility();
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const stepSlide = (delta: 1 | -1) =>
    setTrackPosition((position) => {
      const next = position + delta;
      if (next < 0) return HERO_SLIDES.length;
      if (next > HERO_SLIDES.length + 1) return 1;
      return next;
    });

  useEffect(() => {
    if (reducedMotion || userPaused || interacting || !tabVisible || collectionOpen) return;
    const timer = window.setInterval(() => {
      stepSlide(1);
    }, AUTOPLAY_INTERVAL);
    return () => window.clearInterval(timer);
  }, [reducedMotion, userPaused, interacting, tabVisible, collectionOpen, trackPosition]);

  useEffect(() => {
    if (trackPosition > 0 && trackPosition <= HERO_SLIDES.length) return;
    const fallbackTimer = window.setTimeout(() => {
      setTransitionEnabled(false);
      setTrackPosition(trackPosition <= 0 ? HERO_SLIDES.length : 1);
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setTransitionEnabled(true));
      });
    }, 820);
    return () => window.clearTimeout(fallbackTimer);
  }, [trackPosition]);

  const moveToSlide = (index: number) => setTrackPosition(index + 1);

  const handleTrackTransitionEnd = () => {
    if (trackPosition > 0 && trackPosition <= HERO_SLIDES.length) return;
    setTransitionEnabled(false);
    setTrackPosition(trackPosition <= 0 ? HERO_SLIDES.length : 1);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setTransitionEnabled(true));
    });
  };

  const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    touchStart.current = event.clientX;
    setInteracting(true);
  };

  const handlePointerUp = (event: PointerEvent<HTMLElement>) => {
    if (touchStart.current === null) return;
    const delta = event.clientX - touchStart.current;
    touchStart.current = null;
    setInteracting(false);
    if (Math.abs(delta) <= 45) return;
    stepSlide(delta < 0 ? 1 : -1);
    suppressClick.current = true;
    window.setTimeout(() => {
      suppressClick.current = false;
    }, 400);
  };

  const handlePointerCancel = () => {
    touchStart.current = null;
    setInteracting(false);
  };

  const handleClickCapture = (event: React.MouseEvent<HTMLElement>) => {
    if (!suppressClick.current) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick.current = false;
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget || (event.key !== ' ' && event.key !== 'Spacebar'))
      return;
    event.preventDefault();
    setUserPaused((paused) => !paused);
  };

  const commonProps = {
    role: 'region' as const,
    'aria-roledescription': 'carousel',
    'aria-label': 'Pathline Diagnostics highlights',
    'aria-keyshortcuts': 'Space',
    tabIndex: 0,
    onPointerDown: handlePointerDown,
    onPointerUp: handlePointerUp,
    onPointerCancel: handlePointerCancel,
    onClickCapture: handleClickCapture,
    onKeyDown: handleKeyDown,
  };

  const setTrackPositionForDot = (index: number) => {
    moveToSlide(index);
  };

  return isMobileLayout ? (
    <div className="border-b border-[#F3DC9A]/60 bg-gradient-to-b from-white to-[#FFFCF2] pb-5">
      <section
        {...commonProps}
        className="overflow-hidden bg-transparent py-5 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FFC700]"
        style={{ touchAction: 'pan-y' }}
      >
        <div className="overflow-hidden">
          <div
            className={`flex items-stretch ${transitionEnabled && !reducedMotion ? 'transition-transform duration-[550ms] ease-[cubic-bezier(0.22,1,0.36,1)]' : ''}`}
            style={{
              gap: `${mobileGap}px`,
              transform: `translate3d(${mobileOffset}px, 0, 0)`,
            }}
            onTransitionEnd={(event) => {
              if (event.target === event.currentTarget) handleTrackTransitionEnd();
            }}
          >
            {TRACK_SLIDES.map((slide, physicalIndex) => {
              const slideIndex = (physicalIndex + HERO_SLIDES.length - 1) % HERO_SLIDES.length;
              const isClone = physicalIndex === 0 || physicalIndex === TRACK_SLIDES.length - 1;
              const isActive = physicalIndex === trackPosition && !isClone;
              const shouldLoadImage = Math.abs(physicalIndex - trackPosition) <= 1;
              return (
                <article
                  key={`${physicalIndex}-${slide.id}`}
                  role="group"
                  aria-hidden={!isActive || undefined}
                  aria-roledescription="slide"
                  aria-label={`${slideIndex + 1} of ${HERO_SLIDES.length}`}
                  className="flex shrink-0 flex-col"
                  style={{
                    width: `${mobileCardWidth}px`,
                    pointerEvents: isActive ? 'auto' : 'none',
                  }}
                >
                  <MobileHeroSlide
                    slide={slide}
                    slideIndex={slideIndex}
                    onSelectSlide={setTrackPositionForDot}
                    locationLabel={locationLabel}
                    cityName={cityName}
                    active={isActive}
                    interactive={isActive}
                    showImage={shouldLoadImage}
                    uploadDestination={uploadDestination}
                  />
                </article>
              );
            })}
          </div>
        </div>
      </section>
      {isIntegratedSlideActive ? (
        <IntegratedQuickAccess
          variant="mobile"
          onHomeCollectionClick={() => setCollectionOpen(true)}
          className="mx-4 sm:mx-6"
        />
      ) : null}
      <QuickActions
        className={isIntegratedSlideActive ? 'hidden' : 'mx-4 sm:mx-6'}
        hideHeroCard={isIntegratedSlideActive}
        collectionOpen={collectionOpen}
        onCollectionOpenChange={setCollectionOpen}
      />
    </div>
  ) : (
    <div className="relative h-[620px] overflow-hidden bg-[radial-gradient(ellipse_at_top_right,#FFF6D6_0%,#FFFFFF_55%)]">
      {/* Tapered brand band sweeping up under the slider (behind it) */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[320px] bg-gradient-to-r from-[#101828] via-[#7A4D00] to-[#FFC700]"
        style={{ clipPath: 'polygon(0 86%, 100% 0, 100% 56%, 0 100%)' }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[320px] bg-[radial-gradient(rgba(255,255,255,0.18)_1px,transparent_1px)] [background-size:14px_14px]"
        style={{ clipPath: 'polygon(0 86%, 100% 0, 100% 56%, 0 100%)' }}
      />
        <section
          {...commonProps}
          className="absolute inset-0 overflow-hidden bg-transparent outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FFC700]"
        >
          <div className="relative h-full overflow-hidden">
            <div
              className={`flex h-full w-[600%] ${transitionEnabled && !reducedMotion ? 'transition-transform duration-[750ms] ease-[cubic-bezier(0.22,1,0.36,1)]' : ''}`}
              style={{
                transform: `translate3d(-${(trackPosition * 100) / TRACK_SLIDES.length}%, 0, 0)`,
              }}
              onTransitionEnd={(event) => {
                if (event.target === event.currentTarget) handleTrackTransitionEnd();
              }}
            >
              {TRACK_SLIDES.map((slide, physicalIndex) => {
                const slideIndex = (physicalIndex + HERO_SLIDES.length - 1) % HERO_SLIDES.length;
                const isClone = physicalIndex === 0 || physicalIndex === TRACK_SLIDES.length - 1;
                const isActive = physicalIndex === trackPosition && !isClone;
                const shouldLoadImage = Math.abs(physicalIndex - trackPosition) <= 1;
                const isIntegratedBanner = Boolean(slide.integratedLayout);
                return (
                  <div
                    key={`${physicalIndex}-${slide.id}`}
                    role="group"
                    aria-hidden={!isActive || undefined}
                    aria-roledescription="slide"
                    aria-label={`${slideIndex + 1} of ${HERO_SLIDES.length}`}
                    className="relative h-full"
                    style={{ flex: `0 0 calc(100% / ${TRACK_SLIDES.length})` }}
                  >
                    {isIntegratedBanner ? (
                      <div className="relative h-full w-full overflow-hidden bg-[#FCF9ED]">
                        <div className="relative mx-auto h-full w-full max-w-[1560px]">
                          {shouldLoadImage ? (
                            <img
                              src={slide.imageSrc}
                              alt={slide.imageAlt}
                              loading={isActive ? 'eager' : 'lazy'}
                              className="h-full w-full select-none object-contain object-left"
                            />
                          ) : null}
                          <div className="absolute inset-y-0 right-0 flex w-[25%] min-w-[248px] max-w-[390px] items-center pl-3 pr-4 lg:pl-4 lg:pr-6 xl:pl-5 xl:pr-8">
                            <IntegratedQuickAccess
                              interactive={isActive}
                              onHomeCollectionClick={() => setCollectionOpen(true)}
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div
                        className="absolute inset-y-0 left-0 right-[calc(max(1.25rem,calc((100vw-1560px)/2+1.25rem))+312px)] flex items-center gap-3 overflow-hidden bg-[#FCF9ED] pl-[max(1.5rem,calc((100vw-1560px)/2+1.5rem))] pr-3 xl:right-[calc(max(1.25rem,calc((100vw-1560px)/2+1.25rem))+340px)] xl:gap-6 xl:pr-5"
                        style={{ clipPath: 'polygon(0 0, 100% 0, 100% 84%, 0 95%)' }}
                      >
                        {shouldLoadImage ? (
                          <>
                            <img
                              src={slide.imageSrc}
                              alt=""
                              aria-hidden="true"
                              loading={isActive ? 'eager' : 'lazy'}
                              className="absolute inset-0 h-full w-full object-cover object-right"
                            />
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#FCF9ED]/94 from-[24%] via-[#FCF9ED]/60 via-[42%] to-transparent to-[64%]"
                            />
                          </>
                        ) : null}
                        <DesktopSlideContent
                          slide={slide}
                          cityName={cityName}
                          locationLabel={locationLabel}
                          active={isActive}
                          uploadDestination={uploadDestination}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <HeroPagination activeIndex={activeSlideIndex} onSelect={setTrackPositionForDot} />
          </div>
          <span className="sr-only">
            Focus the carousel and press Space to stop or resume automatic slide changes.
          </span>
        </section>
        <QuickActions
          hideHeroCard={isIntegratedSlideActive}
          collectionOpen={collectionOpen}
          onCollectionOpenChange={setCollectionOpen}
          className="absolute right-[max(1.25rem,calc((100vw-1560px)/2+1.25rem))] top-1/2 z-20 w-[296px] -translate-y-1/2 xl:w-[320px]"
        />
    </div>
  );
}

function DesktopSlideContent({
  slide,
  cityName,
  locationLabel,
  active,
  uploadDestination,
}: {
  slide: HeroSlide;
  cityName?: string;
  locationLabel: string;
  active: boolean;
  uploadDestination: string;
}) {
  const isDoorstepCare = slide.id === 'doorstep-care';
  const isOrganPanels = slide.id === 'organ-panels';
  const isHealthProgress = slide.id === 'health-progress';
  const isPreventiveScreening = slide.id === 'preventive-screening';
  const isHaldwani = !cityName || cityName.toLowerCase().includes('haldwani');
  const badgeText = isOrganPanels
    ? isHaldwani
      ? 'Haldwani & Nearby • Near Sushila Tiwari Hospital • Open Daily 8 AM – 8 PM'
      : `${cityName} • Service availability • Open hours vary by laboratory`
    : isDoorstepCare
      ? 'Haldwani & Surrounding Locations • 8 AM – 8 PM'
      : isHealthProgress
        ? 'PATHLINE DIAGNOSTICS LABS • HEALTH TRACKING'
        : '• Pathline Diagnostics Labs •';

  return (
    <div className="relative z-10 flex h-full w-[310px] shrink-0 flex-col justify-center pb-[72px] pt-4 xl:w-[408px] xl:pb-[76px] 2xl:w-[432px]">
      <div className="w-full">
        <Badge icon={isOrganPanels ? <MapPin className="h-3.5 w-3.5" /> : undefined}>
          {badgeText}
        </Badge>
        <h1 className="mt-3 font-heading text-[28px] font-extrabold leading-[1.08] tracking-tight text-[#101828] xl:text-[36px] 2xl:text-[40px]">
          {slide.title.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </h1>
        <p className="mt-2.5 text-[13px] font-medium leading-relaxed text-[#475467] xl:text-[14px]">
          {slide.description}
        </p>

        {isDoorstepCare ? (
          <div className="mt-3.5 space-y-2 text-[12.5px] font-medium text-[#344054] xl:text-[13.5px]">
            {slide.desktopHighlights(locationLabel).map((item) => (
              <div key={item} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 fill-[#FFC700] text-[#9A6700]" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        ) : null}

        {isOrganPanels ? (
          <div className="mt-3.5 flex flex-wrap gap-2">
            {slide.desktopHighlights(locationLabel).map((item) => (
              <span
                key={item}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white bg-white/95 px-3 text-[11px] font-semibold text-[#344054] shadow-sm"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-[#16835D]" />
                {item}
              </span>
            ))}
          </div>
        ) : null}

        {isHealthProgress ? (
          <div className="mt-3.5 flex flex-wrap rounded-[10px] bg-white px-3 py-2.5 shadow-[0_4px_16px_rgba(16,24,40,0.08)]">
            {slide.desktopHighlights(locationLabel).map((item) => (
              <span
                key={item}
                className="flex items-center gap-1.5 px-2 text-[12px] font-semibold text-[#344054] xl:text-[12.5px]"
              >
                <Check className="h-4 w-4 text-[#16835D]" />
                {item}
              </span>
            ))}
          </div>
        ) : null}

        {isPreventiveScreening ? (
          <div className="mt-3 rounded-[10px] border border-[#E5E7EB] bg-white p-3 shadow-[0_4px_16px_rgba(16,24,40,0.06)]">
            <h2 className="text-[14px] font-bold text-[#101828]">
              Essential Preventive Screenings
            </h2>
            <div className="mt-2 grid grid-cols-1 gap-x-3 gap-y-1.5 text-[11.5px] font-medium text-[#344054] xl:grid-cols-2 xl:text-[12px]">
              {slide.desktopHighlights(locationLabel).map((item, index) => (
                <span
                  key={item}
                  className={`flex items-center gap-1.5 ${index === 2 ? 'xl:col-start-1' : ''}`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#16835D]" />
                  {item}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        <HeroButtons
          primary={slide.primaryLabel}
          primaryTo={resolveSlideDestination(slide.primaryTo, uploadDestination)}
          secondary={slide.secondaryLabel}
          secondaryTo={resolveSlideDestination(slide.secondaryTo, uploadDestination)}
          interactive={active}
        />

        {slide.phoneNote && isOrganPanels ? (
          <a
            href="tel:+918755245919"
            tabIndex={active ? undefined : -1}
            className="mt-3.5 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#475467]"
          >
            <Phone className="h-3.5 w-3.5" /> {slide.phoneNote}
          </a>
        ) : null}
        {slide.phoneNote && isHealthProgress ? (
          <p className="mt-3.5 text-[12px] font-medium text-[#475467]">
            NABL-aligned testing • Doorstep collection in Haldwani •{' '}
            <a href="tel:+918755245919" tabIndex={active ? undefined : -1} className="underline">
              Ph: +91 87552 45919
            </a>
          </p>
        ) : null}
        {slide.phoneNote && isPreventiveScreening ? (
          <p className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-medium text-[#475467]">
            <span>✓ Doorstep Sample Pickup in Haldwani</span>
            <span>✓ NABL-Aligned Lab Process</span>
            <span>✓ Reports in 12 Hours</span>
            <a href="tel:+918755245919" tabIndex={active ? undefined : -1}>
              Ph: +91 87552 45919
            </a>
          </p>
        ) : null}
      </div>
    </div>
  );
}

const OVERLAY_BY_SLIDE: Record<
  string,
  { heading: string; items: Array<{ label: string; icon: typeof CalendarDays }> }
> = {
  'doorstep-care': {
    heading: 'The Pathline Care Journey',
    items: [
      { label: 'Book with Ease', icon: CalendarDays },
      { label: 'Home Sample Collection', icon: Home },
      { label: 'Safe Lab Transfer', icon: FlaskConical },
      { label: 'Fast Digital Reports', icon: FileText },
    ],
  },
  'organ-panels': {
    heading: 'Vital Organ Screening',
    items: [
      { label: 'Liver Function', icon: Activity },
      { label: 'Kidney Function', icon: FlaskConical },
      { label: 'Thyroid Profile', icon: Activity },
      { label: 'Lipid Profile', icon: Droplets },
    ],
  },
  'health-progress': {
    heading: 'Health Progress Tracking',
    items: [
      { label: 'Compare Reports', icon: FileText },
      { label: 'View Health Trends', icon: TrendingUp },
      { label: 'Track Parameters', icon: Activity },
      { label: 'Digital Reports', icon: CheckCircle2 },
    ],
  },
  'preventive-screening': {
    heading: 'Preventive Health Screening',
    items: [
      { label: 'Blood Sugar', icon: Droplets },
      { label: 'HbA1c', icon: Activity },
      { label: 'Vitamin Screening', icon: FlaskConical },
      { label: 'Uric Acid', icon: CheckCircle2 },
    ],
  },
};

function MobileHeroSlide({
  slide,
  slideIndex,
  onSelectSlide,
  locationLabel,
  cityName,
  active,
  interactive,
  showImage,
  uploadDestination,
}: {
  slide: HeroSlide;
  slideIndex: number;
  onSelectSlide: (idx: number) => void;
  locationLabel: string;
  cityName?: string;
  active: boolean;
  interactive: boolean;
  showImage: boolean;
  uploadDestination: string;
}) {
  const isOrganPanels = slide.id === 'organ-panels';
  const isHealthProgress = slide.id === 'health-progress';
  const isHaldwani = !cityName || cityName.toLowerCase().includes('haldwani');

  if (slide.integratedLayout) {
    return (
      <div className="flex h-full flex-col items-center px-1 text-center">
        {/* Pagination Dots Only */}
        <div className="mt-1 flex items-center justify-center gap-1.5">
          {HERO_SLIDES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              tabIndex={interactive ? undefined : -1}
              onClick={() => onSelectSlide(idx)}
              aria-label={`View slide ${idx + 1}`}
              className="p-0.5"
            >
              <span
                className={`block h-2 rounded-full transition-all ${
                  idx === slideIndex
                    ? 'w-4 bg-[#FFC700]'
                    : 'w-2 border border-[#98A2B3] bg-transparent'
                }`}
              />
            </button>
          ))}
        </div>

        {/* Full embedded banner image preserving aspect ratio */}
        <div className="relative mt-2.5 w-full overflow-hidden rounded-[14px] border border-[#EFE6CC] bg-[#FCF9ED] shadow-sm">
          {showImage ? (
            <img
              src={slide.mobileImageSrc}
              alt={slide.imageAlt}
              loading={active ? 'eager' : 'lazy'}
              className="block h-auto w-full object-contain"
            />
          ) : (
            <div aria-hidden="true" className="aspect-[16/9] w-full" />
          )}
        </div>
      </div>
    );
  }
  const badgeText =
    slide.id === 'doorstep-care'
      ? 'Haldwani & Surrounding Locations · 8 AM – 8 PM'
      : isOrganPanels
        ? isHaldwani
          ? 'Haldwani & Nearby · Open Daily 8 AM – 8 PM'
          : `${cityName} · Service availability`
        : isHealthProgress
          ? 'PATHLINE DIAGNOSTICS · HEALTH TRACKING'
          : 'Pathline Diagnostics Labs · Preventive Care';
  const description =
    isOrganPanels && !isHaldwani
      ? slide.description.replace('Haldwani', cityName ?? 'Haldwani')
      : slide.description;
  const mobileHighlights = slide.mobileHighlights(locationLabel).slice(0, 3);
  const overlay = OVERLAY_BY_SLIDE[slide.id] ?? OVERLAY_BY_SLIDE['doorstep-care']!;

  return (
    <div className="flex h-full flex-col items-center px-1 text-center">
      {/* 1. Location & Service Availability Badge */}
      <div className="inline-flex items-center gap-1.5 rounded-full border border-[#F3D878] bg-[#FFF4C2] px-3 py-1 text-[11px] font-bold text-[#101828]">
        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#946200]" />
        <span>{badgeText}</span>
      </div>

      {/* 2. Pagination Dots Only */}
      <div className="mt-2 flex items-center justify-center gap-1.5">
        {HERO_SLIDES.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            tabIndex={interactive ? undefined : -1}
            onClick={() => onSelectSlide(idx)}
            aria-label={`View slide ${idx + 1}`}
            className="p-0.5"
          >
            <span
              className={`block h-2 rounded-full transition-all ${
                idx === slideIndex
                  ? 'w-4 bg-[#FFC700]'
                  : 'w-2 border border-[#98A2B3] bg-transparent'
              }`}
            />
          </button>
        ))}
      </div>

      {/* 3. Main Headline */}
      <h2 className="mt-2.5 text-[24px] font-extrabold leading-[1.15] text-[#101828] min-[380px]:text-[26px]">
        {slide.title.join(' ')}
      </h2>

      {/* 4. Supporting Description */}
      <p className="mt-1.5 max-w-sm text-[12px] font-medium leading-relaxed text-[#475467]">
        {description}
      </p>

      {/* 5. Central Hero Image */}
      <div className="relative mt-3.5 w-[92%] overflow-hidden rounded-[14px] border-2 border-white bg-[#FFFBEB] shadow-md">
        {showImage ? (
          <img
            src={slide.mobileImageSrc}
            alt={slide.imageAlt}
            width={2336}
            height={1752}
            loading={active ? 'eager' : 'lazy'}
            className="block h-auto w-full object-contain"
          />
        ) : (
          <div aria-hidden="true" className="aspect-[4/3] w-full" />
        )}
      </div>

      {/* 6. Floating Pathline Care Journey Overlay */}
      <div className="relative z-10 -mt-5 w-[94%] rounded-2xl border border-[#E4E7EC] bg-white/95 p-3 shadow-md backdrop-blur-sm">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#946200]">
          {overlay.heading}
        </p>
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {overlay.items.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="flex flex-col items-center gap-1">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FFF4C2] text-[#946200]">
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="text-[10px] font-semibold leading-tight text-[#101828]">
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 7. Mint-Green Service Benefit Pills */}
      <div className="mt-2.5 flex w-full flex-col items-start gap-1.5 px-1 text-left">
        {mobileHighlights.map((item) => (
          <span
            key={item}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#CBEAD7] bg-[#EAF7EF] px-3 py-1 text-[11px] font-semibold text-[#101828]"
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#16834B]" />
            <span>{item}</span>
          </span>
        ))}
      </div>

      {/* 8. Primary and Secondary CTA Buttons */}
      <div className="mt-2 w-full">
        <HeroButtons
          primary={slide.primaryLabel}
          primaryTo={resolveSlideDestination(slide.primaryTo, uploadDestination)}
          secondary={slide.secondaryLabel}
          secondaryTo={resolveSlideDestination(slide.secondaryTo, uploadDestination)}
          mobile
          interactive={interactive}
        />
      </div>
    </div>
  );
}

function resolveSlideDestination(destination: string, uploadDestination: string) {
  return destination === 'reports' ? uploadDestination : destination;
}

function Badge({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  return (
    <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#FFF1A8]/95 px-3 py-1.5 text-[10px] font-bold leading-tight text-[#344054] sm:text-[12px]">
      {icon}
      {children}
    </div>
  );
}

function HeroButtons({
  primary,
  primaryTo,
  secondary,
  secondaryTo,
  mobile = false,
  interactive,
}: {
  primary: string;
  primaryTo: string;
  secondary: string;
  secondaryTo: string;
  mobile?: boolean;
  interactive: boolean;
}) {
  return (
    <div className={`flex flex-wrap gap-2.5 ${mobile ? 'mt-1 sm:gap-3' : 'mt-5 gap-3'}`}>
      <Link
        to={primaryTo}
        tabIndex={interactive ? undefined : -1}
        className={`inline-flex min-h-11 items-center justify-center rounded-[8px] bg-[#FFC700] px-3 text-[12px] font-bold text-[#101828] transition-colors hover:bg-[#F5B800] sm:px-5 sm:text-[14px] ${mobile ? 'flex-1 basis-[135px] text-center' : ''}`}
      >
        {primary}
      </Link>
      <Link
        to={secondaryTo}
        tabIndex={interactive ? undefined : -1}
        className={`inline-flex min-h-11 items-center justify-center rounded-[8px] border border-[#E5E7EB] bg-white px-3 text-[12px] font-semibold text-[#101828] transition-colors hover:border-[#FFC700] sm:px-5 sm:text-[14px] ${mobile ? 'flex-1 basis-[135px] text-center' : ''}`}
      >
        {secondary}
      </Link>
    </div>
  );
}

function HeroPagination({
  activeIndex,
  onSelect,
  mobile = false,
}: {
  activeIndex: number;
  onSelect: (index: number) => void;
  mobile?: boolean;
}) {
  return (
    <div
      className={
        mobile
          ? 'mt-2 flex items-center justify-center'
          : 'absolute bottom-[68px] left-[max(1.5rem,calc((100vw-1560px)/2+1.5rem))] z-20 flex items-center gap-2'
      }
    >
      {HERO_SLIDES.map((slide, index) => (
        <button
          key={slide.id}
          type="button"
          onClick={() => onSelect(index)}
          aria-label={`View slide ${index + 1}`}
          aria-current={index === activeIndex ? 'true' : undefined}
          className={
            mobile
              ? 'inline-flex h-10 w-10 items-center justify-center'
              : 'inline-flex items-center justify-center'
          }
        >
          <span
            className={`block rounded-full transition-all ${
              mobile
                ? index === activeIndex
                  ? 'h-2 w-5 bg-[#111827]'
                  : 'h-2 w-2 bg-[#C9C3B4]'
                : index === activeIndex
                  ? 'h-2.5 w-7 bg-[#FFC700]'
                  : 'h-2.5 w-2.5 bg-[#C9C3B4] hover:bg-[#A9A293]'
            }`}
          />
        </button>
      ))}
    </div>
  );
}
