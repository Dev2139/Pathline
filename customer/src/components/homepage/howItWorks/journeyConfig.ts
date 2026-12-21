import { bookingJourneyImages } from '../../../config/illustrationRegistry';

export type JourneyIconKey = 'book' | 'collect' | 'test' | 'report';

export interface JourneyStepConfig {
  id: string;
  stepNumber: string;
  label: string;
  title: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
  featureLabel: string;
  iconKey: JourneyIconKey;
  displayOrder: number;
}

export const PATHLINE_JOURNEY_STEPS: readonly JourneyStepConfig[] = [
  {
    id: 'book-a-test',
    stepNumber: '01',
    label: 'BOOK',
    title: 'Book a Test',
    description:
      'Choose your diagnostic tests or packages and compare available partner laboratories.',
    imageSrc: bookingJourneyImages.stepBookTest,
    imageAlt: 'Family reviewing and booking preventive diagnostic health packages online',
    featureLabel: 'Fast digital booking',
    iconKey: 'book',
    displayOrder: 1,
  },
  {
    id: 'home-sample-collection',
    stepNumber: '02',
    label: 'COLLECT',
    title: 'Home Sample Collection',
    description:
      'A qualified collection professional visits your address during your chosen time slot.',
    imageSrc: bookingJourneyImages.stepSampleCollection,
    imageAlt: 'Verified phlebotomist preparing sterile blood sample collection at patient home',
    featureLabel: 'Verified home visit',
    iconKey: 'collect',
    displayOrder: 2,
  },
  {
    id: 'laboratory-testing',
    stepNumber: '03',
    label: 'TEST',
    title: 'Laboratory Testing',
    description:
      'Partner laboratory personnel process and analyse your samples on calibrated diagnostic systems.',
    imageSrc: bookingJourneyImages.stepLabTesting,
    imageAlt: 'Laboratory technologist processing barcoded blood samples on automated analyzer',
    featureLabel: 'Laboratory quality processing',
    iconKey: 'test',
    displayOrder: 3,
  },
  {
    id: 'receive-digital-reports',
    stepNumber: '04',
    label: 'REPORT',
    title: 'Receive Digital Reports',
    description:
      'Access clinically verified diagnostic reports securely inside your Pathline account.',
    imageSrc: bookingJourneyImages.stepDigitalReport,
    imageAlt: 'Patient viewing verified digital medical lab report summary on smartphone',
    featureLabel: 'Clinically verified PDF',
    iconKey: 'report',
    displayOrder: 4,
  },
];
