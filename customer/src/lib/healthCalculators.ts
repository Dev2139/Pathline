export type CalculatorSlug =
  | 'heart-age'
  | 'lab-test-range'
  | 'pollution-impact'
  | 'bmi'
  | 'prediabetes-risk'
  | 'vitamin-d'
  | 'fever-symptoms';

export interface CalculatorMeta {
  slug: CalculatorSlug;
  title: string;
  shortTitle: string;
  description: string;
  cardBg: string;
  borderColor: string;
  iconBg: string;
  iconColor: string;
  accentText: string;
  formulaVersion: string;
  methodology: string;
  limitations: string[];
  references: { label: string; detail: string }[];
  relatedTestKeywords: string[];
  faqs: { q: string; a: string }[];
}

export const HEALTH_CALCULATORS: CalculatorMeta[] = [
  {
    slug: 'heart-age',
    title: 'Heart Age Calculator',
    shortTitle: 'Heart Age',
    description: 'Estimate cardiovascular risk factors and compare your heart profile with your age.',
    cardBg: 'from-[#FFF1F2] via-[#FFE4E6] to-[#FFF5F5]',
    borderColor: 'border-[#FECDD3]',
    iconBg: 'bg-[#FFE4E6]',
    iconColor: 'text-[#BE123C]',
    accentText: 'text-[#9F1239]',
    formulaVersion: '1.0-framingham-edu',
    methodology:
      'Uses an educational risk-point adaptation inspired by the Framingham Heart Study sex-specific cardiovascular risk model (ages 30–74).',
    limitations: [
      'Original Framingham cohorts were predominantly North American; absolute risk may differ in Indian populations.',
      'This educational estimate cannot replace a physician-ordered cardiovascular evaluation.',
      'Requires adult age between 30 and 74 years with complete blood pressure and cholesterol values.',
    ],
    references: [
      { label: 'D’Agostino et al. (2008)', detail: 'General Cardiovascular Risk Profile, Circulation 117(6):743–753.' },
    ],
    relatedTestKeywords: ['lipid', 'cholesterol', 'glucose', 'hba1c'],
    faqs: [
      {
        q: 'What is Heart Age?',
        a: 'Heart age is a communication metric comparing your modifiable cardiovascular risk factors against the average risk of someone of a given chronological age.',
      },
      {
        q: 'Which blood tests help assess cardiovascular risk?',
        a: 'A Lipid Profile and Fasting Blood Glucose or HbA1c are commonly reviewed by doctors alongside blood pressure and family history.',
      },
    ],
  },
  {
    slug: 'lab-test-range',
    title: 'Lab Test Range Checker',
    shortTitle: 'Lab Test Range',
    description: 'Compare your measured test value against standard adult reference intervals.',
    cardBg: 'from-[#F5F3FF] via-[#EDE9FE] to-[#FAF5FF]',
    borderColor: 'border-[#DDD6FE]',
    iconBg: 'bg-[#EDE9FE]',
    iconColor: 'text-[#6D28D9]',
    accentText: 'text-[#5B21B6]',
    formulaVersion: '1.0-ref-interval',
    methodology:
      'Prioritizes the exact reference range printed on your reporting laboratory report. When not provided, shows general educational adult intervals matched by test and unit.',
    limitations: [
      'Reference intervals vary by laboratory analyzer, assay method, age, sex, and pregnancy status.',
      'A value within the reference range does not guarantee the absence of disease.',
      'Never self-diagnose or adjust medications from a single isolated lab value.',
    ],
    references: [
      { label: 'CLSI EP28-A3c', detail: 'Defining, Establishing, and Verifying Reference Intervals in the Clinical Laboratory.' },
    ],
    relatedTestKeywords: ['cbc', 'hemoglobin', 'tsh', 'hba1c', 'vitamin d', 'lipid'],
    faqs: [
      {
        q: 'Why should I enter my lab’s own reference range?',
        a: 'Different instruments and reagents produce slightly different normal bounds, so the reporting lab’s own interval is always the most accurate.',
      },
    ],
  },
  {
    slug: 'pollution-impact',
    title: 'Pollution Impact Guide',
    shortTitle: 'Pollution Impact',
    description: 'Understand air quality exposure using official Indian AQI categories.',
    cardBg: 'from-[#ECFEFF] via-[#CFFAFE] to-[#F0FDFA]',
    borderColor: 'border-[#A5F3FC]',
    iconBg: 'bg-[#CFFAFE]',
    iconColor: 'text-[#0E7490]',
    accentText: 'text-[#155E75]',
    formulaVersion: '1.0-cpcb-naqi',
    methodology:
      'Classifies manually entered AQI values using the Central Pollution Control Board (CPCB) India National Air Quality Index (NAQI) 6-band scale.',
    limitations: [
      'No live external AQI API key is currently connected; enter the latest AQI from your city’s official CPCB/SAFAR bulletin.',
      'Does not calculate an invented lung-damage score or diagnose respiratory disease.',
    ],
    references: [
      { label: 'CPCB India NAQI', detail: 'National Air Quality Index 6-category exposure advisory.' },
    ],
    relatedTestKeywords: ['cbc', 'ige', 'allergy'],
    faqs: [
      {
        q: 'Where can I check my city’s official AQI?',
        a: 'You can check the CPCB Sameer portal or SAFAR India bulletin and enter that value here for exposure guidance.',
      },
    ],
  },
  {
    slug: 'bmi',
    title: 'BMI Calculator',
    shortTitle: 'BMI',
    description: 'Check your Body Mass Index with WHO & Indian (South Asian) guidelines.',
    cardBg: 'from-[#EFF6FF] via-[#DBEAFE] to-[#F0F9FF]',
    borderColor: 'border-[#BFDBFE]',
    iconBg: 'bg-[#DBEAFE]',
    iconColor: 'text-[#1D4ED8]',
    accentText: 'text-[#1E40AF]',
    formulaVersion: '1.0-who-icmr',
    methodology:
      'Calculates BMI = weight (kg) / height (m)² after automatic unit conversion. Displays both WHO International and Indian/South Asian adult cut-offs clearly labeled.',
    limitations: [
      'Adult BMI thresholds apply only to non-pregnant adults aged 18 years and older.',
      'BMI does not distinguish between muscle mass and fat mass or measure visceral fat distribution.',
    ],
    references: [
      { label: 'WHO Global BMI Classification', detail: 'Underweight <18.5, Normal 18.5–24.9, Overweight 25–29.9, Obese ≥30.' },
      { label: 'Indian Consensus (Misra et al., 2009)', detail: 'Normal 18.5–22.9, Overweight 23.0–24.9, Obese ≥25.0 for Asian Indians.' },
    ],
    relatedTestKeywords: ['lipid', 'hba1c', 'thyroid', 'tsh'],
    faqs: [
      {
        q: 'Why are Indian BMI cut-offs lower than WHO cut-offs?',
        a: 'South Asian adults tend to develop cardiometabolic risks at lower BMI thresholds compared to European populations.',
      },
    ],
  },
  {
    slug: 'prediabetes-risk',
    title: 'Prediabetes Risk Calculator',
    shortTitle: 'Prediabetes Risk',
    description: 'Screen your diabetes risk factors using the validated Indian Diabetes Risk Score.',
    cardBg: 'from-[#ECFDF5] via-[#D1FAE5] to-[#F0FDF4]',
    borderColor: 'border-[#A7F3D0]',
    iconBg: 'bg-[#D1FAE5]',
    iconColor: 'text-[#047857]',
    accentText: 'text-[#065F46]',
    formulaVersion: '1.0-idrs-mohan',
    methodology:
      'Implements the validated Indian Diabetes Risk Score (IDRS) using Age, Waist Circumference, Physical Activity, and Family History of Diabetes (total score 0–100).',
    limitations: [
      'IDRS is a screening questionnaire, not a diagnostic test for diabetes or prediabetes.',
      'Diagnosis requires laboratory testing (Fasting Plasma Glucose, HbA1c, or OGTT) reviewed by a doctor.',
    ],
    references: [
      { label: 'Mohan et al. (2005)', detail: 'A simplified Indian Diabetes Risk Score for screening for undiagnosed diabetic subjects, JAPI 53:759–763.' },
    ],
    relatedTestKeywords: ['hba1c', 'glucose', 'diabetes'],
    faqs: [
      {
        q: 'What does a High Risk IDRS score (≥60) mean?',
        a: 'It indicates a higher likelihood of undiagnosed diabetes or prediabetes and suggests discussing Fasting Blood Glucose or HbA1c testing with a doctor.',
      },
    ],
  },
  {
    slug: 'vitamin-d',
    title: 'Vitamin D Risk Assessment',
    shortTitle: 'Vitamin D Risk',
    description: 'Identify common lifestyle risk factors associated with low Vitamin D levels.',
    cardBg: 'from-[#FFF7ED] via-[#FFEDD5] to-[#FFFBEB]',
    borderColor: 'border-[#FED7AA]',
    iconBg: 'bg-[#FFEDD5]',
    iconColor: 'text-[#C2410C]',
    accentText: 'text-[#9A3412]',
    formulaVersion: '1.0-edu-checklist',
    methodology:
      'Educational risk-factor questionnaire covering sunlight exposure, indoor work hours, skin coverage, dietary sources, and age.',
    limitations: [
      'Does not estimate blood 25(OH)D concentration (ng/mL) or percentage probability of deficiency.',
      'Does not recommend supplement dosages; always consult a doctor after a blood test.',
    ],
    references: [
      { label: 'Endocrine Society Clinical Practice Guideline', detail: 'Evaluation, treatment, and prevention of Vitamin D deficiency.' },
    ],
    relatedTestKeywords: ['vitamin d', 'calcium', 'vitamin b12'],
    faqs: [
      {
        q: 'Can lifestyle questions confirm Vitamin D deficiency?',
        a: 'No. The only reliable way to know your Vitamin D status is a 25-hydroxy Vitamin D blood test.',
      },
    ],
  },
  {
    slug: 'fever-symptoms',
    title: 'Fever Symptom Assessment',
    shortTitle: 'Fever Symptoms',
    description: 'Check temperature readings and recognize urgent warning signs safely.',
    cardBg: 'from-[#FDF2F8] via-[#FCE7F3] to-[#FFF1F2]',
    borderColor: 'border-[#FBCFE8]',
    iconBg: 'bg-[#FCE7F3]',
    iconColor: 'text-[#BE185D]',
    accentText: 'text-[#9D174D]',
    formulaVersion: '1.0-triage-edu',
    methodology:
      'Converts Celsius/Fahrenheit readings and screens for urgent medical red-flag warning signs prior to displaying general home-monitoring guidance.',
    limitations: [
      'Does not diagnose dengue, malaria, typhoid, influenza, or any other illness.',
      'Does not prescribe medications or replace emergency medical evaluation.',
    ],
    references: [
      { label: 'WHO & Indian Clinical Fever Triage Guidance', detail: 'Red-flag screening for acute febrile illness.' },
    ],
    relatedTestKeywords: ['cbc', 'dengue', 'malaria', 'typhoid'],
    faqs: [
      {
        q: 'When should fever be treated as an emergency?',
        a: 'Seek immediate medical care for breathing difficulty, confusion, seizures, stiff neck, spreading rash, severe dehydration, or any fever in an infant under 3 months.',
      },
    ],
  },
];

