import React from 'react';

export type DiseaseCategoryIconComponent = React.FC<{ className?: string }>;

const svgProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

/** Blood sample tube with meniscus */
const BloodTubeIcon: DiseaseCategoryIconComponent = ({ className = 'h-5 w-5' }) => (
  <svg {...svgProps} className={className} aria-hidden="true">
    <path d="M9 3h6" />
    <path d="M10 3v2l-1 1.5V18a3 3 0 0 0 6 0V6.5L14 5V3" />
    <path d="M9 11.5c1.5.9 4.5-.9 6 0" />
    <circle cx="12" cy="15.5" r="0.8" fill="currentColor" stroke="none" />
  </svg>
);

/** Blood glucose / glycemic drop with diamond marker */
const BloodGlucoseIcon: DiseaseCategoryIconComponent = ({ className = 'h-5 w-5' }) => (
  <svg {...svgProps} className={className} aria-hidden="true">
    <path d="M12 2.8C12 2.8 6 9.6 6 14a6 6 0 0 0 12 0c0-4.4-6-11.2-6-11.2Z" />
    <path d="M12 11v5" />
    <path d="M9.5 13.5h5" />
  </svg>
);

/** Butterfly-shaped anatomical thyroid gland with trachea */
const ThyroidGlandIcon: DiseaseCategoryIconComponent = ({ className = 'h-5 w-5' }) => (
  <svg {...svgProps} className={className} aria-hidden="true">
    <path d="M12 3v18" />
    <path d="M10.5 6.5h3" />
    <path d="M10.5 18.5h3" />
    <path d="M10 9.5C7 8.5 4.5 10.5 4.8 13.8c.2 2.4 2.3 3.7 4.7 2.8 1-.4 1.8-.9 2.5-.9s1.5.5 2.5.9c2.4.9 4.5-.4 4.7-2.8.3-3.3-2.2-5.3-5.2-4.3-.7.2-1.4.8-2 .8s-1.3-.6-2-.8Z" />
  </svg>
);

/** Anatomical bilobed liver silhouette */
const LiverIcon: DiseaseCategoryIconComponent = ({ className = 'h-5 w-5' }) => (
  <svg {...svgProps} className={className} aria-hidden="true">
    <path d="M4.2 14.5C3.5 10 6.8 6.2 12 6c4.8-.2 8.2 2.4 8.2 5.4 0 2.1-1.6 3.5-4.3 3.6-2.4.1-3.8-.7-5.6.8-1.5 1.2-3 2.4-4.7 1.8-1-.3-1.2-1.7-1.4-3.1Z" />
    <path d="M12.2 6.2c-.2 2.6-.7 5.2-2.2 7.8" />
  </svg>
);

/** Paired anatomical kidneys & ureters */
const KidneysIcon: DiseaseCategoryIconComponent = ({ className = 'h-5 w-5' }) => (
  <svg {...svgProps} className={className} aria-hidden="true">
    <path d="M8.8 6C6 6 4 8.4 4 11.5S5.8 17 8.4 17c1.4 0 2.1-1 2.1-2.2 0-.9-.7-1.4-.7-2.3 0-.9.7-1.4.7-2.3C10.5 7.4 9.8 6 8.8 6Z" />
    <path d="M15.2 6c2.8 0 4.8 2.4 4.8 5.5S18.2 17 15.6 17c-1.4 0-2.1-1-2.1-2.2 0-.9.7-1.4.7-2.3 0-.9-.7-1.4-.7-2.3 0-2.8.7-4.2 1.7-4.2Z" />
    <path d="M9.8 14.5v4.5" />
    <path d="M14.2 14.5v4.5" />
  </svg>
);

/** Combined liver and kidney assessment icon */
const CombinedLiverKidneyIcon: DiseaseCategoryIconComponent = ({ className = 'h-5 w-5' }) => (
  <svg {...svgProps} className={className} aria-hidden="true">
    <path d="M3.8 11c-.4-3.3 2.2-6 6.2-6 3.4 0 5.6 1.7 5.6 3.9 0 1.4-1.2 2.4-3.1 2.5-1.7.1-2.7-.4-4 .7-1.2 1-2.5 1.8-3.8 1.2-.7-.3-.8-1.2-.9-2.3Z" />
    <path d="M17.2 11.2c2 0 3.3 1.7 3.3 3.9s-1.3 3.9-3.1 3.9c-.9 0-1.4-.7-1.4-1.6 0-.6.5-1 .5-1.6 0-.6-.5-1-.5-1.6 0-2 .5-3 1.2-3Z" />
    <path d="M16 17.5V20" />
  </svg>
);

