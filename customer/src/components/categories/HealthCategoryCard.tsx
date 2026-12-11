import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Droplet,
  FlaskConical,
  HeartPulse,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Sun,
  Thermometer,
  UserCheck,
  Users,
  Wind,
} from 'lucide-react';
import type { HealthCategory } from '../../types/marketplace';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Activity,
  Droplet,
  ShieldCheck,
  HeartPulse,
  FlaskConical,
  Stethoscope,
  Sun,
  Sparkles,
  UserCheck,
  Users,
  Thermometer,
  Wind,
};

export const HealthCategoryCard: React.FC<{ category: HealthCategory }> = ({ category }) => {
  const Icon = ICON_MAP[category.iconName] ?? Activity;
  return (
    <Link
      to={`/categories/${category.slug}`}
      className="group flex flex-col items-center rounded-2xl border border-[#E4E7EC] bg-white p-4 text-center transition-all duration-150 hover:-translate-y-0.5 hover:border-[#FFCC00] hover:bg-[#FFF9E5]/60 hover:shadow-sm"
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF4C2] text-[#A16207] transition-colors group-hover:bg-[#FFCC00] group-hover:text-[#101828]">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="mt-3 text-sm font-bold text-[#101828]">{category.name}</h3>
      <p className="mt-1 text-xs text-[#667085] line-clamp-1">{category.testCount} tests</p>
    </Link>
  );
};