export const MEDICAL_DISCLAIMER =
  'This tool is intended for educational and informational purposes only. It does not provide a medical diagnosis or replace consultation with a qualified healthcare professional.';

// ---------------- BMI ----------------
export interface BmiResult {
  bmi: number;
  whoCategory: string;
  indianCategory: string;
  tone: 'green' | 'amber' | 'red' | 'neutral';
  explanation: string;
}

export function calculateBmi(params: {
  weightKg: number;
  heightCm: number;
  age: number;
  isPregnant?: boolean;
}): { error?: string; result?: BmiResult } {
  const { weightKg, heightCm, age, isPregnant } = params;
  if (isPregnant) {
    return { error: 'Adult BMI classifications are not valid during pregnancy. Please consult your obstetrician.' };
  }
  if (!Number.isFinite(age) || age < 18) {
    return { error: 'Adult BMI classifications apply only to adults aged 18 years and older.' };
  }
  if (!Number.isFinite(weightKg) || weightKg <= 10 || weightKg > 400) {
    return { error: 'Please enter a valid weight between 10 kg and 400 kg.' };
  }
  if (!Number.isFinite(heightCm) || heightCm < 90 || heightCm > 250) {
    return { error: 'Please enter a valid height between 90 cm and 250 cm.' };
  }
  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));

  const whoCategory =
    bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Normal Weight' : bmi < 30 ? 'Overweight' : 'Obese';
  const indianCategory =
    bmi < 18.5 ? 'Underweight' : bmi < 23 ? 'Normal Weight' : bmi < 25 ? 'Overweight' : 'Obese';

  const tone: BmiResult['tone'] =
    indianCategory === 'Normal Weight'
      ? 'green'
      : indianCategory === 'Overweight' || indianCategory === 'Underweight'
        ? 'amber'
        : 'red';

  const explanation = `Your calculated BMI is ${bmi} kg/m². Under WHO International guidelines this falls in "${whoCategory}", while under Indian/South Asian consensus thresholds it falls in "${indianCategory}".`;

  return { result: { bmi, whoCategory, indianCategory, tone, explanation } };
}

