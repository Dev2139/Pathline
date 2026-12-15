import { bookingJourneyImages } from '../../../config/illustrationRegistry';

export type JourneyIconKey = 'book' | 'track' | 'collect' | 'handover' | 'test' | 'report';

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
    id: 'track-your-collection',
    stepNumber: '02',
    label: 'TRACK',
    title: 'Track Your Collection',
    description:
      'Follow your booking confirmation and live collection partner updates from dispatch to doorstep.',
    imageSrc: bookingJourneyImages.stepTrackCollection,
    imageAlt: 'Customer viewing live collection partner status and arrival updates on mobile',
    featureLabel: 'Live tracker',
    iconKey: 'track',
    displayOrder: 2,
  },
  {
    id: 'home-sample-collection',
    stepNumber: '03',
    label: 'COLLECT',
    title: 'Home Sample Collection',
    description:
      'A qualified collection professional visits your address during your chosen time slot.',
    imageSrc: bookingJourneyImages.stepSampleCollection,
    imageAlt: 'Verified phlebotomist preparing sterile blood sample collection at patient home',
    featureLabel: 'Verified home visit',
    iconKey: 'collect',
    displayOrder: 3,
  },
  {
    id: 'deliver-sample-to-lab',
    stepNumber: '04',
    label: 'HANDOVER',
    title: 'Deliver Sample to Lab',
    description:
      'Your sealed, barcoded sample container is transported safely to the selected laboratory.',
    imageSrc: bookingJourneyImages.stepLabDelivery,
    imageAlt: 'Collection specialist placing barcoded sample tubes into an insulated transport carrier',
    featureLabel: 'Safe sample transportation',
    iconKey: 'handover',
    displayOrder: 4,
  },
  {
    id: 'laboratory-testing',
    stepNumber: '05',
    label: 'TEST',
    title: 'Laboratory Testing',
    description:
      'Partner laboratory personnel process and analyse your samples on calibrated diagnostic systems.',
    imageSrc: bookingJourneyImages.stepLabTesting,
    imageAlt: 'Laboratory technologist processing barcoded blood samples on automated analyzer',
    featureLabel: 'Laboratory quality processing',
    iconKey: 'test',
    displayOrder: 5,
  },
  {
    id: 'receive-digital-reports',
    stepNumber: '06',
    label: 'REPORT',
    title: 'Receive Digital Reports',
    description:
      'Access clinically verified diagnostic reports securely inside your Pathline account.',
    imageSrc: bookingJourneyImages.stepDigitalReport,
    imageAlt: 'Patient viewing verified digital medical lab report summary on smartphone',
    featureLabel: 'Clinically verified PDF',
    iconKey: 'report',
    displayOrder: 6,
  },
];
