import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import './hero.css';
import { CarouselIndicators } from './CarouselIndicators';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../../stores/authStore';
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

  const signedIn = useAuthStore((s) => s.isAuthenticated && !!s.user);
  const currentSlide = HERO_SLIDES[activeIndex] ?? HERO_SLIDES[0];

  return (
    <div className="home-hero relative isolate w-full">
      <div
        aria-hidden="true"
        className="hero-backdrop"
        style={{ backgroundImage: 'url(' + currentSlide.image.src + ')' }}
      />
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
        onFocusCapture={(event) => {
          if (event.target.matches(':focus-visible')) setUserPaused(true);
        }}
        className="hero-stage relative outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FFC400]"
        style={{ touchAction: 'pan-y' }}
      >
        <div
          key={currentSlide.id}
          role="group"
          aria-roledescription="slide"
          aria-label={`${activeIndex + 1} of ${HERO_SLIDES.length}`}
          className="animate-hero-slide-enter relative aspect-[1717/916] w-full"
        >
          <HeroSlide slide={currentSlide} prioritizeImage={activeIndex === 0} />
        </div>
        <div className="hero-actions">
          <p className="w-full text-center font-heading text-sm font-bold text-slate-900 md:hidden">
            {currentSlide.image.alt.split('.')[0]}
          </p>
          {'actions' in currentSlide &&
            currentSlide.actions?.map(({ label, left, top, width }) => {
              const props = {
                'aria-label': label,
                className:
                  'hero-action rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500',
                style: { '--x': left + '%', '--y': top, '--w': width + '%' } as CSSProperties,
              };
              if (label === 'Book Home Collection') {
                return (
                  <button
                    key={label}
                    type="button"
                    {...props}
                    onClick={() => setCollectionOpen(true)}
                  >
                    <span className="md:sr-only">{label}</span>
                  </button>
                );
              }
              const to =
                label === 'Download Reports'
                  ? signedIn
                    ? '/account/reports'
                    : '/login?redirect=%2Faccount%2Freports'
                  : label === 'Book a Test'
                    ? '/tests'
                    : '/packages';
              return (
                <Link key={label} {...props} to={to}>
                  <span className="md:sr-only">{label}</span>
                </Link>
              );
            })}
        </div>

        <div className="hero-dots mx-auto w-fit rounded-full bg-white/80 px-2">
          <CarouselIndicators
            slides={HERO_SLIDES}
            activeIndex={activeIndex}
            onSelect={setActiveIndex}
          />
        </div>

        <span className="sr-only">
          Use Left or Right arrow keys to change slides, or press Space to pause automatic rotation.
        </span>
      </section>

      <QuickAccess collectionOpen={collectionOpen} onCollectionOpenChange={setCollectionOpen} />
    </div>
  );
}