// ---------------- Heart Age ----------------
export function calculateHeartAge(params: {
  age: number;
  sex: 'male' | 'female';
  systolicBp: number;
  bpTreated: boolean;
  totalCholesterol: number;
  hdl: number;
  smoker: boolean;
  diabetic: boolean;
}): {
  error?: string;
  result?: {
    actualAge: number;
    estimatedHeartAge: number;
    riskBand: string;
    tone: 'green' | 'amber' | 'red';
    factors: string[];
  };
} {
  const { age, systolicBp, bpTreated, totalCholesterol, hdl, smoker, diabetic } = params;
  if (!Number.isFinite(age) || age < 30 || age > 74) {
    return { error: 'This model supports adults aged 30 to 74 years.' };
  }
  if (!Number.isFinite(systolicBp) || systolicBp < 80 || systolicBp > 260) {
    return { error: 'Enter a valid systolic blood pressure (80–260 mmHg).' };
  }
  if (!Number.isFinite(totalCholesterol) || totalCholesterol < 80 || totalCholesterol > 450) {
    return { error: 'Enter total cholesterol between 80 and 450 mg/dL.' };
  }
  if (!Number.isFinite(hdl) || hdl < 15 || hdl > 130) {
    return { error: 'Enter HDL cholesterol between 15 and 130 mg/dL.' };
  }

  let delta = 0;
  const factors: string[] = [];

  if (systolicBp >= 160) {
    delta += bpTreated ? 8 : 6;
    factors.push('Elevated systolic blood pressure (≥160 mmHg)');
  } else if (systolicBp >= 140) {
    delta += bpTreated ? 5 : 4;
    factors.push('High systolic blood pressure (140–159 mmHg)');
  } else if (systolicBp >= 130) {
    delta += bpTreated ? 3 : 2;
    factors.push('Borderline elevated blood pressure (130–139 mmHg)');
  } else if (systolicBp < 115) {
    delta -= 2;
  }

  if (totalCholesterol >= 240) {
    delta += 4;
    factors.push('High total cholesterol (≥240 mg/dL)');
  } else if (totalCholesterol >= 200) {
    delta += 2;
    factors.push('Borderline high total cholesterol (200–239 mg/dL)');
  } else if (totalCholesterol < 160) {
    delta -= 1;
  }

  if (hdl < 40) {
    delta += 3;
    factors.push('Low HDL (“good”) cholesterol (<40 mg/dL)');
  } else if (hdl >= 60) {
    delta -= 2;
  }

  if (smoker) {
    delta += 6;
    factors.push('Current tobacco/smoking exposure');
  }
  if (diabetic) {
    delta += 6;
    factors.push('History of diabetes');
  }

  const estimatedHeartAge = Math.max(25, Math.min(85, Math.round(age + delta)));
  const diff = estimatedHeartAge - age;
  const riskBand =
    diff <= 0
      ? 'At or Below Chronological Age'
      : diff <= 5
        ? 'Moderately Elevated Risk Profile'
        : 'Significantly Elevated Risk Profile';
  const tone = diff <= 0 ? 'green' : diff <= 5 ? 'amber' : 'red';

  if (factors.length === 0) {
    factors.push('No major modifiable risk factors flagged from the values entered.');
  }

  return {
    result: {
      actualAge: age,
      estimatedHeartAge,
      riskBand,
      tone,
      factors,
    },
  };
}

