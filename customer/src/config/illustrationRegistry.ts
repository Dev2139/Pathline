import heroHomeImg from '../assets/images/hero-home-collection.jpg';
import wellnessPhotoImg from '../assets/images/health-package-wellness.jpg';
import partnerLabPhotoImg from '../assets/images/partner-lab-modern.jpg';
import journeyStepTrackImg from '../assets/images/journey-step-track.jpg';
import journeyStepHandoverImg from '../assets/images/journey-step-handover.jpg';
import journeyStepReportImg from '../assets/images/journey-step-report.jpg';
import packageShieldImg from '../assets/illustrations/packages/package-shield.jpg';
import organHeartImg from '../assets/illustrations/organs/organ-heart.jpg';
import organLiverImg from '../assets/illustrations/organs/organ-liver.jpg';
import organKidneyImg from '../assets/illustrations/organs/organ-kidney.jpg';
import organThyroidImg from '../assets/illustrations/organs/organ-thyroid.jpg';
import concernDiabetesImg from '../assets/illustrations/health-concerns/concern-diabetes.jpg';
import concernThyroidImg from '../assets/illustrations/health-concerns/concern-thyroid.jpg';
import concernVitaminsImg from '../assets/illustrations/health-concerns/concern-vitamins.jpg';
import concernFeverImg from '../assets/illustrations/health-concerns/concern-fever.jpg';
import lifestageWellnessImg from '../assets/illustrations/life-stages/lifestage-wellness.jpg';
import lifestageWomenImg from '../assets/illustrations/life-stages/lifestage-women.jpg';
import lifestageMenImg from '../assets/illustrations/life-stages/lifestage-men.jpg';
import lifestageSeniorsImg from '../assets/illustrations/life-stages/lifestage-seniors.jpg';

export const organImages: Record<string, string> = {
  heart: organHeartImg,
  'organ-heart': organHeartImg,
  'heart-health': organHeartImg,
  liver: organLiverImg,
  'liver-health': organLiverImg,
  kidney: organKidneyImg,
  'kidney-health': organKidneyImg,
  'thyroid-organ': organThyroidImg,
};

export const lifeStageImages: Record<string, string> = {
  adults: lifestageWellnessImg,
  'lifestage-wellness': lifestageWellnessImg,
  'full-body-checkup': lifestageWellnessImg,
  women: lifestageWomenImg,
  'womens-health': lifestageWomenImg,
  men: lifestageMenImg,
  'mens-health': lifestageMenImg,
  seniors: lifestageSeniorsImg,
  'senior-citizens': lifestageSeniorsImg,
};

export const healthConcernImages: Record<string, string> = {
  diabetes: concernDiabetesImg,
  'concern-diabetes': concernDiabetesImg,
  thyroid: concernThyroidImg,
  vitamins: concernVitaminsImg,
  'vitamin-deficiency': concernVitaminsImg,
  fever: concernFeverImg,
  'fever-infection': concernFeverImg,
  allergy: packageShieldImg,
};

export const packageImages: Record<string, string> = {
  'package-shield': packageShieldImg,
  wellness: wellnessPhotoImg,
};

export const quickServiceImages = {
  prescription: concernThyroidImg,
  compare: partnerLabPhotoImg,
  track: heroHomeImg,
  reports: packageShieldImg,
} as const;

export const bookingJourneyImages = {
  stepBookTest: wellnessPhotoImg,
  stepTrackCollection: journeyStepTrackImg,
  stepSampleCollection: heroHomeImg,
  stepLabDelivery: journeyStepHandoverImg,
  stepLabTesting: partnerLabPhotoImg,
  stepDigitalReport: journeyStepReportImg,
} as const;

export const partnerImages = {
  laboratoryPartner: partnerLabPhotoImg,
  collectionPartner: heroHomeImg,
} as const;

export const supportImages = {
  prescriptionUpload: concernThyroidImg,
  customerSupport: lifestageWomenImg,
} as const;

export const heroImages = {
  homeCollection: heroHomeImg,
  preventivePackages: wellnessPhotoImg,
  labComparison: partnerLabPhotoImg,
} as const;

export const ALL_ILLUSTRATIONS_BY_KEY: Record<string, string> = {
  ...organImages,
  ...lifeStageImages,
  ...healthConcernImages,
  ...packageImages,
};