/** Heart with integrated ECG pulse wave */
const HeartEcgIcon: DiseaseCategoryIconComponent = ({ className = 'h-5 w-5' }) => (
  <svg {...svgProps} className={className} aria-hidden="true">
    <path d="M12 20.5s-7.5-4.7-7.5-10.3A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.8c0 5.6-7.5 10.3-7.5 10.3Z" />
    <path d="M7.5 11.5h2l1.2-2.2 1.8 4 1.3-1.8h2.4" />
  </svg>
);

/** Urinary system (renal + bladder tract) */
const UrinarySystemIcon: DiseaseCategoryIconComponent = ({ className = 'h-5 w-5' }) => (
  <svg {...svgProps} className={className} aria-hidden="true">
    <path d="M7.5 4.5c-1.8 0-3 1.4-3 3.2S5.7 11 7.3 11c.8 0 1.2-.5 1.2-1.3 0-.5-.4-.9-.4-1.5s.4-1 .4-1.5c0-1.4-.4-2.2-1-2.2Z" />
    <path d="M16.5 4.5c1.8 0 3 1.4 3 3.2S18.3 11 16.7 11c-.8 0-1.2-.5-1.2-1.3 0-.5.4-.9.4-1.5s-.4-1-.4-1.5c0-1.4.4-2.2 1-2.2Z" />
    <path d="M8 10.8c.5 2.5 2 3.8 2 5.2" />
    <path d="M16 10.8c-.5 2.5-2 3.8-2 5.2" />
    <path d="M9.5 16c0 1.9 1.1 3.3 2.5 3.8 1.4-.5 2.5-1.9 2.5-3.8a2.5 2.5 0 0 0-5 0Z" />
    <path d="M12 19.8V21" />
  </svg>
);

/** Reproductive & fertility endocrine axis */
const ReproductiveHealthIcon: DiseaseCategoryIconComponent = ({ className = 'h-5 w-5' }) => (
  <svg {...svgProps} className={className} aria-hidden="true">
    <circle cx="9.5" cy="14" r="4" />
    <path d="M9.5 18v3" />
    <path d="M7.5 20h4" />
    <circle cx="15" cy="9.5" r="3.5" />
    <path d="M17.5 7l2.5-2.5" />
    <path d="M17 4.5h3v3" />
  </svg>
);

/** Microorganism / pathogen assay icon */
const MicroorganismIcon: DiseaseCategoryIconComponent = ({ className = 'h-5 w-5' }) => (
  <svg {...svgProps} className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="5" />
    <circle cx="10.5" cy="11" r="1" fill="currentColor" stroke="none" />
    <circle cx="13.8" cy="13.2" r="0.8" fill="currentColor" stroke="none" />
    <path d="M12 3v4" />
    <path d="M12 17v4" />
    <path d="M3 12h4" />
    <path d="M17 12h4" />
    <path d="m5.6 5.6 2.8 2.8" />
    <path d="m15.6 15.6 2.8 2.8" />
    <path d="m18.4 5.6-2.8 2.8" />
    <path d="m8.4 15.6-2.8 2.8" />
  </svg>
);

/** Immune system response shield */
const ImmuneShieldIcon: DiseaseCategoryIconComponent = ({ className = 'h-5 w-5' }) => (
  <svg {...svgProps} className={className} aria-hidden="true">
    <path d="M12 3 4.8 6.2v5.4c0 4.6 3.1 8.2 7.2 9.4 4.1-1.2 7.2-4.8 7.2-9.4V6.2L12 3Z" />
    <path d="M12 8.5v5.5" />
    <path d="M9.2 11.2h5.6" />
  </svg>
);

/** Bone health & mineral density */
const BoneHealthIcon: DiseaseCategoryIconComponent = ({ className = 'h-5 w-5' }) => (
  <svg {...svgProps} className={className} aria-hidden="true">
    <path d="M16.5 4.2a2.2 2.2 0 0 1 3.3 2.9 2.2 2.2 0 0 1-2.5 3.4l-6.8 6.8a2.2 2.2 0 0 1-3.4 2.5 2.2 2.2 0 0 1-2.9-3.3 2.2 2.2 0 0 1 2.5-3.4l6.8-6.8a2.2 2.2 0 0 1 3-2.1Z" />
  </svg>
);

