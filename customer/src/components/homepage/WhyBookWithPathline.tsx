import React, { useEffect, useState } from 'react';
import { Activity, TestTube, Droplets, Microscope } from 'lucide-react';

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
    desc: 'Advanced diagnostic analyzers and systematic quality checks support reliable laboratory testing.',
    icon: Activity,
  },
  {
    title: 'Accurate Sample Handling',
    desc: 'Careful sample handling, controlled processing and precision pipetting help preserve sample integrity.',
    icon: TestTube,
  },
  {
    title: 'Specialized & HbA1c Diagnostics',
    desc: 'Dedicated testing workflows for metabolic, diabetic and other clinical diagnostic markers.',
    icon: Droplets,
  },
  {
    title: 'Expert Microscopic Review',
    desc: 'Detailed slide examination and microscopic evaluation by trained laboratory professionals.',
    icon: Microscope,
  },
];

export const WhyBookWithPathline: React.FC = () => {
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveIdx((i) => (i + 1) % LAB_SLIDES.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section className="bg-white py-10 sm:py-12">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          {/* Left: Heading + 2x2 Feature Cards */}
          <div className="lg:col-span-6">
            <h2 className="text-2xl font-extrabold text-[#101828] sm:text-3xl">
              Why Book Tests With Pathline?
            </h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {FEATURES.map((f) => {
                const Icon = f.icon;
                return (
                  <div
                    key={f.title}
                    className="rounded-2xl border border-[#F3DC9A] bg-[#FFFCF2] p-5 shadow-xs transition-all hover:border-[#FACC15] hover:bg-[#FFF9E5]"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-3 text-sm font-bold text-[#101828]">{f.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#667085]">{f.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Single Auto-Crossfading Laboratory Image */}
          <div className="lg:col-span-6">
            <div className="relative h-72 overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-sm sm:h-96">
              {LAB_SLIDES.map((slide, idx) => (
                <img
                  key={slide.src}
                  src={slide.src}
                  alt={slide.alt}
                  loading="lazy"
                  className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
                    idx === activeIdx ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              ))}
              <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 backdrop-blur-xs">
                {LAB_SLIDES.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    aria-label={`View laboratory photo ${idx + 1}`}
                    className={`h-2 rounded-full transition-all ${
                      idx === activeIdx ? 'w-5 bg-[#FFC700]' : 'w-2 bg-[#D0D5DD]'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
