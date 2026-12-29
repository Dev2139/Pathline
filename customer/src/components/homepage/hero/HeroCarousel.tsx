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
  const [loaded, setLoaded] = useState<Record<number, boolean>>({});
  const [hover, setHover] = useState(false);
  const swiped = useRef(false);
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

  // Defer preloading secondary slides so they never compete with the LCP hero image
  useEffect(() => {
    if (typeof Image === 'undefined') return;
    const timer = window.setTimeout(() => {
      HERO_SLIDES.slice(1).forEach((slide, offset) => {
        const i = offset + 1;
        const img = new Image();
        img.onload = () => setLoaded((prev) => (prev[i] ? prev : { ...prev, [i]: true }));
        img.src = slide.image.src.replace('/upload/', '/upload/w_1280,c_limit/');
      });
    }, 2500);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (reducedMotion || userPaused || interacting || !tabVisible || collectionOpen)
      return;
    const timer = window.setInterval(() => stepSlide(1), AUTOPLAY_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [reducedMotion, userPaused, interacting, tabVisible, collectionOpen]);

  const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    swiped.current = false;
    swipeStartX.current = event.clientX;
    setInteracting(true);
  };

  const handlePointerUp = (event: PointerEvent<HTMLElement>) => {
    if (swipeStartX.current === null) return;
    const delta = event.clientX - swipeStartX.current;
    swipeStartX.current = null;
    setInteracting(false);
    if (Math.abs(delta) > 45) {
      swiped.current = true;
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
  // Keep both artwork and hotspots on the last ready slide while a request is pending.
  const [previous, setPrevious] = useState(0);
  const shown = loaded[activeIndex] === undefined ? previous : activeIndex;
  useEffect(() => {
    setPrevious(shown);
  }, [shown]);
  const currentSlide = HERO_SLIDES[shown] ?? HERO_SLIDES[0];

  return (
    <div className="home-hero relative w-full">
      <section
        role="region"
        aria-roledescription="carousel"
        aria-label="Pathline Diagnostics highlights"
        aria-keyshortcuts="ArrowLeft ArrowRight Space"
        tabIndex={0}
        onPointerEnter={(e) => setHover(e.pointerType === 'mouse')}
        onPointerLeave={() => {
          setHover(false);
          handlePointerCancel();
        }}
        onClickCapture={(e) => {
          if (swiped.current && e.detail) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onKeyDown={handleKeyDown}
        onFocusCapture={(event) => {
          if (event.target.matches(':focus-visible')) setUserPaused(true);
        }}
        className="hero-stage relative outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FDEC00]"
        style={{ touchAction: 'pan-y' }}
      >
        <div className="hero-art">
          {HERO_SLIDES.map(({ image, id }, i) => (
            <img
              key={id}
              src={image.src.replace('/upload/', '/upload/w_1280,c_limit/')}
              alt={image.alt}
              width={2091}
              height={752}
              draggable={false}
              srcSet={[
                `${image.src.replace('/upload/', '/upload/w_640,c_limit/')} 640w`,
                `${image.src.replace('/upload/', '/upload/w_960,c_limit/')} 960w`,
                `${image.src.replace('/upload/', '/upload/w_1440,c_limit/')} 1440w`,
              ].join(', ')}
              sizes="100vw"
              loading={i === 0 ? 'eager' : 'lazy'}
              decoding={i === 0 ? 'sync' : 'async'}
              fetchPriority={i === 0 ? 'high' : 'low'}
              aria-hidden={shown !== i}
              onLoad={() => setLoaded((old) => ({ ...old, [i]: true }))}
              onError={(e) => {
                const img = e.currentTarget;
                if (img.srcset) {
                  img.removeAttribute('srcset');
                  img.src = image.src;
                } else setLoaded((old) => ({ ...old, [i]: false }));
              }}
              className={
                'absolute inset-0 w-full h-full object-cover motion-safe:transition-opacity motion-safe:duration-500 ' +
                (i === shown && loaded[i] !== false ? 'opacity-100' : 'opacity-0')
              }
            />
          ))}
          <div className={loaded[shown] === false ? 'hero-actions failed' : 'hero-actions'}>
            {loaded[shown] === false && <strong>{currentSlide.image.alt}</strong>}
            {currentSlide.actions?.map(({ label, left, top, width }) => {
              const props = {
                'aria-label': label,
                className:
                  'hero-action rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500',
                style: { '--x': left + '%', '--y': top + '%', '--w': width + '%' } as CSSProperties,
              };
              if (label.endsWith('Home Collection')) {
                return (
                  <button
                    key={label}
                    type="button"
                    {...props}
                    onClick={() => setCollectionOpen(true)}
                  >
                    <span className="action-label">{label}</span>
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
                  <span className="action-label">{label}</span>
                </Link>
              );
            })}
          </div>
        </div>
        <div className="hero-dots mx-auto w-fit rounded-full bg-white/80 px-2">
          <CarouselIndicators slides={HERO_SLIDES} activeIndex={shown} onSelect={setActiveIndex} />
        </div>

        <span className="sr-only">
          Use Left or Right arrow keys to change slides, or press Space to pause automatic rotation.
        </span>
      </section>

      <QuickAccess collectionOpen={collectionOpen} onCollectionOpenChange={setCollectionOpen} />
    </div>
  );
}