// ---------------- Lab Test Range ----------------
export interface LabReferenceDef {
  id: string;
  name: string;
  unit: string;
  min: number;
  max: number;
  criticalLow?: number;
  criticalHigh?: number;
  note: string;
}

export const LAB_REFERENCES: LabReferenceDef[] = [
  { id: 'hb-male', name: 'Hemoglobin (Adult Male)', unit: 'g/dL', min: 13.0, max: 17.0, criticalLow: 7.0, note: 'General adult male interval.' },
  { id: 'hb-female', name: 'Hemoglobin (Adult Female)', unit: 'g/dL', min: 12.0, max: 15.5, criticalLow: 7.0, note: 'General non-pregnant adult female interval.' },
  { id: 'wbc', name: 'WBC Count', unit: 'cells/µL', min: 4000, max: 11000, criticalLow: 2000, criticalHigh: 30000, note: 'Total leukocyte count.' },
  { id: 'platelet', name: 'Platelet Count', unit: '/µL', min: 150000, max: 450000, criticalLow: 50000, note: 'Consult promptly if below 1,00,000/µL.' },
  { id: 'fbg', name: 'Fasting Blood Glucose', unit: 'mg/dL', min: 70, max: 99, criticalLow: 54, criticalHigh: 300, note: '100–125 mg/dL is impaired fasting glucose; ≥126 mg/dL warrants doctor review.' },
  { id: 'hba1c', name: 'HbA1c', unit: '%', min: 4.0, max: 5.6, criticalHigh: 10.0, note: '5.7–6.4% indicates prediabetes range; ≥6.5% diabetes range.' },
  { id: 'tc', name: 'Total Cholesterol', unit: 'mg/dL', min: 125, max: 199, note: 'Desirable adult fasting range.' },
  { id: 'hdl', name: 'HDL Cholesterol', unit: 'mg/dL', min: 40, max: 80, note: 'Higher values (≥60) are generally favorable.' },
  { id: 'ldl', name: 'LDL Cholesterol', unit: 'mg/dL', min: 50, max: 99, note: 'Optimal target depends on overall cardiac risk.' },
  { id: 'tg', name: 'Triglycerides', unit: 'mg/dL', min: 40, max: 149, criticalHigh: 500, note: 'Fasting adult range.' },
  { id: 'creat-m', name: 'Serum Creatinine (Male)', unit: 'mg/dL', min: 0.7, max: 1.3, criticalHigh: 4.0, note: 'Interpret alongside eGFR.' },
  { id: 'creat-f', name: 'Serum Creatinine (Female)', unit: 'mg/dL', min: 0.6, max: 1.1, criticalHigh: 4.0, note: 'Interpret alongside eGFR.' },
  { id: 'tsh', name: 'TSH', unit: 'µIU/mL', min: 0.4, max: 4.5, note: 'Pregnancy trimesters have distinct TSH ranges.' },
  { id: 'vitd', name: 'Vitamin D (25-OH)', unit: 'ng/mL', min: 30, max: 100, note: '<20 deficiency, 20–29 insufficiency (Endocrine Society).' },
  { id: 'vitb12', name: 'Vitamin B12', unit: 'pg/mL', min: 200, max: 900, note: 'Values can vary slightly by assay.' },
];

