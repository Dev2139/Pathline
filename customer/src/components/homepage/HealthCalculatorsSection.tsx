import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Droplets,
  FlaskConical,
  HeartPulse,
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

export const HealthCalculatorsSection: React.FC = () => {
  const railRef = useRef<HTMLDivElement>(null);

  const scrollByCard = (dir: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(260, Math.round(el.clientWidth * 0.72)), behavior: 'smooth' });
  };

  return (
    <section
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
              className="mr-1 inline-flex items-center gap-1 rounded-full border border-[#E4E7EC] bg-white px-4 py-2 text-xs font-bold text-[#101828] transition hover:border-[#FFC700] hover:bg-[#FFF9E5]"
            >
              View All <ChevronRight className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              aria-label="Scroll calculators left"
              onClick={() => scrollByCard(-1)}
              className="hidden h-10 w-10 items-center justify-center rounded-full border border-[#E4E7EC] bg-white text-[#101828] shadow-sm transition hover:border-[#FFC700] hover:bg-[#FFF6D6] sm:inline-flex"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Scroll calculators right"
              onClick={() => scrollByCard(1)}
              className="hidden h-10 w-10 items-center justify-center rounded-full bg-[#101828] text-white shadow-sm transition hover:bg-[#1D2939] sm:inline-flex"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          ref={railRef}
          className="mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {HEALTH_CALCULATORS.map((calc) => {
            const Icon = ICONS[calc.slug];
            return (
              <Link
                key={calc.slug}
                to={`/health-calculators/${calc.slug}`}
                className={`group flex w-[82%] shrink-0 snap-start flex-col justify-between rounded-2xl border bg-gradient-to-br p-5 shadow-[0_4px_16px_rgba(16,24,40,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(16,24,40,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC700] sm:w-[44%] lg:w-[270px] ${calc.cardBg} ${calc.borderColor}`}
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
          })}
        </div>
      </div>
    </section>
  );
};
