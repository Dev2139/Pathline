import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { CarouselIndicators } from './CarouselIndicators';
import { HeroBackground } from './HeroBackground';
import { HeroSlide } from './HeroSlide';
import { HERO_SLIDES } from './heroSlidesConfig';
import { QuickAccess } from './QuickAccess';

const AUTOPLAY_INTERVAL_MS = 4500;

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
    <div className="relative w-full overflow-hidden bg-[#FBF7EE]">
      <HeroBackground />

      <div className="relative z-10 mx-auto grid max-w-[1400px] grid-cols-1 gap-4 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_132px] lg:gap-5 lg:px-10">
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
          className="relative overflow-hidden rounded-2xl bg-[#FFFCF2] shadow-[0_8px_28px_rgba(184,128,0,0.16)] outline-none focus-visible:ring-2 focus-visible:ring-[#FFC400] lg:h-[480px]"
          style={{ touchAction: 'pan-y' }}
        >
          <div
            key={currentSlide.id}
            role="group"
            aria-roledescription="slide"
            aria-label={`${activeIndex + 1} of ${HERO_SLIDES.length}`}
            className="animate-hero-slide-enter lg:h-full"
          >
            <HeroSlide slide={currentSlide} prioritizeImage={activeIndex === 0} />
          </div>

          <div className="absolute bottom-3 left-5 rounded-full bg-white/80 px-2">
            <CarouselIndicators
              slides={HERO_SLIDES}
              activeIndex={activeIndex}
              onSelect={setActiveIndex}
            />
          </div>

          <span className="sr-only">
            Use Left or Right arrow keys to change slides, or press Space to pause automatic
            rotation.
          </span>
        </section>

        {/* Stationary shortcuts, outside the slider (right on desktop, below on tablet/mobile) */}
        <QuickAccess
          collectionOpen={collectionOpen}
          onCollectionOpenChange={setCollectionOpen}
        />
      </div>
    </div>
  );
}
