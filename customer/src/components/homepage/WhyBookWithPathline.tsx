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
    <div className="relative mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
      {/* Header */}
      <div className="mx-auto max-w-3xl text-center">
        <p className="inline-flex items-center gap-2 rounded-full border border-[#F3DC9A] bg-[#FFF6D6] px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#A16207]">
          <ShieldCheck className="h-3.5 w-3.5" /> Why Pathline
        </p>
        <h2 className="mt-3 font-heading text-[30px] font-extrabold leading-[1.08] tracking-tight text-[#101828] sm:text-[42px]">
          Why Book Tests With{' '}
          <span className="relative isolate inline-block">
            Pathline?
            <span
              aria-hidden="true"
              className="absolute -bottom-1 left-0 -z-10 h-4 w-full rounded-full bg-[#FFC700]/70 sm:h-5"
            />
          </span>
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-[#475467] sm:text-base">
          Every sample is handled with care, processed on calibrated systems and reviewed by
          trained laboratory professionals, from your doorstep to your digital report.
        </p>
      </div>

      {/* Feature medallions */}
      <div className="relative mt-8">
        <div
          aria-hidden="true"
          className="absolute left-[12.5%] right-[12.5%] top-[52px] hidden border-t-2 border-dashed border-[#F0D98A] lg:block"
        />
        <ol className="relative grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
          {FEATURES.map((f, idx) => {
            const Icon = f.icon;
            return (
              <li
                key={f.title}
                className="group rounded-[20px] border border-[#F3DC9A] bg-[#FFFCF2] p-5 text-center shadow-[0_2px_10px_rgba(16,24,40,0.03)] transition-all hover:border-[#FFC700]"
              >
                <div className="relative mx-auto h-[104px] w-[104px]">
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full border-2 border-dashed border-[#FFC700] bg-[#FFFCF2] transition-transform duration-700 group-hover:rotate-180"
                  />
                  <span className="absolute inset-[10px] flex items-center justify-center rounded-full bg-gradient-to-br from-[#1D2939] to-[#101828] text-[#FFC700] shadow-[0_14px_30px_rgba(16,24,40,0.28)] transition-transform duration-300 group-hover:scale-105">
                    <Icon className="h-9 w-9" />
                  </span>
                  <span className="absolute -right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-[#FFC700] font-heading text-[12px] font-extrabold text-[#101828] ring-4 ring-[#FFFCF2]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                </div>
                <h3 className="mt-4 font-heading text-[16px] font-extrabold text-[#101828] sm:text-[18px]">
                  {f.title}
                </h3>
                <p className="mx-auto mt-1.5 max-w-[270px] text-[13px] leading-relaxed text-[#667085] sm:text-sm">
                  {f.desc}
                </p>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Lab gallery */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {FEATURES.map((f) => {
          const slide = LAB_SLIDES[f.slide]!;
          return (
            <figure
              key={slide.src}
              className="group relative h-48 overflow-hidden rounded-[22px] bg-[#F2F4F7] sm:h-72"
            >
              <img
                src={slide.src}
                alt={slide.alt}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#101828]/85 via-[#101828]/10 to-transparent" />
              <figcaption className="absolute inset-x-4 bottom-4 text-[12.5px] font-semibold leading-snug text-white sm:text-sm">
                <span className="mb-2 block h-1 w-8 rounded-full bg-[#FFC700] transition-all duration-300 group-hover:w-14" />
                {f.title}
              </figcaption>
            </figure>
          );
        })}
      </div>

      {/* Trust bar */}
      <ul className="mt-8 grid grid-cols-1 overflow-hidden rounded-[22px] bg-gradient-to-r from-[#101828] via-[#1D2939] to-[#3B2F0B] shadow-[0_20px_44px_rgba(16,24,40,0.22)] sm:grid-cols-2 lg:grid-cols-4">
        {TRUST_POINTS.map((point, idx) => {
          const Icon = point.icon;
          return (
            <li
              key={point.label}
              className={`flex items-center gap-3 border-white/10 px-5 py-4 text-[13.5px] font-bold text-white sm:px-6 sm:py-5 sm:text-[15px] ${
                idx > 0 ? 'border-t lg:border-l lg:border-t-0' : ''
              } ${idx % 2 === 1 ? 'sm:border-l' : ''} ${idx === 1 ? 'sm:border-t-0' : ''}`}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFC700] text-[#101828]">
                <Icon className="h-5 w-5" />
              </span>
              {point.label}
            </li>
          );
        })}
      </ul>
    </div>
  </section>
);
