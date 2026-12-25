import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Droplets,
  FlaskConical,
  HeartPulse,
  Scale,
  ShieldAlert,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import {
  HEALTH_CALCULATORS,
  MEDICAL_DISCLAIMER,
  type CalculatorSlug,
} from '../lib/healthCalculators';

const ICONS: Record<CalculatorSlug, React.ElementType> = {
  'heart-age': HeartPulse,
  'lab-test-range': FlaskConical,
  'pollution-impact': Wind,
  bmi: Scale,
  'prediabetes-risk': Droplets,
  'vitamin-d': Sun,
  'fever-symptoms': Thermometer,
};

export const HealthCalculatorsHubPage: React.FC = () => {
  useEffect(() => {
    document.title = 'Free Health Calculators | Pathline Diagnostics';
  }, []);

  return (
    <MainLayout>
      <section className="border-b border-[#F3DC9A] bg-gradient-to-br from-[#FFFCF2] via-white to-[#FFF7DB] py-10 sm:py-12">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          <nav aria-label="Breadcrumb" className="text-xs font-medium text-[#667085]">
            <Link to="/" className="hover:text-[#101828]">Home</Link>
            <span className="mx-2">/</span>
            <span className="text-[#101828]">Health Calculators</span>
          </nav>
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#FFF4C2] px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#A16207]">
            <Activity className="h-3.5 w-3.5" /> Free Wellness Tools
          </span>
          <h1 className="mt-3 font-heading text-3xl font-extrabold tracking-tight text-[#101828] sm:text-4xl">
            Health Calculators
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#475467] sm:text-base">
            Use our free, privacy-first health tools to better understand your health metrics and
            make informed wellness decisions. Calculations run locally in your browser.
          </p>
        </div>
      </section>

      <section className="bg-white py-10 sm:py-12">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {HEALTH_CALCULATORS.map((calc) => {
              const Icon = ICONS[calc.slug];
              return (
                <Link
                  key={calc.slug}
                  to={`/health-calculators/${calc.slug}`}
                  className={`group flex flex-col justify-between rounded-2xl border bg-gradient-to-br p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${calc.cardBg} ${calc.borderColor}`}
                >
                  <div>
                    <span
                      className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/90 shadow-sm ${calc.iconColor}`}
                    >
                      <Icon className="h-6 w-6" />
                    </span>
                    <h2 className="mt-4 font-heading text-lg font-extrabold text-[#101828]">
                      {calc.title}
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#475467]">
                      {calc.description}
                    </p>
                  </div>
                  <span
                    className={`mt-5 inline-flex items-center gap-1.5 text-xs font-extrabold ${calc.accentText}`}
                  >
                    Open Calculator <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              );
            })}
          </div>

          <div className="mt-8 flex items-start gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFCF2] p-4 text-xs text-[#475467]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#A16207]" />
            <p>{MEDICAL_DISCLAIMER}</p>
          </div>
        </div>
      </section>
    </MainLayout>
  );
};
