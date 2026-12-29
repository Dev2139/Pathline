import type { LucideIcon } from 'lucide-react';

export type HeroLayoutVariant = 'preventive-checklist' | 'monitoring' | 'progress-icons';

export interface HeroFeatureHighlight {
  label: string;
  icon: LucideIcon;
}

export interface HeroTestPill {
  label: string;
  icon: LucideIcon;
}

export interface HeroSlideImageConfig {
  src: string;
  alt: string;
  objectPosition: string;
}

export interface HeroContentSlide {
  id: string;
  layoutVariant: HeroLayoutVariant;
  headingLines: string[];
  highlightedText: string;
  description: string;
  image: HeroSlideImageConfig;
  features: HeroFeatureHighlight[];
  checklistTests?: string[];
  testInfo?: string;
  testCategories?: HeroTestPill[];
}

/** Slide with no text: the image fills the whole slider. */
export interface HeroImageOnlySlide {
  // Coordinates follow the printed buttons on the original 2091 or 2092 x 752 artwork.
  actions?: Array<{
    label:
      | 'Book Free Home Collection'
      | 'View Health Packages'
      | 'Explore Health Packages'
      | 'Book a Test'
      | 'Download Reports'
      | 'Book Home Collection'
      | 'Explore Packages';
    left: number;
    top: number;
    width: number;
  }>;
  id: string;
  image: HeroSlideImageConfig;
}

export type HeroSlideConfig = HeroContentSlide | HeroImageOnlySlide;

export const HERO_SLIDES: [HeroImageOnlySlide, ...HeroImageOnlySlide[]] = [
  {
    id: 'advanced-diagnostics',
    image: {
      src: 'https://res.cloudinary.com/urzka7oz/image/upload/q_auto:good,f_auto/v1798093132/Advanced_Diagnostics_Lab_Banner_1.webp',
      alt: 'Advanced diagnostics for accurate care. NABL accredited pathology and home sample collection.',
      objectPosition: 'center',
    },
    actions: [
      { label: 'Book a Test', left: 7, top: 66.5, width: 12.7 },
      { label: 'Download Reports', left: 20.8, top: 66.5, width: 16.4 },
    ],
  },
  {
    id: 'doorstep-care',
    image: {
      src: 'https://res.cloudinary.com/urzka7oz/image/upload/q_auto:good,f_auto/v1798093129/Healthcare_at_Your_Doorstep_1.webp',
      alt: 'Healthcare at your doorstep. Free home sample collection.',
      objectPosition: 'center',
    },
    actions: [
      { label: 'Book Free Home Collection', left: 5.6, top: 72, width: 19.8 },
      { label: 'View Health Packages', left: 27, top: 72, width: 17 },
    ],
  },
  {
    id: 'pathline-lab',
    image: {
      src: 'https://res.cloudinary.com/urzka7oz/image/upload/q_auto:good,f_auto/v1798093128/Pathline_Diagnostic_Lab_in_Action.webp',
      alt: 'Pathline laboratory team processing patient samples.',
      objectPosition: 'center',
    },
    actions: [],
  },
  {
    id: 'world-class-diagnostics',
    image: {
      src: 'https://res.cloudinary.com/urzka7oz/image/upload/q_auto:good,f_auto/v1798093128/World-Class_Diagnostics_Laboratory_Team.webp',
      alt: 'World-class diagnostics with automated technology and experienced pathologists.',
      objectPosition: 'center',
    },
    actions: [{ label: 'Explore Health Packages', left: 3.4, top: 76.7, width: 19.8 }],
  },
  {
    id: 'precision-testing',
    image: {
      src: 'https://res.cloudinary.com/urzka7oz/image/upload/q_auto:good,f_auto/v1798093130/Precision_Testing_Trusted_Results.webp',
      alt: 'Precision testing and trusted results. Home collection and health packages.',
      objectPosition: 'center',
    },
    actions: [
      { label: 'Book Home Collection', left: 5.1, top: 70.3, width: 18.4 },
      { label: 'Explore Packages', left: 24.7, top: 70.3, width: 16.5 },
    ],
  },
];