/** Allergy & IgE hypersensitivity response */
const AllergyResponseIcon: DiseaseCategoryIconComponent = ({ className = 'h-5 w-5' }) => (
  <svg {...svgProps} className={className} aria-hidden="true">
    <path d="M12 3.5 5 6.8v4.8c0 4.2 3 7.6 7 8.9 4-1.3 7-4.7 7-8.9V6.8L12 3.5Z" />
    <circle cx="12" cy="11.5" r="2.2" />
    <path d="M12 7.6V9.3" />
    <path d="M12 13.7v1.7" />
    <path d="M8.5 11.5h1.3" />
    <path d="M14.2 11.5h1.3" />
  </svg>
);

/** Blood group & Rh compatibility drops */
const BloodGroupTypingIcon: DiseaseCategoryIconComponent = ({ className = 'h-5 w-5' }) => (
  <svg {...svgProps} className={className} aria-hidden="true">
    <path d="M9.5 4.2S5 9.6 5 13a4.5 4.5 0 0 0 9 0c0-3.4-4.5-8.8-4.5-8.8Z" />
    <path d="M16.5 9.5S14 12.6 14 14.6a2.5 2.5 0 0 0 5 0c0-2-2.5-5.1-2.5-5.1Z" />
    <path d="M9.5 11.2v3.6" />
    <path d="M7.7 13h3.6" />
  </svg>
);

/** Adrenal gland & endocrine hormone balance */
const AdrenalHormoneIcon: DiseaseCategoryIconComponent = ({ className = 'h-5 w-5' }) => (
  <svg {...svgProps} className={className} aria-hidden="true">
    <path d="M12 5C9.5 5 7.5 6.8 7.5 9c0 .8.3 1.4.8 1.9 2.2-.8 5.2-.8 7.4 0 .5-.5.8-1.1.8-1.9 0-2.2-2-4-4.5-4Z" />
    <path d="M8.2 11.2c-.8 1-1.2 2.4-1 3.8.3 2.5 2.1 4.2 4.8 4.2s4.5-1.7 4.8-4.2c.2-1.4-.2-2.8-1-3.8" />
    <path d="M9.5 14.8h1.4l1.1-2 1 3.4 1.1-1.4h1.4" />
  </svg>
);

const DISEASE_CATEGORY_ICON_MAP: Record<string, DiseaseCategoryIconComponent> = {
  'blood-disorders': BloodTubeIcon,
  'blood-disorders-anemia': BloodTubeIcon,
  'diabetes-care': BloodGlucoseIcon,
  'diabetes-blood-sugar-disorders': BloodGlucoseIcon,
  'thyroid-care': ThyroidGlandIcon,
  'thyroid-disorders': ThyroidGlandIcon,
  'liver-care': LiverIcon,
  'liver-diseases': LiverIcon,
  'kidney-care': KidneysIcon,
  'kidney-renal-disorders': KidneysIcon,
  'liver-kidney': CombinedLiverKidneyIcon,
  'combined-liver-kidney-assessment': CombinedLiverKidneyIcon,
  'heart-lipid': HeartEcgIcon,
  'cholesterol-cardiovascular-risk-disorders': HeartEcgIcon,
  'urinary-care': UrinarySystemIcon,
  'urinary-tract-kidney-infections': UrinarySystemIcon,
  'fertility-hormones': ReproductiveHealthIcon,
  'fertility-reproductive-hormonal-disorders': ReproductiveHealthIcon,
  'infectious-screening': MicroorganismIcon,
  'infectious-communicable-diseases': MicroorganismIcon,
  'autoimmune-care': ImmuneShieldIcon,
  'inflammatory-autoimmune-diseases': ImmuneShieldIcon,
  'vitamin-bone': BoneHealthIcon,
  'vitamin-deficiency-bone-health': BoneHealthIcon,
  'allergy-immunity': AllergyResponseIcon,
  'allergy-immunological-disorders': AllergyResponseIcon,
  'blood-grouping': BloodGroupTypingIcon,
  'blood-group-transfusion-testing': BloodGroupTypingIcon,
  'adrenal-hormones': AdrenalHormoneIcon,
  'adrenal-hormonal-disorders': AdrenalHormoneIcon,
};

export function getDiseaseCategoryIcon(
  key?: string,
  slug?: string,
): DiseaseCategoryIconComponent {
  if (key && DISEASE_CATEGORY_ICON_MAP[key]) return DISEASE_CATEGORY_ICON_MAP[key]!;
  if (slug && DISEASE_CATEGORY_ICON_MAP[slug]) return DISEASE_CATEGORY_ICON_MAP[slug]!;
  return HeartEcgIcon;
}
