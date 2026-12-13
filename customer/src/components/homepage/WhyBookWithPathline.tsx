import React from 'react';
import { Activity, TestTube, Droplets, Microscope } from 'lucide-react';

const LAB_IMAGES = {
  primary:
    'https://res.cloudinary.com/urzka7oz/image/upload/f_auto,q_auto/v1797189440/WhatsApp_Image_2026-12-10_at_11.06.06_AM.jpg',
  secondary1:
    'https://res.cloudinary.com/urzka7oz/image/upload/f_auto,q_auto/v1797189439/WhatsApp_Image_2026-12-10_at_11.06.06_AM_1.jpg',
  secondary2:
    'https://res.cloudinary.com/urzka7oz/image/upload/f_auto,q_auto/v1797189439/WhatsApp_Image_2026-12-10_at_11.06.08_AM.jpg',
  secondary3:
    'https://res.cloudinary.com/urzka7oz/image/upload/f_auto,q_auto/v1797189440/WhatsApp_Image_2026-12-10_at_11.06.09_AM_1.jpg',
};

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
  return (
    <section className="bg-gradient-to-b from-[#FFFFFF] to-[#FFFDF7] py-10 sm:py-12">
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
                    className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-xs"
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

          {/* Right: 4-Photo Laboratory Collage */}
          <div className="lg:col-span-6">
            <div className="relative">
              <div className="overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-sm">
                <img
                  src={LAB_IMAGES.primary}
                  alt="Pathline laboratory professional operating diagnostic equipment"
                  loading="lazy"
                  className="h-64 w-full object-cover sm:h-80"
                />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-3 sm:mt-4">
                <img
                  src={LAB_IMAGES.secondary1}
                  alt="Laboratory sample handling and precision pipetting"
                  loading="lazy"
                  className="h-24 w-full rounded-xl border-2 border-white object-cover shadow-md sm:h-28"
                />
                <img
                  src={LAB_IMAGES.secondary2}
                  alt="Automated diagnostic analyzer workflow"
                  loading="lazy"
                  className="h-24 w-full rounded-xl border-2 border-white object-cover shadow-md sm:h-28"
                />
                <img
                  src={LAB_IMAGES.secondary3}
                  alt="Microscopic slide examination by laboratory staff"
                  loading="lazy"
                  className="h-24 w-full rounded-xl border-2 border-white object-cover shadow-md sm:h-28"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