export function interpretLabValue(params: {
  testId: string;
  value: number;
  customMin?: number;
  customMax?: number;
}): {
  status: 'Below Reference Range' | 'Within Reference Range' | 'Above Reference Range';
  tone: 'green' | 'amber' | 'red';
  critical: boolean;
  min: number;
  max: number;
  unit: string;
  sourceLabel: string;
  note: string;
} | null {
  const def = LAB_REFERENCES.find((r) => r.id === params.testId);
  if (!def || !Number.isFinite(params.value)) return null;
  const useCustom =
    Number.isFinite(params.customMin) &&
    Number.isFinite(params.customMax) &&
    (params.customMax as number) > (params.customMin as number);
  const min = useCustom ? (params.customMin as number) : def.min;
  const max = useCustom ? (params.customMax as number) : def.max;
  const critical =
    (def.criticalLow !== undefined && params.value < def.criticalLow) ||
    (def.criticalHigh !== undefined && params.value > def.criticalHigh);

  const status =
    params.value < min
      ? 'Below Reference Range'
      : params.value > max
        ? 'Above Reference Range'
        : 'Within Reference Range';

  const tone = critical ? 'red' : status === 'Within Reference Range' ? 'green' : 'amber';
  return {
    status,
    tone,
    critical,
    min,
    max,
    unit: def.unit,
    sourceLabel: useCustom ? 'Using your lab report’s reference interval' : 'Using general adult educational reference interval',
    note: def.note,
  };
}

