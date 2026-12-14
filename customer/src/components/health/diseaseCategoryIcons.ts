import {
  Activity,
  Baby,
  Bone,
  Droplets,
  Flame,
  FlaskConical,
  Gauge,
  HeartPulse,
  Layers,
  Microscope,
  ShieldAlert,
  ShieldPlus,
  Sparkles,
  Stethoscope,
  TestTube,
  type LucideIcon,
} from 'lucide-react';

const DISEASE_CATEGORY_ICON_MAP: Record<string, LucideIcon> = {
  'blood-disorders': Droplets,
  'blood-disorders-anemia': Droplets,
  'diabetes-care': Activity,
  'diabetes-blood-sugar-disorders': Activity,
  'thyroid-care': Sparkles,
  'thyroid-disorders': Sparkles,
  'liver-care': Stethoscope,
  'liver-diseases': Stethoscope,
  'kidney-care': ShieldPlus,
  'kidney-renal-disorders': ShieldPlus,
  'liver-kidney': Layers,
  'combined-liver-kidney-assessment': Layers,
  'heart-lipid': HeartPulse,
  'cholesterol-cardiovascular-risk-disorders': HeartPulse,
  'urinary-care': FlaskConical,
  'urinary-tract-kidney-infections': FlaskConical,
  'fertility-hormones': Baby,
  'fertility-reproductive-hormonal-disorders': Baby,
  'infectious-screening': Microscope,
  'infectious-communicable-diseases': Microscope,
  'autoimmune-care': Flame,
  'inflammatory-autoimmune-diseases': Flame,
  'vitamin-bone': Bone,
  'vitamin-deficiency-bone-health': Bone,
  'allergy-immunity': ShieldAlert,
  'allergy-immunological-disorders': ShieldAlert,
  'blood-grouping': TestTube,
  'blood-group-transfusion-testing': TestTube,
  'adrenal-hormones': Gauge,
  'adrenal-hormonal-disorders': Gauge,
};

export function getDiseaseCategoryIcon(key?: string, slug?: string): LucideIcon {
  if (key && DISEASE_CATEGORY_ICON_MAP[key]) return DISEASE_CATEGORY_ICON_MAP[key]!;
  if (slug && DISEASE_CATEGORY_ICON_MAP[slug]) return DISEASE_CATEGORY_ICON_MAP[slug]!;
  return Activity;
}
