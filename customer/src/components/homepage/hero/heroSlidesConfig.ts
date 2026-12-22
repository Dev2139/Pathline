import {
  Activity,
  BarChart3,
  Clock,
  Droplets,
  FlaskConical,
  HeartPulse,
  Home,
  ShieldCheck,
  TestTube,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import homeCollectionImg from '../../../assets/images/hero-home-collection.jpg';
import wellnessImg from '../../../assets/images/health-package-wellness.jpg';

export type HeroLayoutVariant =
  | 'preventive-checklist'
  | 'monitoring'
  | 'progress-icons'
  | 'diagnostic-excellence';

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
  id: string;
  image: HeroSlideImageConfig;
}

export type HeroSlideConfig = HeroContentSlide | HeroImageOnlySlide;

export const HERO_SLIDES: [HeroSlideConfig, ...HeroSlideConfig[]] = [
  {
    id: 'preventive-screening',
    layoutVariant: 'preventive-checklist',
    headingLines: ['Test, Don’t Guess', 'Your Health'],
    highlightedText: 'Your Health',
    description:
      'Get accurate, reliable, and timely diagnostic tests for a healthier, more informed you.',
    image: {
      src: 'https://res.cloudinary.com/urzka7oz/image/upload/f_auto,q_auto,w_1600,c_limit/v1797924504/WhatsApp_Image_2026-12-21_at_6.48.36_PM_2.webp',
      alt: 'Laboratory technician operating diagnostic analyzer with blood sample tubes',
      objectPosition: '50% 22%',
    },
    checklistTests: [
      'HbA1c (Diabetes)',
      'Glucose Fasting',
      'PP (Post Prandial)',
      'Vitamin D 25 Hydroxy',
      'Vitamin B12 (Cyanocobalamin)',
      'Uric Acid',
    ],
    features: [
      { label: 'Doorstep Sample Pickup', icon: Home },
      { label: 'NABL-Aligned Lab Process', icon: ShieldCheck },
      { label: 'Reports in 12 Hours', icon: Clock },
    ],
  },
  {
    id: 'health-monitoring',
    layoutVariant: 'monitoring',
    headingLines: ['Monitor Your Health', 'Journey with Confidence'],
    highlightedText: 'Confidence',
    description:
      'Track key health markers, spot trends, and make informed decisions for a healthier tomorrow.',
    image: {
      src: 'https://res.cloudinary.com/urzka7oz/image/upload/f_auto,q_auto,w_1600,c_limit/v1797924506/WhatsApp_Image_2026-12-21_at_6.48.35_PM.webp',
      alt: 'Laboratory technicians working together with diagnostic equipment and microscopes',
      objectPosition: '50% 25%',
    },
    features: [
      { label: 'Compare Reports', icon: BarChart3 },
      { label: 'Track Health Trends', icon: Activity },
      { label: 'Make Informed Decisions', icon: ShieldCheck },
    ],
    testInfo: 'HbA1c · Ferritin · Iron Studies · ESR · CRP · Digital Reports',
  },
  {
    id: 'home-collection-photo',
    image: {
      src: homeCollectionImg,
      alt: 'Phlebotomist preparing a home sample collection for a patient',
      objectPosition: '50% 35%',
    },
  },
  {
    id: 'health-progress',
    layoutVariant: 'progress-icons',
    headingLines: ['Track Your Health', 'Progress Over Time'],
    highlightedText: 'Progress Over Time',
    description:
      'Monitor key health parameters, spot trends, and make informed decisions with reliable lab reports.',
    image: {
      src: 'https://res.cloudinary.com/urzka7oz/image/upload/f_auto,q_auto,w_1600,c_limit/v1797924505/WhatsApp_Image_2026-12-21_at_6.48.37_PM_1.webp',
      alt: 'Female laboratory technician examining a clinical sample through a microscope',
      objectPosition: '50% 20%',
    },
    features: [
      { label: 'Compare Reports', icon: ShieldCheck },
      { label: 'View Health Trends', icon: ShieldCheck },
      { label: 'Informed Decisions', icon: ShieldCheck },
    ],
    testCategories: [
      { label: 'HbA1c', icon: Droplets },
      { label: 'Ferritin', icon: Activity },
      { label: 'Iron Studies', icon: FlaskConical },
      { label: 'ESR', icon: TestTube },
      { label: 'CRP', icon: HeartPulse },
    ],
  },
  {
    id: 'diagnostic-excellence',
    layoutVariant: 'diagnostic-excellence',
    headingLines: ['Accurate Tests.', 'Clear Answers.', 'Better Health.'],
    highlightedText: 'Better Health.',
    description:
      'Advanced diagnostics, reliable reports, and expert health insights—all in one place.',
    image: {
      src: 'https://res.cloudinary.com/urzka7oz/image/upload/f_auto,q_auto,w_1600,c_limit/v1797924504/WhatsApp_Image_2026-12-21_at_6.48.35_PM_2.webp',
      alt: 'Wide diagnostic laboratory view with technicians operating clinical stations',
      objectPosition: '50% 28%',
    },
    features: [
      { label: 'Wide Range of Tests', icon: FlaskConical },
      { label: 'Health Trend Insights', icon: TrendingUp },
      { label: 'Trusted & Accurate Results', icon: ShieldCheck },
    ],
    testInfo: 'HbA1c · Ferritin · Iron Studies · ESR · CRP · Digital Reports',
  },
  {
    id: 'wellness-photo',
    image: {
      src: wellnessImg,
      alt: 'Couple enjoying a healthy morning at home',
      objectPosition: '50% 40%',
    },
  },
];
