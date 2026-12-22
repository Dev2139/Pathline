import React from 'react';
import {
  Activity,
  Barcode,
  Droplets,
  FileLock2,
  Microscope,
  ShieldCheck,
  TestTube,
  UserCheck,
} from 'lucide-react';

const LAB_SLIDES = [
  {
    src: 'https://res.cloudinary.com/urzka7oz/image/upload/f_auto,q_auto/v1797189440/WhatsApp_Image_2026-12-10_at_11.06.06_AM.jpg',
    alt: 'Pathline laboratory professional operating diagnostic equipment',
  },
  {
    src: 'https://res.cloudinary.com/urzka7oz/image/upload/f_auto,q_auto/v1797189439/WhatsApp_Image_2026-12-10_at_11.06.06_AM_1.jpg',
    alt: 'Laboratory sample handling and precision pipetting',
  },
  {
    src: 'https://res.cloudinary.com/urzka7oz/image/upload/f_auto,q_auto/v1797189439/WhatsApp_Image_2026-12-10_at_11.06.08_AM.jpg',
    alt: 'Automated diagnostic analyzer workflow',
  },
  {
    src: 'https://res.cloudinary.com/urzka7oz/image/upload/f_auto,q_auto/v1797189440/WhatsApp_Image_2026-12-10_at_11.06.09_AM_1.jpg',
    alt: 'Microscopic slide examination by laboratory staff',
  },
];

const FEATURES = [
  {
    title: 'Automated & Precision Testing',
    slide: 2,
    desc: 'Advanced diagnostic analyzers and systematic quality checks support reliable laboratory testing.',
    icon: Activity,
  },
  {
    title: 'Accurate Sample Handling',
    slide: 1,
    desc: 'Careful sample handling, controlled processing and precision pipetting help preserve sample integrity.',
    icon: TestTube,
  },
  {
    title: 'Specialized & HbA1c Diagnostics',
    slide: 0,
    desc: 'Dedicated testing workflows for metabolic, diabetic and other clinical diagnostic markers.',
    icon: Droplets,
  },
  {
    title: 'Expert Microscopic Review',
    slide: 3,
    desc: 'Detailed slide examination and microscopic evaluation by trained laboratory professionals.',
    icon: Microscope,
  },
];

const TRUST_POINTS = [
  { label: 'Certified Phlebotomists', icon: UserCheck },
  { label: 'NABL-Aligned Lab Processing', icon: ShieldCheck },
  { label: 'Barcoded Sample Tracking', icon: Barcode },
  { label: 'Secure Digital Reports', icon: FileLock2 },
];

export const WhyBookWithPathline: React.FC = () => (
  <section className="relative overflow-hidden bg-white py-4 lg:py-6">
    <div className="relative mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
      {/* Clean Header */}
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-heading text-[26px] font-extrabold leading-[1.12] tracking-tight text-[#101828] sm:text-[34px]">
          Why Book Tests With{' '}
          <span className="relative isolate inline-block">
            Pathline?
            <span
              aria-hidden="true"
              className="absolute -bottom-0.5 left-0 -z-10 h-3.5 w-full rounded-full bg-[#FFC700]/75 sm:h-4"
            />
          </span>
        </h2>
        <p className="mt-2 text-[14px] leading-relaxed text-[#475467] sm:text-[15px]">
          Calibrated systems, verified sample tracking, and trained professionals from doorstep pickup to digital report.
        </p>
      </div>

      {/* Unified 4-Card Clinical Quality Showcase */}
      <ol className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
        {FEATURES.map((f, idx) => {
          const Icon = f.icon;
          const slide = LAB_SLIDES[f.slide]!;
          return (
            <li
              key={f.title}
              className="group flex flex-col overflow-hidden rounded-[20px] border border-[#F3DC9A] bg-[#FFFCF2] shadow-[0_4px_16px_rgba(16,24,40,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#FFC700] hover:shadow-[0_14px_30px_rgba(184,128,0,0.12)]"
            >
              <div className="relative h-40 overflow-hidden bg-[#FFF4C2]/50 sm:h-44">
                <img
                  src={slide.src}
                  alt={slide.alt}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#101828]/45 via-transparent to-transparent" />
                <span className="absolute right-3 top-3 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#FFC700] font-heading text-[11px] font-extrabold text-[#101828] shadow-sm">
                  {String(idx + 1).padStart(2, '0')}
                </span>
              </div>

              <div className="relative flex flex-1 flex-col px-5 pb-5 pt-3">
                <span className="-mt-8 mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#FFFCF2] bg-[#101828] text-[#FFC700] shadow-md transition-transform duration-300 group-hover:scale-105">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="font-heading text-[16px] font-extrabold leading-snug text-[#101828]">
                  {f.title}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#475467]">
                  {f.desc}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      {/* Compact single-row Trust Bar */}
      <ul className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 rounded-2xl border border-[#F3DC9A] bg-[#FFFCF2] px-5 py-3 text-[13px] font-bold text-[#101828] sm:justify-between">
        {TRUST_POINTS.map((point) => {
          const Icon = point.icon;
          return (
            <li key={point.label} className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF1C2] text-[#A16207]">
                <Icon className="h-4 w-4" />
              </span>
              <span>{point.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  </section>
);
