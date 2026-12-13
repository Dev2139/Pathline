import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Activity, Droplets, HeartPulse, Bone, Thermometer, ShieldPlus, Stethoscope, Sparkles } from 'lucide-react';

const HEALTH_CATEGORIES = [
  { name: 'Thyroid', slug: 'thyroid', icon: Activity },
  { name: 'Diabetes', slug: 'diabetes', icon: Droplets },
  { name: 'Heart', slug: 'heart-health', icon: HeartPulse },
  { name: 'Bone', slug: 'bone-joint', icon: Bone },
  { name: 'Fever', slug: 'fever', icon: Thermometer },
  { name: 'Kidney', slug: 'kidney-function', icon: ShieldPlus },
  { name: 'Liver', slug: 'liver-function', icon: Stethoscope },
  { name: 'Gut Health', slug: 'gut-health', icon: Sparkles },
];

export const ExplorePackagesSection: React.FC = () => {
  return (
    <section className="bg-gradient-to-b from-[#FFFDF7] to-[#FFFFFF] py-8 sm:py-10">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-[#101828] sm:text-2xl">
            Explore Health Checkup Packages
          </h2>
          <Link
            to="/packages"
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#E4E7EC] bg-white px-3.5 py-2 text-xs font-bold text-[#101828] hover:border-[#FFC700] hover:bg-[#FFFBEB]"
          >
            View All <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-12">
          {/* Featured Full Body Checkups Card */}
          <Link
            to="/packages?category=full-body-checkup"
            className="group flex flex-col justify-between rounded-2xl border border-[#FFC700] bg-gradient-to-br from-[#FFFBEB] to-[#FFF4C2]/60 p-6 transition hover:shadow-md lg:col-span-4"
          >
            <div>
              <span className="inline-block rounded-full bg-[#FFC700] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#101828]">
                MOST POPULAR
              </span>
              <h3 className="mt-3 text-xl font-extrabold text-[#101828]">Full Body Checkups</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#667085]">
                Explore comprehensive health checkup packages designed to assess key aspects of your overall health.
              </p>
            </div>
            <div className="mt-6">
              <span className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#FFC700] px-4 text-xs font-bold text-[#101828] transition group-hover:bg-[#EAB308]">
                Explore Packages <ArrowRight className="h-4 w-4" />
              </span>
            </div>
          </Link>

          {/* 8 Health Category Cards (4x2 on desktop, 2x4 on mobile) */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-8">
            {HEALTH_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <Link
                  key={cat.slug}
                  to={`/packages?category=${cat.slug}`}
                  className="group flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-white p-4 transition hover:border-[#FFC700] hover:bg-[#FFFBEB]/50"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF4C2] text-[#A16207] transition group-hover:bg-[#FFC700] group-hover:text-[#101828]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <p className="mt-4 text-sm font-bold text-[#101828]">{cat.name}</p>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
