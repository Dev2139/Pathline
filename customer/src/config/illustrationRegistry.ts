import heroHomeImg from '../assets/images/hero-home-collection.webp';
import wellnessPhotoImg from '../assets/images/health-package-wellness.webp';
import partnerLabPhotoImg from '../assets/images/partner-lab-modern.webp';
import journeyStepTrackImg from '../assets/images/journey-step-track.webp';
import journeyStepHandoverImg from '../assets/images/journey-step-handover.webp';
import journeyStepReportImg from '../assets/images/journey-step-report.webp';
import packageShieldImg from '../assets/illustrations/packages/package-shield.webp';
import organHeartImg from '../assets/illustrations/organs/organ-heart.webp';
import organLiverImg from '../assets/illustrations/organs/organ-liver.webp';
import organKidneyImg from '../assets/illustrations/organs/organ-kidney.webp';
import organThyroidImg from '../assets/illustrations/organs/organ-thyroid.webp';
import concernDiabetesImg from '../assets/illustrations/health-concerns/concern-diabetes.webp';
import concernThyroidImg from '../assets/illustrations/health-concerns/concern-thyroid.webp';
import concernVitaminsImg from '../assets/illustrations/health-concerns/concern-vitamins.webp';
import concernFeverImg from '../assets/illustrations/health-concerns/concern-fever.webp';
const LIFESTAGE_ADULTS_CDN =
  'https://res.cloudinary.com/urzka7oz/image/upload/v1797405572/WhatsApp_Image_2026-12-13_at_5.19.13_PM_3.webp';
const LIFESTAGE_MENS_CDN =
  'https://res.cloudinary.com/urzka7oz/image/upload/v1797405572/WhatsApp_Image_2026-12-13_at_5.19.12_PM.webp';
const LIFESTAGE_SENIORS_CDN =
  'https://res.cloudinary.com/urzka7oz/image/upload/v1797405572/WhatsApp_Image_2026-12-13_at_5.19.13_PM_2.webp';
const LIFESTAGE_KIDS_CDN =
  'https://res.cloudinary.com/urzka7oz/image/upload/v1797405573/WhatsApp_Image_2026-12-13_at_5.19.13_PM_1.webp';
const LIFESTAGE_WOMENS_CDN =
  'https://res.cloudinary.com/urzka7oz/image/upload/v1797405573/WhatsApp_Image_2026-12-13_at_5.19.13_PM_4.webp';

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
  adults: LIFESTAGE_ADULTS_CDN,
  'active-adults': LIFESTAGE_ADULTS_CDN,
  'lifestage-wellness': LIFESTAGE_ADULTS_CDN,
  'full-body-checkup': LIFESTAGE_ADULTS_CDN,
  women: LIFESTAGE_WOMENS_CDN,
  womens: LIFESTAGE_WOMENS_CDN,
  'womens-health': LIFESTAGE_WOMENS_CDN,
  men: LIFESTAGE_MENS_CDN,
  mens: LIFESTAGE_MENS_CDN,
  'mens-health': LIFESTAGE_MENS_CDN,
  seniors: LIFESTAGE_SENIORS_CDN,
  'senior-citizens': LIFESTAGE_SENIORS_CDN,
  kids: LIFESTAGE_KIDS_CDN,
  'kids-health': LIFESTAGE_KIDS_CDN,
  children: LIFESTAGE_KIDS_CDN,
  'child-health': LIFESTAGE_KIDS_CDN,
  pediatric: LIFESTAGE_KIDS_CDN,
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
  customerSupport: LIFESTAGE_WOMENS_CDN,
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
