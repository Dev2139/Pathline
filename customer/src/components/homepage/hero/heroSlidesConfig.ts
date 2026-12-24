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
  // Coordinates follow the printed buttons on the original 1717 x 916 artwork.
  actions?: Array<{
    label: 'Book a Test' | 'Download Reports' | 'Book Home Collection' | 'Explore Packages';
    left: number;
    top: number;
    width: number;
  }>;
  id: string;
  image: HeroSlideImageConfig;
}

export type HeroSlideConfig = HeroContentSlide | HeroImageOnlySlide;

export const HERO_SLIDES: [HeroSlideConfig, ...HeroSlideConfig[]] = [
  {
    id: 'world-class-diagnostics',
    image: {
      src: 'https://res.cloudinary.com/urzka7oz/image/upload/v1798091844/World-Class_Diagnostics_Lab_Banner.webp',
      alt: 'World-class diagnostics, right where you need it. Explore health packages.',
      objectPosition: 'center',
    },
    actions: [{ label: 'Explore Packages', left: 5, top: 83.5, width: 19 }],
  },
  {
    id: 'doorstep-care',
    image: {
      src: 'https://res.cloudinary.com/urzka7oz/image/upload/v1798091843/Healthcare_at_Your_Doorstep.webp',
      alt: 'Healthcare at your doorstep. Book home collection or view health packages.',
      objectPosition: 'center',
    },
    actions: [
      { label: 'Book Home Collection', left: 4.4, top: 69, width: 21 },
      { label: 'Explore Packages', left: 26.8, top: 69, width: 18 },
    ],
  },
  {
    id: 'pathline-lab',
    image: {
      src: 'https://res.cloudinary.com/urzka7oz/image/upload/v1798091842/Modern_Diagnostic_Lab_in_Action.webp',
      alt: 'Pathline Diagnostic Lab team processing samples in the laboratory.',
      objectPosition: 'center',
    },
  },
  {
    id: 'precision-testing',
    image: {
      src: 'https://res.cloudinary.com/urzka7oz/image/upload/v1798091842/Precision_Testing_Trusted_Results.webp',
      alt: 'Precision testing. Trusted results. Book home collection or explore packages.',
      objectPosition: 'center',
    },
    actions: [
      { label: 'Book Home Collection', left: 4, top: 68, width: 19 },
      { label: 'Explore Packages', left: 24.3, top: 68, width: 16.5 },
    ],
  },
  {
    id: 'advanced-diagnostics',
    image: {
      src: 'https://res.cloudinary.com/urzka7oz/image/upload/v1798091841/Advanced_Diagnostics_for_Accurate_Care.webp',
      alt: 'Advanced diagnostics for accurate care. Book a test or download reports.',
      objectPosition: 'center',
    },
    actions: [
      { label: 'Book a Test', left: 5, top: 65.5, width: 12 },
      { label: 'Download Reports', left: 18, top: 65.5, width: 16 },
    ],
  },
];