// ---------------- Pollution Impact (CPCB NAQI) ----------------
export function assessPollutionExposure(aqi: number, sensitive: boolean) {
  if (!Number.isFinite(aqi) || aqi < 0 || aqi > 999) return null;
  let category = 'Good';
  let tone: 'green' | 'amber' | 'red' = 'green';
  let advice = 'Air quality is satisfactory. Normal outdoor activities are generally fine.';
  if (aqi > 400) {
    category = 'Severe';
    tone = 'red';
    advice = 'Avoid all outdoor physical exertion. Keep windows closed and use well-fitted masks if stepping out.';
  } else if (aqi > 300) {
    category = 'Very Poor';
    tone = 'red';
    advice = 'Stay indoors where possible; sensitive individuals and children should avoid outdoor exercise.';
  } else if (aqi > 200) {
    category = 'Poor';
    tone = 'red';
    advice = 'Limit prolonged outdoor exposure and wear a protective N95/KN95 mask outdoors.';
  } else if (aqi > 100) {
    category = 'Moderate';
    tone = 'amber';
    advice = sensitive
      ? 'As someone with respiratory sensitivity, reduce heavy outdoor exertion.'
      : 'Generally acceptable; consider reducing prolonged strenuous outdoor exercise.';
  } else if (aqi > 50) {
    category = 'Satisfactory';
    tone = 'green';
    advice = sensitive
      ? 'Minor breathing discomfort possible for highly sensitive individuals.'
      : 'Air quality is satisfactory for most people.';
  }
  return { aqi: Math.round(aqi), category, tone, advice };
}

