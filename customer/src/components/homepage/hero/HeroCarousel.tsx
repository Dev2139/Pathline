import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { CarouselIndicators } from './CarouselIndicators';
import { HeroBackground } from './HeroBackground';
import { HeroSlide } from './HeroSlide';
import { HERO_SLIDES } from './heroSlidesConfig';
import { QuickAccess } from './QuickAccess';

const AUTOPLAY_INTERVAL_MS = 5000;

export function HeroCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const swipeStartX = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibility = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', handleVisibility);
    handleVisibility();
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const stepSlide = (delta: 1 | -1) =>
    setActiveIndex((idx) => (idx + delta + HERO_SLIDES.length) % HERO_SLIDES.length);

  useEffect(() => {
    if (reducedMotion || userPaused || interacting || !tabVisible || collectionOpen) return;
    const timer = window.setInterval(() => stepSlide(1), AUTOPLAY_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [reducedMotion, userPaused, interacting, tabVisible, collectionOpen]);

  const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    swipeStartX.current = event.clientX;
    setInteracting(true);
  };

  const handlePointerUp = (event: PointerEvent<HTMLElement>) => {
    if (swipeStartX.current === null) return;
    const delta = event.clientX - swipeStartX.current;
    swipeStartX.current = null;
    setInteracting(false);
    if (Math.abs(delta) > 45) {
      stepSlide(delta < 0 ? 1 : -1);
    }
  };

  const handlePointerCancel = () => {
    swipeStartX.current = null;
    setInteracting(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      stepSlide(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      stepSlide(-1);
    } else if (event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault();
      setUserPaused((paused) => !paused);
    }
  };

  const currentSlide = HERO_SLIDES[activeIndex] ?? HERO_SLIDES[0];

  return (
    <section
      role="region"
      aria-roledescription="carousel"
      aria-label="Pathline Diagnostics highlights"
      aria-keyshortcuts="ArrowLeft ArrowRight Space"
      tabIndex={0}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onKeyDown={handleKeyDown}
      className="relative w-full overflow-hidden bg-[#FBF7EE] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FFC400] lg:h-[495px] xl:h-[520px]"
      style={{ touchAction: 'pan-y' }}
    >
      {/* Full-width dynamically coded cream, arcs & yellow waves background */}
      <HeroBackground />

      {/* Hero foreground layout (100% viewport width, compact responsive padding) */}
      <div className="relative z-10 grid w-full grid-cols-1 gap-6 px-6 pb-8 pt-6 md:px-8 md:pb-10 md:pt-7 lg:h-full lg:grid-cols-[73fr_27fr] lg:items-center lg:gap-7 lg:px-10 lg:py-0 xl:gap-9 xl:px-12">
        {/* Slides 1–4 stage (Left 30% + Center 43% = 73% total width) */}
        <div className="relative flex flex-col justify-center lg:h-full lg:py-6">
          <div
            key={currentSlide.id}
            role="group"
            aria-roledescription="slide"
            aria-label={`${activeIndex + 1} of ${HERO_SLIDES.length}`}
            className="animate-hero-slide-enter lg:h-full"
          >
            <HeroSlide
              slide={currentSlide}
              prioritizeImage={activeIndex === 0}
            />
          </div>

          <div className="mt-4 lg:absolute lg:bottom-5 lg:left-0 lg:mt-0 xl:bottom-6">
            <CarouselIndicators
              slides={HERO_SLIDES}
              activeIndex={activeIndex}
              onSelect={setActiveIndex}
              onPrev={() => stepSlide(-1)}
              onNext={() => stepSlide(1)}
            />
          </div>
        </div>

        {/* Stationary Quick Access column (Right 27% on desktop, below on tablet/mobile) */}
        <div className="lg:flex lg:items-center">
          <QuickAccess
            collectionOpen={collectionOpen}
            onCollectionOpenChange={setCollectionOpen}
          />
        </div>
      </div>

      <span className="sr-only">
        Use Left or Right arrow keys to change slides, or press Space to pause automatic rotation.
      </span>
    </section>
  );
}
