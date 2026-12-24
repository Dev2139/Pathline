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
  // Coordinates follow the printed buttons on the original 16:9 artwork.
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
    id: 'advanced-diagnostics',
    image: {
      src: 'https://res.cloudinary.com/urzka7oz/image/upload/v1798089703/WhatsApp_Image_2026-12-23_at_11.06.13_PM_5.webp',
      alt: 'Advanced diagnostics for accurate care. Book a test or download reports.',
      objectPosition: 'center',
    },
    actions: [
      { label: 'Book a Test', left: 5, top: 68, width: 12 },
      { label: 'Download Reports', left: 18, top: 68, width: 16 },
    ],
  },
  {
    id: 'world-class-diagnostics',
    image: {
      src: 'https://res.cloudinary.com/urzka7oz/image/upload/v1798089700/WhatsApp_Image_2026-12-23_at_11.12.55_PM.webp',
      alt: 'World-class diagnostics, right where you need it. Explore health packages.',
      objectPosition: 'center',
    },
    actions: [{ label: 'Explore Packages', left: 5, top: 79, width: 19 }],
  },
  {
    id: 'pathline-lab',
    image: {
      src: 'https://res.cloudinary.com/urzka7oz/image/upload/v1798089699/WhatsApp_Image_2026-12-23_at_11.06.13_PM_2.webp',
      alt: 'Pathline Diagnostic Lab team processing samples in the laboratory.',
      objectPosition: 'center',
    },
  },
  {
    id: 'doorstep-care',
    image: {
      src: 'https://res.cloudinary.com/urzka7oz/image/upload/v1798089699/WhatsApp_Image_2026-12-23_at_11.06.13_PM_3.webp',
      alt: 'Healthcare at your doorstep. Book home collection or view health packages.',
      objectPosition: 'center',
    },
    actions: [
      { label: 'Book Home Collection', left: 5, top: 69, width: 20 },
      { label: 'Explore Packages', left: 26, top: 69, width: 17 },
    ],
  },
  {
    id: 'precision-testing',
    image: {
      src: 'https://res.cloudinary.com/urzka7oz/image/upload/v1798089699/WhatsApp_Image_2026-12-23_at_11.06.13_PM_4.webp',
      alt: 'Precision testing. Trusted results. Book home collection or explore packages.',
      objectPosition: 'center',
    },
    actions: [
      { label: 'Book Home Collection', left: 5, top: 68, width: 18 },
      { label: 'Explore Packages', left: 24, top: 68, width: 16 },
    ],
  },
];
