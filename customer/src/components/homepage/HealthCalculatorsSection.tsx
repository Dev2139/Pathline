import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Droplets,
  FlaskConical,
  HeartPulse,
  Pause,
  Play,
  Scale,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import { HEALTH_CALCULATORS, type CalculatorSlug } from '../../lib/healthCalculators';

const ICONS: Record<CalculatorSlug, React.ElementType> = {
  'heart-age': HeartPulse,
  'lab-test-range': FlaskConical,
  'pollution-impact': Wind,
  bmi: Scale,
  'prediabetes-risk': Droplets,
  'vitamin-d': Sun,
  'fever-symptoms': Thermometer,
};

const AUTO_SCROLL_PX_PER_SEC = 32;

export const HealthCalculatorsSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const holdUntil = useRef(0);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  const [inViewport, setInViewport] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry) setInViewport(entry.isIntersecting);
      },
      { threshold: 0.05 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const period = () => {
    const el = railRef.current;
    const first = el?.children[0] as HTMLElement | undefined;
    const twin = el?.children[HEALTH_CALCULATORS.length] as HTMLElement | undefined;
    return first && twin ? twin.offsetLeft - first.offsetLeft : 0;
  };

  const wrap = () => {
    const el = railRef.current;
    const p = period();
    if (!el || p <= 0) return;
    const shift = el.scrollLeft >= p ? -p : el.scrollLeft <= 0 ? p : 0;
    if (!shift) return;
    el.scrollLeft += shift;
    if (drag.current) drag.current.left += shift;
  };

  useEffect(() => {
    if (!inViewport || hovered || focused || userPaused) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    let frame = 0;
    let last = performance.now();
    let pending = 0;
    const tick = (now: number) => {
      const el = railRef.current;
      const dt = Math.min(now - last, 64);
      last = now;
      if (el && !drag.current && !document.hidden && now > holdUntil.current) {
        pending += (AUTO_SCROLL_PX_PER_SEC * dt) / 1000;
        if (pending >= 1) {
          const step = Math.floor(pending);
          el.scrollLeft += step;
          pending -= step;
          wrap();
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inViewport, hovered, focused, userPaused]);

  const scrollByCard = (dir: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    const step = 286;
    const p = period();
    holdUntil.current = performance.now() + 1800;
    if (p > 0 && dir === 1 && el.scrollLeft + step >= p) el.scrollLeft -= p;
    if (p > 0 && dir === -1 && el.scrollLeft - step <= 0) el.scrollLeft += p;
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  return (
    <section
      ref={sectionRef}
      aria-labelledby="health-calculators-heading"
      className="bg-white py-6 lg:py-8"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF4C2] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#A16207]">
              <Activity className="h-3.5 w-3.5" /> Free Wellness Tools
            </span>
            <h2
              id="health-calculators-heading"
              className="mt-2 font-heading text-[26px] font-extrabold tracking-tight text-[#101828] sm:text-[32px]"
            >
              Health Calculators
            </h2>
            <p className="mt-1 text-sm text-[#475467] sm:text-[15px]">
              Use our free health tools to better understand your health metrics and make informed wellness decisions.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/health-calculators"
              className="mr-1 inline-flex items-center gap-1 rounded-full border border-[#059669]/30 bg-[#ECFDF5] px-4 py-2 text-xs font-bold text-[#047857] transition hover:bg-[#047857] hover:text-white"
            >
              View All <ChevronRight className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              aria-label={userPaused ? 'Play automatic carousel scroll' : 'Pause automatic carousel scroll'}
              onClick={() => setUserPaused((p) => !p)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E4E7EC] bg-white text-[#101828] shadow-sm transition hover:border-[#059669] hover:bg-[#ECFDF5] hover:text-[#047857]"
            >
              {userPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>
            <button
              type="button"
              aria-label="Scroll calculators left"
              onClick={() => scrollByCard(-1)}
              className="hidden h-10 w-10 items-center justify-center rounded-full border border-[#E4E7EC] bg-white text-[#101828] shadow-sm transition hover:border-[#059669] hover:bg-[#ECFDF5] hover:text-[#047857] sm:inline-flex"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Scroll calculators right"
              onClick={() => scrollByCard(1)}
              className="hidden h-10 w-10 items-center justify-center rounded-full bg-[#047857] text-white shadow-sm transition hover:bg-[#065F46] sm:inline-flex"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          className="relative mt-5"
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') setHovered(true);
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse') setHovered(false);
          }}
          onFocusCapture={() => setFocused(true)}
          onBlurCapture={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-5 bg-gradient-to-r from-white to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-5 bg-gradient-to-l from-white to-transparent"
          />
          <div
            ref={railRef}
            onScroll={wrap}
            onTouchStart={() => {
              holdUntil.current = performance.now() + 5000;
            }}
            onTouchEnd={() => {
              holdUntil.current = performance.now() + 1800;
            }}
            onPointerDown={(e) => {
              if (e.pointerType !== 'mouse' || e.button !== 0) return;
              drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft, moved: false };
            }}
            onPointerMove={(e) => {
              const state = drag.current;
              if (!state) return;
              const dx = e.clientX - state.x;
              if (Math.abs(dx) > 4) state.moved = true;
              e.currentTarget.scrollLeft = state.left - dx;
            }}
            onPointerUp={() => {
              suppressClick.current = Boolean(drag.current?.moved);
              drag.current = null;
            }}
            onPointerLeave={() => {
              drag.current = null;
            }}
            onClickCapture={(e) => {
              if (!suppressClick.current) return;
              suppressClick.current = false;
              e.preventDefault();
              e.stopPropagation();
            }}
            className="flex cursor-grab select-none gap-4 overflow-x-auto pb-2 [scrollbar-width:none] active:cursor-grabbing [&::-webkit-scrollbar]:hidden"
          >
            {[0, 1].map((copy) =>
              HEALTH_CALCULATORS.map((calc) => {
                const Icon = ICONS[calc.slug];
                const isDup = copy === 1;
                return (
                  <Link
                    key={`${copy}-${calc.slug}`}
                    to={`/health-calculators/${calc.slug}`}
                    aria-hidden={isDup || undefined}
                    tabIndex={isDup ? -1 : undefined}
                    draggable={false}
                    className={`group flex w-[80%] shrink-0 flex-col justify-between rounded-2xl border bg-gradient-to-br p-5 shadow-[0_4px_16px_rgba(16,24,40,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(16,24,40,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] sm:w-[44%] lg:w-[270px] ${calc.cardBg} ${calc.borderColor}`}
                  >
                    <div>
                      <span
                        className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/90 shadow-sm ${calc.iconColor}`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <h3 className="mt-4 font-heading text-base font-extrabold text-[#101828]">
                        {calc.shortTitle}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#475467]">
                        {calc.description}
                      </p>
                    </div>

                    <span
                      className={`mt-4 inline-flex items-center gap-1 text-xs font-extrabold ${calc.accentText}`}
                    >
                      Try Now
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                );
              }),
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