// ---------------- IDRS (Prediabetes / Diabetes Risk) ----------------
export function calculateIdrsScore(params: {
  agePoints: 0 | 20 | 30;
  waistPoints: 0 | 10 | 20;
  activityPoints: 0 | 20 | 30;
  familyHistoryPoints: 0 | 10 | 20;
}) {
  const score =
    params.agePoints + params.waistPoints + params.activityPoints + params.familyHistoryPoints;
  if (score < 30) {
    return {
      score,
      category: 'Low Risk',
      tone: 'green' as const,
      guidance: 'Maintain a balanced diet, regular physical activity, and periodic routine health checkups.',
    };
  }
  if (score < 60) {
    return {
      score,
      category: 'Moderate Risk',
      tone: 'amber' as const,
      guidance: 'Consider lifestyle improvements and ask your physician whether a screening HbA1c or Fasting Blood Glucose test is appropriate.',
    };
  }
  return {
    score,
    category: 'High Risk',
    tone: 'red' as const,
    guidance: 'An IDRS score of 60 or higher indicates elevated screening risk. Consult a doctor for confirmatory laboratory testing (Fasting Glucose / HbA1c).',
  };
}

// ---------------- Vitamin D Risk Factors ----------------
export function assessVitaminDRiskFactors(factors: string[]) {
  const count = factors.length;
  return {
    count,
    tone: count === 0 ? ('green' as const) : count <= 2 ? ('amber' as const) : ('red' as const),
    summary:
      count === 0
        ? 'No common lifestyle risk factors were selected. Only a 25(OH)D blood test can confirm actual Vitamin D levels.'
        : `You selected ${count} common risk ${count === 1 ? 'factor' : 'factors'} associated with lower Vitamin D levels. Discuss with a physician whether a 25(OH)D blood test is appropriate.`,
  };
}

// ---------------- Fever Symptoms ----------------
export function convertTemp(value: number, unit: 'C' | 'F') {
  const tempC = unit === 'C' ? value : ((value - 32) * 5) / 9;
  const tempF = unit === 'F' ? value : (value * 9) / 5 + 32;
  return { tempC: Number(tempC.toFixed(1)), tempF: Number(tempF.toFixed(1)) };
}

export function assessFeverSymptoms(params: {
  ageGroup: 'infant_u3m' | 'child' | 'adult' | 'senior';
  tempValue: number;
  unit: 'C' | 'F';
  durationDays: number;
  redFlags: string[];
}) {
  const { tempC, tempF } = convertTemp(params.tempValue, params.unit);
  const urgentReasons: string[] = [...params.redFlags];
  if (params.ageGroup === 'infant_u3m' && tempC >= 38.0) {
    urgentReasons.unshift('Fever ≥38.0°C (100.4°F) in an infant under 3 months requires immediate medical evaluation.');
  }
  if (tempC >= 39.4) {
    urgentReasons.push('Very high fever (≥39.4°C / 103°F) warrants urgent clinical assessment.');
  }

  if (urgentReasons.length > 0) {
    return {
      urgent: true,
      tempC,
      tempF,
      tone: 'red' as const,
      headline: 'Seek Immediate Medical Attention',
      reasons: urgentReasons,
      guidance: 'Please contact emergency services or visit the nearest hospital/doctor right away.',
    };
  }

  if (tempC < 37.5) {
    return {
      urgent: false,
      tempC,
      tempF,
      tone: 'green' as const,
      headline: 'Temperature Below Typical Fever Threshold',
      reasons: [],
      guidance: 'Continue monitoring if you feel unwell and consult a healthcare professional if symptoms develop.',
    };
  }

  if (params.durationDays >= 3) {
    return {
      urgent: false,
      tempC,
      tempF,
      tone: 'amber' as const,
      headline: 'Persistent Fever — Consult a Doctor',
      reasons: [`Fever lasting ${params.durationDays} days or longer should be evaluated by a physician.`],
      guidance: 'Stay hydrated, rest, and consult a qualified doctor who can decide if any laboratory tests are needed.',
    };
  }

  return {
    urgent: false,
    tempC,
    tempF,
    tone: 'amber' as const,
    headline: 'Mild-to-Moderate Fever Detected',
    reasons: [],
    guidance: 'Monitor temperature regularly, maintain hydration, and consult a doctor if fever worsens, persists beyond 48–72 hours, or warning signs appear.',
  };
}
